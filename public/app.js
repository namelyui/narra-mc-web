(function () {
  'use strict';

  const { BLOCKS, HOTBAR_BLOCKS, VoxelWorld, PlayerPhysics } = window.NarraWorld;
  const { VoxelRenderer } = window.NarraEngine;
  const LocalDB = window.NarraStorage;
  const CloudDB = window.NarraSupabase;
  const { P2PHost, P2PClient } = window.NarraP2P;

  const $ = (id) => document.getElementById(id);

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
      const { world } = await this.createWorld(parsed.name || 'Imported World', parsed.seed);
      await this.saveWorld(world.id, {
        dayTime: parsed.dayTime || 6000,
        player: parsed.player || null,
        edits: parsed.edits || {}
      });
      return { world };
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

  $('logout-btn').addEventListener('click', async () => {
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
    showView('lobby-view');
    await loadWorlds();
    if (hasNodeServer) await loadRooms();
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
    const { world } = await getStore().createWorld(name, seed);
    $('new-world-name').value = '';
    $('new-world-seed').value = '';
    await startPrivateWorld(world.id);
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
  async function startPrivateWorld(worldId) {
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
    world.pregenerateAround(player.x, player.z, 2);

    launchGame({
      mode: 'private',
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

  // --- Unified 3D Game Loop (Desktop + Mobile Touch) ---
  function launchGame(cfg) {
    showView('game-view');
    const canvas = $('gl-canvas');
    if (!renderer) {
      renderer = new VoxelRenderer(canvas);
      buildHotbarDom();
    }

    const keys = {
      forward: false, back: false, left: false, right: false,
      jump: false, sneak: false, sprint: false
    };

    const session = {
      ...cfg,
      remotePlayers: cfg.remotePlayers || new Map(),
      paused: false,
      chatOpen: false,
      showDebug: false,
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
    $('chat-log').innerHTML = '';
    $('pause-title').textContent = cfg.label;
    $('hud-banner').textContent = isTouchActive()
      ? `${cfg.label} | Drag right side to look`
      : `${cfg.label} | Click screen to look | 1-9 Block | F Fly | T Chat | ESC Pause`;

    const syncTouchVisibility = () => {
      const active = isTouchActive();
      $('touch-controls').classList.toggle('hidden', !active || session.paused || session.chatOpen);
      $('btn-down').classList.toggle('hidden', !session.player.flying);
    };

    updateHotbarDom(session.player.selectedSlot);
    setPaused(false);

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    function setPaused(val) {
      session.paused = val;
      $('pause-overlay').classList.toggle('hidden', !val);
      $('crosshair').classList.toggle('hidden', val || session.chatOpen);
      syncTouchVisibility();
      if (!val && !session.chatOpen && !isTouchActive()) {
        canvas.requestPointerLock?.();
      } else if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    }

    function updateHotbarDom(slot) {
      session.player.selectedSlot = slot;
      const slots = $('hotbar').children;
      for (let i = 0; i < slots.length; i++) {
        slots[i].classList.toggle('active', i === slot);
      }
      const b = BLOCKS[HOTBAR_BLOCKS[slot]];
      $('hotbar-label').textContent = b ? b.name : 'Block';
    }

    function breakTargetBlock() {
      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );
      if (!hit.hit || hit.y <= 0) return;
      session.world.setBlock(hit.x, hit.y, hit.z, 0, true);
      if (session.mode === 'private') {
        session.pendingEdits[`${hit.x},${hit.y},${hit.z}`] = 0;
      } else if (session.ws && session.ws.readyState === 1) {
        session.ws.send(JSON.stringify({ type: 'block_set', x: hit.x, y: hit.y, z: hit.z, blockId: 0 }));
      } else if (session.p2pHost) {
        session.p2pHost.sendHostBlock(hit.x, hit.y, hit.z, 0);
      } else if (session.p2pClient) {
        session.p2pClient.sendBlock(hit.x, hit.y, hit.z, 0);
      }
    }

    function placeTargetBlock() {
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
      if (session.player.wouldBlockOverlap(tx, ty, tz)) return;
      const existing = session.world.getBlock(tx, ty, tz);
      if (existing !== 0 && !(BLOCKS[existing] && BLOCKS[existing].liquid)) return;
      const placeId = HOTBAR_BLOCKS[session.player.selectedSlot];
      session.world.setBlock(tx, ty, tz, placeId, true);
      if (session.mode === 'private') {
        session.pendingEdits[`${tx},${ty},${tz}`] = placeId;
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
          yaw: session.player.yaw, pitch: session.player.pitch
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
    bindHoldBtn($('btn-break'), breakTargetBlock);
    bindHoldBtn($('btn-place'), placeTargetBlock);
    bindHoldBtn($('btn-jump'), () => { keys.jump = true; }, () => { keys.jump = false; });
    bindHoldBtn($('btn-down'), () => { keys.sneak = true; }, () => { keys.sneak = false; });
    $('btn-fly').onclick = () => {
      session.player.flying = !session.player.flying;
      syncTouchVisibility();
    };

    const openChat = (prefill = '') => {
      session.chatOpen = true;
      $('chat-form').classList.remove('hidden');
      $('chat-input').value = prefill;
      $('chat-input').focus();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    };
    $('mobile-chat-btn').onclick = () => openChat('');
    $('mobile-pause-btn').onclick = () => setPaused(!session.paused);

    // Desktop Mouse & Keyboard
    const onPointerLockChange = () => {
      if (!isTouchActive() && document.pointerLockElement !== canvas && session.running && !session.chatOpen && !session.paused) {
        setPaused(true);
      }
    };
    const onMouseMove = (e) => {
      if (document.pointerLockElement !== canvas || session.paused || session.chatOpen) return;
      session.player.addLook(e.movementX * 0.16, e.movementY * 0.16);
    };
    const onMouseDown = (e) => {
      if (!session.running || session.paused || session.chatOpen || isTouchActive()) return;
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
        return;
      }
      if (e.button === 0) breakTargetBlock();
      else if (e.button === 2) placeTargetBlock();
    };
    const onWheel = (e) => {
      if (!session.running || session.paused || session.chatOpen) return;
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
          syncTouchVisibility();
          if (!isTouchActive()) canvas.requestPointerLock?.();
        }
        return;
      }
      if (e.code === 'KeyW') keys.forward = true;
      else if (e.code === 'KeyS') keys.back = true;
      else if (e.code === 'KeyA') keys.left = true;
      else if (e.code === 'KeyD') keys.right = true;
      else if (e.code === 'Space') { keys.jump = true; e.preventDefault(); }
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.sneak = true;
      else if (e.code === 'ControlLeft') keys.sprint = true;
      else if (e.code === 'KeyF') { session.player.flying = !session.player.flying; syncTouchVisibility(); }
      else if (e.code === 'F3') {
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
      if (e.code === 'KeyW') keys.forward = false;
      else if (e.code === 'KeyS') keys.back = false;
      else if (e.code === 'KeyA') keys.left = false;
      else if (e.code === 'KeyD') keys.right = false;
      else if (e.code === 'Space') keys.jump = false;
      else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.sneak = false;
      else if (e.code === 'ControlLeft') keys.sprint = false;
    };

    const onChatSubmit = (e) => {
      e.preventDefault();
      const text = $('chat-input').value.trim();
      $('chat-input').value = '';
      session.chatOpen = false;
      $('chat-form').classList.add('hidden');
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
          session.player.flying = !session.player.flying;
          syncTouchVisibility();
          session.addChat('World', `Fly: ${session.player.flying ? 'ON' : 'OFF'}`, '#facc15');
        } else {
          session.addChat(currentUser.username, text, currentUser.color);
        }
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
      session.ws?.close();
      session.p2pHost?.close();
      session.p2pClient?.close();

      window.removeEventListener('resize', resize);
      hotbarEl.removeEventListener('click', onHotbarClick);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      $('chat-form').removeEventListener('submit', onChatSubmit);
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      gameSession = null;
      await enterLobby();
    }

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
    window.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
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

      if (!session.paused && !session.chatOpen) {
        session.player.update(dt, session.world, keys);
      }

      netClock += dt;
      if (netClock >= 0.05) {
        netClock = 0;
        if (session.mode === 'private' || session.mode === 'p2p-host') {
          session.world.dayTime = (session.world.dayTime + 1) % 24000;
        }
        if (session.ws && session.ws.readyState === 1) {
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

      const rd = Number($('render-dist').value) || 5;
      const removed = session.world.streamChunks(session.player.x, session.player.z, rd, 2);
      renderer.syncChunks(session.world, removed, 3);

      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );

      renderer.render(session.world, session.player, rd, hit, session.remotePlayers);

      if (session.showDebug) {
        $('debug-panel').innerHTML =
          `FPS: ${fps} | ${cfg.label}<br>` +
          `XYZ: ${session.player.x.toFixed(1)} / ${session.player.y.toFixed(1)} / ${session.player.z.toFixed(1)} | ${session.player.flying ? 'FLY' : 'WALK'}<br>` +
          `Chunks: ${session.world.chunks.size} | Players: ${session.remotePlayers.size + 1}`;
      }

      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return session;
  }

  function buildHotbarDom() {
    const bar = $('hotbar');
    bar.innerHTML = '';
    const icons = renderer.getHotbarIcons();
    HOTBAR_BLOCKS.forEach((id, idx) => {
      const slot = document.createElement('div');
      slot.className = 'slot' + (idx === 0 ? ' active' : '');
      const num = document.createElement('span');
      num.textContent = String(idx + 1);
      const img = document.createElement('img');
      img.src = icons[id] || '';
      img.alt = BLOCKS[id].name;
      slot.append(num, img);
      bar.appendChild(slot);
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
