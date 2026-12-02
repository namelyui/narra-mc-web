(function () {
  'use strict';

  const {
    BLOCKS, HOTBAR_BLOCKS, INVENTORY_BLOCKS, RECIPES,
    getItemDef, computeBreakInfo, VoxelWorld, PlayerPhysics
  } = window.NarraWorld;
  const { VoxelRenderer } = window.NarraEngine;
  const SoundFX = window.NarraAudio;
  const LocalDB = window.NarraStorage;
  const CloudDB = window.NarraSupabase;
  const { P2PHost, P2PClient } = window.NarraP2P;

  const $ = (id) => document.getElementById(id);

  const SETTINGS_KEY = 'narramc_settings';
  const defaultSettings = {
    renderDist: 4,
    resScale: 1.0,
    fastLeaves: false,
    sensitivity: 0.16,
    fov: 75,
    soundEnabled: true
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...defaultSettings };
      return { ...defaultSettings, ...JSON.parse(raw) };
    } catch {
      return { ...defaultSettings };
    }
  }

  function saveSettings(s) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
    } catch {
    }
  }

  const settings = loadSettings();
  SoundFX?.setEnabled(settings.soundEnabled !== false);

  let hasNodeServer = false;
  let hasCloudDB = false;
  let hasSignalApi = false;
  let isGuestMode = false;
  let currentUser = null;
  let authMode = 'login';
  let renderer = null;
  let gameSession = null;
  let touchMode = 'auto'; // 'auto' | 'on' | 'off'

  const nodeStore = {
    register: (u, p) => api('/api/register', { method: 'POST', body: JSON.stringify({ username: u, password: p }) }),
    login: (u, p) => api('/api/login', { method: 'POST', body: JSON.stringify({ username: u, password: p }) }),
    logout: () => api('/api/logout', { method: 'POST' }),
    me: () => api('/api/me'),
    listWorlds: () => api('/api/worlds'),
    createWorld: (name, seed) => api('/api/worlds', { method: 'POST', body: JSON.stringify({ name, seed }) }),
    getWorld: (id) => api(`/api/worlds/${encodeURIComponent(id)}`),
    saveWorld: (id, payload) => api(`/api/worlds/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) }),
    deleteWorld: (id) => api(`/api/worlds/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    async importWorldJson(txt) {
      const parsed = JSON.parse(txt);
      const list = (parsed && Array.isArray(parsed.worlds)) ? parsed.worlds : [parsed];
      const imported = [];
      for (const item of list) {
        if (!item || typeof item !== 'object') continue;
        const { world } = await this.createWorld(item.name || 'Imported World', item.seed);
        await this.saveWorld(world.id, {
          dayTime: item.dayTime || 6000,
          player: item.player || null,
          edits: item.edits || {}
        });
        imported.push(world);
      }
      return { world: imported[0] || null, worlds: imported };
    }
  };

  function getStore() {
    if (isGuestMode) return LocalDB;
    if (hasNodeServer) return nodeStore;
    if (hasCloudDB) return CloudDB;
    return LocalDB;
  }

  const isTouchDevice = () =>
    'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches;

  function isTouchActive() {
    if (touchMode === 'on') return true;
    if (touchMode === 'off') return false;
    return isTouchDevice();
  }

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  async function detectCapabilities() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1500);
      const r = await fetch('/health', { signal: ctrl.signal });
      clearTimeout(t);
      const ct = r.headers.get('content-type') || '';
      if (r.ok && ct.includes('application/json')) {
        const d = await r.json().catch(() => null);
        hasNodeServer = Boolean(d && d.ok === true);
      } else {
        hasNodeServer = false;
      }
    } catch {
      hasNodeServer = false;
    }

    hasCloudDB = Boolean(CloudDB && CloudDB.isConfigured());
    if (hasNodeServer) {
      hasSignalApi = true;
    } else {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 1500);
        const r = await fetch('/api/signal?action=ping', { signal: ctrl.signal });
        clearTimeout(t);
        const ct = r.headers.get('content-type') || '';
        hasSignalApi = ct.includes('application/json') && (r.status === 400 || r.ok);
      } catch {
        hasSignalApi = false;
      }
    }
  }

  function showView(viewId) {
    for (const id of ['auth-view', 'lobby-view', 'game-view']) {
      $(id).classList.toggle('hidden', id !== viewId);
    }
  }

  // --- Auth UI ---
  function setAuthMode(mode) {
    authMode = mode;
    $('tab-login').classList.toggle('active', mode === 'login');
    $('tab-register').classList.toggle('active', mode === 'register');
    $('auth-submit').textContent = mode === 'login' ? 'Sign In' : 'Create Account';
    $('auth-error').classList.add('hidden');
  }

  $('tab-login').addEventListener('click', () => setAuthMode('login'));
  $('tab-register').addEventListener('click', () => setAuthMode('register'));

  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errBox = $('auth-error');
    errBox.classList.add('hidden');
    const username = $('auth-username').value.trim();
    const password = $('auth-password').value;
    try {
      isGuestMode = false;
      const store = getStore();
      const data = authMode === 'login'
        ? await store.login(username, password)
        : await store.register(username, password);
      currentUser = data.user;
      await enterLobby();
    } catch (err) {
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  });

  $('guest-btn').addEventListener('click', async () => {
    const errBox = $('auth-error');
    errBox.classList.add('hidden');
    try {
      isGuestMode = true;
      const typedName = $('auth-username').value.trim();
      const data = await LocalDB.enterGuest(typedName);
      currentUser = data.user;
      await enterLobby();
    } catch (err) {
      isGuestMode = false;
      errBox.textContent = err.message;
      errBox.classList.remove('hidden');
    }
  });

  $('microsoft-btn').addEventListener('click', () => {
    $('auth-error').classList.add('hidden');
    isGuestMode = false;
    CloudDB.loginWithMicrosoft();
  });

  function downloadJsonFile(filename, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  async function finishGuestLogout(downloadFirst) {
    $('guest-logout-modal').classList.add('hidden');
    if (downloadFirst) {
      const worlds = await LocalDB.exportAllGuestWorlds().catch(() => []);
      if (worlds.length === 1) {
        const w = worlds[0];
        downloadJsonFile(`${(w.name || 'guest_world').replace(/[^a-zA-Z0-9_-]/g, '_')}.narramc.json`, w);
      } else if (worlds.length > 1) {
        downloadJsonFile(`narramc_guest_backup_${worlds.length}worlds.narramc.json`, {
          narramcBackup: true,
          exportedAt: new Date().toISOString(),
          worlds
        });
      }
    }
    await LocalDB.clearGuestData().catch(() => {});
    isGuestMode = false;
    currentUser = null;
    showView('auth-view');
  }

  $('gl-download-btn').addEventListener('click', () => finishGuestLogout(true));
  $('gl-delete-btn').addEventListener('click', () => finishGuestLogout(false));
  $('gl-cancel-btn').addEventListener('click', () => $('guest-logout-modal').classList.add('hidden'));

  $('logout-btn').addEventListener('click', async () => {
    if (isGuestMode) {
      const worlds = await LocalDB.exportAllGuestWorlds().catch(() => []);
      if (worlds.length > 0) {
        $('gl-summary').textContent =
          `You have ${worlds.length} saved guest world${worlds.length > 1 ? 's' : ''}. Guest worlds auto-delete on Log Out — download a backup now so you can re-import anytime!`;
        $('guest-logout-modal').classList.remove('hidden');
        return;
      }
      await finishGuestLogout(false);
      return;
    }
    await getStore().logout().catch(() => {});
    isGuestMode = false;
    currentUser = null;
    showView('auth-view');
  });

  $('toggle-touch-lobby').addEventListener('click', () => {
    touchMode = touchMode === 'auto' ? 'on' : (touchMode === 'on' ? 'off' : 'auto');
    $('toggle-touch-lobby').textContent =
      'Touch UI: ' + (touchMode === 'auto' ? 'Auto' : touchMode.toUpperCase());
  });

  $('render-dist').value = String(settings.renderDist);
  $('render-dist').addEventListener('change', (e) => {
    settings.renderDist = Number(e.target.value) || 4;
    saveSettings(settings);
  });

  // --- Lobby UI ---
  async function enterLobby() {
    $('user-name').textContent = currentUser.username;
    $('user-dot').style.background = currentUser.color || '#38bdf8';
    $('storage-badge').textContent = isGuestMode
      ? 'Guest (On-Device + P2P)'
      : (hasNodeServer
        ? 'Server Sync'
        : (hasCloudDB ? 'Cloud Accounts + P2P' : 'On-Device (Free Scale)'));
    $('server-rooms-section').classList.toggle('hidden', !hasNodeServer);
    if (!$('java-user').value && currentUser?.username) {
      $('java-user').value = currentUser.username.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 16);
    }
    showView('lobby-view');
    await loadWorlds();
    if (hasNodeServer) await loadRooms();
    refreshJavaBridgeStatus().catch(() => {});
  }

  async function loadWorlds() {
    const box = $('worlds-list');
    box.innerHTML = '<div class="muted">Loading worlds...</div>';
    try {
      const { worlds } = await getStore().listWorlds();
      if (worlds.length === 0) {
        box.innerHTML = '<div class="muted">No saved worlds yet. Create one above!</div>';
        return;
      }
      box.innerHTML = '';
      for (const w of worlds) {
        const row = document.createElement('div');
        row.className = 'list-item';
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = w.name;
        const meta = document.createElement('small');
        meta.textContent = `Seed ${w.seed} • ${w.editCount} block edits`;
        info.append(title, meta);

        const acts = document.createElement('div');
        acts.className = 'item-actions';

        const playBtn = document.createElement('button');
        playBtn.className = 'btn green sm';
        playBtn.textContent = 'Play';
        playBtn.onclick = () => startPrivateWorld(w.id);

        const expBtn = document.createElement('button');
        expBtn.className = 'btn ghost sm';
        expBtn.textContent = 'Export';
        expBtn.onclick = () => exportWorld(w.id);

        const delBtn = document.createElement('button');
        delBtn.className = 'btn danger sm';
        delBtn.textContent = 'Delete';
        delBtn.onclick = async () => {
          await getStore().deleteWorld(w.id);
          await loadWorlds();
        };

        acts.append(playBtn, expBtn, delBtn);
        row.append(info, acts);
        box.appendChild(row);
      }
    } catch (err) {
      box.innerHTML = `<div class="error-box">${err.message}</div>`;
    }
  }

  async function exportWorld(worldId) {
    const { world } = await getStore().getWorld(worldId);
    const blob = new Blob([JSON.stringify(world, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(world.name || 'world').replace(/[^a-zA-Z0-9_-]/g, '_')}.narramc.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  $('import-world-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      await getStore().importWorldJson(txt);
      await loadWorlds();
    } catch (err) {
      alert('Import failed: ' + err.message);
    } finally {
      e.target.value = '';
    }
  });

  async function loadRooms() {
    if (!hasNodeServer) return;
    const box = $('rooms-list');
    try {
      const { rooms } = await api('/api/rooms');
      box.innerHTML = '';
      for (const r of rooms) {
        const row = document.createElement('div');
        row.className = 'list-item';
        const info = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = r.id === 'lobby' ? 'Public Lobby (lobby)' : `Room: ${r.id}`;
        const meta = document.createElement('small');
        meta.textContent = `${r.players} online • ${r.editCount} shared edits`;
        info.append(title, meta);

        const joinBtn = document.createElement('button');
        joinBtn.className = 'btn primary sm';
        joinBtn.textContent = 'Join';
        joinBtn.onclick = () => startMultiplayerRoom(r.id);

        row.append(info, joinBtn);
        box.appendChild(row);
      }
    } catch (err) {
      box.innerHTML = `<div class="error-box">${err.message}</div>`;
    }
  }

  $('refresh-rooms-btn').addEventListener('click', loadRooms);

  $('create-world-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('new-world-name').value.trim() || 'My World';
    const seed = $('new-world-seed').value.trim();
    const gameMode = $('new-world-mode').value || 'survival';
    const { world } = await getStore().createWorld(name, seed);
    $('new-world-name').value = '';
    $('new-world-seed').value = '';
    await startPrivateWorld(world.id, gameMode);
  });

  $('join-room-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $('room-code-input').value.trim() || 'lobby';
    startMultiplayerRoom(code);
  });

  // --- P2P Hosting & Joining ---
  function setP2PStatus(text) {
    const el = $('p2p-status');
    el.textContent = text;
    el.classList.remove('hidden');
  }

  $('host-p2p-btn').addEventListener('click', async () => {
    if (!hasSignalApi) {
      openManualModal('host');
      return;
    }
    try {
      setP2PStatus('Creating P2P room code...');
      const seed = (Math.random() * 0x7fffffff) | 0;
      const world = new VoxelWorld(seed, {});
      const player = new PlayerPhysics();
      const sp = world.findSafeSpawn();
      player.x = sp.x; player.y = sp.y; player.z = sp.z;
      world.pregenerateAround(player.x, player.z, 2);

      let sessionRef = null;
      const host = new P2PHost({
        user: currentUser,
        world,
        onMessage: (msg) => sessionRef && handleNetMessage(sessionRef, msg),
        onPeerCount: (cnt) => {
          if (sessionRef) sessionRef.addChat('P2P', `Connected friends: ${cnt}`, '#4ade80');
        }
      });
      const code = await host.startAutoRoom();
      sessionRef = launchGame({
        mode: 'p2p-host',
        label: `P2P Host (Code: ${code})`,
        world,
        player,
        p2pHost: host
      });
      sessionRef.addChat('P2P', `Share Room Code "${code}" with friends so they can join your device!`, '#4ade80');
    } catch (err) {
      setP2PStatus('P2P host failed: ' + err.message);
    }
  });

  $('join-p2p-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!hasSignalApi) {
      openManualModal('join');
      return;
    }
    const code = $('p2p-code-input').value.trim().toUpperCase();
    if (!code) return;
    setP2PStatus(`Connecting to host "${code}"...`);
    let sessionRef = null;
    const client = new P2PClient({
      user: currentUser,
      onInit: (msg) => {
        const world = new VoxelWorld(msg.seed, msg.edits || {});
        world.dayTime = msg.dayTime || 6000;
        const player = new PlayerPhysics();
        const sp = world.findSafeSpawn();
        player.x = sp.x; player.y = sp.y; player.z = sp.z;
        world.pregenerateAround(player.x, player.z, 2);
        const remotePlayers = new Map();
        for (const p of msg.players || []) remotePlayers.set(p.id, p);

        sessionRef = launchGame({
          mode: 'p2p-client',
          label: `P2P Room: ${code}`,
          world,
          player,
          p2pClient: client,
          remotePlayers
        });
        for (const c of msg.chatHistory || []) sessionRef.addChat(c.username, c.text, c.color);
        sessionRef.addChat('P2P', `Connected directly to room ${code}!`, '#4ade80');
      },
      onMessage: (msg) => sessionRef && handleNetMessage(sessionRef, msg),
      onClose: () => sessionRef?.addChat('P2P', 'Host closed the room.', '#f87171')
    });
    try {
      await client.joinAutoRoom(code);
    } catch (err) {
      client.close();
      setP2PStatus('Join failed: ' + err.message);
    }
  });

  // Manual Serverless P2P Modal
  let pendingManualHost = null;
  let pendingManualPeerId = null;
  let pendingManualClient = null;

  function openManualModal(tab) {
    $('manual-modal').classList.remove('hidden');
    const isHost = tab === 'host';
    $('m-tab-host').classList.toggle('active', isHost);
    $('m-tab-join').classList.toggle('active', !isHost);
    $('m-host-pane').classList.toggle('hidden', !isHost);
    $('m-join-pane').classList.toggle('hidden', isHost);
  }

  $('manual-p2p-btn').addEventListener('click', () => openManualModal('host'));
  $('m-tab-host').addEventListener('click', () => openManualModal('host'));
  $('m-tab-join').addEventListener('click', () => openManualModal('join'));
  $('m-close-btn').addEventListener('click', () => $('manual-modal').classList.add('hidden'));

  $('m-create-offer-btn').addEventListener('click', async () => {
    const world = new VoxelWorld((Math.random() * 0x7fffffff) | 0, {});
    const player = new PlayerPhysics();
    const sp = world.findSafeSpawn();
    player.x = sp.x; player.y = sp.y; player.z = sp.z;
    world.pregenerateAround(player.x, player.z, 2);

    pendingManualHost = new P2PHost({
      user: currentUser,
      world,
      onMessage: (msg) => gameSession && handleNetMessage(gameSession, msg)
    });
    const { peerId, inviteCode } = await pendingManualHost.createManualOffer();
    pendingManualPeerId = peerId;
    $('m-offer-out').value = inviteCode;
  });

  $('m-accept-answer-btn').addEventListener('click', async () => {
    if (!pendingManualHost || !pendingManualPeerId) return;
    await pendingManualHost.acceptManualAnswer(pendingManualPeerId, $('m-answer-in').value);
    $('manual-modal').classList.add('hidden');
    const host = pendingManualHost;
    pendingManualHost = null;
    const sp = host.world.findSafeSpawn();
    const player = new PlayerPhysics();
    player.x = sp.x; player.y = sp.y; player.z = sp.z;
    launchGame({
      mode: 'p2p-host',
      label: 'P2P Host (Direct)',
      world: host.world,
      player,
      p2pHost: host
    });
  });

  $('m-gen-reply-btn').addEventListener('click', async () => {
    let sessionRef = null;
    pendingManualClient = new P2PClient({
      user: currentUser,
      onInit: (msg) => {
        $('manual-modal').classList.add('hidden');
        const world = new VoxelWorld(msg.seed, msg.edits || {});
        const player = new PlayerPhysics();
        const sp = world.findSafeSpawn();
        player.x = sp.x; player.y = sp.y; player.z = sp.z;
        world.pregenerateAround(player.x, player.z, 2);
        const remotePlayers = new Map();
        for (const p of msg.players || []) remotePlayers.set(p.id, p);
        sessionRef = launchGame({
          mode: 'p2p-client',
          label: 'P2P Direct Room',
          world,
          player,
          p2pClient: pendingManualClient,
          remotePlayers
        });
      },
      onMessage: (msg) => sessionRef && handleNetMessage(sessionRef, msg),
      onClose: () => sessionRef?.addChat('P2P', 'Disconnected.', '#f87171')
    });
    const reply = await pendingManualClient.acceptManualInvite($('m-invite-in').value);
    $('m-reply-out').value = reply;
  });

  function handleNetMessage(session, msg) {
    if (msg.type === 'player_join') {
      session.remotePlayers.set(msg.id, msg);
      session.addChat('System', `${msg.username} joined`, '#38bdf8');
    } else if (msg.type === 'player_leave') {
      session.remotePlayers.delete(msg.id);
      session.addChat('System', `${msg.username} left`, '#9ca3af');
    } else if (msg.type === 'player_move') {
      const rp = session.remotePlayers.get(msg.id) || {};
      Object.assign(rp, msg);
      session.remotePlayers.set(msg.id, rp);
    } else if (msg.type === 'block_set') {
      session.world.setBlock(msg.x, msg.y, msg.z, msg.blockId, true);
    } else if (msg.type === 'time_set') {
      session.world.dayTime = msg.dayTime;
    } else if (msg.type === 'chat') {
      session.addChat(msg.username, msg.text, msg.color);
    }
  }

  // --- Private World & Server WebSocket Launchers ---
  function normalizeSavedInventory(raw) {
    const out = new Array(36).fill(null);
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < 36; i++) {
      const s = raw[i];
      if (s && Number.isFinite(Number(s.id)) && Number(s.count) > 0 && getItemDef(Number(s.id))) {
        out[i] = { id: Number(s.id), count: Number(s.count) | 0 };
      }
    }
    return out;
  }

  async function startPrivateWorld(worldId, initialMode = null) {
    const { world: saved } = await getStore().getWorld(worldId);
    const world = new VoxelWorld(saved.seed, saved.edits || {});
    world.dayTime = typeof saved.dayTime === 'number' ? saved.dayTime : 6000;
    const player = new PlayerPhysics();
    if (saved.player) {
      player.x = saved.player.x;
      player.y = saved.player.y;
      player.z = saved.player.z;
      player.yaw = saved.player.yaw || 0;
      player.pitch = saved.player.pitch || 0;
    } else {
      const sp = world.findSafeSpawn();
      player.x = sp.x; player.y = sp.y; player.z = sp.z;
    }
    const gameMode = initialMode || saved.player?.gameMode || 'survival';
    const health = typeof saved.player?.health === 'number' ? saved.player.health : 20;
    const inventory = normalizeSavedInventory(saved.player?.inventory);
    if (gameMode === 'creative') player.flying = false;
    world.pregenerateAround(player.x, player.z, 2);

    launchGame({
      mode: 'private',
      gameMode,
      health,
      inventory,
      worldId,
      label: `World: ${saved.name}`,
      world,
      player,
      pendingEdits: {}
    });
  }

  function startMultiplayerRoom(roomId) {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${location.host}/ws?room=${encodeURIComponent(roomId)}`);
    let started = false;

    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'init' && !started) {
        started = true;
        const world = new VoxelWorld(msg.seed, msg.edits || {});
        world.dayTime = msg.dayTime || 6000;
        const player = new PlayerPhysics();
        const sp = world.findSafeSpawn();
        player.x = sp.x; player.y = sp.y; player.z = sp.z;
        world.pregenerateAround(player.x, player.z, 2);

        const remotePlayers = new Map();
        for (const p of msg.players || []) remotePlayers.set(p.id, p);

        const session = launchGame({
          mode: 'ws',
          roomId,
          label: `Server Room: ${roomId}`,
          world,
          player,
          ws,
          remotePlayers
        });

        for (const c of msg.chatHistory || []) session.addChat(c.username, c.text, c.color);
        session.addChat('System', `Joined room "${roomId}" as ${currentUser.username}`, '#4ade80');
        return;
      }
      if (gameSession && gameSession.ws === ws) handleNetMessage(gameSession, msg);
    };

    ws.onerror = () => { if (!started) alert('Could not connect to server room.'); };
    ws.onclose = () => {
      if (gameSession && gameSession.ws === ws) gameSession.addChat('System', 'Disconnected.', '#f87171');
    };
  }

  // --- Real Minecraft Server Bridge (Java + Bedrock) ---
  let mcEdition = 'java';
  const JAVA_VERSIONS = ['auto', '1.21.4', '1.20.4', '1.19.4', '1.18.2', '1.16.5', '1.12.2', '1.8.9'];
  const BEDROCK_VERSIONS = ['auto', '1.26.60', '1.21.130', '1.21.50', '1.21.20', '1.20.80', '1.20.40'];

  function msaStorageKey(ed) {
    return ed === 'bedrock' ? 'narramc_bedrock_msa' : 'narramc_java_msa';
  }
  function loadJavaMsa(ed = mcEdition) {
    try {
      const raw = localStorage.getItem(msaStorageKey(ed));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function saveJavaMsa(v, ed = mcEdition) {
    try {
      const k = msaStorageKey(ed);
      if (!v) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(v));
    } catch {
    }
  }
  function getOrCreateMsaCacheKey(ed = mcEdition) {
    const saved = loadJavaMsa(ed);
    if (saved?.cacheKey) return saved.cacheKey;
    const prefix = ed === 'bedrock' ? 'br' : 'jv';
    const base = (currentUser?.username || 'mc').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 8) || 'mc';
    const rand = Math.random().toString(36).slice(2, 7);
    return `${prefix}_${base}_${rand}`;
  }

  function setMcEdition(ed) {
    mcEdition = ed === 'bedrock' ? 'bedrock' : 'java';
    const isBedrock = mcEdition === 'bedrock';
    $('tab-edition-java').classList.toggle('active', !isBedrock);
    $('tab-edition-bedrock').classList.toggle('active', isBedrock);
    $('java-host').placeholder = isBedrock
      ? 'Bedrock server address (e.g. play.example.com:19132)'
      : 'Server address (e.g. play.example.com or 127.0.0.1:25565)';
    $('java-join-submit').textContent = isBedrock ? 'Join Bedrock Server' : 'Join Java Server';

    const authSel = $('java-auth');
    authSel.options[0].textContent = isBedrock
      ? 'Microsoft / Xbox Account (Bedrock)'
      : 'Microsoft Account (Java Server)';

    const verSel = $('java-version');
    const versions = isBedrock ? BEDROCK_VERSIONS : JAVA_VERSIONS;
    verSel.innerHTML = '';
    for (const v of versions) {
      const opt = document.createElement('option');
      opt.value = v;
      opt.textContent = v === 'auto' ? 'Version: Auto' : v;
      verSel.appendChild(opt);
    }
    syncJavaAuthUi();
  }

  function syncJavaAuthUi() {
    const mode = $('java-auth').value;
    const note = $('java-auth-note');
    const userInput = $('java-user');
    const msaBar = $('java-msa-bar');
    const isBedrock = mcEdition === 'bedrock';
    const saved = loadJavaMsa(mcEdition);
    if (mode === 'microsoft') {
      note.className = 'info-note';
      note.textContent = isBedrock
        ? 'For official Bedrock servers (port 19132) — sign in with your Microsoft / Xbox Live account, then enter any Bedrock server address.'
        : 'For official Java servers — sign in with a Microsoft account that owns Minecraft: Java Edition, then enter any server address.';
      userInput.classList.add('hidden');
      msaBar.classList.remove('hidden');
      $('java-msa-btn-label').textContent = isBedrock
        ? 'Sign in with Microsoft / Xbox (Bedrock)'
        : 'Sign in with Microsoft (Minecraft)';
      const isSigned = Boolean(saved && saved.mcUsername);
      $('java-msa-btn').classList.toggle('hidden', isSigned);
      $('java-msa-signed').classList.toggle('hidden', !isSigned);
      if (isSigned) {
        $('java-msa-name').textContent = `${isBedrock ? 'Xbox' : 'Minecraft'}: ${saved.mcUsername}`;
      }
    } else {
      note.className = 'info-note warn';
      note.textContent = isBedrock
        ? 'For private, LAN, or offline-mode Bedrock servers — no Xbox login needed. Official Bedrock servers will reject offline login.'
        : 'For private, LAN, or offline-mode servers (online-mode=false) — no Microsoft login needed. Official Java servers will reject offline login.';
      userInput.classList.remove('hidden');
      msaBar.classList.add('hidden');
    }
  }

  $('tab-edition-java').addEventListener('click', () => setMcEdition('java'));
  $('tab-edition-bedrock').addEventListener('click', () => setMcEdition('bedrock'));
  $('java-auth').addEventListener('change', syncJavaAuthUi);
  setMcEdition('java');

  function setJavaStatus(text, isErr = false) {
    const el = $('java-status');
    el.textContent = text;
    el.style.color = isErr ? '#fca5a5' : '#9ba5b8';
    el.classList.remove('hidden');
  }

  function wsToHttpOrigin(wsUrl) {
    return String(wsUrl || '').trim().replace(/^wss:/i, 'https:').replace(/^ws:/i, 'http:').replace(/\/+$/, '');
  }

  async function refreshJavaBridgeStatus() {
    const badge = $('java-bridge-badge');
    badge.className = 'badge';
    badge.textContent = 'Checking bridge...';
    try {
      let wsUrl = $('java-bridge-url').value.trim();
      if (!wsUrl && hasCloudDB && CloudDB.getBridgeStatus) {
        const st = await CloudDB.getBridgeStatus();
        if (st?.ws_url) {
          wsUrl = st.ws_url;
          $('java-bridge-url').value = wsUrl;
        }
      }
      if (!wsUrl) {
        badge.className = 'badge offline';
        badge.textContent = 'Bridge Offline';
        setJavaStatus('Host bridge is offline right now — Private Worlds & P2P still work anytime.');
        return;
      }
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch(`${wsToHttpOrigin(wsUrl)}/health`, { signal: ctrl.signal });
      clearTimeout(t);
      const d = r.ok ? await r.json().catch(() => null) : null;
      if (d && d.ok === true && d.protocol === 'java-mc') {
        badge.className = 'badge online';
        badge.textContent = 'Bridge Online';
        setJavaStatus('Bridge is online and ready to connect!');
      } else {
        badge.className = 'badge offline';
        badge.textContent = 'Bridge Offline';
        setJavaStatus('Host bridge is offline right now — Private Worlds & P2P still work anytime.');
      }
    } catch {
      badge.className = 'badge offline';
      badge.textContent = 'Bridge Offline';
      setJavaStatus('Host bridge is offline right now — Private Worlds & P2P still work anytime.');
    }
  }

  $('refresh-bridge-btn').addEventListener('click', () => refreshJavaBridgeStatus());

  let pendingJavaWs = null;
  $('msa-cancel-btn').addEventListener('click', () => {
    $('msa-modal').classList.add('hidden');
    if (pendingJavaWs) {
      try { pendingJavaWs.send(JSON.stringify({ type: 'disconnect' })); } catch {}
      try { pendingJavaWs.close(); } catch {}
      pendingJavaWs = null;
    }
    setJavaStatus('Microsoft login cancelled.', true);
  });

  async function resolveBridgeWsUrl() {
    let bridgeWsUrl = $('java-bridge-url').value.trim();
    if (!bridgeWsUrl && hasCloudDB && CloudDB.getBridgeStatus) {
      const st = await CloudDB.getBridgeStatus().catch(() => null);
      if (st?.ws_url) {
        bridgeWsUrl = st.ws_url;
        $('java-bridge-url').value = bridgeWsUrl;
      }
    }
    return bridgeWsUrl;
  }

  $('java-msa-btn').addEventListener('click', async () => {
    const bridgeWsUrl = await resolveBridgeWsUrl();
    if (!bridgeWsUrl) {
      setJavaStatus('Host bridge is offline — start start-bridge.bat on the host PC first, then click Refresh.', true);
      return;
    }
    if (pendingJavaWs) {
      try { pendingJavaWs.close(); } catch {}
      pendingJavaWs = null;
    }
    const edition = mcEdition;
    const cacheKey = getOrCreateMsaCacheKey(edition);
    const cleanWs = bridgeWsUrl.replace(/\/+$/, '').replace(/\/mc$/i, '');
    setJavaStatus(`Connecting to bridge for ${edition === 'bedrock' ? 'Xbox / Bedrock' : 'Microsoft Java'} login...`);
    const authWs = new WebSocket(`${cleanWs}/mc`);
    pendingJavaWs = authWs;

    authWs.onopen = () => {
      authWs.send(JSON.stringify({ type: 'msa_auth', edition, cacheKey }));
    };
    authWs.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (msg.type === 'msa_code') {
        $('msa-code-box').textContent = msg.user_code || '--------';
        $('msa-link').href = msg.verification_uri || 'https://www.microsoft.com/link';
        $('msa-modal').classList.remove('hidden');
        setJavaStatus(`Open microsoft.com/link and enter code ${msg.user_code}`);
      } else if (msg.type === 'msa_ready') {
        $('msa-modal').classList.add('hidden');
        saveJavaMsa({ cacheKey: msg.cacheKey || cacheKey, mcUsername: msg.username }, edition);
        syncJavaAuthUi();
        setJavaStatus(`Signed in as ${msg.username}! Enter any ${edition === 'bedrock' ? 'Bedrock' : 'Java'} server address and click Join.`);
        try { authWs.close(); } catch {}
      } else if (msg.type === 'msa_error') {
        $('msa-modal').classList.add('hidden');
        setJavaStatus(msg.error || 'Microsoft login failed.', true);
        try { authWs.close(); } catch {}
      }
    };
    authWs.onerror = () => {
      $('msa-modal').classList.add('hidden');
      setJavaStatus('Could not reach bridge — make sure start-bridge.bat is running on host PC.', true);
    };
    authWs.onclose = () => {
      if (pendingJavaWs === authWs) pendingJavaWs = null;
    };
  });

  $('java-msa-signout-btn').addEventListener('click', async () => {
    const edition = mcEdition;
    const saved = loadJavaMsa(edition);
    saveJavaMsa(null, edition);
    syncJavaAuthUi();
    setJavaStatus(`Signed out of ${edition === 'bedrock' ? 'Xbox / Bedrock' : 'Microsoft Java'} account.`);
    if (saved?.cacheKey) {
      const bridgeWsUrl = await resolveBridgeWsUrl();
      if (bridgeWsUrl) {
        try {
          const cleanWs = bridgeWsUrl.replace(/\/+$/, '').replace(/\/mc$/i, '');
          const ws = new WebSocket(`${cleanWs}/mc`);
          ws.onopen = () => {
            ws.send(JSON.stringify({ type: 'msa_signout', cacheKey: saved.cacheKey }));
            setTimeout(() => { try { ws.close(); } catch {} }, 400);
          };
        } catch {
        }
      }
    }
  });

  $('java-join-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const bridgeWsUrl = await resolveBridgeWsUrl();
    if (!bridgeWsUrl) {
      setJavaStatus('Host needs to start narra-mc-bridge (start-bridge.bat) or enter Bridge WSS URL.', true);
      return;
    }

    const edition = mcEdition;
    let rawHost = $('java-host').value.trim();
    let port = edition === 'bedrock' ? 19132 : 25565;
    if (rawHost.includes(':')) {
      const parts = rawHost.split(':');
      if (parts.length === 2 && /^\d+$/.test(parts[1])) {
        rawHost = parts[0].trim();
        port = Number(parts[1]);
      }
    }
    const auth = $('java-auth').value;
    const version = $('java-version').value;
    const savedMsa = loadJavaMsa(edition);
    const rawUser = auth === 'microsoft'
      ? (savedMsa?.cacheKey || getOrCreateMsaCacheKey(edition))
      : ($('java-user').value.trim() || currentUser?.username || 'NarraPlayer');
    const username = rawUser
      .replace(/[^a-zA-Z0-9_]/g, '')
      .slice(0, 16) || 'NarraPlayer';

    startJavaBridgeSession({ bridgeWsUrl, edition, host: rawHost, port, username, auth, version });
  });

  function startJavaBridgeSession({ bridgeWsUrl, edition = 'java', host, port, username, auth, version }) {
    if (pendingJavaWs) {
      try { pendingJavaWs.close(); } catch {}
      pendingJavaWs = null;
    }
    const edLabel = edition === 'bedrock' ? 'Bedrock MC' : 'Java MC';
    const cleanWs = bridgeWsUrl.replace(/\/+$/, '').replace(/\/mc$/i, '');
    setJavaStatus(`Connecting to ${host}:${port} via ${edLabel} Bridge...`);
    const javaWs = new WebSocket(`${cleanWs}/mc`);
    pendingJavaWs = javaWs;

    const world = new VoxelWorld(0, {});
    world.remoteOnly = true;
    const player = new PlayerPhysics();
    player.x = 8.5;
    player.y = 64;
    player.z = 8.5;

    let sessionRef = null;
    let loggedIn = false;
    let launched = false;
    const bufferedChunks = [];

    const ensureLaunched = () => {
      if (launched) return;
      launched = true;
      $('msa-modal').classList.add('hidden');
      $('java-status').classList.add('hidden');
      pendingJavaWs = null;
      for (const ch of bufferedChunks) {
        world.loadRleChunk(ch.cx, ch.cz, ch.rle, ch.maxY);
      }
      bufferedChunks.length = 0;
      sessionRef = launchGame({
        mode: 'java-bridge',
        label: `${edLabel}: ${host}`,
        world,
        player,
        javaWs,
        remotePlayers: new Map()
      });
      sessionRef.addChat(edLabel, `Connected to ${host}:${port}`, '#4ade80');
    };

    javaWs.onopen = () => {
      javaWs.send(JSON.stringify({ type: 'connect', edition, host, port, username, auth, version }));
    };

    javaWs.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      if (msg.type === 'msa_code') {
        $('msa-code-box').textContent = msg.user_code || '--------';
        $('msa-link').href = msg.verification_uri || 'https://www.microsoft.com/link';
        $('msa-modal').classList.remove('hidden');
        setJavaStatus(`Enter Microsoft code ${msg.user_code} to sign in.`);
      } else if (msg.type === 'mc_login') {
        loggedIn = true;
        setJavaStatus(`Signed in as ${msg.username} (${msg.version}). Loading spawn...`);
      } else if (msg.type === 'mc_pos') {
        player.x = msg.x;
        player.y = msg.y;
        player.z = msg.z;
        player.yaw = msg.yaw || 0;
        player.pitch = msg.pitch || 0;
        player.vy = 0;
        if (loggedIn && !launched) ensureLaunched();
      } else if (msg.type === 'mc_chunk') {
        if (!launched) {
          bufferedChunks.push(msg);
          if (bufferedChunks.length > 64) bufferedChunks.shift();
        } else {
          const ch = world.loadRleChunk(msg.cx, msg.cz, msg.rle, msg.maxY);
          if (ch) {
            const pcx = Math.floor(player.x / 16);
            const pcz = Math.floor(player.z / 16);
            if (Math.abs(ch.cx - pcx) <= 1 && Math.abs(ch.cz - pcz) <= 1) {
              world.markDirtyWithNeighbors(ch.cx, ch.cz);
            }
          }
        }
      } else if (msg.type === 'mc_unload') {
        world.unloadChunk(msg.cx, msg.cz);
      } else if (msg.type === 'mc_block') {
        world.setBlock(msg.x, msg.y, msg.z, msg.blockId, false);
      } else if (msg.type === 'mc_chat') {
        if (sessionRef) sessionRef.addChat('Server', msg.text, '#e2e8f0');
        else setJavaStatus(msg.text);
      } else if (msg.type === 'mc_entity_upsert') {
        if (sessionRef) {
          sessionRef.remotePlayers.set(msg.id, {
            id: msg.id,
            x: msg.x,
            y: msg.y,
            z: msg.z,
            username: msg.name,
            color: msg.color || '#38bdf8'
          });
        }
      } else if (msg.type === 'mc_entity_remove') {
        if (sessionRef && Array.isArray(msg.ids)) {
          for (const id of msg.ids) sessionRef.remotePlayers.delete(id);
        }
      } else if (msg.type === 'mc_kick' || msg.type === 'mc_error') {
        let errText = msg.reason || msg.error || 'Disconnected from Java server.';
        if (auth === 'offline' && /verify username|invalid session|not authenticated|online mode/i.test(errText)) {
          errText += ' (Tip: This server requires a Microsoft Minecraft login — switch to "Microsoft Account (Java Server)" and try again.)';
        }
        $('msa-modal').classList.add('hidden');
        if (sessionRef) {
          sessionRef.addChat('Java MC', errText, '#f87171');
        } else {
          setJavaStatus(errText, true);
        }
      }
    };

    javaWs.onerror = () => {
      $('msa-modal').classList.add('hidden');
      if (!sessionRef) setJavaStatus('Could not reach Java Bridge WebSocket URL.', true);
    };

    javaWs.onclose = () => {
      if (pendingJavaWs === javaWs) pendingJavaWs = null;
      if (sessionRef) sessionRef.addChat('Java MC', 'Bridge connection closed.', '#f87171');
    };
  }

  // --- Unified 3D Game Loop (Desktop + Mobile Touch) ---
  function launchGame(cfg) {
    showView('game-view');
    const canvas = $('gl-canvas');
    if (!renderer) {
      renderer = new VoxelRenderer(canvas);
    }

    const keys = {
      forward: false, back: false, left: false, right: false,
      jump: false, sneak: false, sprint: false
    };

    const session = {
      ...cfg,
      gameMode: cfg.gameMode || 'creative',
      health: typeof cfg.health === 'number' ? cfg.health : 20,
      inventory: Array.isArray(cfg.inventory) ? cfg.inventory : new Array(36).fill(null),
      hotbar: HOTBAR_BLOCKS.slice(),
      remotePlayers: cfg.remotePlayers || new Map(),
      paused: false,
      invOpen: false,
      chatOpen: false,
      dead: false,
      showDebug: false,
      hideHud: false,
      running: true,
      addChat(sender, text, color = '#fff') {
        const log = $('chat-log');
        const line = document.createElement('div');
        line.className = 'chat-line';
        const who = document.createElement('strong');
        who.style.color = color;
        who.textContent = `${sender}: `;
        line.append(who, document.createTextNode(text));
        log.appendChild(line);
        while (log.children.length > 7) log.removeChild(log.firstChild);
      }
    };
    gameSession = session;
    renderer.setOptions({ fov: settings.fov, fastLeaves: settings.fastLeaves }, session.world);

    let invHoveredBlockId = null;
    let selectedSurvSlot = null;
    let mineState = null;
    let touchMining = false;
    let mouseHeld = null;
    let mouseHoldTimer = 0;
    let lastSpaceTap = 0;
    let lastWTap = 0;
    let sprintLatch = false;
    let ctrlHeld = false;

    const resetMine = () => {
      mineState = null;
      $('mine-bar').classList.add('hidden');
      $('mine-bar-fill').style.width = '0%';
    };

    const clearInputs = () => {
      keys.forward = keys.back = keys.left = keys.right = false;
      keys.jump = keys.sneak = keys.sprint = false;
      sprintLatch = false;
      ctrlHeld = false;
      mouseHeld = null;
      mouseHoldTimer = 0;
      touchMining = false;
      resetMine();
      $('tab-players').classList.add('hidden');
    };

    const syncHudVisibility = () => {
      const hidden = session.hideHud;
      $('hud-top').classList.toggle('hidden', hidden);
      $('top-right-btns').classList.toggle('hidden', hidden);
      $('hotbar-wrap').classList.toggle('hidden', hidden);
      $('chat-area').classList.toggle('hidden', hidden && !session.chatOpen);
      $('crosshair').classList.toggle('hidden', hidden || session.paused || session.invOpen || session.chatOpen || session.dead);
    };

    const syncTouchVisibility = () => {
      const active = isTouchActive();
      $('touch-controls').classList.toggle('hidden', !active || session.paused || session.invOpen || session.chatOpen || session.dead);
      $('btn-down').classList.toggle('hidden', !session.player.flying);
      $('btn-fly').classList.toggle('hidden', session.gameMode === 'survival');
    };

    function getHeldItemId() {
      if (session.gameMode === 'survival') {
        return session.inventory[session.player.selectedSlot]?.id || 0;
      }
      return session.hotbar[session.player.selectedSlot] || 0;
    }

    function renderHealthBar() {
      const bar = $('health-bar');
      const isSurv = session.gameMode === 'survival';
      bar.classList.toggle('hidden', !isSurv);
      if (!isSurv) return;
      bar.innerHTML = '';
      for (let i = 0; i < 10; i++) {
        const h = document.createElement('span');
        const hpForHeart = session.health - i * 2;
        h.className = 'heart' + (hpForHeart >= 2 ? '' : (hpForHeart === 1 ? ' half' : ' empty'));
        bar.appendChild(h);
      }
    }

    function refreshHotbarUi() {
      if (session.gameMode === 'survival') {
        buildHotbarDom(session.inventory.slice(0, 9), true);
      } else {
        buildHotbarDom(session.hotbar, false);
      }
      updateHotbarDom(session.player.selectedSlot);
    }

    function updateHotbarDom(slot) {
      session.player.selectedSlot = slot;
      const slots = $('hotbar').children;
      for (let i = 0; i < slots.length; i++) {
        slots[i].classList.toggle('active', i === slot);
      }
      const heldId = getHeldItemId();
      const def = getItemDef(heldId);
      $('hotbar-label').textContent = def ? def.name : (session.gameMode === 'survival' ? 'Hand' : 'Block');
      if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'slot', slot }));
      }
      refreshInventoryHighlight();
    }

    function countInventoryItem(itemId) {
      let total = 0;
      for (const s of session.inventory) {
        if (s && s.id === itemId) total += s.count;
      }
      return total;
    }

    function addToInventory(itemId, qty) {
      const def = getItemDef(itemId);
      if (!def || qty <= 0) return false;
      const maxStack = def.maxStack || 64;
      let rem = qty;

      if (maxStack > 1) {
        for (let i = 0; i < 36 && rem > 0; i++) {
          const s = session.inventory[i];
          if (s && s.id === itemId && s.count < maxStack) {
            const take = Math.min(rem, maxStack - s.count);
            s.count += take;
            rem -= take;
          }
        }
      }
      for (let i = 0; i < 36 && rem > 0; i++) {
        if (!session.inventory[i]) {
          const take = Math.min(rem, maxStack);
          session.inventory[i] = { id: itemId, count: take };
          rem -= take;
        }
      }
      refreshHotbarUi();
      if (session.invOpen && session.gameMode === 'survival') renderSurvivalInventory();
      return rem < qty;
    }

    function canCraftRecipe(recipe) {
      return recipe.in.every(([id, reqQty]) => countInventoryItem(id) >= reqQty);
    }

    function craftRecipe(recipe) {
      if (!canCraftRecipe(recipe)) return;
      for (const [reqId, reqQty] of recipe.in) {
        let need = reqQty;
        for (let i = 0; i < 36 && need > 0; i++) {
          const s = session.inventory[i];
          if (!s || s.id !== reqId) continue;
          const take = Math.min(need, s.count);
          s.count -= take;
          need -= take;
          if (s.count <= 0) session.inventory[i] = null;
        }
      }
      addToInventory(recipe.out, recipe.count);
      SoundFX?.playCraft();
      renderSurvivalInventory();
    }

    function handleSurvivalSlotClick(idx) {
      if (selectedSurvSlot === null) {
        selectedSurvSlot = idx;
      } else if (selectedSurvSlot === idx) {
        selectedSurvSlot = null;
      } else {
        const a = session.inventory[selectedSurvSlot];
        const b = session.inventory[idx];
        const aDef = a ? getItemDef(a.id) : null;
        if (a && b && a.id === b.id && (aDef?.maxStack || 64) > 1) {
          const space = (aDef?.maxStack || 64) - b.count;
          const move = Math.min(space, a.count);
          b.count += move;
          a.count -= move;
          if (a.count <= 0) session.inventory[selectedSurvSlot] = null;
        } else {
          session.inventory[selectedSurvSlot] = b || null;
          session.inventory[idx] = a || null;
        }
        selectedSurvSlot = null;
        refreshHotbarUi();
      }
      renderSurvivalInventory();
    }

    function renderSurvivalInventory() {
      const icons = renderer.getHotbarIcons();
      const renderRange = (el, start, end) => {
        el.innerHTML = '';
        for (let i = start; i < end; i++) {
          const s = session.inventory[i];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'surv-slot' + (selectedSurvSlot === i ? ' selected' : '');
          if (s) {
            const def = getItemDef(s.id);
            const img = document.createElement('img');
            img.src = icons[s.id] || '';
            img.alt = def?.name || 'Item';
            btn.appendChild(img);
            if (s.count > 1) {
              const q = document.createElement('span');
              q.className = 'qty';
              q.textContent = String(s.count);
              btn.appendChild(q);
            }
            btn.onmouseenter = () => {
              $('inv-hover-name').textContent = `${def?.name || 'Item'} (x${s.count})`;
            };
          } else {
            btn.onmouseenter = () => {
              $('inv-hover-name').textContent = 'Empty slot';
            };
          }
          btn.onclick = () => handleSurvivalSlotClick(i);
          el.appendChild(btn);
        }
      };

      renderRange($('surv-backpack-grid'), 9, 36);
      renderRange($('surv-hotbar-grid'), 0, 9);

      const recBox = $('recipe-list');
      recBox.innerHTML = '';
      for (const r of RECIPES) {
        const outDef = getItemDef(r.out);
        if (!outDef) continue;
        const ok = canCraftRecipe(r);
        const row = document.createElement('div');
        row.className = 'recipe-row' + (ok ? ' can-craft' : '');

        const info = document.createElement('div');
        info.className = 'recipe-info';
        const img = document.createElement('img');
        img.src = icons[r.out] || '';
        img.alt = outDef.name;
        const txt = document.createElement('div');
        const title = document.createElement('strong');
        title.style.fontSize = '12px';
        title.textContent = `${r.count > 1 ? r.count + '× ' : ''}${outDef.name}`;
        const reqs = document.createElement('small');
        reqs.textContent = r.in.map(([id, n]) => `${n}× ${getItemDef(id)?.name || id}`).join(' + ');
        txt.append(title, reqs);
        info.append(img, txt);

        const craftBtn = document.createElement('button');
        craftBtn.type = 'button';
        craftBtn.className = 'btn sm ' + (ok ? 'green' : 'ghost');
        craftBtn.textContent = 'Craft';
        craftBtn.disabled = !ok;
        craftBtn.onclick = () => craftRecipe(r);

        row.append(info, craftBtn);
        recBox.appendChild(row);
      }
    }

    function refreshInventoryHighlight() {
      const activeId = getHeldItemId();
      const items = $('inv-grid').children;
      for (let i = 0; i < items.length; i++) {
        items[i].classList.toggle('equipped', Number(items[i].dataset.blockId) === activeId);
      }
    }

    function equipBlockToSlot(blockId, slotIdx) {
      if (!BLOCKS[blockId] || blockId === 0) return;
      if (session.gameMode === 'survival') {
        const found = session.inventory.findIndex((s) => s && s.id === blockId);
        if (found < 0) return;
        const tmp = session.inventory[slotIdx];
        session.inventory[slotIdx] = session.inventory[found];
        session.inventory[found] = tmp || null;
        refreshHotbarUi();
        updateHotbarDom(slotIdx);
        return;
      }
      session.hotbar[slotIdx] = blockId;
      refreshHotbarUi();
      updateHotbarDom(slotIdx);
    }

    function applyGameMode(nextMode) {
      session.gameMode = nextMode === 'survival' ? 'survival' : 'creative';
      resetMine();
      if (session.gameMode === 'survival') {
        session.player.flying = false;
      }
      $('pause-gamemode').value = session.gameMode;
      $('mobile-inv-btn').textContent = session.gameMode === 'survival' ? 'Bag/Craft' : 'Blocks';
      $('hud-banner').textContent = isTouchActive()
        ? `${cfg.label} (${session.gameMode === 'survival' ? 'Survival' : 'Creative'}) | Drag right to look`
        : `${cfg.label} (${session.gameMode === 'survival' ? 'Survival' : 'Creative'}) | E ${session.gameMode === 'survival' ? 'Bag/Craft' : 'Blocks'} | 1-9 Slot | Q Pick`;
      renderHealthBar();
      refreshHotbarUi();
      syncTouchVisibility();
    }

    buildInventoryDom(
      (blockId) => {
        equipBlockToSlot(blockId, session.player.selectedSlot);
        setInventoryOpen(false);
      },
      (blockId) => {
        invHoveredBlockId = blockId;
        $('inv-hover-name').textContent = BLOCKS[blockId]?.name || 'Block';
      }
    );
    applyGameMode(session.gameMode);

    $('chat-log').innerHTML = '';
    $('pause-title').textContent = cfg.label;

    const resize = () => {
      const scale = settings.resScale || 1.0;
      canvas.width = Math.max(320, Math.round(window.innerWidth * scale));
      canvas.height = Math.max(240, Math.round(window.innerHeight * scale));
    };
    resize();

    function syncPauseControls() {
      $('pause-gamemode-wrap').classList.toggle('hidden', session.mode !== 'private');
      $('pause-gamemode').value = session.gameMode;
      $('pause-sound').value = settings.soundEnabled === false ? 'off' : 'on';
      $('pause-render-dist').value = String(settings.renderDist);
      $('pause-res-scale').value = String(settings.resScale);
      $('pause-graphics').value = settings.fastLeaves ? 'fast' : 'fancy';
      $('pause-sens').value = String(Math.round((settings.sensitivity || 0.16) * 100));
      $('pause-sens-val').textContent = `${Math.round(((settings.sensitivity || 0.16) / 0.16) * 100)}%`;
      $('pause-fov').value = String(settings.fov || 75);
      $('pause-fov-val').textContent = String(settings.fov || 75);
    }
    syncPauseControls();

    function setPaused(val) {
      if (session.dead) val = false;
      session.paused = val;
      if (val) {
        session.invOpen = false;
        $('inventory-overlay').classList.add('hidden');
        clearInputs();
        syncPauseControls();
      }
      $('pause-overlay').classList.toggle('hidden', !val);
      syncHudVisibility();
      syncTouchVisibility();
      if (!val && !session.chatOpen && !session.invOpen && !session.dead && !isTouchActive()) {
        canvas.requestPointerLock?.();
      } else if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    }

    function setInventoryOpen(val) {
      if (session.dead) return;
      session.invOpen = val;
      const isSurv = session.gameMode === 'survival';
      $('inv-creative-pane').classList.toggle('hidden', isSurv);
      $('inv-survival-pane').classList.toggle('hidden', !isSurv);
      $('inv-title').textContent = isSurv ? 'Backpack & Crafting' : `All Blocks (${INVENTORY_BLOCKS.length})`;
      if (val) {
        session.paused = false;
        $('pause-overlay').classList.add('hidden');
        clearInputs();
        selectedSurvSlot = null;
        if (isSurv) renderSurvivalInventory();
        else refreshInventoryHighlight();
      } else {
        invHoveredBlockId = null;
        selectedSurvSlot = null;
        $('inv-hover-name').textContent = 'Click to select';
      }
      $('inventory-overlay').classList.toggle('hidden', !val);
      syncHudVisibility();
      syncTouchVisibility();
      if (!val && !session.paused && !session.chatOpen && !isTouchActive()) {
        canvas.requestPointerLock?.();
      } else if (val && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    }

    updateHotbarDom(session.player.selectedSlot);
    setPaused(false);

    function pickTargetBlock() {
      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );
      if (!hit.hit) return;
      const b = BLOCKS[hit.blockId];
      if (!b || b.id === 0 || b.id === 12) return;
      if (session.gameMode === 'survival') {
        const hotIdx = session.inventory.slice(0, 9).findIndex((s) => s && s.id === b.id);
        if (hotIdx >= 0) updateHotbarDom(hotIdx);
        else equipBlockToSlot(b.id, session.player.selectedSlot);
        return;
      }
      const existingIdx = session.hotbar.indexOf(b.id);
      if (existingIdx >= 0) {
        updateHotbarDom(existingIdx);
      } else {
        equipBlockToSlot(b.id, session.player.selectedSlot);
      }
    }

    function normalToFace(nx, ny, nz) {
      if (ny < 0) return 0;
      if (ny > 0) return 1;
      if (nz < 0) return 2;
      if (nz > 0) return 3;
      if (nx < 0) return 4;
      if (nx > 0) return 5;
      return 1;
    }

    function breakTargetBlock() {
      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );
      if (!hit.hit || hit.y <= 0) return;
      const b = BLOCKS[hit.blockId];
      session.world.setBlock(hit.x, hit.y, hit.z, 0, true);
      SoundFX?.playBreak(b?.mat);
      if (session.mode === 'private') {
        session.pendingEdits[`${hit.x},${hit.y},${hit.z}`] = 0;
      } else if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'dig', x: hit.x, y: hit.y, z: hit.z, face: normalToFace(hit.nx, hit.ny, hit.nz) }));
      } else if (session.ws && session.ws.readyState === 1) {
        session.ws.send(JSON.stringify({ type: 'block_set', x: hit.x, y: hit.y, z: hit.z, blockId: 0 }));
      } else if (session.p2pHost) {
        session.p2pHost.sendHostBlock(hit.x, hit.y, hit.z, 0);
      } else if (session.p2pClient) {
        session.p2pClient.sendBlock(hit.x, hit.y, hit.z, 0);
      }
    }

    function placeTargetBlock() {
      let placeId;
      let survSlot = null;
      if (session.gameMode === 'survival') {
        survSlot = session.inventory[session.player.selectedSlot];
        if (!survSlot || survSlot.id >= 100 || survSlot.count <= 0) return;
        placeId = survSlot.id;
      } else {
        placeId = session.hotbar[session.player.selectedSlot];
      }
      const placeBlock = BLOCKS[placeId];
      if (!placeBlock || placeBlock.id === 0) return;

      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );
      if (!hit.hit) return;
      const tx = hit.x + hit.nx;
      const ty = hit.y + hit.ny;
      const tz = hit.z + hit.nz;
      if (ty < 1 || ty >= 128) return;
      if (placeBlock.solid && session.player.wouldBlockOverlap(tx, ty, tz)) return;
      const existing = session.world.getBlock(tx, ty, tz);
      if (existing !== 0 && !(BLOCKS[existing] && BLOCKS[existing].liquid)) return;

      session.world.setBlock(tx, ty, tz, placeId, true);
      SoundFX?.playPlace(placeBlock.mat);
      if (session.gameMode === 'survival' && survSlot) {
        survSlot.count--;
        if (survSlot.count <= 0) session.inventory[session.player.selectedSlot] = null;
        refreshHotbarUi();
      }
      if (session.mode === 'private') {
        session.pendingEdits[`${tx},${ty},${tz}`] = placeId;
      } else if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'place', x: hit.x, y: hit.y, z: hit.z, face: normalToFace(hit.nx, hit.ny, hit.nz) }));
      } else if (session.ws && session.ws.readyState === 1) {
        session.ws.send(JSON.stringify({ type: 'block_set', x: tx, y: ty, z: tz, blockId: placeId }));
      } else if (session.p2pHost) {
        session.p2pHost.sendHostBlock(tx, ty, tz, placeId);
      } else if (session.p2pClient) {
        session.p2pClient.sendBlock(tx, ty, tz, placeId);
      }
    }

    async function savePrivateWorld() {
      if (session.mode !== 'private') return;
      const edits = session.pendingEdits;
      session.pendingEdits = {};
      const payload = {
        dayTime: session.world.dayTime,
        player: {
          x: session.player.x, y: session.player.y, z: session.player.z,
          yaw: session.player.yaw, pitch: session.player.pitch,
          gameMode: session.gameMode,
          health: session.health,
          inventory: session.inventory
        },
        edits
      };
      await getStore().saveWorld(session.worldId, payload).catch(() => {});
    }

    const autoSaveId = session.mode === 'private' ? setInterval(savePrivateWorld, 20000) : null;

    // Hotbar tap on phones
    const hotbarEl = $('hotbar');
    const onHotbarClick = (e) => {
      const slotEl = e.target.closest('.slot');
      if (!slotEl) return;
      const idx = Array.prototype.indexOf.call(hotbarEl.children, slotEl);
      if (idx >= 0) updateHotbarDom(idx);
    };
    hotbarEl.addEventListener('click', onHotbarClick);

    // Virtual Joystick & Touch Look
    const joyBase = $('joy-base');
    const joyKnob = $('joy-knob');
    let joyTouchId = null;
    let lookTouchId = null;
    let lookLastX = 0, lookLastY = 0;

    const updateJoy = (clientX, clientY) => {
      const rect = joyBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = rect.width * 0.42;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / maxR;
      const ny = dy / maxR;
      keys.forward = ny < -0.25;
      keys.back = ny > 0.25;
      keys.left = nx < -0.25;
      keys.right = nx > 0.25;
    };

    const resetJoy = () => {
      joyTouchId = null;
      joyKnob.style.transform = 'translate(0px, 0px)';
      keys.forward = keys.back = keys.left = keys.right = false;
    };

    const onJoyStart = (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      updateJoy(t.clientX, t.clientY);
    };
    const onJoyMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) { e.preventDefault(); updateJoy(t.clientX, t.clientY); }
      }
    };
    const onJoyEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === joyTouchId) resetJoy();
      }
    };

    joyBase.addEventListener('touchstart', onJoyStart, { passive: false });
    joyBase.addEventListener('touchmove', onJoyMove, { passive: false });
    joyBase.addEventListener('touchend', onJoyEnd);
    joyBase.addEventListener('touchcancel', onJoyEnd);

    const lookZone = $('touch-look-zone');
    const onLookStart = (e) => {
      e.preventDefault();
      if (lookTouchId === null) {
        const t = e.changedTouches[0];
        lookTouchId = t.identifier;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
      }
    };
    const onLookMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          e.preventDefault();
          const dx = t.clientX - lookLastX;
          const dy = t.clientY - lookLastY;
          lookLastX = t.clientX;
          lookLastY = t.clientY;
          session.player.addLook(dx * 0.32, dy * 0.32);
        }
      }
    };
    const onLookEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) lookTouchId = null;
      }
    };
    lookZone.addEventListener('touchstart', onLookStart, { passive: false });
    lookZone.addEventListener('touchmove', onLookMove, { passive: false });
    lookZone.addEventListener('touchend', onLookEnd);
    lookZone.addEventListener('touchcancel', onLookEnd);

    // Touch Action Buttons
    const bindHoldBtn = (el, onDown, onUp) => {
      const start = (e) => { e.preventDefault(); onDown(); };
      const end = (e) => { e.preventDefault(); onUp?.(); };
      el.addEventListener('touchstart', start, { passive: false });
      el.addEventListener('touchend', end, { passive: false });
      el.addEventListener('touchcancel', end);
      el.addEventListener('mousedown', onDown);
      if (onUp) el.addEventListener('mouseup', onUp);
    };
    bindHoldBtn(
      $('btn-break'),
      () => {
        if (session.gameMode === 'survival') touchMining = true;
        else breakTargetBlock();
      },
      () => { touchMining = false; }
    );
    bindHoldBtn($('btn-place'), placeTargetBlock);
    bindHoldBtn($('btn-jump'), () => { keys.jump = true; }, () => { keys.jump = false; });
    bindHoldBtn($('btn-down'), () => { keys.sneak = true; }, () => { keys.sneak = false; });
    $('btn-fly').onclick = () => {
      if (session.gameMode === 'survival') return;
      session.player.flying = !session.player.flying;
      syncTouchVisibility();
    };

    const openChat = (prefill = '') => {
      session.chatOpen = true;
      session.invOpen = false;
      $('inventory-overlay').classList.add('hidden');
      clearInputs();
      $('chat-form').classList.remove('hidden');
      $('chat-input').value = prefill;
      $('chat-input').focus();
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    };
    $('mobile-inv-btn').onclick = () => setInventoryOpen(!session.invOpen);
    $('mobile-chat-btn').onclick = () => openChat('');
    $('mobile-pause-btn').onclick = () => setPaused(!session.paused);
    $('inv-close-btn').onclick = () => setInventoryOpen(false);

    function renderTabPlayers() {
      const box = $('tab-players');
      box.innerHTML = '';
      const addRow = (name, color, suffix) => {
        const row = document.createElement('div');
        row.className = 'tab-players-row';
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = color || '#38bdf8';
        const label = document.createElement('span');
        label.textContent = suffix ? `${name} ${suffix}` : name;
        row.append(dot, label);
        box.appendChild(row);
      };
      addRow(currentUser?.username || 'Player', currentUser?.color, '(You)');
      for (const rp of session.remotePlayers.values()) {
        addRow(rp.username || 'Player', rp.color, '');
      }
    }

    // Desktop Mouse & Keyboard
    const onPointerLockChange = () => {
      if (
        !isTouchActive() &&
        document.pointerLockElement !== canvas &&
        session.running &&
        !session.chatOpen &&
        !session.invOpen &&
        !session.dead &&
        !session.paused
      ) {
        setPaused(true);
      }
    };
    const onMouseMove = (e) => {
      if (document.pointerLockElement !== canvas || session.paused || session.invOpen || session.chatOpen || session.dead) return;
      const sens = settings.sensitivity || 0.16;
      session.player.addLook(e.movementX * sens, e.movementY * sens);
    };
    const onMouseDown = (e) => {
      if (!session.running || session.paused || session.invOpen || session.chatOpen || session.dead || isTouchActive()) return;
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
        return;
      }
      if (e.button === 1) {
        e.preventDefault();
        pickTargetBlock();
        return;
      }
      if (e.button === 0) {
        if (session.gameMode !== 'survival') {
          breakTargetBlock();
        }
        mouseHeld = 0;
        mouseHoldTimer = 0.18;
      } else if (e.button === 2) {
        placeTargetBlock();
        mouseHeld = 2;
        mouseHoldTimer = 0.18;
      }
    };
    const onMouseUp = (e) => {
      if (e.button === mouseHeld) {
        mouseHeld = null;
        mouseHoldTimer = 0;
        if (e.button === 0) resetMine();
      }
    };
    const onWheel = (e) => {
      if (!session.running || session.paused || session.invOpen || session.chatOpen) return;
      updateHotbarDom((session.player.selectedSlot + (e.deltaY > 0 ? 1 : -1) + 9) % 9);
    };
    const onContextMenu = (e) => e.preventDefault();

    const onKeyDown = (e) => {
      if (!session.running) return;
      if (session.chatOpen) {
        if (e.code === 'Escape') {
          session.chatOpen = false;
          $('chat-form').classList.add('hidden');
          $('chat-input').value = '';
          syncHudVisibility();
          syncTouchVisibility();
          if (!isTouchActive()) canvas.requestPointerLock?.();
        }
        return;
      }

      if (session.invOpen) {
        if (e.code === 'Escape' || e.code === 'KeyE' || e.code === 'KeyB') {
          e.preventDefault();
          setInventoryOpen(false);
        } else if (e.code >= 'Digit1' && e.code <= 'Digit9') {
          const slotIdx = Number(e.code.slice(5)) - 1;
          if (invHoveredBlockId) {
            equipBlockToSlot(invHoveredBlockId, slotIdx);
          } else {
            updateHotbarDom(slotIdx);
          }
        }
        return;
      }

      if (session.paused) {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          e.preventDefault();
          setPaused(false);
        }
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        renderTabPlayers();
        $('tab-players').classList.remove('hidden');
        return;
      }

      if (e.code === 'KeyW') {
        if (!e.repeat) {
          const now = performance.now();
          if (now - lastWTap <= 260) {
            sprintLatch = true;
            lastWTap = 0;
          } else {
            lastWTap = now;
          }
        }
        keys.forward = true;
        keys.sprint = ctrlHeld || sprintLatch;
      } else if (e.code === 'KeyS') {
        keys.back = true;
      } else if (e.code === 'KeyA') {
        keys.left = true;
      } else if (e.code === 'D' || e.code === 'KeyD') {
        keys.right = true;
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          const now = performance.now();
          if (now - lastSpaceTap <= 280) {
            if (session.gameMode !== 'survival') {
              session.player.flying = !session.player.flying;
              syncTouchVisibility();
            }
            lastSpaceTap = 0;
          } else {
            lastSpaceTap = now;
          }
        }
        keys.jump = true;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        keys.sneak = true;
      } else if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyR') {
        ctrlHeld = true;
        keys.sprint = true;
      } else if (e.code === 'KeyF') {
        if (session.gameMode === 'survival') {
          session.addChat('Survival', 'Fly is disabled in Survival. Use /gm c for Creative.', '#facc15');
        } else {
          session.player.flying = !session.player.flying;
          syncTouchVisibility();
        }
      } else if (e.code === 'KeyE' || e.code === 'KeyB') {
        e.preventDefault();
        setInventoryOpen(true);
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        pickTargetBlock();
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        setPaused(true);
      } else if (e.code === 'F1') {
        e.preventDefault();
        session.hideHud = !session.hideHud;
        syncHudVisibility();
      } else if (e.code === 'F3') {
        e.preventDefault();
        session.showDebug = !session.showDebug;
        $('debug-panel').classList.toggle('hidden', !session.showDebug);
      } else if (e.code === 'KeyT' || e.code === 'Slash') {
        e.preventDefault();
        openChat(e.code === 'Slash' ? '/' : '');
      } else if (e.code >= 'Digit1' && e.code <= 'Digit9') {
        updateHotbarDom(Number(e.code.slice(5)) - 1);
      }
    };

    const onKeyUp = (e) => {
      if (e.code === 'Tab') {
        $('tab-players').classList.add('hidden');
      } else if (e.code === 'KeyW') {
        keys.forward = false;
        sprintLatch = false;
        keys.sprint = ctrlHeld;
      } else if (e.code === 'KeyS') {
        keys.back = false;
      } else if (e.code === 'KeyA') {
        keys.left = false;
      } else if (e.code === 'KeyD') {
        keys.right = false;
      } else if (e.code === 'Space') {
        keys.jump = false;
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        keys.sneak = false;
      } else if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyR') {
        ctrlHeld = false;
        keys.sprint = sprintLatch;
      }
    };

    const onWindowBlur = () => clearInputs();

    const onChatSubmit = (e) => {
      e.preventDefault();
      const text = $('chat-input').value.trim();
      $('chat-input').value = '';
      session.chatOpen = false;
      $('chat-form').classList.add('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (!isTouchActive()) canvas.requestPointerLock?.();
      if (!text) return;

      if (session.mode === 'private') {
        if (text === '/time day') {
          session.world.dayTime = 6000;
          session.addChat('World', 'Time set to day', '#facc15');
        } else if (text === '/time night') {
          session.world.dayTime = 18000;
          session.addChat('World', 'Time set to night', '#facc15');
        } else if (text === '/fly') {
          if (session.gameMode === 'survival') {
            session.addChat('Survival', 'Fly is disabled in Survival. Use /gamemode creative first.', '#f87171');
          } else {
            session.player.flying = !session.player.flying;
            syncTouchVisibility();
            session.addChat('World', `Fly: ${session.player.flying ? 'ON' : 'OFF'}`, '#facc15');
          }
        } else if (text === '/gamemode survival' || text === '/gm s' || text === '/gm 0') {
          applyGameMode('survival');
          session.addChat('World', 'Game Mode: Survival', '#4ade80');
        } else if (text === '/gamemode creative' || text === '/gm c' || text === '/gm 1') {
          applyGameMode('creative');
          session.addChat('World', 'Game Mode: Creative', '#38bdf8');
        } else if (text === '/spawn') {
          const sp = session.world.findSafeSpawn();
          session.player.x = sp.x; session.player.y = sp.y; session.player.z = sp.z; session.player.vy = 0;
          session.addChat('World', 'Teleported to spawn', '#facc15');
        } else if (text.startsWith('/tp ')) {
          const parts = text.slice(4).trim().split(/\s+/).map(Number);
          if (parts.length === 3 && parts.every(Number.isFinite)) {
            session.player.x = parts[0]; session.player.y = parts[1]; session.player.z = parts[2]; session.player.vy = 0;
            session.addChat('World', `Teleported to ${parts.join(', ')}`, '#facc15');
          } else {
            session.addChat('World', 'Usage: /tp x y z', '#f87171');
          }
        } else if (text === '/help') {
          session.addChat('World', 'Commands: /gm s, /gm c, /time day, /time night, /fly, /spawn, /tp x y z', '#facc15');
        } else {
          session.addChat(currentUser.username, text, currentUser.color);
        }
      } else if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'chat', text }));
      } else if (session.ws && session.ws.readyState === 1) {
        session.ws.send(JSON.stringify({ type: 'chat', text }));
      } else if (session.p2pHost) {
        session.p2pHost.sendHostChat(text);
      } else if (session.p2pClient) {
        session.p2pClient.sendChat(text);
      }
    };

    async function exitToLobby() {
      session.running = false;
      if (autoSaveId) clearInterval(autoSaveId);
      await savePrivateWorld();
      if (session.javaWs) {
        try { session.javaWs.send(JSON.stringify({ type: 'disconnect' })); } catch {}
        try { session.javaWs.close(); } catch {}
      }
      session.ws?.close();
      session.p2pHost?.close();
      session.p2pClient?.close();

      window.removeEventListener('resize', resize);
      hotbarEl.removeEventListener('click', onHotbarClick);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      $('chat-form').removeEventListener('submit', onChatSubmit);
      $('inventory-overlay').classList.add('hidden');
      $('death-overlay').classList.add('hidden');
      $('mine-bar').classList.add('hidden');
      $('tab-players').classList.add('hidden');
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      gameSession = null;
      await enterLobby();
    }

    $('pause-gamemode').onchange = (e) => {
      if (session.mode === 'private') applyGameMode(e.target.value);
    };
    $('pause-sound').onchange = (e) => {
      settings.soundEnabled = e.target.value !== 'off';
      SoundFX?.setEnabled(settings.soundEnabled);
      saveSettings(settings);
    };
    $('respawn-btn').onclick = () => {
      session.dead = false;
      session.health = 20;
      const sp = session.world.findSafeSpawn();
      session.player.x = sp.x; session.player.y = sp.y; session.player.z = sp.z;
      session.player.vy = 0; session.player.fallStartY = null;
      $('death-overlay').classList.add('hidden');
      renderHealthBar();
      syncHudVisibility();
      syncTouchVisibility();
      if (!isTouchActive()) canvas.requestPointerLock?.();
    };
    $('death-exit-btn').onclick = exitToLobby;

    $('pause-render-dist').onchange = (e) => {
      settings.renderDist = Number(e.target.value) || 4;
      $('render-dist').value = String(settings.renderDist);
      saveSettings(settings);
    };
    $('pause-res-scale').onchange = (e) => {
      settings.resScale = Number(e.target.value) || 1.0;
      saveSettings(settings);
      resize();
    };
    $('pause-graphics').onchange = (e) => {
      settings.fastLeaves = e.target.value === 'fast';
      saveSettings(settings);
      renderer.setOptions({ fastLeaves: settings.fastLeaves }, session.world);
    };
    $('pause-sens').oninput = (e) => {
      const v = Number(e.target.value) || 16;
      settings.sensitivity = v / 100;
      $('pause-sens-val').textContent = `${Math.round((settings.sensitivity / 0.16) * 100)}%`;
      saveSettings(settings);
    };
    $('pause-fov').oninput = (e) => {
      settings.fov = Number(e.target.value) || 75;
      $('pause-fov-val').textContent = String(settings.fov);
      saveSettings(settings);
      renderer.setOptions({ fov: settings.fov });
    };

    $('resume-btn').onclick = () => setPaused(false);
    $('toggle-touch-pause').onclick = () => {
      touchMode = isTouchActive() ? 'off' : 'on';
      syncTouchVisibility();
    };
    $('exit-world-btn').onclick = exitToLobby;

    window.addEventListener('resize', resize);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    $('chat-form').addEventListener('submit', onChatSubmit);

    let lastTs = performance.now();
    let fpsFrames = 0, fpsClock = 0, fps = 60, netClock = 0;

    function frame(now) {
      if (!session.running) return;
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      fpsFrames++;
      fpsClock += dt;
      if (fpsClock >= 1.0) { fps = fpsFrames; fpsFrames = 0; fpsClock -= 1.0; }

      if (!session.paused && !session.invOpen && !session.chatOpen && !session.dead) {
        session.player.update(dt, session.world, keys);
        if (session.gameMode === 'survival' && session.player.lastFallDamage > 0) {
          session.health = Math.max(0, session.health - session.player.lastFallDamage);
          SoundFX?.playHurt();
          renderHealthBar();
          if (session.health <= 0) {
            session.dead = true;
            clearInputs();
            $('death-msg').textContent = 'You hit the ground too hard.';
            $('death-overlay').classList.remove('hidden');
            syncHudVisibility();
            syncTouchVisibility();
            if (document.pointerLockElement === canvas) document.exitPointerLock?.();
          }
        }
        if (mouseHeld !== null && document.pointerLockElement === canvas) {
          mouseHoldTimer -= dt;
          if (mouseHoldTimer <= 0) {
            mouseHoldTimer = 0.18;
            if (mouseHeld === 0 && session.gameMode !== 'survival') breakTargetBlock();
            else if (mouseHeld === 2) placeTargetBlock();
          }
        }
      }

      netClock += dt;
      if (netClock >= 0.05) {
        netClock = 0;
        if (session.mode === 'private' || session.mode === 'p2p-host') {
          session.world.dayTime = (session.world.dayTime + 1) % 24000;
        }
        if (session.javaWs && session.javaWs.readyState === 1) {
          session.javaWs.send(JSON.stringify({
            type: 'move',
            x: session.player.x, y: session.player.y, z: session.player.z,
            yaw: session.player.yaw, pitch: session.player.pitch,
            onGround: session.player.onGround
          }));
        } else if (session.ws && session.ws.readyState === 1) {
          session.ws.send(JSON.stringify({
            type: 'move',
            x: session.player.x, y: session.player.y, z: session.player.z,
            yaw: session.player.yaw, pitch: session.player.pitch
          }));
        } else if (session.p2pHost) {
          session.p2pHost.sendHostMove(session.player.x, session.player.y, session.player.z, session.player.yaw, session.player.pitch);
        } else if (session.p2pClient) {
          session.p2pClient.sendMove(session.player.x, session.player.y, session.player.z, session.player.yaw, session.player.pitch);
        }
      }

      const rd = settings.renderDist || Number($('render-dist').value) || 4;
      const camCx = Math.floor(session.player.x / 16);
      const camCz = Math.floor(session.player.z / 16);
      const removed = session.world.streamChunks(session.player.x, session.player.z, rd, 2, 3.0);
      renderer.syncChunks(session.world, removed, camCx, camCz, 3.5);

      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );

      if (session.gameMode === 'survival' && !session.paused && !session.invOpen && !session.chatOpen && !session.dead) {
        const miningActive = (mouseHeld === 0 && (document.pointerLockElement === canvas || isTouchActive())) || touchMining;
        if (miningActive && hit.hit && hit.y > 0) {
          const heldId = getHeldItemId();
          if (
            !mineState ||
            mineState.x !== hit.x ||
            mineState.y !== hit.y ||
            mineState.z !== hit.z ||
            mineState.heldId !== heldId
          ) {
            const info = computeBreakInfo(hit.blockId, heldId);
            if (!Number.isFinite(info.duration)) {
              resetMine();
            } else {
              mineState = {
                x: hit.x, y: hit.y, z: hit.z, blockId: hit.blockId, heldId,
                elapsed: 0, duration: info.duration, canHarvest: info.canHarvest,
                dropId: info.dropId, progress: 0, hitClock: 0.12
              };
            }
          }
          if (mineState) {
            mineState.elapsed += dt;
            mineState.progress = Math.min(1, mineState.elapsed / mineState.duration);
            mineState.hitClock -= dt;
            if (mineState.hitClock <= 0) {
              mineState.hitClock = 0.22;
              SoundFX?.playHit(BLOCKS[mineState.blockId]?.mat);
            }
            $('mine-bar').classList.remove('hidden');
            $('mine-bar-fill').style.width = `${Math.round(mineState.progress * 100)}%`;

            if (mineState.elapsed >= mineState.duration) {
              session.world.setBlock(mineState.x, mineState.y, mineState.z, 0, true);
              if (session.mode === 'private') {
                session.pendingEdits[`${mineState.x},${mineState.y},${mineState.z}`] = 0;
              }
              SoundFX?.playBreak(BLOCKS[mineState.blockId]?.mat);
              if (mineState.canHarvest && mineState.dropId > 0) {
                addToInventory(mineState.dropId, 1);
                SoundFX?.playPickup();
              } else if (!mineState.canHarvest) {
                session.addChat('Survival', `Need a Pickaxe to harvest ${BLOCKS[mineState.blockId]?.name || 'this block'}!`, '#facc15');
              }
              resetMine();
            }
          }
        } else {
          resetMine();
        }
      } else if (mineState) {
        resetMine();
      }

      renderer.render(session.world, session.player, rd, hit, session.remotePlayers, mineState);

      if (session.showDebug) {
        const targetName = hit.hit && BLOCKS[hit.blockId] ? BLOCKS[hit.blockId].name : 'None';
        const resPct = Math.round((settings.resScale || 1) * 100);
        $('debug-panel').textContent =
          `FPS: ${fps} | Chunks: ${renderer.lastDrawnChunks}/${renderer.lastTotalChunks} | Res: ${resPct}% | ${cfg.label}\n` +
          `XYZ: ${session.player.x.toFixed(1)} / ${session.player.y.toFixed(1)} / ${session.player.z.toFixed(1)} | ` +
          `${session.player.flying ? 'FLY' : (keys.sprint ? 'SPRINT' : 'WALK')} | Target: ${targetName} | Players: ${session.remotePlayers.size + 1}`;
        $('debug-panel').style.whiteSpace = 'pre-line';
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return session;
  }

  function buildHotbarDom(hotbar, isSurvival = false) {
    const bar = $('hotbar');
    bar.innerHTML = '';
    const icons = renderer.getHotbarIcons();
    const list = hotbar || HOTBAR_BLOCKS;
    list.forEach((entry, idx) => {
      const id = isSurvival ? (entry ? entry.id : 0) : entry;
      const count = isSurvival && entry ? entry.count : 0;
      const slot = document.createElement('div');
      slot.className = 'slot' + (idx === 0 ? ' active' : '');
      const num = document.createElement('span');
      num.textContent = String(idx + 1);
      slot.appendChild(num);
      if (id > 0) {
        const def = getItemDef(id);
        const img = document.createElement('img');
        img.src = icons[id] || '';
        img.alt = def?.name || 'Item';
        slot.appendChild(img);
        if (count > 1) {
          const qty = document.createElement('span');
          qty.className = 'qty';
          qty.textContent = String(count);
          slot.appendChild(qty);
        }
      }
      bar.appendChild(slot);
    });
  }

  function buildInventoryDom(onSelect, onHover) {
    const grid = $('inv-grid');
    grid.innerHTML = '';
    const icons = renderer.getHotbarIcons();
    INVENTORY_BLOCKS.forEach((id) => {
      const b = BLOCKS[id];
      if (!b) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'inv-item';
      btn.dataset.blockId = String(id);
      const img = document.createElement('img');
      img.src = icons[id] || '';
      img.alt = b.name;
      const label = document.createElement('span');
      label.textContent = b.name;
      btn.append(img, label);
      btn.onmouseenter = () => onHover(id);
      btn.onclick = () => onSelect(id);
      grid.appendChild(btn);
    });
  }

  // Boot
  (async () => {
    await detectCapabilities();
    $('mode-subtitle').textContent = hasNodeServer
      ? 'Phone & PC 3D Voxel Worlds (Server + P2P)'
      : (hasCloudDB
        ? 'Cloud Accounts & Cross-Device Worlds + P2P'
        : 'Phone-Powered 3D Voxel Worlds (Zero Server Cost)');
    $('microsoft-btn').classList.toggle('hidden', hasNodeServer || !hasCloudDB);

    if (!hasNodeServer && hasCloudDB && CloudDB.consumeOAuthCallback) {
      try {
        const oauth = await CloudDB.consumeOAuthCallback();
        if (oauth && oauth.user) {
          isGuestMode = false;
          currentUser = oauth.user;
          await enterLobby();
          return;
        }
      } catch (err) {
        showView('auth-view');
        const errBox = $('auth-error');
        errBox.textContent = err.message || 'Microsoft sign-in failed.';
        errBox.classList.remove('hidden');
        return;
      }
    }

    try {
      const { user } = await getStore().me();
      currentUser = user;
      await enterLobby();
    } catch {
      try {
        const g = await LocalDB.me();
        if (g && g.user && g.user.isGuest) {
          isGuestMode = true;
          currentUser = g.user;
          await enterLobby();
          return;
        }
      } catch {
      }
      showView('auth-view');
    }
  })();
})();
