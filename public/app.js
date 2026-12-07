(function () {
  'use strict';

  const {
    BLOCKS, ITEMS, HOTBAR_BLOCKS, INVENTORY_BLOCKS, RECIPES, SMELT_RECIPES, SMITHING_UPGRADES, BREW_RECIPES, FUEL_VALUES,
    getItemDef, computeBreakInfo, matchCraftingGrid, yawToDir, dirToOffset, VoxelWorld, PlayerPhysics
  } = window.NarraWorld;
  const { MobManager } = window.NarraMobs || {};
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
    smoothAo: true,
    clouds: true,
    weatherFx: true,
    blobShadows: true,
    entityTextures: true,
    signText: true,
    biomeTint: true,
    autoFps: false,
    showCoords: false,
    skinId: 'classic',
    touchPreset: 'default',
    touchStyle: 'joy_crosshair',
    floatingJoy: true,
    autoJump: true,
    btnSize: 'md',
    btnOpacity: 85,
    swapJumpSneak: false,
    touchVis: 'auto',
    touchOffsets: { dpad: [0, 0], joy: [0, 0], actions: [0, 0] },
    pickedTouchOnce: false,
    sensitivity: 0.16,
    fov: 75,
    soundEnabled: true,
    musicEnabled: true
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...defaultSettings };
      const parsed = { ...defaultSettings, ...JSON.parse(raw) };
      if (parsed.touchStyle === 'dpad') parsed.touchStyle = 'dpad_tap';
      else if (parsed.touchStyle === 'joy') parsed.touchStyle = 'joy_crosshair';
      return parsed;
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
  SoundFX?.setMusicEnabled(settings.musicEnabled !== false);

  let hasNodeServer = false;
  let hasCloudDB = false;
  let hasSignalApi = false;
  let isGuestMode = false;
  let currentUser = null;
  let authMode = 'login';
  let renderer = null;
  let gameSession = null;
  let touchMode = settings.touchVis || 'auto'; // 'auto' | 'on' | 'off'
  let pendingCustomAtlasImg = null;
  let pendingCustomSkinImg = null;
  let settingsReturnTarget = 'title';
  let touchEditMode = false;
  let activeGameResize = null;
  let activeApplyTouchAppearance = null;
  let activeSyncTouchVisibility = null;
  let activeSyncHudVisibility = null;
  let activeApplyGameMode = null;
  let activeRefreshHotbar = null;
  let activeRenderSurvInv = null;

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

  const SPLASH_TEXTS = [
    '100% Copyright-Free Voxels!',
    'Runs on Phone & PC!',
    'Zero Downloads for Friends!',
    'Built with WebGL 1.0 + Workers!',
    'Now with 3D Mobs & Nether!',
    'Play P2P Anywhere!',
    '60 FPS Budget Hardware Ready!'
  ];

  let menuPanoramaRaf = 0;
  let menuPanoramaAngle = 0;

  function renderMenuPanoramaFrame() {
    const gv = $('game-view');
    const cvs = $('menu-bg-canvas');
    if (!cvs || (gv && !gv.classList.contains('hidden'))) {
      menuPanoramaRaf = 0;
      return;
    }
    const rectW = window.innerWidth || 800;
    const rectH = window.innerHeight || 600;
    const scale = 0.28; // Ultra-lightweight chunky voxel backdrop
    const cw = Math.max(220, Math.round(rectW * scale));
    const ch = Math.max(140, Math.round(rectH * scale));
    if (cvs.width !== cw || cvs.height !== ch) {
      cvs.width = cw;
      cvs.height = ch;
    }
    const ctx = cvs.getContext('2d');
    if (ctx) {
      menuPanoramaAngle += 0.008;
      const g = ctx.createLinearGradient(0, 0, 0, ch);
      g.addColorStop(0, '#5a94e8');
      g.addColorStop(0.56, '#9fd0fb');
      g.addColorStop(0.62, '#c5e4fc');
      g.addColorStop(1, '#31547c');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, cw, ch);

      // Blocky Sun
      const sunX = ((cw * 0.72 - menuPanoramaAngle * 14) % (cw + 40) + (cw + 40)) % (cw + 40) - 20;
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(Math.round(sunX), Math.round(ch * 0.14), 14, 14);

      // Drifting clouds
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 78 - menuPanoramaAngle * (24 + (i % 3) * 6)) % (cw + 80) + (cw + 80)) % (cw + 80) - 60;
        const cy = Math.round(ch * (0.14 + (i % 3) * 0.08));
        ctx.fillRect(Math.round(cx), cy, 38 + (i % 2) * 16, 8);
      }

      // Scrolling distant voxel mountains & grass/water
      const horizon = Math.round(ch * 0.54);
      const colW = 6;
      const scrollCols = menuPanoramaAngle * 12;
      for (let sx = 0; sx < cw; sx += colW) {
        const worldCol = Math.floor(sx / colW + scrollCols);
        const h1 = Math.sin(worldCol * 0.16) * 12 + Math.cos(worldCol * 0.07) * 16;
        const mTop = Math.round(horizon - Math.max(4, 14 + h1));
        ctx.fillStyle = '#4e6f8c';
        ctx.fillRect(sx, mTop, colW, horizon - mTop);

        const fgH = Math.sin(worldCol * 0.29 + 1.4) * 6 + Math.cos(worldCol * 0.13) * 7;
        const gTop = Math.round(horizon + 6 - fgH);
        ctx.fillStyle = fgH > 3 ? '#5ca342' : '#4a8b34';
        ctx.fillRect(sx, gTop, colW, 5);
        ctx.fillStyle = '#7e593c';
        ctx.fillRect(sx, gTop + 5, colW, ch - (gTop + 5));

        if ((Math.abs(worldCol * 37) % 13) === 0 && fgH > 1) {
          ctx.fillStyle = '#6e5032';
          ctx.fillRect(sx + 1, gTop - 12, 3, 12);
          ctx.fillStyle = '#3d7c2c';
          ctx.fillRect(sx - 3, gTop - 22, 11, 11);
        }
      }

      // Shimmering water band
      ctx.fillStyle = 'rgba(46, 118, 228, 0.72)';
      ctx.fillRect(0, Math.round(ch * 0.78), cw, ch);
    }
    menuPanoramaRaf = requestAnimationFrame(renderMenuPanoramaFrame);
  }

  function ensureMenuPanorama(running) {
    if (running) {
      if (!menuPanoramaRaf) menuPanoramaRaf = requestAnimationFrame(renderMenuPanoramaFrame);
    } else if (menuPanoramaRaf) {
      cancelAnimationFrame(menuPanoramaRaf);
      menuPanoramaRaf = 0;
    }
  }

  function updateTitleUserBadge() {
    const lbl = $('title-user-label');
    const dot = $('title-user-dot');
    const acctBtn = $('title-account-btn');
    if (lbl) lbl.textContent = currentUser ? `Playing as ${currentUser.username}` : 'Guest Ready (Click Play)';
    if (dot) dot.style.background = currentUser?.color || '#38bdf8';
    if (acctBtn) acctBtn.textContent = currentUser && !isGuestMode ? `Account: ${currentUser.username}` : 'Account / Sign In';
  }

  function setPlayTab(tabName) {
    const t = tabName === 'friends' || tabName === 'servers' ? tabName : 'worlds';
    document.querySelectorAll('.play-tab').forEach((b) => b.classList.toggle('active', b.dataset.playTab === t));
    $('play-pane-worlds')?.classList.toggle('hidden', t !== 'worlds');
    $('play-pane-friends')?.classList.toggle('hidden', t !== 'friends');
    $('play-pane-servers')?.classList.toggle('hidden', t !== 'servers');
  }

  function showView(viewId) {
    for (const id of ['title-view', 'auth-view', 'lobby-view', 'game-view']) {
      $(id)?.classList.toggle('hidden', id !== viewId);
    }
    if (viewId === 'title-view') updateTitleUserBadge();
    ensureMenuPanorama(viewId !== 'game-view');
  }

  document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('.mc-btn, .mc-tab, .play-tab, .tab, .btn')) {
      SoundFX?.playClick?.();
    }
  });

  if ($('title-splash')) {
    $('title-splash').textContent = SPLASH_TEXTS[Math.floor(Math.random() * SPLASH_TEXTS.length)];
  }
  $('title-play-btn')?.addEventListener('click', async () => {
    try {
      if (!currentUser) {
        isGuestMode = true;
        const data = await LocalDB.enterGuest('');
        currentUser = data.user;
      }
      await enterLobby();
    } catch {
      showView('auth-view');
    }
  });
  $('title-settings-btn')?.addEventListener('click', () => openSettingsOverlay('title'));
  $('title-account-btn')?.addEventListener('click', () => showView('auth-view'));
  $('auth-back-btn')?.addEventListener('click', () => showView('title-view'));
  $('lobby-back-btn')?.addEventListener('click', () => showView('title-view'));
  $('lobby-settings-btn')?.addEventListener('click', () => openSettingsOverlay('lobby'));
  document.querySelectorAll('.play-tab').forEach((btn) => {
    btn.addEventListener('click', () => setPlayTab(btn.dataset.playTab));
  });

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
    showView('title-view');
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
    showView('title-view');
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
    setPlayTab('worlds');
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

        const hostP2pBtn = document.createElement('button');
        hostP2pBtn.className = 'btn primary sm';
        hostP2pBtn.textContent = 'Host P2P';
        hostP2pBtn.onclick = () => hostSavedWorldP2P(w.id);

        const editBtn = document.createElement('button');
        editBtn.className = 'btn ghost sm';
        editBtn.textContent = 'Edit';
        editBtn.onclick = () => openWorldEditModal(w);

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

        acts.append(playBtn, hostP2pBtn, editBtn, expBtn, delBtn);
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

  $('open-create-world-btn')?.addEventListener('click', () => {
    $('cw-name').value = 'My World';
    $('cw-seed').value = '';
    $('create-world-modal').classList.remove('hidden');
  });
  $('cw-cancel-btn')?.addEventListener('click', () => {
    $('create-world-modal').classList.add('hidden');
  });

  async function openWorldEditModal(w) {
    try {
      const { world } = await getStore().getWorld(w.id);
      $('we-id').value = world.id;
      $('we-name').value = world.name || w.name || 'My World';
      $('we-gamemode').value = world.player?.gameMode || 'survival';
      $('we-difficulty').value = world.player?.difficulty || 'normal';
      $('world-edit-modal')?.classList.remove('hidden');
    } catch (err) {
      alert('Failed to open world settings: ' + err.message);
    }
  }
  $('we-cancel-btn')?.addEventListener('click', () => {
    $('world-edit-modal')?.classList.add('hidden');
  });
  $('we-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('we-id').value;
    if (!id) return;
    const { world } = await getStore().getWorld(id);
    const nextName = ($('we-name').value || '').trim() || world.name;
    const nextPlayer = {
      ...(world.player || {}),
      gameMode: $('we-gamemode').value || 'survival',
      difficulty: $('we-difficulty').value || 'normal'
    };
    await getStore().saveWorld(id, { name: nextName, player: nextPlayer });
    $('world-edit-modal')?.classList.add('hidden');
    await loadWorlds();
  });
  $('we-dup-btn')?.addEventListener('click', async () => {
    const id = $('we-id').value;
    if (!id) return;
    const { world } = await getStore().getWorld(id);
    const { world: copy } = await getStore().createWorld(`${world.name || 'World'} Copy`, String(world.seed || ''));
    await getStore().saveWorld(copy.id, {
      dayTime: world.dayTime,
      player: world.player || {},
      edits: world.edits || {}
    });
    $('world-edit-modal')?.classList.add('hidden');
    await loadWorlds();
  });

  async function hostSavedWorldP2P(worldId) {
    if (!hasSignalApi) {
      alert('Auto P2P hosting needs room signaling enabled; starting in singleplayer or use Manual Room Code under Friends.');
      await startPrivateWorld(worldId);
      return;
    }
    try {
      setP2PStatus('Hosting saved world P2P...');
      const { world: saved } = await getStore().getWorld(worldId);
      const worldType = saved.player?.worldType === 'superflat' ? 'superflat' : 'default';
      const difficulty = saved.player?.difficulty || 'normal';
      const dimension = saved.player?.dimension === 'nether' ? 'nether' : (saved.player?.dimension === 'end' ? 'end' : 'overworld');
      const world = new VoxelWorld(saved.seed, saved.edits || {}, saved.player?.netherEdits || {}, dimension, {
        worldType,
        endEdits: saved.player?.endEdits || {},
        metaEdits: saved.player?.metaEdits || {},
        netherMetaEdits: saved.player?.netherMetaEdits || {},
        endMetaEdits: saved.player?.endMetaEdits || {}
      });
      world.dayTime = typeof saved.dayTime === 'number' ? saved.dayTime : 6000;
      const player = new PlayerPhysics();
      if (saved.player && typeof saved.player.x === 'number') {
        player.x = saved.player.x; player.y = saved.player.y; player.z = saved.player.z;
        player.yaw = saved.player.yaw || 0; player.pitch = saved.player.pitch || 0;
      } else {
        const sp = world.findSafeSpawn();
        player.x = sp.x; player.y = sp.y; player.z = sp.z;
      }
      world.pregenerateAround(player.x, player.z, 2);
      const guestInventories = (saved.player?.guestInventories && typeof saved.player.guestInventories === 'object') ? saved.player.guestInventories : {};
      let sessionRef = null;
      const host = new P2PHost({
        user: currentUser,
        world,
        guestInventories,
        gameMode: saved.player?.gameMode || 'survival',
        onMessage: (msg) => sessionRef && handleNetMessage(sessionRef, msg),
        onPeerCount: (cnt) => {
          if (sessionRef) sessionRef.addChat('P2P', `Connected friends: ${cnt}`, '#4ade80');
        }
      });
      const code = await host.startAutoRoom();
      sessionRef = launchGame({
        mode: 'p2p-host',
        worldId,
        label: `${saved.name} (P2P: ${code})`,
        gameMode: saved.player?.gameMode || 'survival',
        difficulty,
        worldType,
        health: typeof saved.player?.health === 'number' ? saved.player.health : 20,
        hunger: typeof saved.player?.hunger === 'number' ? saved.player.hunger : 20,
        saturation: typeof saved.player?.saturation === 'number' ? saved.player.saturation : 5,
        xp: Number(saved.player?.xp) || 0,
        xpLevel: Number(saved.player?.xpLevel) || 0,
        armor: normalizeSavedArmor(saved.player?.armor),
        offhand: normalizeSavedOffhand(saved.player?.offhand),
        dimension,
        spawnPoint: saved.player?.spawnPoint || null,
        containers: (saved.player?.containers && typeof saved.player.containers === 'object') ? saved.player.containers : {},
        signs: (saved.player?.signs && typeof saved.player.signs === 'object') ? saved.player.signs : {},
        effects: (saved.player?.effects && typeof saved.player.effects === 'object') ? saved.player.effects : {},
        enderChest: normalizeSavedInventory(saved.player?.enderChest || []).slice(0, 27),
        guestInventories,
        brewFuel: Number(saved.player?.brewFuel) || 0,
        beacon: saved.player?.beacon || null,
        dragonDefeated: Boolean(saved.player?.dragonDefeated),
        advancements: Array.isArray(saved.player?.advancements) ? saved.player.advancements : [],
        inventory: normalizeSavedInventory(saved.player?.inventory),
        world,
        player,
        p2pHost: host,
        pendingEdits: {}
      });
      sessionRef.addChat('P2P', `Hosting "${saved.name}"! Room Code: ${code}`, '#4ade80');
    } catch (err) {
      setP2PStatus('P2P host failed: ' + err.message);
      alert('P2P Host failed: ' + err.message);
    }
  }
  $('cw-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('cw-name').value.trim() || 'My World';
    const seed = $('cw-seed').value.trim();
    const gameMode = $('cw-gamemode').value || 'survival';
    const difficulty = $('cw-difficulty').value || 'normal';
    const worldType = $('cw-worldtype').value || 'default';
    const bonusChest = $('cw-bonus-chest').value === 'on';
    $('create-world-modal').classList.add('hidden');
    const { world } = await getStore().createWorld(name, seed);
    await getStore().saveWorld(world.id, {
      player: {
        x: 8.5,
        y: worldType === 'superflat' ? 5.2 : 45,
        z: 8.5,
        yaw: 0,
        pitch: 0,
        gameMode,
        difficulty,
        worldType,
        bonusChestPending: bonusChest,
        spawnedInWorld: false
      }
    }).catch(() => {});
    await startPrivateWorld(world.id, gameMode);
  });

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
        const dim = msg.dimension === 'nether' ? 'nether' : (msg.dimension === 'end' ? 'end' : 'overworld');
        const world = new VoxelWorld(msg.seed, msg.edits || {}, {}, dim);
        world.dayTime = msg.dayTime || 6000;
        world.weather = msg.weather || 'clear';
        if (msg.metaEdits && typeof msg.metaEdits === 'object') {
          Object.assign(world.allMetaEdits, msg.metaEdits);
        }
        const player = new PlayerPhysics();
        const sp = world.findSafeSpawn();
        player.x = sp.x; player.y = sp.y; player.z = sp.z;
        world.pregenerateAround(player.x, player.z, 2);
        const remotePlayers = new Map();
        for (const p of msg.players || []) remotePlayers.set(p.id, p);

        sessionRef = launchGame({
          mode: 'p2p-client',
          gameMode: msg.gameMode || 'survival',
          dimension: dim,
          inventory: msg.guestInventory ? normalizeSavedInventory(msg.guestInventory) : undefined,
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
        world.dayTime = msg.dayTime || 6000;
        world.weather = msg.weather || 'clear';
        if (msg.metaEdits && typeof msg.metaEdits === 'object') {
          Object.assign(world.allMetaEdits, msg.metaEdits);
        }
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
      const rp = session.remotePlayers.get(msg.id);
      if (rp) {
        rp.tx = msg.x;
        rp.ty = msg.y;
        rp.tz = msg.z;
        rp.yaw = msg.yaw ?? rp.yaw;
        rp.pitch = msg.pitch ?? rp.pitch;
        if (msg.heldId !== undefined) rp.heldId = msg.heldId | 0;
        if (msg.armorIds !== undefined) rp.armorIds = msg.armorIds;
        if (msg.skinId) rp.skinId = msg.skinId;
      } else {
        session.remotePlayers.set(msg.id, { ...msg, tx: msg.x, ty: msg.y, tz: msg.z });
      }
    } else if (msg.type === 'block_set') {
      session.world.setBlock(msg.x, msg.y, msg.z, msg.blockId, true);
      if (msg.meta !== undefined) session.world.setMeta(msg.x, msg.y, msg.z, msg.meta | 0, true);
    } else if (msg.type === 'time_set') {
      session.world.dayTime = msg.dayTime;
    } else if (msg.type === 'weather_set') {
      session.world.weather = (msg.weather === 'rain' || msg.weather === 'thunder') ? msg.weather : 'clear';
    } else if (msg.type === 'dimension_set') {
      const nextD = msg.dimension === 'nether' ? 'nether' : (msg.dimension === 'end' ? 'end' : 'overworld');
      if (session.dimension !== nextD) session.switchDimensionRemote?.(nextD);
    } else if (msg.type === 'inv_sync' && msg.username && session.guestInventories) {
      session.guestInventories[msg.username] = msg.inventory;
    } else if (msg.type === 'tnt_ignite') {
      session.world.setBlock(msg.x, msg.y, msg.z, 0, true);
      session.primedTnt.push({ x: msg.x, y: msg.y, z: msg.z, fuse: 3.0 });
      SoundFX?.playPlace('sand');
    } else if (msg.type === 'projectile_spawn') {
      if (session.projectiles.length >= 32) session.projectiles.shift();
      session.projectiles.push({
        x: msg.x, y: msg.y, z: msg.z, vx: msg.vx, vy: msg.vy, vz: msg.vz,
        dmg: msg.dmg || 4, kind: msg.kind || 'arrow', fromMob: false, life: 4.0
      });
      SoundFX?.playShoot?.();
    } else if (msg.type === 'drops_sync') {
      if (session.mode === 'p2p-client' && Array.isArray(msg.drops)) {
        session.drops.length = 0;
        for (let i = 0; i < msg.drops.length; i++) {
          const d = msg.drops[i];
          session.drops.push({ id: d.id, itemId: d.itemId, count: d.count || 1, x: d.x, y: d.y, z: d.z, vx: 0, vy: 0, vz: 0, age: 0, pickupDelay: 0.25 });
        }
      }
    } else if (msg.type === 'container_set' && msg.key) {
      session.containers[msg.key] = msg.data;
      session.refreshOpenContainerUi?.(msg.key);
    } else if (msg.type === 'chat') {
      session.addChat(msg.username, msg.text, msg.color);
    } else if (msg.type === 'mobs_sync') {
      if (session.mode === 'p2p-client' && session.mobs) {
        session.mobs.applyRemoteSnapshot(msg.mobs);
      }
    } else if (msg.type === 'mob_hit') {
      if (session.mode === 'p2p-host' && session.mobs && msg.mobId) {
        const target = session.mobs.list.find((m) => m.id === msg.mobId);
        if (target) {
          session.mobs.damageMob(target, Math.max(1, Math.min(14, Number(msg.dmg) || 2)), Number(msg.dx) || 0, Number(msg.dz) || 0, (killed) => {
            session.onRemoteMobKilled?.(killed);
          });
        }
      }
    }
  }

  function sanitizeEnch(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const out = {};
    let has = false;
    for (const k of ['efficiency', 'sharpness', 'protection', 'unbreaking', 'fortune', 'silk_touch', 'fire_aspect', 'looting', 'knockback', 'mending', 'flame']) {
      const v = Number(raw[k]) | 0;
      if (v > 0 && v <= 5) { out[k] = v; has = true; }
    }
    return has ? out : null;
  }

  // --- Private World & Server WebSocket Launchers ---
  function normalizeSavedInventory(raw) {
    const out = new Array(36).fill(null);
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < 36; i++) {
      const s = raw[i];
      if (s && Number.isFinite(Number(s.id)) && Number(s.count) > 0 && getItemDef(Number(s.id))) {
        const entry = { id: Number(s.id), count: Number(s.count) | 0 };
        if (typeof s.dur === 'number' && s.dur > 0) entry.dur = s.dur | 0;
        const ench = sanitizeEnch(s.ench);
        if (ench) entry.ench = ench;
        out[i] = entry;
      }
    }
    return out;
  }

  function normalizeSavedArmor(raw) {
    const out = [null, null, null, null];
    if (!Array.isArray(raw)) return out;
    for (let i = 0; i < 4; i++) {
      const s = raw[i];
      const def = s ? getItemDef(Number(s.id)) : null;
      if (s && Number.isFinite(Number(s.id)) && (def?.defense > 0 || def?.armor > 0)) {
        const entry = { id: Number(s.id), count: 1 };
        if (typeof s.dur === 'number' && s.dur > 0) entry.dur = s.dur | 0;
        const ench = sanitizeEnch(s.ench);
        if (ench) entry.ench = ench;
        out[i] = entry;
      }
    }
    return out;
  }

  function normalizeSavedOffhand(raw) {
    if (!raw || !Number.isFinite(Number(raw.id))) return null;
    const def = getItemDef(Number(raw.id));
    if (!def) return null;
    const entry = { id: Number(raw.id), count: Math.max(1, Number(raw.count) | 0) };
    if (typeof raw.dur === 'number' && raw.dur > 0) entry.dur = raw.dur | 0;
    const ench = sanitizeEnch(raw.ench);
    if (ench) entry.ench = ench;
    return entry;
  }

  async function startPrivateWorld(worldId, initialMode = null) {
    const { world: saved } = await getStore().getWorld(worldId);
    const worldType = saved.player?.worldType === 'superflat' ? 'superflat' : 'default';
    const difficulty = saved.player?.difficulty || 'normal';
    const netherEdits = (saved.player?.netherEdits && typeof saved.player.netherEdits === 'object') ? saved.player.netherEdits : {};
    const endEdits = (saved.player?.endEdits && typeof saved.player.endEdits === 'object') ? saved.player.endEdits : {};
    const metaEdits = (saved.player?.metaEdits && typeof saved.player.metaEdits === 'object') ? saved.player.metaEdits : {};
    const netherMetaEdits = (saved.player?.netherMetaEdits && typeof saved.player.netherMetaEdits === 'object') ? saved.player.netherMetaEdits : {};
    const endMetaEdits = (saved.player?.endMetaEdits && typeof saved.player.endMetaEdits === 'object') ? saved.player.endMetaEdits : {};
    const dimension = saved.player?.dimension === 'nether' ? 'nether' : (saved.player?.dimension === 'end' ? 'end' : 'overworld');
    const world = new VoxelWorld(saved.seed, saved.edits || {}, netherEdits, dimension, {
      worldType, endEdits, metaEdits, netherMetaEdits, endMetaEdits
    });
    world.dayTime = typeof saved.dayTime === 'number' ? saved.dayTime : 6000;
    const player = new PlayerPhysics();
    if (saved.player && saved.player.spawnedInWorld !== false && typeof saved.player.x === 'number') {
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
    const hunger = typeof saved.player?.hunger === 'number' ? saved.player.hunger : 20;
    const saturation = typeof saved.player?.saturation === 'number' ? saved.player.saturation : 5;
    const xp = Number(saved.player?.xp) || 0;
    const xpLevel = Number(saved.player?.xpLevel) || 0;
    const spawnPoint = saved.player?.spawnPoint || null;
    const containers = (saved.player?.containers && typeof saved.player.containers === 'object') ? saved.player.containers : {};
    const signs = (saved.player?.signs && typeof saved.player.signs === 'object') ? saved.player.signs : {};
    const effects = (saved.player?.effects && typeof saved.player.effects === 'object') ? saved.player.effects : {};
    const dragonDefeated = Boolean(saved.player?.dragonDefeated);
    const advancements = Array.isArray(saved.player?.advancements) ? saved.player.advancements : [];
    const inventory = normalizeSavedInventory(saved.player?.inventory);
    const armor = normalizeSavedArmor(saved.player?.armor);
    const offhand = normalizeSavedOffhand(saved.player?.offhand);
    const enderChest = normalizeSavedInventory(saved.player?.enderChest || []).slice(0, 27);
    const guestInventories = (saved.player?.guestInventories && typeof saved.player.guestInventories === 'object') ? saved.player.guestInventories : {};
    const brewFuel = Number(saved.player?.brewFuel) || 0;
    const beacon = saved.player?.beacon || null;
    if (gameMode === 'creative') player.flying = false;
    world.pregenerateAround(player.x, player.z, 2);

    const pendingEdits = {};
    if (saved.player?.bonusChestPending && dimension === 'overworld') {
      const cx = Math.floor(player.x) + 2;
      const cz = Math.floor(player.z);
      let cy = Math.floor(player.y);
      while (cy > 2 && world.getBlock(cx, cy - 1, cz) === 0) cy--;
      world.setBlock(cx, cy, cz, 38, true);
      pendingEdits[`${cx},${cy},${cz}`] = 38;
      const chestItems = [
        { id: 110, count: 1, dur: 60 },
        { id: 114, count: 1, dur: 60 },
        { id: 36, count: 4 },
        { id: 121, count: 4 },
        { id: 5, count: 8 },
        { id: 101, count: 4 }
      ];
      containers[`${cx},${cy},${cz}`] = chestItems.concat(new Array(27 - chestItems.length).fill(null));
    }

    launchGame({
      mode: 'private',
      gameMode,
      difficulty,
      worldType,
      health,
      hunger,
      saturation,
      xp,
      xpLevel,
      armor,
      offhand,
      dimension,
      spawnPoint,
      containers,
      signs,
      effects,
      enderChest,
      guestInventories,
      brewFuel,
      beacon,
      dragonDefeated,
      advancements,
      inventory,
      worldId,
      label: `World: ${saved.name}`,
      world,
      player,
      pendingEdits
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
    let pendingInvMsg = null;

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
        gameMode: 'survival',
        health: 20,
        hunger: 20,
        label: `${edLabel}: ${host}`,
        world,
        player,
        javaWs,
        remotePlayers: new Map()
      });
      if (pendingInvMsg) {
        sessionRef.applyServerInv?.(pendingInvMsg);
        pendingInvMsg = null;
      }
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
          const prev = sessionRef.remotePlayers.get(msg.id);
          const x = prev ? prev.x : msg.x;
          const y = prev ? prev.y : msg.y;
          const z = prev ? prev.z : msg.z;
          sessionRef.remotePlayers.set(msg.id, {
            id: msg.id,
            kind: msg.kind || 'player',
            entityType: msg.entityType || 'player',
            model: (msg.kind === 'mob' && /pig|cow|sheep|spider|wolf|cat|chicken/.test(msg.entityType || '')) ? 'quad' : 'human',
            x, y, z,
            tx: msg.x,
            ty: msg.y,
            tz: msg.z,
            username: msg.name,
            name: msg.name,
            color: msg.color || '#38bdf8',
            heldId: msg.heldId || 0,
            offhandId: msg.offhandId || 0,
            armorIds: msg.armorIds || null
          });
        }
      } else if (msg.type === 'mc_entity_remove') {
        if (sessionRef && Array.isArray(msg.ids)) {
          for (const id of msg.ids) sessionRef.remotePlayers.delete(id);
        }
      } else if (msg.type === 'mc_inv' || msg.type === 'mc_slot') {
        if (sessionRef) sessionRef.applyServerInv?.(msg);
        else if (msg.type === 'mc_inv' && msg.windowId === 0) pendingInvMsg = msg;
      } else if (msg.type === 'mc_window_open') {
        sessionRef?.openServerWindow?.(msg);
      } else if (msg.type === 'mc_window_close') {
        sessionRef?.closeServerWindow?.(msg.windowId);
      } else if (msg.type === 'mc_health') {
        sessionRef?.applyServerHealth?.(msg.health, msg.food);
      } else if (msg.type === 'mc_time') {
        if (typeof msg.dayTime === 'number') world.dayTime = msg.dayTime;
      } else if (msg.type === 'mc_gamemode') {
        sessionRef?.applyServerGameMode?.(msg.mode);
      } else if (msg.type === 'mc_abilities') {
        if (sessionRef) {
          sessionRef.allowServerFly = Boolean(msg.allowFlying);
          player.flying = Boolean(msg.flying);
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
      jump: false, sneak: false, sprint: false,
      analogX: 0, analogY: 0, autoJump: false
    };

    const difficulty = cfg.difficulty || 'normal';
    const session = {
      ...cfg,
      difficulty,
      gameMode: cfg.gameMode || 'creative',
      health: typeof cfg.health === 'number' ? cfg.health : 20,
      hunger: typeof cfg.hunger === 'number' ? cfg.hunger : 20,
      saturation: typeof cfg.saturation === 'number' ? cfg.saturation : 5,
      xp: Number(cfg.xp) || 0,
      xpLevel: Number(cfg.xpLevel) || 0,
      armor: Array.isArray(cfg.armor) ? cfg.armor : [null, null, null, null],
      offhand: cfg.offhand || null,
      blocking: false,
      dimension: cfg.dimension || 'overworld',
      air: 20,
      exhaustion: 0,
      spawnPoint: cfg.spawnPoint || null,
      containers: (cfg.containers && typeof cfg.containers === 'object') ? cfg.containers : {},
      signs: (cfg.signs && typeof cfg.signs === 'object') ? cfg.signs : {},
      effects: (cfg.effects && typeof cfg.effects === 'object') ? { ...cfg.effects } : {},
      enderChest: Array.isArray(cfg.enderChest) ? cfg.enderChest : new Array(27).fill(null),
      guestInventories: (cfg.guestInventories && typeof cfg.guestInventories === 'object') ? cfg.guestInventories : {},
      worldId: cfg.worldId || null,
      brewFuel: Number(cfg.brewFuel) || 0,
      brewState: null,
      beacon: cfg.beacon || null,
      campfires: {},
      fires: new Set(),
      dragonDefeated: Boolean(cfg.dragonDefeated),
      advancements: new Set(Array.isArray(cfg.advancements) ? cfg.advancements : []),
      cameraMode: 0,
      bowCharge: 0,
      bowCharging: false,
      shieldCooldown: 0,
      _armorIdsTmp: [0, 0, 0, 0],
      _gpPrevButtons: new Uint8Array(16),
      buttonTimers: [],
      fishing: null,
      inventory: Array.isArray(cfg.inventory) ? cfg.inventory : new Array(36).fill(null),
      hotbar: HOTBAR_BLOCKS.slice(),
      remotePlayers: cfg.remotePlayers || new Map(),
      drops: [],
      particles: [],
      projectiles: [],
      primedTnt: [],
      crops: new Set(),
      portalTimer: 0,
      portalCooldown: 0,
      lastSentSneak: false,
      lastSentSprint: false,
      mobs: ((cfg.mode === 'private' || cfg.mode === 'p2p-host' || cfg.mode === 'p2p-client') && MobManager) ? new MobManager() : null,
      allowServerFly: false,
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
    if (!session.world.remoteOnly && typeof session.world.attachWorker === 'function') {
      session.world.attachWorker('/chunk-worker.js');
    }
    if (pendingCustomAtlasImg && typeof renderer.applyCustomAtlasImage === 'function') {
      renderer.applyCustomAtlasImage(pendingCustomAtlasImg);
    }
    if (pendingCustomSkinImg && typeof renderer.setCustomSkinImage === 'function') {
      renderer.setCustomSkinImage(pendingCustomSkinImg);
    }
    renderer.setOptions({
      fov: settings.fov,
      fastLeaves: settings.fastLeaves,
      smoothAo: settings.smoothAo !== false,
      clouds: settings.clouds !== false,
      weatherFx: settings.weatherFx !== false,
      blobShadows: settings.blobShadows !== false,
      entityTextures: settings.entityTextures !== false,
      signText: settings.signText !== false,
      biomeTint: settings.biomeTint !== false
    }, session.world);
    SoundFX?.setMusicDimension?.(session.dimension);

    const ADVANCEMENTS = {
      getting_wood:  { icon: '🪵', title: 'Getting Wood' },
      bench:         { icon: '🧰', title: 'Benchmarking' },
      time_to_mine:  { icon: '⛏', title: 'Time to Mine!' },
      stone_age:     { icon: '🪨', title: 'Stone Age' },
      iron_age:      { icon: '⛓', title: 'Acquire Hardware' },
      diamonds:      { icon: '💎', title: 'Diamonds!' },
      nether:        { icon: '🔥', title: 'We Need to Go Deeper' },
      into_fire:     { icon: '🔥', title: 'Into Fire' },
      local_brewery: { icon: '🧪', title: 'Local Brewery' },
      eye_spy:       { icon: '👁', title: 'Eye Spy' },
      free_the_end:  { icon: '🐉', title: 'Free The End' },
      netherite:     { icon: '🛡️', title: 'Cover Me in Debris' },
      wither:        { icon: '💀', title: 'Withering Heights' },
      beacon:        { icon: '🔆', title: 'Beaconator' },
      elytra:        { icon: '🪽', title: 'Sky is the Limit' },
      jukebox:       { icon: '🎵', title: 'Sound of Music' },
      cherry:        { icon: '🌸', title: 'Blossom Grove' }
    };
    let advToastTimer = null;
    function unlockAdvancement(id) {
      const adv = ADVANCEMENTS[id];
      if (!adv || session.advancements.has(id)) return;
      session.advancements.add(id);
      if ($('adv-icon')) $('adv-icon').textContent = adv.icon;
      if ($('adv-title')) $('adv-title').textContent = adv.title;
      $('adv-toast')?.classList.remove('hidden');
      if (advToastTimer) clearTimeout(advToastTimer);
      advToastTimer = setTimeout(() => $('adv-toast')?.classList.add('hidden'), 3600);
      SoundFX?.playLevelUp?.();
      session.addChat('Advancement', `Unlocked: ${adv.title}`, '#facc15');
    }

    function drawPaperdoll() {
      const cvs = $('surv-paperdoll');
      if (!cvs) return;
      const ctx = cvs.getContext('2d');
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      const presets = window.NARRA_SKIN_PRESETS || {};
      const customPal = renderer?._customSkinPalette;
      const pal = (settings.skinId === 'custom' && customPal) ? customPal : (presets[settings.skinId] || presets.classic);
      const toCss = (rgb, fb) => rgb ? `rgb(${Math.round(rgb[0] * 255)},${Math.round(rgb[1] * 255)},${Math.round(rgb[2] * 255)})` : fb;
      const skinCss = toCss(pal?.skin, '#e8bc99');
      const hairCss = toCss(pal?.hair, '#452e1e');
      const shirtCss = toCss(pal?.shirt, '#29adb9');
      const pantsCss = toCss(pal?.pants, '#3d47a3');
      const armorCss = (id) => (!id ? null : ((id === 140 || id === 147) ? '#945933' : ((id === 144 || id === 150 || id === 151) ? '#47dbd6' : '#c2c7d1')));

      ctx.fillStyle = skinCss; ctx.fillRect(18, 8, 16, 16);
      ctx.fillStyle = hairCss; ctx.fillRect(18, 8, 16, 5);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(21, 15, 3, 3); ctx.fillRect(28, 15, 3, 3);
      const hCol = armorCss(session.armor?.[0]?.id);
      if (hCol) { ctx.fillStyle = hCol; ctx.fillRect(17, 7, 18, 8); }
      ctx.fillStyle = shirtCss; ctx.fillRect(18, 25, 16, 20);
      ctx.fillStyle = skinCss; ctx.fillRect(11, 25, 6, 18); ctx.fillRect(35, 25, 6, 18);
      const cCol = armorCss(session.armor?.[1]?.id);
      if (cCol) { ctx.fillStyle = cCol; ctx.fillRect(17, 25, 18, 18); }
      ctx.fillStyle = pantsCss; ctx.fillRect(18, 45, 7, 18); ctx.fillRect(27, 45, 7, 18);
      const lCol = armorCss(session.armor?.[2]?.id);
      if (lCol) { ctx.fillStyle = lCol; ctx.fillRect(18, 45, 7, 11); ctx.fillRect(27, 45, 7, 11); }
      const fCol = armorCss(session.armor?.[3]?.id);
      if (fCol) { ctx.fillStyle = fCol; ctx.fillRect(18, 57, 7, 7); ctx.fillRect(27, 57, 7, 7); }
      if (session.offhand?.id === 152) {
        ctx.fillStyle = '#9e6b38'; ctx.fillRect(6, 30, 7, 16);
        ctx.fillStyle = '#d9dfe9'; ctx.fillRect(8, 33, 3, 5);
      }
    }

    let invHoveredBlockId = null;
    let selectedSurvSlot = null;
    const craftGrid = new Array(9).fill(null);
    let craftGridSize = 2;
    let recipeBookOpen = true;
    let furnaceUiUpdater = null;
    let chestUiUpdater = null;
    let mineState = null;
    let touchMining = false;
    let touchSneak = false;
    let touchSprint = false;
    let touchPickerOpen = false;
    let mouseHeld = null;
    let mouseHoldTimer = 0;
    let lastSpaceTap = 0;
    let lastWTap = 0;
    let sprintLatch = false;
    let ctrlHeld = false;
    let handSwing = 0;
    let damageFlashTimer = 0;
    let hitImmunity = 0;
    let activeChestKey = null;
    let activeFurnaceKey = null;
    let activeEnchantOpen = false;
    let activeAnvilOpen = false;
    let activeTradeOpen = false;
    let activeSignKey = null;
    let activeBrewOpen = false;
    let activeSmithingOpen = false;
    let activeBeaconOpen = false;
    let activeStonecutterOpen = false;
    let activeAdvOpen = false;
    let touchSplitMode = false;
    touchEditMode = false;
    let activeServerWin = null;
    let mobSyncClock = 0;
    const tagPool = [];
    const projTmp = { x: 0, y: 0, visible: false };

    const isAnyModalOpen = () =>
      session.paused || session.invOpen || session.chatOpen || session.dead || touchPickerOpen ||
      !$('settings-overlay')?.classList.contains('hidden') ||
      Boolean(activeChestKey || activeFurnaceKey || activeEnchantOpen || activeAnvilOpen || activeTradeOpen || activeSignKey || activeBrewOpen || activeSmithingOpen || activeBeaconOpen || activeStonecutterOpen || activeAdvOpen || activeServerWin);

    if (session.mobs && session.dragonDefeated) session.mobs.dragonDefeated = true;

    const triggerSwing = () => {
      handSwing = 1.0;
    };

    const safePointerLock = () => {
      try {
        Promise.resolve(canvas.requestPointerLock?.()).catch(() => {});
      } catch {}
    };

    const resetMine = () => {
      mineState = null;
      $('mine-bar').classList.add('hidden');
      $('mine-bar-fill').style.width = '0%';
    };

    const clearInputs = () => {
      keys.forward = keys.back = keys.left = keys.right = false;
      keys.analogX = 0;
      keys.analogY = 0;
      keys.jump = false;
      touchSneak = false;
      touchSprint = false;
      keys.sneak = false;
      keys.sprint = false;
      $('btn-sneak')?.classList.remove('active');
      $('btn-sneak-right')?.classList.remove('active');
      $('btn-sprint')?.classList.remove('active');
      $('joy-base')?.classList.remove('sprinting');
      $('joy-sprint-tag')?.classList.add('hidden');
      $('dpad-up')?.classList.remove('pressed');
      $('dpad-down')?.classList.remove('pressed');
      $('dpad-left')?.classList.remove('pressed');
      $('dpad-right')?.classList.remove('pressed');
      sprintLatch = false;
      ctrlHeld = false;
      mouseHeld = null;
      mouseHoldTimer = 0;
      touchMining = false;
      resetMine();
      $('tab-players').classList.add('hidden');
    };

    const syncHudVisibility = () => {
      const hidden = session.hideHud || touchEditMode;
      const modalOpen = isAnyModalOpen();
      $('hud-top').classList.toggle('hidden', hidden);
      $('boss-bar')?.classList.toggle('hidden', hidden);
      $('effects-hud')?.classList.toggle('hidden', hidden);
      $('top-right-btns').classList.toggle('hidden', hidden);
      $('hotbar-wrap').classList.toggle('hidden', hidden);
      $('chat-area').classList.toggle('hidden', hidden && !session.chatOpen);
      $('crosshair').classList.toggle('hidden', hidden || modalOpen);
      $('held-item-view').classList.add('hidden');
    };

    const applyTouchAppearance = () => {
      const tc = $('touch-controls');
      if (!tc) return;
      const scaleMap = { sm: 0.85, md: 1.0, lg: 1.18 };
      const sc = scaleMap[settings.btnSize] || 1.0;
      const op = Math.max(0.4, Math.min(1.0, (Number(settings.btnOpacity) || 85) / 100));
      tc.style.setProperty('--touch-scale', String(sc));
      tc.style.setProperty('--touch-opacity', String(op));
      const offs = settings.touchOffsets || {};
      const dp = offs.dpad || [0, 0];
      const jy = offs.joy || [0, 0];
      const ac = offs.actions || [0, 0];
      tc.style.setProperty('--dpad-dx', `${dp[0] | 0}px`);
      tc.style.setProperty('--dpad-dy', `${dp[1] | 0}px`);
      tc.style.setProperty('--joy-dx', `${jy[0] | 0}px`);
      tc.style.setProperty('--joy-dy', `${jy[1] | 0}px`);
      tc.style.setProperty('--actions-dx', `${ac[0] | 0}px`);
      tc.style.setProperty('--actions-dy', `${ac[1] | 0}px`);
      tc.classList.remove('touch-preset-default', 'touch-preset-compact', 'touch-preset-wide', 'touch-preset-high');
      tc.classList.add(`touch-preset-${settings.touchPreset || 'default'}`);
      $('touch-row-bottom')?.classList.toggle('swapped', Boolean(settings.swapJumpSneak));
    };

    const syncTouchVisibility = () => {
      const active = isTouchActive();
      const modalOpen = isAnyModalOpen();
      const style = settings.touchStyle || 'joy_crosshair';
      const isDpad = style === 'dpad_tap';
      const isCrosshair = style === 'joy_crosshair';
      $('touch-controls').classList.toggle('hidden', !active || modalOpen);
      $('mc-dpad')?.classList.toggle('hidden', !isDpad);
      $('joy-zone')?.classList.toggle('hidden', isDpad);
      $('btn-sneak-right')?.classList.toggle('hidden', isDpad);
      $('btn-break')?.classList.toggle('hidden', !isCrosshair && settings.touchVis !== 'on');
      $('btn-down').classList.toggle('hidden', !session.player.flying);
      $('btn-fly').classList.toggle('hidden', session.gameMode === 'survival' && !session.allowServerFly);
      $('btn-drop').classList.toggle('hidden', session.gameMode !== 'survival' && session.mode !== 'java-bridge');
      $('btn-sneak')?.classList.toggle('active', touchSneak);
      $('btn-sneak-right')?.classList.toggle('active', touchSneak);
      $('btn-sprint')?.classList.toggle('active', touchSprint);
      applyTouchAppearance();
    };

    function getHeldItemId() {
      if (session.gameMode === 'survival') {
        return session.inventory[session.player.selectedSlot]?.id || 0;
      }
      return session.hotbar[session.player.selectedSlot] || 0;
    }

    function getTotalArmor() {
      let pts = 0;
      for (let i = 0; i < 4; i++) {
        const a = session.armor?.[i];
        if (a) {
          const def = getItemDef(a.id);
          pts += (def?.defense || def?.armor || 0) + ((a.ench?.protection || 0) * 2);
        }
      }
      return pts;
    }

    function addXp(amount) {
      if (session.gameMode !== 'survival' || amount <= 0) return;
      // Mending repair check on active tool or armor
      const healSlot = (sl) => {
        if (!sl || !sl.ench?.mending || typeof sl.dur !== 'number') return false;
        const maxD = getItemDef(sl.id)?.maxDurability;
        if (!maxD || sl.dur >= maxD) return false;
        sl.dur = Math.min(maxD, sl.dur + amount * 2);
        return true;
      };
      if (!healSlot(session.inventory[session.player.selectedSlot])) {
        for (let i = 0; i < 4; i++) {
          if (healSlot(session.armor?.[i])) break;
        }
      }
      session.xp += amount;
      let leveled = false;
      while (session.xp >= 10 + session.xpLevel * 5) {
        session.xp -= 10 + session.xpLevel * 5;
        session.xpLevel += 1;
        leveled = true;
      }
      if (leveled) {
        SoundFX?.playLevelUp?.();
        session.addChat('XP', `Reached Level ${session.xpLevel}!`, '#a3e635');
      } else {
        SoundFX?.playPickup();
      }
      renderStatusBars();
    }

    function damageHeldTool(amount = 1) {
      if (session.gameMode !== 'survival') return;
      const slotIdx = session.player.selectedSlot;
      const slot = session.inventory[slotIdx];
      if (!slot) return;
      const def = getItemDef(slot.id);
      if (!def?.maxDurability) return;
      const unb = slot.ench?.unbreaking || 0;
      if (unb > 0 && Math.random() < unb / (unb + 1)) return;
      if (typeof slot.dur !== 'number') slot.dur = def.maxDurability;
      slot.dur -= amount;
      if (slot.dur <= 0) {
        session.inventory[slotIdx] = null;
        SoundFX?.playBreak('stone');
        session.addChat('Survival', `${def.name} broke!`, '#fca5a5');
      }
      refreshHotbarUi();
    }

    function renderStatusBars() {
      const hBar = $('health-bar');
      const fBar = $('hunger-bar');
      const aBar = $('air-bar');
      const armBar = $('armor-bar');
      const xpWrap = $('xp-wrap');
      const offHud = $('offhand-hud');
      const offImg = $('offhand-hud-img');
      const isSurv = session.gameMode === 'survival';
      if (offHud && offImg) {
        const hasOff = Boolean(isSurv && session.offhand);
        offHud.classList.toggle('hidden', !hasOff);
        offHud.classList.toggle('blocking', Boolean(hasOff && session.blocking));
        if (hasOff) offImg.src = renderer.getHotbarIcons()[session.offhand.id] || '';
      }
      hBar.classList.toggle('hidden', !isSurv);
      fBar.classList.toggle('hidden', !isSurv);
      xpWrap?.classList.toggle('hidden', !isSurv);
      const armorPts = isSurv ? getTotalArmor() : 0;
      armBar?.classList.toggle('hidden', !isSurv || armorPts <= 0);
      const showAir = isSurv && (session.air < 20 || session.player.headInWater);
      aBar.classList.toggle('hidden', !showAir);
      if (!isSurv) return;

      if (armBar && armorPts > 0) {
        armBar.innerHTML = '';
        const shields = Math.min(10, Math.ceil(armorPts / 2));
        for (let i = 0; i < shields; i++) {
          const sh = document.createElement('span');
          sh.className = 'heart';
          sh.style.background = '#94a3b8';
          sh.style.borderColor = '#cbd5e1';
          armBar.appendChild(sh);
        }
      }

      if (xpWrap) {
        const need = 10 + (session.xpLevel || 0) * 5;
        $('xp-level').textContent = String(session.xpLevel || 0);
        $('xp-bar-fill').style.width = `${Math.min(100, Math.round(((session.xp || 0) / need) * 100))}%`;
      }

      hBar.innerHTML = '';
      for (let i = 0; i < 10; i++) {
        const h = document.createElement('span');
        const hp = session.health - i * 2;
        h.className = 'heart' + (hp >= 2 ? '' : (hp >= 1 ? ' half' : ' empty'));
        hBar.appendChild(h);
      }
      fBar.innerHTML = '';
      for (let i = 0; i < 10; i++) {
        const d = document.createElement('span');
        const fp = session.hunger - i * 2;
        d.className = 'drum' + (fp >= 2 ? '' : (fp >= 1 ? ' half' : ' empty'));
        fBar.appendChild(d);
      }
      if (showAir) {
        aBar.innerHTML = '';
        for (let i = 0; i < 10; i++) {
          const b = document.createElement('span');
          const ap = session.air - i * 2;
          b.className = 'bubble' + (ap >= 1 ? '' : ' empty');
          aBar.appendChild(b);
        }
      }
    }

    const renderHealthBar = renderStatusBars;

    function hurtPlayer(amount, reason = 'You died.') {
      if (session.dead || session.gameMode !== 'survival' || amount <= 0) return;
      if (hitImmunity > 0) return;
      hitImmunity = 0.45;
      let dmgLeft = amount;
      if (session.blocking && session.offhand?.id === 152 && session.shieldCooldown <= 0) {
        dmgLeft = amount <= 4 ? 0 : Math.max(1, Math.floor(amount * 0.25));
        if (amount >= 6) session.shieldCooldown = 0.6;
        const sDef = getItemDef(152);
        if (typeof session.offhand.dur !== 'number') session.offhand.dur = sDef?.maxDurability || 336;
        session.offhand.dur -= 1;
        SoundFX?.playDoor?.();
        if (session.offhand.dur <= 0) {
          session.offhand = null;
          session.blocking = false;
          session.addChat('Survival', 'Your Shield broke!', '#fca5a5');
        }
        if (dmgLeft === 0) {
          renderStatusBars();
          return;
        }
      }
      const armorPts = getTotalArmor();
      const reduced = Math.max(1, Math.round(dmgLeft * (1 - Math.min(0.68, armorPts * 0.032))));
      if (armorPts > 0) {
        for (let i = 0; i < 4; i++) {
          const a = session.armor[i];
          if (!a) continue;
          const def = getItemDef(a.id);
          if (def?.maxDurability) {
            if (typeof a.dur !== 'number') a.dur = def.maxDurability;
            a.dur -= 1;
            if (a.dur <= 0) session.armor[i] = null;
          }
        }
      }
      damageFlashTimer = 0.28;
      session.player.hurtTilt = (Math.random() < 0.5 ? 1 : -1) * 0.16;
      $('damage-flash').classList.remove('hidden');
      session.health = Math.max(0, session.health - reduced);
      SoundFX?.playHurt();
      renderStatusBars();
      if (session.health <= 0) {
        session.dead = true;
        clearInputs();
        closeAuxiliaryWindows();
        $('death-msg').textContent = reason;
        $('death-overlay').classList.remove('hidden');
        syncHudVisibility();
        syncTouchVisibility();
        if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      }
    }

    const _handState = {
      heldId: 0, offhandId: 0, swing: 0, walkBob: 0, moveSpeed: 0,
      blocking: false, inBoat: false, inMinecart: false, ridingHorse: false,
      nightVision: false, bobber: null, primedTnt: null,
      cameraMode: 0, skinId: 'classic', armorIds: null, bowCharge: 0, shieldCooldown: 0,
      signs: null, onLightning: null, gliding: false
    };

    function updateHeldItemVisual(dt) {
      if (handSwing > 0) handSwing = Math.max(0, handSwing - dt * 5.2);
      if (session.shieldCooldown > 0) session.shieldCooldown = Math.max(0, session.shieldCooldown - dt);
      _handState.heldId = getHeldItemId();
      _handState.offhandId = session.gameMode === 'survival' ? (session.offhand?.id || 0) : 0;
      _handState.swing = handSwing;
      _handState.walkBob = session.player.walkBobPhase || 0;
      _handState.moveSpeed = session.player.moveSpeedNow || 0;
      _handState.blocking = Boolean(session.blocking);
      _handState.inBoat = Boolean(session.player.inBoat);
      _handState.inMinecart = Boolean(session.player.inMinecart);
      _handState.ridingHorse = Boolean(session.player.ridingHorse);
      _handState.nightVision = Boolean((session.effects?.night_vision || 0) > 0);
      _handState.bobber = session.fishing;
      _handState.primedTnt = session.primedTnt;
      _handState.cameraMode = session.cameraMode | 0;
      _handState.skinId = settings.skinId || 'classic';
      _handState.signs = session.signs;
      _handState.onLightning = () => SoundFX?.playThunder?.();
      _handState.gliding = Boolean(session.player.gliding);
      const arr = session._armorIdsTmp;
      for (let i = 0; i < 4; i++) arr[i] = session.gameMode === 'survival' ? (session.armor?.[i]?.id || 0) : 0;
      _handState.armorIds = arr;
      _handState.bowCharge = session.bowCharge || 0;
      _handState.shieldCooldown = session.shieldCooldown || 0;
    }

    function spawnParticles(wx, wy, wz, colorHex = '#888a8f') {
      const r = (parseInt(colorHex.slice(1, 3), 16) / 255) || 0.55;
      const g = (parseInt(colorHex.slice(3, 5), 16) / 255) || 0.55;
      const b = (parseInt(colorHex.slice(5, 7), 16) / 255) || 0.55;
      for (let i = 0; i < 6; i++) {
        if (session.particles.length >= 48) session.particles.shift();
        session.particles.push({
          x: wx + 0.25 + Math.random() * 0.5,
          y: wy + 0.25 + Math.random() * 0.5,
          z: wz + 0.25 + Math.random() * 0.5,
          vx: (Math.random() - 0.5) * 3.2,
          vy: 1.4 + Math.random() * 2.4,
          vz: (Math.random() - 0.5) * 3.2,
          r, g, b,
          life: 0.45 + Math.random() * 0.2
        });
      }
    }

    function spawnDrop(itemId, count, x, y, z, vx = 0, vy = 2.6, vz = 0, pickupDelay = 0.25) {
      if (!itemId || count <= 0 || !getItemDef(itemId)) return;
      const maxStack = getItemDef(itemId)?.maxStack || 64;
      if (maxStack > 1) {
        for (let i = 0; i < session.drops.length; i++) {
          const d = session.drops[i];
          if (d.itemId === itemId && d.count + count <= maxStack) {
            const dx = d.x - x, dy = d.y - y, dz = d.z - z;
            if (dx * dx + dy * dy + dz * dz < 1.6) {
              d.count += count;
              return;
            }
          }
        }
      }
      if (session.drops.length >= 64) session.drops.shift();
      session.drops.push({
        itemId, count,
        x, y, z,
        vx: vx || (Math.random() - 0.5) * 1.8,
        vy,
        vz: vz || (Math.random() - 0.5) * 1.8,
        age: Math.random() * 2,
        pickupDelay
      });
    }

    function updateDropsAndParticles(dt) {
      for (let i = session.particles.length - 1; i >= 0; i--) {
        const pt = session.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          session.particles.splice(i, 1);
          continue;
        }
        pt.vy -= 14 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
      }

      const px = session.player.x;
      const py = session.player.y + 0.65;
      const pz = session.player.z;

      for (let i = session.drops.length - 1; i >= 0; i--) {
        const d = session.drops[i];
        d.age += dt;
        if (d.age > 180) {
          session.drops.splice(i, 1);
          continue;
        }
        if (d.pickupDelay > 0) d.pickupDelay -= dt;

        // Simple gravity & voxel resting
        d.vy = Math.max(-18, d.vy - 18 * dt);
        d.vx *= Math.max(0, 1 - 4 * dt);
        d.vz *= Math.max(0, 1 - 4 * dt);

        const nx = d.x + d.vx * dt;
        if (!BLOCKS[session.world.getBlock(Math.floor(nx), Math.floor(d.y + 0.1), Math.floor(d.z))]?.solid) {
          d.x = nx;
        } else d.vx = 0;

        const nz = d.z + d.vz * dt;
        if (!BLOCKS[session.world.getBlock(Math.floor(d.x), Math.floor(d.y + 0.1), Math.floor(nz))]?.solid) {
          d.z = nz;
        } else d.vz = 0;

        const ny = d.y + d.vy * dt;
        const belowB = BLOCKS[session.world.getBlock(Math.floor(d.x), Math.floor(ny), Math.floor(d.z))];
        if (belowB && belowB.solid) {
          d.y = Math.floor(ny) + (belowB.shape === 'slab' ? 0.5 : 1.0);
          d.vy = 0;
        } else {
          d.y = ny;
        }

        // Magnet pickup in Survival
        if (d.pickupDelay <= 0 && session.gameMode === 'survival') {
          const dx = px - d.x;
          const dy = py - d.y;
          const dz = pz - d.z;
          const dist2 = dx * dx + dy * dy + dz * dz;
          if (dist2 < 3.6) {
            const dist = Math.sqrt(dist2) || 0.1;
            if (dist < 0.85) {
              if (addToInventory(d.itemId, d.count)) {
                SoundFX?.playPickup();
                session.drops.splice(i, 1);
              }
            } else {
              d.x += (dx / dist) * 7.5 * dt;
              d.y += (dy / dist) * 7.5 * dt;
              d.z += (dz / dist) * 7.5 * dt;
            }
          }
        }
      }
    }

    function updateNametags() {
      const layer = $('nametag-layer');
      if (session.hideHud || isAnyModalOpen()) {
        layer.classList.add('hidden');
        return;
      }
      layer.classList.remove('hidden');
      const cssW = window.innerWidth;
      const cssH = window.innerHeight;
      let used = 0;

      const placeTag = (name, wx, wy, wz, color) => {
        const dx = wx - session.player.x;
        const dy = (wy - 0.35) - (session.player.y + session.player.eyeHeight);
        const dz = wz - session.player.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 676) return; // > 26 blocks
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 1.2) {
          const los = session.world.raycast(
            session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
            dx / dist, dy / dist, dz / dist, Math.max(0.5, dist - 0.6)
          );
          if (los.hit) return;
        }
        renderer.projectToScreen(wx, wy, wz, cssW, cssH, projTmp);
        if (!projTmp.visible) return;
        let el = tagPool[used];
        if (!el) {
          el = document.createElement('div');
          el.className = 'nametag';
          tagPool.push(el);
          layer.appendChild(el);
        }
        el.textContent = name;
        el.style.color = color || '#f8fafc';
        el.style.left = `${projTmp.x.toFixed(1)}px`;
        el.style.top = `${projTmp.y.toFixed(1)}px`;
        el.classList.remove('hidden');
        used++;
      };

      for (const rp of session.remotePlayers.values()) {
        if (rp.kind === 'item') continue;
        placeTag(rp.username || rp.name || 'Player', rp.x, rp.y + 2.05, rp.z, rp.color || '#bae6fd');
      }
      if (session.mobs) {
        for (let i = 0; i < session.mobs.list.length; i++) {
          const m = session.mobs.list[i];
          const label = m.tamed ? `${m.name}${m.sitting ? ' [Sit]' : ''}` : `${m.name} (${Math.max(1, Math.ceil(m.hp))})`;
          const col = m.tamed ? '#fde047' : (m.hostile ? '#fca5a5' : '#bbf7d0');
          placeTag(label, m.x, m.y + m.h + 0.35, m.z, col);
        }
      }
      for (let i = used; i < tagPool.length; i++) {
        tagPool[i].classList.add('hidden');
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

    function humanizeMcName(name) {
      return String(name || '')
        .replace(/^minecraft:/, '')
        .split('_')
        .filter(Boolean)
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(' ');
    }

    function appendDurBar(btn, slot, def) {
      if (!slot || typeof slot.dur !== 'number' || !def?.maxDurability) return;
      const pct = Math.max(0, Math.min(100, Math.round((slot.dur / def.maxDurability) * 100)));
      if (pct >= 100) return;
      const wrap = document.createElement('span');
      wrap.className = 'dur';
      const fill = document.createElement('i');
      fill.style.width = `${pct}%`;
      fill.style.background = pct > 50 ? '#22c55e' : (pct > 20 ? '#eab308' : '#ef4444');
      wrap.appendChild(fill);
      btn.appendChild(wrap);
    }

    function updateHotbarDom(slot) {
      session.player.selectedSlot = slot;
      const slots = $('hotbar').children;
      for (let i = 0; i < slots.length; i++) {
        slots[i].classList.toggle('active', i === slot);
      }
      const invSlot = session.gameMode === 'survival' ? session.inventory[slot] : null;
      const heldId = getHeldItemId();
      const def = getItemDef(heldId);
      const cleanName = (invSlot?.mcName && (!def || def.id === 3 || def.id === 101))
        ? humanizeMcName(invSlot.mcName)
        : (def ? def.name : (invSlot?.mcName ? humanizeMcName(invSlot.mcName) : null));
      $('hotbar-label').textContent = cleanName || (session.gameMode === 'survival' ? 'Hand' : 'Block');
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
      if (itemId === 4 || itemId === 46 || itemId === 87) unlockAdvancement('getting_wood');
      else if (itemId === 36) unlockAdvancement('bench');
      else if (itemId === 3) unlockAdvancement('stone_age');
      else if (itemId === 103) unlockAdvancement('iron_age');
      else if (itemId === 104) unlockAdvancement('diamonds');
      else if (itemId === 176) unlockAdvancement('into_fire');
      else if (itemId >= 180 && itemId <= 184) unlockAdvancement('local_brewery');
      else if (itemId === 114 || itemId === 115 || itemId === 116 || itemId === 117) unlockAdvancement('time_to_mine');
      else if (itemId === 301 || (itemId >= 302 && itemId <= 309)) unlockAdvancement('netherite');
      else if (itemId === 310) unlockAdvancement('elytra');
      else if (itemId >= 320 && itemId <= 322) unlockAdvancement('jukebox');
      else if (itemId === 218 || itemId === 219) unlockAdvancement('cherry');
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

    function quickMoveSurvivalSlot(idx) {
      const s = session.inventory[idx];
      if (!s) return;
      const def = getItemDef(s.id);
      if (def?.armorSlot) {
        if (def.armorSlot === 'offhand') {
          const prev = session.offhand;
          session.offhand = s;
          session.inventory[idx] = prev || null;
        } else {
          const slotMap = { head: 0, chest: 1, legs: 2, feet: 3 };
          const aIdx = slotMap[def.armorSlot] ?? 1;
          const prev = session.armor[aIdx];
          session.armor[aIdx] = s;
          session.inventory[idx] = prev || null;
        }
        renderStatusBars();
        refreshHotbarUi();
        renderSurvivalInventory();
        return;
      }
      const start = idx < 9 ? 9 : 0;
      const end = idx < 9 ? 36 : 9;
      const maxStack = def?.maxStack || 64;
      for (let j = start; j < end && s.count > 0; j++) {
        const target = session.inventory[j];
        if (target && target.id === s.id && target.count < maxStack) {
          const mv = Math.min(s.count, maxStack - target.count);
          target.count += mv;
          s.count -= mv;
          if (s.count <= 0) session.inventory[idx] = null;
        }
      }
      if (session.inventory[idx]) {
        for (let j = start; j < end; j++) {
          if (!session.inventory[j]) {
            session.inventory[j] = session.inventory[idx];
            session.inventory[idx] = null;
            break;
          }
        }
      }
      selectedSurvSlot = null;
      refreshHotbarUi();
      renderSurvivalInventory();
    }

    function splitHalfSurvivalSlot(idx) {
      const s = session.inventory[idx];
      if (!s || s.count < 2) return;
      const half = Math.ceil(s.count / 2);
      const empty = session.inventory.findIndex((x) => !x);
      if (empty < 0) return;
      s.count -= half;
      session.inventory[empty] = { id: s.id, count: half };
      selectedSurvSlot = null;
      refreshHotbarUi();
      renderSurvivalInventory();
    }

    function handleArmorSlotClick(aIdx) {
      const slotNames = ['head', 'chest', 'legs', 'feet'];
      const wantSlot = slotNames[aIdx] || 'head';
      if (selectedSurvSlot !== null) {
        const inv = session.inventory[selectedSurvSlot];
        const def = inv ? getItemDef(inv.id) : null;
        if (!inv) {
          if (session.armor[aIdx]) {
            session.inventory[selectedSurvSlot] = session.armor[aIdx];
            session.armor[aIdx] = null;
          }
        } else if (def?.armorSlot === wantSlot) {
          const prev = session.armor[aIdx];
          session.armor[aIdx] = inv;
          session.inventory[selectedSurvSlot] = prev || null;
        }
        selectedSurvSlot = null;
      } else if (session.armor[aIdx]) {
        const empty = session.inventory.findIndex((x) => !x);
        if (empty >= 0) {
          session.inventory[empty] = session.armor[aIdx];
          session.armor[aIdx] = null;
        }
      }
      renderStatusBars();
      refreshHotbarUi();
      renderSurvivalInventory();
    }

    function handleOffhandSlotClick() {
      if (selectedSurvSlot !== null) {
        const inv = session.inventory[selectedSurvSlot];
        const def = inv ? getItemDef(inv.id) : null;
        if (!inv) {
          if (session.offhand) {
            session.inventory[selectedSurvSlot] = session.offhand;
            session.offhand = null;
          }
        } else if (def?.shield || def?.armorSlot === 'offhand') {
          const prev = session.offhand;
          session.offhand = inv;
          session.inventory[selectedSurvSlot] = prev || null;
        }
        selectedSurvSlot = null;
      } else if (session.offhand) {
        const empty = session.inventory.findIndex((x) => !x);
        if (empty >= 0) {
          session.inventory[empty] = session.offhand;
          session.offhand = null;
        }
      }
      renderStatusBars();
      refreshHotbarUi();
      renderSurvivalInventory();
    }

    function returnCraftGridToInv() {
      for (let i = 0; i < 9; i++) {
        const s = craftGrid[i];
        if (s && s.count > 0) {
          addToInventory(s.id, s.count);
          craftGrid[i] = null;
        }
      }
    }

    function handleCraftCellClick(cellIdx, placeOne = false) {
      const cur = craftGrid[cellIdx];
      if (selectedSurvSlot !== null) {
        const src = session.inventory[selectedSurvSlot];
        if (!src) {
          if (cur) {
            session.inventory[selectedSurvSlot] = cur;
            craftGrid[cellIdx] = null;
          }
          selectedSurvSlot = null;
        } else {
          const qty = placeOne ? 1 : src.count;
          if (!cur) {
            craftGrid[cellIdx] = { id: src.id, count: qty };
            src.count -= qty;
            if (src.count <= 0) session.inventory[selectedSurvSlot] = null;
          } else if (cur.id === src.id && cur.count < (getItemDef(cur.id)?.maxStack || 64)) {
            const mv = Math.min(qty, (getItemDef(cur.id)?.maxStack || 64) - cur.count);
            cur.count += mv;
            src.count -= mv;
            if (src.count <= 0) session.inventory[selectedSurvSlot] = null;
          }
          if (!session.inventory[selectedSurvSlot] || !placeOne) selectedSurvSlot = null;
        }
      } else if (cur) {
        if (addToInventory(cur.id, cur.count)) craftGrid[cellIdx] = null;
      }
      refreshHotbarUi();
      renderSurvivalInventory();
    }

    function takeCraftOutput(craftAll = false) {
      const match = matchCraftingGrid(craftGrid, craftGridSize);
      if (!match) return;
      const limit = craftAll ? 64 : 1;
      let craftedAny = false;
      for (let k = 0; k < limit; k++) {
        const curMatch = matchCraftingGrid(craftGrid, craftGridSize);
        if (!curMatch || curMatch.out !== match.out) break;
        if (!addToInventory(curMatch.out, curMatch.count)) break;
        const limitCells = craftGridSize * craftGridSize;
        for (let i = 0; i < limitCells; i++) {
          if (craftGrid[i]) {
            craftGrid[i].count--;
            if (craftGrid[i].count <= 0) craftGrid[i] = null;
          }
        }
        craftedAny = true;
      }
      if (craftedAny) {
        SoundFX?.playCraft();
        renderSurvivalInventory();
      }
    }

    function renderSurvivalInventory() {
      const icons = renderer.getHotbarIcons();
      drawPaperdoll();
      const armTotal = $('surv-armor-total');
      if (armTotal) armTotal.textContent = String(getTotalArmor());

      const armGrid = $('surv-armor-grid');
      if (armGrid) {
        armGrid.innerHTML = '';
        const labels = ['Head Armor Slot', 'Chest Armor Slot', 'Leg Armor Slot', 'Boots Armor Slot'];
        for (let aIdx = 0; aIdx < 4; aIdx++) {
          const s = session.armor[aIdx];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'surv-slot';
          btn.title = labels[aIdx];
          if (s) {
            const def = getItemDef(s.id);
            const img = document.createElement('img');
            img.src = icons[s.id] || '';
            img.alt = def?.name || 'Armor';
            btn.appendChild(img);
            appendDurBar(btn, s, def);
            const pts = def?.defense || def?.armor || 0;
            btn.onmouseenter = () => { $('inv-hover-name').textContent = `${def?.name || 'Armor'} (+${pts} Armor)`; };
          } else {
            btn.onmouseenter = () => { $('inv-hover-name').textContent = labels[aIdx]; };
          }
          btn.onclick = () => handleArmorSlotClick(aIdx);
          armGrid.appendChild(btn);
        }
      }

      const offSlotBtn = $('surv-offhand-slot');
      if (offSlotBtn) {
        offSlotBtn.innerHTML = '';
        const s = session.offhand;
        if (s) {
          const def = getItemDef(s.id);
          const img = document.createElement('img');
          img.src = icons[s.id] || '';
          img.alt = def?.name || 'Offhand';
          offSlotBtn.appendChild(img);
          appendDurBar(offSlotBtn, s, def);
          offSlotBtn.onmouseenter = () => { $('inv-hover-name').textContent = `${def?.name || 'Shield'} (Sneak / Right-Click to Block)`; };
        } else {
          offSlotBtn.onmouseenter = () => { $('inv-hover-name').textContent = 'Offhand Slot (Shield)'; };
        }
        offSlotBtn.onclick = () => handleOffhandSlotClick();
      }

      // Crafting Grid (2x2 or 3x3)
      const cg = $('craft-grid');
      if (cg) {
        cg.classList.toggle('grid-3x3', craftGridSize === 3);
        if ($('craft-grid-label')) $('craft-grid-label').textContent = craftGridSize === 3 ? 'Crafting Table (3×3)' : 'Crafting (2×2)';
        cg.innerHTML = '';
        const totalCells = craftGridSize * craftGridSize;
        for (let ci = 0; ci < totalCells; ci++) {
          const s = craftGrid[ci];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'surv-slot';
          if (s) {
            const def = getItemDef(s.id);
            const img = document.createElement('img');
            img.src = icons[s.id] || '';
            btn.appendChild(img);
            if (s.count > 1) {
              const q = document.createElement('span');
              q.className = 'qty';
              q.textContent = String(s.count);
              btn.appendChild(q);
            }
            btn.onmouseenter = () => { $('inv-hover-name').textContent = `${def?.name || 'Item'} (x${s.count})`; };
          }
          btn.onclick = (ev) => handleCraftCellClick(ci, Boolean(ev?.shiftKey));
          btn.oncontextmenu = (ev) => { ev.preventDefault(); handleCraftCellClick(ci, true); };
          cg.appendChild(btn);
        }
      }

      const outBtn = $('craft-result-btn');
      if (outBtn) {
        outBtn.innerHTML = '';
        const match = matchCraftingGrid(craftGrid, craftGridSize);
        if (match) {
          const outDef = getItemDef(match.out);
          const img = document.createElement('img');
          img.src = icons[match.out] || '';
          outBtn.appendChild(img);
          if (match.count > 1) {
            const q = document.createElement('span');
            q.className = 'qty';
            q.textContent = String(match.count);
            outBtn.appendChild(q);
          }
          outBtn.onmouseenter = () => { $('inv-hover-name').textContent = `Craft ${match.count}× ${outDef?.name || 'Item'}`; };
          outBtn.onclick = (ev) => takeCraftOutput(Boolean(ev?.shiftKey));
        } else {
          outBtn.onclick = null;
        }
      }

      $('recipe-book-panel')?.classList.toggle('hidden', !recipeBookOpen);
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
            appendDurBar(btn, s, def);
            btn.onmouseenter = () => {
              const nm = (s.mcName && (!def || def.id === 3 || def.id === 101)) ? humanizeMcName(s.mcName) : (def?.name || 'Item');
              $('inv-hover-name').textContent = `${nm} (x${s.count})`;
            };
          } else {
            btn.onmouseenter = () => {
              $('inv-hover-name').textContent = 'Empty slot';
            };
          }
          btn.onclick = (ev) => {
            if (touchSplitMode && !ev?.shiftKey && session.inventory[i] && session.inventory[i].count >= 2) {
              splitHalfSurvivalSlot(i);
              touchSplitMode = false;
              const sb = $('touch-split-btn');
              if (sb) { sb.classList.remove('active'); sb.textContent = '✂ Split: OFF'; }
              return;
            }
            handleSurvivalSlotClick(i, ev);
          };
          btn.oncontextmenu = (ev) => {
            ev.preventDefault();
            splitHalfSurvivalSlot(i);
          };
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

    function closeAuxiliaryWindows(relock = false) {
      activeChestKey = null;
      activeFurnaceKey = null;
      activeEnchantOpen = false;
      activeAnvilOpen = false;
      activeTradeOpen = false;
      activeSignKey = null;
      activeBrewOpen = false;
      activeSmithingOpen = false;
      activeBeaconOpen = false;
      activeStonecutterOpen = false;
      activeAdvOpen = false;
      furnaceUiUpdater = null;
      chestUiUpdater = null;
      if (activeServerWin) {
        if (session.javaWs && session.javaWs.readyState === 1) {
          session.javaWs.send(JSON.stringify({ type: 'window_close', windowId: activeServerWin.windowId }));
        }
        activeServerWin = null;
      }
      $('chest-overlay').classList.add('hidden');
      $('furnace-overlay').classList.add('hidden');
      $('enchant-overlay')?.classList.add('hidden');
      $('anvil-overlay')?.classList.add('hidden');
      $('trade-overlay')?.classList.add('hidden');
      $('sign-overlay')?.classList.add('hidden');
      $('brewing-overlay')?.classList.add('hidden');
      $('smithing-overlay')?.classList.add('hidden');
      $('beacon-overlay')?.classList.add('hidden');
      $('stonecutter-overlay')?.classList.add('hidden');
      $('adv-modal')?.classList.add('hidden');
      $('server-window-overlay').classList.add('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (relock && !isAnyModalOpen() && !isTouchActive()) {
        safePointerLock();
      }
    }

    function openChest(key, titleOverride = 'Chest', customArr = null) {
      if (!customArr && !session.containers[key]) {
        const arr = new Array(27).fill(null);
        if (session.dimension === 'end' && key === '55,63,56') {
          arr[0] = { id: 310, count: 1 }; // End City Elytra
          arr[1] = { id: 311, count: 16 };
          arr[2] = { id: 312, count: 4 };
          arr[3] = { id: 104, count: 4 };
        } else if (session.pendingEdits[key] === undefined) {
          const pts = key.split(',');
          let h = ((pts[0] | 0) * 73856093) ^ ((pts[1] | 0) * 19349663) ^ ((pts[2] | 0) * 83492791) ^ (session.world.seed | 0);
          h = Math.abs(h);
          const pool = [
            { id: 127, count: 2 + (h % 4) },
            { id: 103, count: 2 + ((h >> 3) % 4) },
            { id: 161, count: 1 + ((h >> 5) % 3) },
            { id: 36, count: 4 + ((h >> 7) % 6) },
            { id: 121, count: 1 + ((h >> 9) % 3) },
            { id: 135, count: 4 + ((h >> 11) % 8) },
            { id: (h % 5 === 0) ? 104 : 153, count: 1 }
          ];
          const slotsUsed = 3 + (h % 3);
          for (let i = 0; i < slotsUsed; i++) {
            arr[(i * 5 + (h >> i)) % 27] = { ...pool[(i + h) % pool.length] };
          }
        }
        session.containers[key] = arr;
      }
      const chestArr = customArr || session.containers[key];
      if ($('chest-title')) $('chest-title').textContent = titleOverride;
      activeChestKey = key;
      clearInputs();
      $('chest-overlay').classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();

      const renderChestUi = () => {
        const icons = renderer.getHotbarIcons();
        const drawSlots = (el, arr, onSlotClick) => {
          el.innerHTML = '';
          for (let i = 0; i < arr.length; i++) {
            const s = arr[i];
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'surv-slot';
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
              appendDurBar(btn, s, def);
              btn.onmouseenter = () => { $('chest-hover').textContent = `${def?.name || 'Item'} (x${s.count})`; };
            }
            btn.onclick = () => onSlotClick(i);
            btn.oncontextmenu = (ev) => {
              ev.preventDefault();
              const sItem = arr[i];
              if (!sItem || sItem.count < 2) return;
              const emptyIdx = arr.findIndex((x) => !x);
              if (emptyIdx < 0) return;
              const half = Math.ceil(sItem.count / 2);
              sItem.count -= half;
              arr[emptyIdx] = { id: sItem.id, count: half };
              renderChestUi();
            };
            el.appendChild(btn);
          }
        };

        drawSlots($('chest-grid'), chestArr, (i) => {
          const item = chestArr[i];
          if (!item) return;
          if (addToInventory(item.id, item.count)) {
            chestArr[i] = null;
            SoundFX?.playPickup();
            if (session.p2pHost) session.p2pHost.sendContainerSet('chest', key, chestArr);
            else if (session.p2pClient) session.p2pClient.sendContainerSet('chest', key, chestArr);
            renderChestUi();
          }
        });
        drawSlots($('chest-inv-grid'), session.inventory, (i) => {
          const item = session.inventory[i];
          if (!item) return;
          for (let j = 0; j < 27; j++) {
            const cur = chestArr[j];
            if (cur && cur.id === item.id && cur.count + item.count <= (getItemDef(item.id)?.maxStack || 64)) {
              cur.count += item.count;
              session.inventory[i] = null;
              refreshHotbarUi();
              if (session.p2pHost) session.p2pHost.sendContainerSet('chest', key, chestArr);
              else if (session.p2pClient) session.p2pClient.sendContainerSet('chest', key, chestArr);
              renderChestUi();
              return;
            }
          }
          const empty = chestArr.findIndex((x) => !x);
          if (empty >= 0) {
            chestArr[empty] = item;
            session.inventory[i] = null;
            refreshHotbarUi();
            if (session.p2pHost) session.p2pHost.sendContainerSet('chest', key, chestArr);
            else if (session.p2pClient) session.p2pClient.sendContainerSet('chest', key, chestArr);
            renderChestUi();
          }
        });
      };
      chestUiUpdater = renderChestUi;
      session.refreshOpenContainerUi = (ck) => {
        if (activeChestKey === ck) chestUiUpdater?.();
        if (activeFurnaceKey === ck) furnaceUiUpdater?.();
      };
      renderChestUi();
    }

    function openFurnace(key) {
      if (!session.containers[key]) {
        session.containers[key] = { input: null, fuel: null, output: null, burnTime: 0, burnMax: 1, cookTime: 0, cookMax: 4.0 };
      }
      const st = session.containers[key];
      if (typeof st.burnTime !== 'number') st.burnTime = 0;
      if (typeof st.burnMax !== 'number' || st.burnMax <= 0) st.burnMax = 1;
      if (typeof st.cookTime !== 'number') st.cookTime = 0;
      if (typeof st.cookMax !== 'number' || st.cookMax <= 0) st.cookMax = 4.0;
      activeFurnaceKey = key;
      clearInputs();
      $('furnace-overlay').classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();

      const drawSingle = (btn, item, fallbackTxt) => {
        const icons = renderer.getHotbarIcons();
        btn.innerHTML = '';
        if (item) {
          const img = document.createElement('img');
          img.src = icons[item.id] || '';
          btn.appendChild(img);
          if (item.count > 1) {
            const q = document.createElement('span');
            q.className = 'qty';
            q.textContent = String(item.count);
            btn.appendChild(q);
          }
        } else {
          btn.title = fallbackTxt;
        }
      };

      const renderFurnaceUi = () => {
        if (activeFurnaceKey !== key) return;
        const icons = renderer.getHotbarIcons();
        drawSingle($('furnace-in-btn'), st.input, 'Input');
        drawSingle($('furnace-fuel-btn'), st.fuel, 'Fuel');
        drawSingle($('furnace-out-btn'), st.output, 'Output');

        const flamePct = st.burnTime > 0 ? Math.max(0, Math.min(100, Math.round((st.burnTime / Math.max(0.1, st.burnMax)) * 100))) : 0;
        const cookPct = st.cookTime > 0 ? Math.max(0, Math.min(100, Math.round((st.cookTime / Math.max(0.1, st.cookMax)) * 100))) : 0;
        if ($('furnace-flame-fill')) $('furnace-flame-fill').style.width = `${flamePct}%`;
        if ($('furnace-prog-fill')) $('furnace-prog-fill').style.width = `${cookPct}%`;

        const recipe = st.input ? SMELT_RECIPES[st.input.id] : null;
        if (st.burnTime > 0 && recipe) $('furnace-status').textContent = `Smelting... ${cookPct}%`;
        else if (recipe && st.fuel) $('furnace-status').textContent = 'Igniting...';
        else if (st.input) $('furnace-status').textContent = recipe ? 'Add Fuel' : 'Cannot Smelt';
        else $('furnace-status').textContent = 'Load Input & Fuel';

        const invGrid = $('furnace-inv-grid');
        invGrid.innerHTML = '';
        for (let i = 0; i < session.inventory.length; i++) {
          const s = session.inventory[i];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'surv-slot';
          if (s) {
            const img = document.createElement('img');
            img.src = icons[s.id] || '';
            btn.appendChild(img);
            if (s.count > 1) {
              const q = document.createElement('span');
              q.className = 'qty';
              q.textContent = String(s.count);
              btn.appendChild(q);
            }
            btn.onclick = () => {
              if (FUEL_VALUES[s.id] && (!st.fuel || st.fuel.id === s.id)) {
                st.fuel = st.fuel ? { id: s.id, count: st.fuel.count + s.count } : { ...s };
                session.inventory[i] = null;
              } else if (SMELT_RECIPES[s.id] && (!st.input || st.input.id === s.id)) {
                st.input = st.input ? { id: s.id, count: st.input.count + s.count } : { ...s };
                session.inventory[i] = null;
              }
              refreshHotbarUi();
              if (session.p2pHost) session.p2pHost.sendContainerSet('furnace', key, st);
              else if (session.p2pClient) session.p2pClient.sendContainerSet('furnace', key, st);
              renderFurnaceUi();
            };
          }
          invGrid.appendChild(btn);
        }
      };

      $('furnace-in-btn').onclick = () => {
        if (st.input && addToInventory(st.input.id, st.input.count)) {
          st.input = null; st.cookTime = 0;
          if (session.p2pHost) session.p2pHost.sendContainerSet('furnace', key, st);
          else if (session.p2pClient) session.p2pClient.sendContainerSet('furnace', key, st);
          renderFurnaceUi();
        }
      };
      $('furnace-fuel-btn').onclick = () => {
        if (st.fuel && addToInventory(st.fuel.id, st.fuel.count)) {
          st.fuel = null;
          if (session.p2pHost) session.p2pHost.sendContainerSet('furnace', key, st);
          else if (session.p2pClient) session.p2pClient.sendContainerSet('furnace', key, st);
          renderFurnaceUi();
        }
      };
      $('furnace-out-btn').onclick = () => {
        if (st.output && addToInventory(st.output.id, st.output.count)) {
          st.output = null; SoundFX?.playPickup();
          if (session.p2pHost) session.p2pHost.sendContainerSet('furnace', key, st);
          else if (session.p2pClient) session.p2pClient.sendContainerSet('furnace', key, st);
          renderFurnaceUi();
        }
      };
      furnaceUiUpdater = renderFurnaceUi;
      renderFurnaceUi();
    }

    $('chest-close-btn').onclick = () => closeAuxiliaryWindows(true);
    $('furnace-close-btn').onclick = () => closeAuxiliaryWindows(true);
    $('enchant-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('anvil-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('trade-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('sign-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('brew-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('smithing-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('beacon-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('stonecutter-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('adv-close-btn')?.addEventListener('click', () => closeAuxiliaryWindows(true));
    $('open-adv-btn')?.addEventListener('click', () => {
      session.paused = false;
      $('pause-overlay')?.classList.add('hidden');
      openAdvModal();
    });
    $('sw-close-btn').onclick = () => closeAuxiliaryWindows(true);

    let brewUiRenderFn = null;
    function tickBrewing(stepDt) {
      const bs = session.brewState;
      if (!bs) return;
      bs.timer += stepDt;
      const fill = $('brew-timer-fill');
      const lbl = $('brew-timer-lbl');
      const pct = Math.min(100, Math.round((bs.timer / bs.max) * 100));
      if (fill) fill.style.width = `${pct}%`;
      if (lbl) lbl.textContent = `Brewing ${bs.label}... ${pct}%`;
      if (bs.timer >= bs.max) {
        for (let b = 0; b < bs.bottles; b++) addToInventory(bs.out, 1);
        SoundFX?.playPotion?.();
        session.addChat('Brewing', `Brewed ${bs.bottles}x ${bs.label}!`, '#c084fc');
        session.brewState = null;
        $('brew-timer-bar')?.classList.add('hidden');
        if (activeBrewOpen) brewUiRenderFn?.();
      }
    }

    function openBrewModal() {
      activeBrewOpen = true;
      clearInputs();
      $('brewing-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();

      const formulas = [
        { ing: 167, out: 180, label: 'Speed Potion (60s)' },
        { ing: 186, out: 181, label: 'Regen Potion (30s)' },
        { ing: 188, out: 182, label: 'Fire Resistance Potion (90s)' },
        { ing: 189, out: 183, label: 'Night Vision Potion (90s)' },
        { ing: 187, out: 184, label: 'Poison Potion (15s)' }
      ];
      const renderBrew = () => {
        const bottles = countInventoryItem(174);
        const warts = countInventoryItem(175);
        const blazePowders = countInventoryItem(177);
        $('brew-mats').textContent = `Bottles: ${bottles} | Wart: ${warts} | Blaze Fuel: ${session.brewFuel} (+${blazePowders} powder)`;
        $('brew-timer-bar')?.classList.toggle('hidden', !session.brewState);
        const list = $('brew-list');
        list.innerHTML = '';
        for (const f of formulas) {
          const ingDef = getItemDef(f.ing);
          const haveIng = countInventoryItem(f.ing);
          const haveFuel = session.brewFuel > 0 || blazePowders > 0;
          const can = !session.brewState && (session.gameMode !== 'survival' || (bottles >= 1 && haveIng >= 1 && haveFuel));
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'trade-row';
          row.disabled = !can;
          const l = document.createElement('span');
          l.textContent = `Up to 3× Water + ${ingDef?.name || 'Ingredient'} ➡ ${f.label}`;
          const r = document.createElement('span');
          r.className = 'trade-cost';
          r.textContent = session.brewState ? 'Busy' : (session.gameMode !== 'survival' ? 'Brew' : `Have ${haveIng}`);
          row.append(l, r);
          row.onclick = () => {
            if (session.brewState) return;
            let batchCount = 1;
            if (session.gameMode === 'survival') {
              if (countInventoryItem(174) < 1 || countInventoryItem(f.ing) < 1) return;
              if (session.brewFuel <= 0) {
                if (!takeOneItem(177)) return;
                session.brewFuel += 20;
              }
              batchCount = Math.min(3, countInventoryItem(174));
              for (let k = 0; k < batchCount; k++) takeOneItem(174);
              takeOneItem(f.ing);
              if (countInventoryItem(175) > 0) takeOneItem(175);
              session.brewFuel = Math.max(0, session.brewFuel - 1);
            } else {
              batchCount = 3;
            }
            session.brewState = { out: f.out, label: f.label, bottles: batchCount, timer: 0, max: session.gameMode === 'survival' ? 3.5 : 0.6 };
            $('brew-timer-bar')?.classList.remove('hidden');
            renderBrew();
          };
          list.appendChild(row);
        }
      };
      brewUiRenderFn = renderBrew;
      renderBrew();
    }

    function openSmithingModal() {
      activeSmithingOpen = true;
      clearInputs();
      $('smithing-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      const slot = session.inventory[session.player.selectedSlot];
      const def = slot ? getItemDef(slot.id) : null;
      const nextId = slot ? SMITHING_UPGRADES[slot.id] : 0;
      const nextDef = nextId ? getItemDef(nextId) : null;
      const ingots = countInventoryItem(301);
      $('smithing-status').textContent = `Netherite Ingots: ${ingots}`;
      const btn = $('smithing-upgrade-btn');
      if (!slot || !nextId || !nextDef) {
        $('smithing-info').textContent = 'Hold any Diamond Pickaxe, Axe, Shovel, Sword, or Armor piece to upgrade!';
        btn.disabled = true;
      } else {
        $('smithing-info').textContent = `${def.name} + Netherite Ingot ➡ ${nextDef.name} (keeps enchantments!)`;
        btn.disabled = session.gameMode === 'survival' && ingots < 1;
        btn.onclick = () => {
          if (session.gameMode === 'survival' && !takeOneItem(301)) return;
          session.inventory[session.player.selectedSlot] = {
            id: nextId,
            count: 1,
            dur: nextDef.maxDurability || undefined,
            ench: slot.ench ? { ...slot.ench } : undefined
          };
          SoundFX?.playLevelUp?.();
          unlockAdvancement('netherite');
          refreshHotbarUi();
          renderStatusBars();
          session.addChat('Smithing', `Upgraded to ${nextDef.name}!`, '#c084fc');
          closeAuxiliaryWindows(true);
        };
      }
    }

    function openBeaconModal(wx, wy, wz) {
      activeBeaconOpen = true;
      clearInputs();
      $('beacon-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      let baseOk = true;
      for (let dx = -1; dx <= 1 && baseOk; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const b = session.world.getBlock(wx + dx, wy - 1, wz + dz);
          if (b !== 48 && b !== 26 && b !== 27 && b !== 44 && b !== 28) { baseOk = false; break; }
        }
      }
      $('beacon-pyramid-status').textContent = baseOk ? '3x3 Metal/Gem Pyramid Active!' : 'Requires 3x3 Iron / Gold / Diamond / Emerald blocks beneath Beacon';
      const powers = [
        { key: 'speed', label: 'Speed Boost (Fast Run)' },
        { key: 'haste', label: 'Haste (Fast Mining)' },
        { key: 'regen', label: 'Regeneration (Slow Heal)' },
        { key: 'strength', label: 'Strength (+3 Attack Damage)' }
      ];
      const box = $('beacon-powers');
      box.innerHTML = '';
      for (const p of powers) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'trade-row';
        row.disabled = !baseOk;
        const l = document.createElement('span');
        l.textContent = p.label;
        const r = document.createElement('span');
        r.className = 'trade-cost';
        r.textContent = (session.beacon?.effect === p.key) ? 'Active' : 'Activate';
        row.append(l, r);
        row.onclick = () => {
          session.beacon = { x: wx, y: wy, z: wz, effect: p.key };
          session.effects[p.key] = Math.max(session.effects[p.key] || 0, 12);
          SoundFX?.playBeacon?.();
          unlockAdvancement('beacon');
          session.addChat('Beacon', `Beacon radiating ${p.label}!`, '#67e8f9');
          closeAuxiliaryWindows(true);
        };
        box.appendChild(row);
      }
    }

    function openStonecutterModal() {
      activeStonecutterOpen = true;
      clearInputs();
      $('stonecutter-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      const heldId = getHeldItemId();
      const cuts = {
        3:  [16, 40, 41, 71, 22], // Stone -> Stone Bricks / Slab / Stairs / Wall / Sandstone
        4:  [40, 41, 71, 73],     // Cobblestone
        98: [16, 40, 41, 71],     // Deepslate
        22: [40, 41, 71],         // Sandstone
        204: [40, 41, 71]         // Purpur
      };
      const box = $('stonecutter-list');
      box.innerHTML = '';
      const opts = cuts[heldId] || null;
      const def = getItemDef(heldId);
      $('stonecutter-info').textContent = opts ? `Cutting ${def?.name}: 1 ➡ 1` : 'Hold Stone, Cobblestone, Deepslate, Sandstone, or Purpur Block';
      if (!opts) return;
      for (const outId of opts) {
        const outDef = getItemDef(outId);
        if (!outDef) continue;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'trade-row';
        const l = document.createElement('span');
        l.textContent = `${def.name} ➡ ${outDef.name}`;
        const r = document.createElement('span');
        r.className = 'trade-cost';
        r.textContent = 'Cut 1';
        row.append(l, r);
        row.onclick = () => {
          if (session.gameMode === 'survival' && !takeOneItem(heldId)) return;
          addToInventory(outId, outId === 40 ? 2 : 1);
          SoundFX?.playCraft?.();
          openStonecutterModal();
        };
        box.appendChild(row);
      }
    }

    function openAdvModal() {
      activeAdvOpen = true;
      clearInputs();
      $('adv-modal')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      const entries = Object.entries(ADVANCEMENTS);
      let done = 0;
      const grid = $('adv-tree-grid');
      grid.innerHTML = '';
      for (const [id, adv] of entries) {
        const ok = session.advancements.has(id);
        if (ok) done++;
        const node = document.createElement('div');
        node.className = 'adv-node' + (ok ? ' unlocked' : '');
        const ic = document.createElement('div');
        ic.className = 'adv-node-icon';
        ic.textContent = adv.icon;
        const txt = document.createElement('div');
        const t = document.createElement('div');
        t.className = 'adv-node-title';
        t.textContent = adv.title;
        const d = document.createElement('div');
        d.className = 'adv-node-desc';
        d.textContent = ok ? 'Completed' : 'Locked';
        txt.append(t, d);
        node.append(ic, txt);
        grid.appendChild(node);
      }
      if ($('adv-summary')) $('adv-summary').textContent = `${done} / ${entries.length} Completed`;
    }

    function openSignModal(key) {
      activeSignKey = key;
      clearInputs();
      const inp = $('sign-text-input');
      if (inp) inp.value = session.signs[key] || '';
      $('sign-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      inp?.focus();
    }
    if ($('sign-save-btn')) {
      $('sign-save-btn').onclick = () => {
        if (activeSignKey) {
          const txt = ($('sign-text-input')?.value || '').trim().slice(0, 48);
          if (txt) session.signs[activeSignKey] = txt;
          else delete session.signs[activeSignKey];
          session.addChat('Sign', txt ? `Saved sign: "${txt}"` : 'Cleared sign text.', '#fde047');
        }
        closeAuxiliaryWindows(true);
      };
    }

    function openEnchantModal(wx, wy, wz) {
      let books = 0;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = 0; dy <= 1; dy++) {
          for (let dz = -2; dz <= 2; dz++) {
            if (session.world.getBlock(wx + dx, wy + dy, wz + dz) === 70) books++;
          }
        }
      }
      books = Math.min(15, books);
      activeEnchantOpen = true;
      clearInputs();
      $('enchant-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();

      const slot = session.inventory[session.player.selectedSlot];
      const def = slot ? getItemDef(slot.id) : null;
      $('enchant-books-note').textContent = `Bookshelves: ${books} | XP Level: ${session.xpLevel || 0}`;
      const list = $('enchant-options');
      list.innerHTML = '';
      if (!slot || !def?.maxDurability) {
        $('enchant-held-label').textContent = 'Hold a Pickaxe, Axe, Shovel, Sword, Bow, Shield, or Armor in your active hotbar slot.';
        return;
      }
      $('enchant-held-label').textContent = `Enchanting: ${def.name}`;
      const bonusTier = books >= 8 ? 1 : 0;
      const tiers = [];
      if (def.toolType === 'sword') {
        tiers.push({ name: 'Sharpness', key: 'sharpness', lvl: 1 + bonusTier, cost: 1 });
        tiers.push({ name: 'Fire Aspect', key: 'fire_aspect', lvl: 1, cost: 2 });
        tiers.push({ name: 'Looting', key: 'looting', lvl: 1 + bonusTier, cost: 2 });
        tiers.push({ name: 'Knockback', key: 'knockback', lvl: 1 + bonusTier, cost: 2 });
        tiers.push({ name: 'Mending', key: 'mending', lvl: 1, cost: 3 });
      } else if (def.id === 134) {
        tiers.push({ name: 'Sharpness', key: 'sharpness', lvl: 1 + bonusTier, cost: 1 });
        tiers.push({ name: 'Flame', key: 'flame', lvl: 1, cost: 2 });
        tiers.push({ name: 'Unbreaking', key: 'unbreaking', lvl: 1 + bonusTier, cost: 2 });
        tiers.push({ name: 'Mending', key: 'mending', lvl: 1, cost: 3 });
      } else if (def.armorSlot) {
        tiers.push({ name: 'Protection', key: 'protection', lvl: 1 + bonusTier, cost: 1 });
        tiers.push({ name: 'Unbreaking', key: 'unbreaking', lvl: 1 + (books >= 4 ? 1 : 0), cost: 2 });
        tiers.push({ name: 'Protection', key: 'protection', lvl: 2 + bonusTier, cost: 3 });
        tiers.push({ name: 'Mending', key: 'mending', lvl: 1, cost: 3 });
      } else {
        tiers.push({ name: 'Efficiency', key: 'efficiency', lvl: 1 + bonusTier, cost: 1 });
        tiers.push({ name: 'Fortune', key: 'fortune', lvl: 1 + bonusTier, cost: 2 });
        tiers.push({ name: 'Silk Touch', key: 'silk_touch', lvl: 1, cost: 2 });
        tiers.push({ name: 'Mending', key: 'mending', lvl: 1, cost: 3 });
      }
      const roman = ['', 'I', 'II', 'III', 'IV', 'V'];
      for (const t of tiers) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'enchant-opt';
        const canAfford = session.gameMode !== 'survival' || (session.xpLevel || 0) >= t.cost;
        btn.disabled = !canAfford;
        const lbl = document.createElement('span');
        lbl.textContent = `${t.name} ${roman[t.lvl] || t.lvl}`;
        const cost = document.createElement('span');
        cost.className = 'enchant-cost';
        cost.textContent = session.gameMode !== 'survival' ? 'Free (Creative)' : `${t.cost} Lvl`;
        btn.append(lbl, cost);
        btn.onclick = () => {
          if (session.gameMode === 'survival') {
            if ((session.xpLevel || 0) < t.cost) return;
            session.xpLevel -= t.cost;
          }
          slot.ench = slot.ench || {};
          slot.ench[t.key] = Math.max(slot.ench[t.key] || 0, t.lvl);
          SoundFX?.playLevelUp?.();
          refreshHotbarUi();
          renderStatusBars();
          session.addChat('Enchant', `Applied ${t.name} ${roman[t.lvl] || t.lvl} to ${def.name}!`, '#c084fc');
          closeAuxiliaryWindows(true);
        };
        list.appendChild(btn);
      }
    }

    function openAnvilModal() {
      activeAnvilOpen = true;
      clearInputs();
      $('anvil-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();

      const slot = session.inventory[session.player.selectedSlot];
      const def = slot ? getItemDef(slot.id) : null;
      const btn = $('anvil-repair-btn');
      if (!slot || !def?.maxDurability) {
        $('anvil-info').textContent = 'Hold a tool, sword, bow, shield, or armor in your active slot.';
        btn.disabled = true;
        return;
      }
      const curDur = typeof slot.dur === 'number' ? slot.dur : def.maxDurability;
      if (curDur >= def.maxDurability) {
        $('anvil-info').textContent = `${def.name} is already at full durability (${curDur}/${def.maxDurability}).`;
        btn.disabled = true;
        return;
      }
      const needLvls = session.gameMode === 'survival' ? 2 : 0;
      $('anvil-info').textContent = `${def.name}: ${curDur}/${def.maxDurability} durability. XP Level: ${session.xpLevel || 0}.`;
      btn.disabled = session.gameMode === 'survival' && (session.xpLevel || 0) < 2;
      btn.onclick = () => {
        if (session.gameMode === 'survival' && (session.xpLevel || 0) < 2) return;
        if (session.gameMode === 'survival') session.xpLevel -= needLvls;
        slot.dur = def.maxDurability;
        SoundFX?.playAnvil?.();
        refreshHotbarUi();
        renderStatusBars();
        session.addChat('Anvil', `Repaired ${def.name} to full durability!`, '#38bdf8');
        closeAuxiliaryWindows(true);
      };
    }

    function openTradeModal() {
      activeTradeOpen = true;
      SoundFX?.playVillager?.();
      clearInputs();
      $('trade-overlay')?.classList.remove('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();

      const trades = [
        { inId: 131, inQty: 12, outId: 161, outQty: 1 },
        { inId: 102, inQty: 12, outId: 161, outQty: 1 },
        { inId: 161, inQty: 1, outId: 127, outQty: 6 },
        { inId: 161, inQty: 2, outId: 135, outQty: 16 },
        { inId: 161, inQty: 2, outId: 120, outQty: 1 },
        { inId: 161, inQty: 3, outId: 152, outQty: 1 },
        { inId: 161, inQty: 3, outId: 104, outQty: 1 }
      ];
      const renderTrades = () => {
        $('trade-emeralds').textContent = `Your Emeralds: ${countInventoryItem(161)}`;
        const list = $('trade-list');
        list.innerHTML = '';
        for (const tr of trades) {
          const inDef = getItemDef(tr.inId);
          const outDef = getItemDef(tr.outId);
          const have = countInventoryItem(tr.inId);
          const can = session.gameMode !== 'survival' || have >= tr.inQty;
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'trade-row';
          row.disabled = !can;
          const l = document.createElement('span');
          l.textContent = `${tr.inQty}x ${inDef?.name || 'Item'}  ➡  ${tr.outQty}x ${outDef?.name || 'Item'}`;
          const r = document.createElement('span');
          r.className = 'trade-cost';
          r.textContent = session.gameMode !== 'survival' ? 'Trade' : `Have ${have}`;
          row.append(l, r);
          row.onclick = () => {
            if (session.gameMode === 'survival') {
              if (countInventoryItem(tr.inId) < tr.inQty) return;
              for (let k = 0; k < tr.inQty; k++) takeOneItem(tr.inId);
            }
            addToInventory(tr.outId, tr.outQty);
            SoundFX?.playVillager?.();
            renderTrades();
          };
          list.appendChild(row);
        }
      };
      renderTrades();
    }

    session.applyServerInv = (msg) => {
      if (msg.windowId === 0) {
        if (msg.type === 'mc_inv' && Array.isArray(msg.items)) {
          for (let i = 0; i < 9; i++) {
            const s = msg.items[36 + i];
            session.inventory[i] = s ? { id: s.id || 3, count: s.count || 1, mcName: s.mcName } : null;
          }
          for (let i = 9; i < 36; i++) {
            const s = msg.items[i];
            session.inventory[i] = s ? { id: s.id || 3, count: s.count || 1, mcName: s.mcName } : null;
          }
        } else if (msg.type === 'mc_slot') {
          const s = msg.item;
          const mapped = s ? { id: s.id || 3, count: s.count || 1, mcName: s.mcName } : null;
          if (msg.slot >= 36 && msg.slot <= 44) session.inventory[msg.slot - 36] = mapped;
          else if (msg.slot >= 9 && msg.slot <= 35) session.inventory[msg.slot] = mapped;
        }
        refreshHotbarUi();
        if (session.invOpen && session.gameMode === 'survival') renderSurvivalInventory();
      } else if (activeServerWin && activeServerWin.windowId === msg.windowId) {
        activeServerWin.stateId = msg.stateId || 0;
        if (msg.type === 'mc_inv' && Array.isArray(msg.items)) {
          activeServerWin.items = msg.items.slice(0, activeServerWin.slotCount);
        } else if (msg.type === 'mc_slot' && msg.slot >= 0 && msg.slot < activeServerWin.slotCount) {
          activeServerWin.items[msg.slot] = msg.item || null;
        }
        renderServerWindowGrid();
      }
    };

    function renderServerWindowGrid() {
      if (!activeServerWin) return;
      const icons = renderer.getHotbarIcons();
      const grid = $('sw-grid');
      grid.innerHTML = '';
      for (let i = 0; i < activeServerWin.slotCount; i++) {
        const s = activeServerWin.items[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'surv-slot';
        if (s) {
          const img = document.createElement('img');
          img.src = icons[s.id || 3] || '';
          btn.title = s.mcName || 'Server Item';
          btn.appendChild(img);
          if (s.count > 1) {
            const q = document.createElement('span');
            q.className = 'qty';
            q.textContent = String(s.count);
            btn.appendChild(q);
          }
        }
        btn.onclick = () => {
          if (session.javaWs && session.javaWs.readyState === 1) {
            session.javaWs.send(JSON.stringify({
              type: 'window_click',
              windowId: activeServerWin.windowId,
              stateId: activeServerWin.stateId || 0,
              slot: i,
              button: 0
            }));
          }
        };
        grid.appendChild(btn);
      }
    }

    session.openServerWindow = (msg) => {
      activeServerWin = {
        windowId: msg.windowId,
        stateId: 0,
        title: msg.title || 'Server Menu',
        slotCount: msg.slotCount || 27,
        items: new Array(msg.slotCount || 27).fill(null)
      };
      clearInputs();
      $('sw-title').textContent = activeServerWin.title;
      $('server-window-overlay').classList.remove('hidden');
      renderServerWindowGrid();
      syncHudVisibility();
      syncTouchVisibility();
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
    };

    session.closeServerWindow = (winId) => {
      if (activeServerWin && (winId === undefined || activeServerWin.windowId === winId)) {
        activeServerWin = null;
        $('server-window-overlay').classList.add('hidden');
        syncHudVisibility();
        syncTouchVisibility();
      }
    };

    session.applyServerHealth = (health, food) => {
      if (typeof health === 'number') {
        if (health < session.health) {
          damageFlashTimer = 0.25;
          $('damage-flash').classList.remove('hidden');
          SoundFX?.playHurt();
        }
        session.health = Math.max(0, Math.min(20, health));
        if (session.health <= 0 && !session.dead) {
          session.dead = true;
          clearInputs();
          closeAuxiliaryWindows();
          $('death-msg').textContent = 'You died on the server.';
          $('death-overlay').classList.remove('hidden');
          syncHudVisibility();
          syncTouchVisibility();
          if (document.pointerLockElement === canvas) document.exitPointerLock?.();
        }
      }
      if (typeof food === 'number') session.hunger = Math.max(0, Math.min(20, food));
      renderStatusBars();
    };

    session.applyServerGameMode = (mode) => {
      applyGameMode(mode === 1 ? 'creative' : 'survival');
    };

    function applyGameMode(nextMode) {
      session.gameMode = nextMode === 'survival' ? 'survival' : 'creative';
      resetMine();
      if (session.gameMode === 'survival' && !session.allowServerFly) {
        session.player.flying = false;
      }
      $('pause-gamemode').value = session.gameMode;
      $('mobile-inv-btn').textContent = session.gameMode === 'survival' ? 'Bag/Craft' : 'Blocks';
      $('hud-banner').textContent = isTouchActive()
        ? `${cfg.label} (${session.gameMode === 'survival' ? 'Survival' : 'Creative'}) | Drag right to look`
        : `${cfg.label} (${session.gameMode === 'survival' ? 'Survival' : 'Creative'}) | E ${session.gameMode === 'survival' ? 'Bag/Craft' : 'Blocks'} | 1-9 Slot | G Drop`;
      renderStatusBars();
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
    activeGameResize = resize;
    activeApplyTouchAppearance = applyTouchAppearance;
    activeSyncTouchVisibility = syncTouchVisibility;
    activeSyncHudVisibility = syncHudVisibility;
    activeApplyGameMode = applyGameMode;
    activeRefreshHotbar = refreshHotbarUi;
    activeRenderSurvInv = renderSurvivalInventory;

    function syncPauseControls() {
      syncGlobalSettingsControls();
      if ($('pause-title')) $('pause-title').textContent = session.label || 'NarraMC World';
      if ($('pause-mode-pill')) $('pause-mode-pill').textContent = session.gameMode === 'survival' ? 'Survival' : 'Creative';
      if ($('pause-dim-pill')) $('pause-dim-pill').textContent = session.dimension === 'nether' ? 'The Nether' : 'Overworld';
      const pList = $('pause-players-list');
      if (pList) {
        pList.innerHTML = '';
        const addP = (nm, col, tag) => {
          const row = document.createElement('div');
          row.className = 'tab-players-row';
          const dot = document.createElement('span');
          dot.className = 'dot';
          dot.style.background = col || '#38bdf8';
          row.append(dot, document.createTextNode(tag ? `${nm} ${tag}` : nm));
          pList.appendChild(row);
        };
        addP(currentUser?.username || 'Player', currentUser?.color, '(You)');
        for (const rp of session.remotePlayers.values()) {
          if (rp.kind === 'item') continue;
          addP(rp.username || rp.name || 'Player', rp.color, '');
        }
      }
    }
    syncPauseControls();

    function showPauseScreen(settingsMode = false) {
      if (settingsMode) {
        openSettingsOverlay('pause');
      } else {
        $('settings-overlay')?.classList.add('hidden');
        $('pause-main-view')?.classList.remove('hidden');
      }
    }

    function setPaused(val) {
      if (session.dead) val = false;
      session.paused = val;
      if (val) {
        session.invOpen = false;
        $('inventory-overlay').classList.add('hidden');
        closeAuxiliaryWindows();
        clearInputs();
        showPauseScreen(false);
        syncPauseControls();
      }
      $('pause-overlay').classList.toggle('hidden', !val);
      syncHudVisibility();
      syncTouchVisibility();
      if (!val && !isAnyModalOpen() && !isTouchActive()) {
        safePointerLock();
      } else if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    }

    if ($('toggle-recipe-book-btn')) {
      $('toggle-recipe-book-btn').onclick = () => {
        recipeBookOpen = !recipeBookOpen;
        renderSurvivalInventory();
      };
    }
    if ($('touch-split-btn')) {
      $('touch-split-btn').onclick = () => {
        touchSplitMode = !touchSplitMode;
        const sb = $('touch-split-btn');
        sb.classList.toggle('active', touchSplitMode);
        sb.textContent = touchSplitMode ? '✂ Split: ON' : '✂ Split: OFF';
      };
    }

    function setInventoryOpen(val, gridSize = 2) {
      if (session.dead) return;
      session.invOpen = val;
      const isSurv = session.gameMode === 'survival';
      if (val) craftGridSize = isSurv && gridSize === 3 ? 3 : 2;
      $('inv-creative-pane').classList.toggle('hidden', isSurv);
      $('inv-survival-pane').classList.toggle('hidden', !isSurv);
      $('toggle-recipe-book-btn')?.classList.toggle('hidden', !isSurv);
      $('touch-split-btn')?.classList.toggle('hidden', !isSurv);
      $('inv-title').textContent = isSurv ? (craftGridSize === 3 ? 'Crafting Table' : 'Inventory') : `All Blocks (${INVENTORY_BLOCKS.length})`;
      if (val) {
        session.paused = false;
        $('pause-overlay').classList.add('hidden');
        closeAuxiliaryWindows();
        clearInputs();
        selectedSurvSlot = null;
        if (isSurv) renderSurvivalInventory();
        else refreshInventoryHighlight();
      } else {
        if (isSurv) returnCraftGridToInv();
        invHoveredBlockId = null;
        selectedSurvSlot = null;
        $('inv-hover-name').textContent = 'Click to select';
      }
      $('inventory-overlay').classList.toggle('hidden', !val);
      syncHudVisibility();
      syncTouchVisibility();
      if (!val && !isAnyModalOpen() && !isTouchActive()) {
        safePointerLock();
      } else if (val && document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
    }

    updateHotbarDom(session.player.selectedSlot);
    setPaused(false);
    SoundFX?.startMusic();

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

    function dropActiveItem(dropAll = false) {
      triggerSwing();
      if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'drop_item', all: dropAll }));
        return;
      }
      if (session.gameMode !== 'survival') return;
      const s = session.inventory[session.player.selectedSlot];
      if (!s || s.count <= 0) return;
      const qty = dropAll ? s.count : 1;
      const dir = session.player.getLookDir();
      spawnDrop(
        s.id, qty,
        session.player.x + dir.x * 0.7,
        session.player.y + session.player.eyeHeight - 0.25,
        session.player.z + dir.z * 0.7,
        dir.x * 4.5, 2.2 + dir.y * 2.5, dir.z * 4.5,
        1.0
      );
      s.count -= qty;
      if (s.count <= 0) session.inventory[session.player.selectedSlot] = null;
      refreshHotbarUi();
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

    function raycastRemoteEntity(maxDist = 4.2) {
      const dir = session.player.getLookDir();
      const ox = session.player.x, oy = session.player.y + session.player.eyeHeight, oz = session.player.z;
      let best = null;
      let bestDist = maxDist;
      for (const rp of session.remotePlayers.values()) {
        if (rp.kind === 'item') continue;
        const t = (rp.x - ox) * dir.x + (rp.y + 0.9 - oy) * dir.y + (rp.z - oz) * dir.z;
        if (t < 0 || t > bestDist) continue;
        const px = ox + dir.x * t, py = oy + dir.y * t, pz = oz + dir.z * t;
        if (Math.abs(px - rp.x) <= 0.45 && Math.abs(pz - rp.z) <= 0.45 && py >= rp.y - 0.1 && py <= rp.y + 1.95) {
          bestDist = t;
          best = rp;
        }
      }
      return best;
    }

    function igniteTntAt(tx, ty, tz) {
      if (session.world.getBlock(tx, ty, tz) !== 67) return;
      session.world.setBlock(tx, ty, tz, 0, true);
      if (session.mode === 'private') session.pendingEdits[`${tx},${ty},${tz}`] = 0;
      else if (session.p2pHost) session.p2pHost.sendTntIgnite(tx, ty, tz);
      else if (session.p2pClient) session.p2pClient.sendTntIgnite(tx, ty, tz);
      session.primedTnt.push({ x: tx, y: ty, z: tz, fuse: 3.0 });
      SoundFX?.playPlace('sand');
    }

    function explodeTntAt(ex, ey, ez, radius = 3.2, dmg = 12) {
      SoundFX?.playExplode?.();
      const bx = Math.floor(ex), by = Math.floor(ey), bz = Math.floor(ez);
      spawnParticles(bx, by, bz, '#e2e8f0');
      spawnParticles(bx, by, bz, '#f97316');
      const ri = Math.ceil(radius);
      const chainTnt = [];
      for (let dy = -ri; dy <= ri; dy++) {
        const wy = by + dy;
        if (wy < 2 || wy >= 126) continue;
        for (let dx = -ri; dx <= ri; dx++) {
          for (let dz = -ri; dz <= ri; dz++) {
            if (dx * dx + dy * dy + dz * dz > radius * radius) continue;
            const wx = bx + dx, wz = bz + dz;
            const bid = session.world.getBlock(wx, wy, wz);
            if (bid === 67) {
              chainTnt.push([wx, wy, wz]);
            } else if (bid !== 0 && bid !== 12 && bid !== 23 && bid !== 63 && bid !== 11 && bid !== 49) {
              session.world.setBlock(wx, wy, wz, 0, true);
              if (session.mode === 'private') session.pendingEdits[`${wx},${wy},${wz}`] = 0;
              else if (session.p2pHost) session.p2pHost.sendHostBlock(wx, wy, wz, 0);
            }
          }
        }
      }
      for (let i = 0; i < chainTnt.length; i++) {
        igniteTntAt(chainTnt[i][0], chainTnt[i][1], chainTnt[i][2]);
      }
      const pd = Math.hypot(session.player.x - ex, session.player.y + 0.8 - ey, session.player.z - ez);
      if (pd < radius * 2.2) {
        const hitDmg = Math.max(1, Math.round(dmg * (1 - pd / (radius * 2.4))));
        hurtPlayer(hitDmg, 'Blew up.');
      }
      if (session.mobs && session.mode !== 'p2p-client') {
        for (let i = session.mobs.list.length - 1; i >= 0; i--) {
          const m = session.mobs.list[i];
          const md = Math.hypot(m.x - ex, m.y - ey, m.z - ez);
          if (md < radius * 2.2) {
            const mdmg = Math.max(2, Math.round(dmg * (1 - md / (radius * 2.4))));
            session.mobs.damageMob(m, mdmg, m.x - ex, m.z - ez, mobCallbacks.onMobKilled);
          }
        }
      }
      if (isTouchActive()) navigator.vibrate?.(45);
    }

    function tryAttackEntity() {
      const dir = session.player.getLookDir();
      const ox = session.player.x, oy = session.player.y + session.player.eyeHeight, oz = session.player.z;
      // Deflect Ghast Fireballs if nearby in front of player
      for (let i = 0; i < session.projectiles.length; i++) {
        const pr = session.projectiles[i];
        if (!pr.fromMob || pr.kind !== 'fireball') continue;
        const dist = Math.hypot(pr.x - ox, pr.y - oy, pr.z - oz);
        if (dist < 4.5) {
          pr.vx = dir.x * 22; pr.vy = dir.y * 22; pr.vz = dir.z * 22;
          pr.fromMob = false;
          triggerSwing();
          SoundFX?.playAttack();
          session.addChat('Combat', 'Deflected Ghast Fireball!', '#fde047');
          return true;
        }
      }
      if (session.mobs) {
        const hitMob = session.mobs.hitTest(ox, oy, oz, dir.x, dir.y, dir.z, 4.2);
        if (hitMob) {
          triggerSwing();
          SoundFX?.playAttack();
          const heldSlot = session.gameMode === 'survival' ? session.inventory[session.player.selectedSlot] : null;
          const heldDef = getItemDef(getHeldItemId());
          let dmg = (heldDef?.damage || 1) + ((heldSlot?.ench?.sharpness || 0) * 2) + ((session.effects?.strength || 0) > 0 ? 3 : 0);
          const isCrit = !session.player.onGround && session.player.vy < -0.5;
          if (isCrit) {
            dmg = Math.round(dmg * 1.5);
            SoundFX?.playCrit?.();
            spawnParticles(Math.floor(hitMob.mob.x), Math.floor(hitMob.mob.y + 1), Math.floor(hitMob.mob.z), '#facc15');
          }
          const kbMult = 1 + ((heldSlot?.ench?.knockback || 0) * 1.2);
          if (heldSlot?.ench?.fire_aspect) {
            hitMob.mob.burnTimer = 4.0;
          }
          if (session.mode === 'p2p-client' && session.p2pClient) {
            session.p2pClient.sendMobHit(hitMob.mob.id, dmg, dir.x * kbMult, dir.z * kbMult);
          } else {
            session.mobs.damageMob(hitMob.mob, dmg, dir.x * kbMult, dir.z * kbMult, (killed) => {
              mobCallbacks.onMobKilled(killed, heldSlot?.ench?.looting || 0);
            });
            // Sword sweep attack on adjacent mobs
            if (heldDef?.tool === 'sword' && !isCrit) {
              const swDmg = Math.max(1, Math.round(dmg * 0.5));
              let swept = 0;
              for (let j = session.mobs.list.length - 1; j >= 0 && swept < 3; j--) {
                const other = session.mobs.list[j];
                if (other === hitMob.mob) continue;
                const sd2 = (other.x - hitMob.mob.x) ** 2 + (other.z - hitMob.mob.z) ** 2;
                if (sd2 <= 5.76 && Math.abs(other.y - hitMob.mob.y) < 1.8) {
                  session.mobs.damageMob(other, swDmg, dir.x * 0.6, dir.z * 0.6, (killed) => {
                    mobCallbacks.onMobKilled(killed, heldSlot?.ench?.looting || 0);
                  });
                  swept++;
                }
              }
              if (swept > 0) spawnParticles(Math.floor(hitMob.mob.x), Math.floor(hitMob.mob.y + 0.8), Math.floor(hitMob.mob.z), '#f8fafc');
            }
          }
          damageHeldTool(1);
          if (isTouchActive()) navigator.vibrate?.(12);
          return true;
        }
      }
      if (session.javaWs && session.javaWs.readyState === 1) {
        const rp = raycastRemoteEntity(4.2);
        if (rp) {
          triggerSwing();
          SoundFX?.playAttack();
          if (isTouchActive()) navigator.vibrate?.(12);
          session.javaWs.send(JSON.stringify({ type: 'attack', entityId: rp.id, sneaking: keys.sneak }));
          return true;
        }
      }
      return false;
    }

    function isRedstoneBlockId(id) {
      return id === 55 || id === 56 || id === 57 || id === 58 || id === 59 || id === 60 || id === 61 || id === 42 || id === 43 || id === 74 || id === 75 || id === 84 || id === 85 || id === 213 || id === 215 || id === 216;
    }

    function triggerDispenserAt(dx, dy, dz, dirIdx) {
      const k = `${dx},${dy},${dz}`;
      const arr = session.containers[k];
      if (!Array.isArray(arr)) return;
      const [fx, fz] = dirToOffset(dirIdx);
      const tx = dx + fx, tz = dz + fz;
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i];
        if (!s || s.count <= 0) continue;
        if (s.id === 135) {
          s.count--; if (s.count <= 0) arr[i] = null;
          if (session.projectiles.length >= 32) session.projectiles.shift();
          session.projectiles.push({
            x: tx + 0.5, y: dy + 0.55, z: tz + 0.5,
            vx: fx * 22, vy: 1.5, vz: fz * 22,
            dmg: 4, kind: 'arrow', fromMob: false, life: 4.0
          });
          SoundFX?.playShoot?.();
          return;
        }
        if (s.id === 67 && session.world.getBlock(tx, dy, tz) === 0) {
          s.count--; if (s.count <= 0) arr[i] = null;
          igniteTntAt(tx, dy, tz);
          return;
        }
        if (s.id === 154 && session.world.getBlock(tx, dy, tz) === 0) {
          arr[i] = { id: 153, count: 1 };
          session.world.setBlock(tx, dy, tz, 11, true);
          session.pendingEdits[`${tx},${dy},${tz}`] = 11;
          session.world.flowWaterFrom(tx, dy, tz, 10, session.pendingEdits);
          SoundFX?.playSplash?.();
          return;
        }
        if (s.id === 153 && session.world.getBlock(tx, dy, tz) === 11) {
          arr[i] = { id: 154, count: 1 };
          session.world.setBlock(tx, dy, tz, 0, true);
          session.pendingEdits[`${tx},${dy},${tz}`] = 0;
          SoundFX?.playSplash?.();
          return;
        }
      }
    }

    function runRedstonePulse(x, y, z) {
      const tntOut = [];
      const dispOut = [];
      session.world.updateRedstoneFrom(x, y, z, session.pendingEdits, 14, tntOut, dispOut);
      for (let i = 0; i < tntOut.length; i++) igniteTntAt(tntOut[i][0], tntOut[i][1], tntOut[i][2]);
      for (let i = 0; i < dispOut.length; i++) triggerDispenserAt(dispOut[i][0], dispOut[i][1], dispOut[i][2], dispOut[i][3]);
    }

    function handleSpecialBlockDropsAndXp(blockId, dropId, x, y, z) {
      const heldEnch = session.inventory[session.player.selectedSlot]?.ench || {};
      if (heldEnch.silk_touch && blockId > 0 && blockId !== 12 && blockId !== 202 && blockId !== 217) {
        spawnDrop(blockId, 1, x + 0.5, y + 0.35, z + 0.5, 0, 2.4, 0, 0.2);
        return;
      }
      if (blockId === 15) {
        if (Math.random() < 0.35) spawnDrop(130, 1, x + 0.5, y + 0.35, z + 0.5, 0, 2.2, 0, 0.2);
        return;
      }
      if (blockId === 7 || blockId === 47 || blockId === 88 || blockId === 219) {
        if (Math.random() < 0.14) {
          const sap = blockId === 219 ? 323 : (blockId === 47 ? 82 : (Math.random() < 0.3 ? 81 : 54));
          spawnDrop(sap, 1, x + 0.5, y + 0.35, z + 0.5, 0, 2.2, 0, 0.2);
        }
        if ((blockId === 7 || blockId === 88) && Math.random() < 0.06) spawnDrop(121, 1, x + 0.5, y + 0.35, z + 0.5, 0, 2.2, 0, 0.2);
        return;
      }
      if (blockId === 53) {
        spawnDrop(131, 1, x + 0.5, y + 0.35, z + 0.5, 0, 2.4, 0, 0.2);
        spawnDrop(130, Math.random() < 0.5 ? 2 : 1, x + 0.5, y + 0.35, z + 0.5, 0.6, 2.4, 0.4, 0.2);
        return;
      }
      if (blockId === 77 || blockId === 78) {
        spawnDrop(blockId === 77 ? 163 : 164, 2 + ((Math.random() * 2) | 0), x + 0.5, y + 0.35, z + 0.5, 0, 2.4, 0, 0.2);
        return;
      }
      if (blockId === 202) {
        const k = `${x},${y},${z}`;
        const savedBox = session.containers[k];
        delete session.containers[k];
        if (savedBox && savedBox.some(Boolean)) {
          const empty = session.inventory.findIndex((s) => !s);
          if (empty >= 0) {
            session.inventory[empty] = { id: 202, count: 1, shulkerItems: savedBox.slice() };
            refreshHotbarUi();
            return;
          }
        }
      }
      if (dropId > 0) {
        let bonus = 1;
        if (heldEnch.fortune && (blockId === 32 || blockId === 33 || blockId === 34 || blockId === 65 || blockId === 99)) {
          bonus += (Math.random() * (heldEnch.fortune + 1)) | 0;
        }
        spawnDrop(dropId, bonus, x + 0.5, y + 0.35, z + 0.5, 0, 2.4, 0, 0.2);
      }
      if (blockId === 32) addXp(2);
      else if (blockId === 33) addXp(2);
      else if (blockId === 34) addXp(5);
      else if (blockId === 65) addXp(3);
    }

    function breakTargetBlock() {
      triggerSwing();
      const dir = session.player.getLookDir();
      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );
      if (!hit.hit || hit.y <= 0) return;
      const b = BLOCKS[hit.blockId];
      if (hit.blockId === 96) {
        session.world.setBlock(hit.x, hit.y, hit.z, 0, true);
        if (session.mode === 'private') session.pendingEdits[`${hit.x},${hit.y},${hit.z}`] = 0;
        SoundFX?.playExplode?.();
        spawnParticles(hit.x, hit.y, hit.z, '#e879f9');
        const dr = session.mobs?.list?.find((m) => m.type === 'ender_dragon');
        if (dr) session.mobs.damageMob(dr, 12, 0, 0, mobCallbacks.onMobKilled);
        return;
      }
      session.world.setBlock(hit.x, hit.y, hit.z, 0, true);
      spawnParticles(hit.x, hit.y, hit.z, b?.color);
      SoundFX?.playBreak(b?.mat);
      if (isTouchActive()) navigator.vibrate?.(15);
      if (session.mode === 'private' || session.mode === 'p2p-host') {
        session.pendingEdits[`${hit.x},${hit.y},${hit.z}`] = 0;
        session.crops.delete(`${hit.x},${hit.y},${hit.z}`);
        if (hit.blockId === 37 || hit.blockId === 38 || hit.blockId === 202 || hit.blockId === 214 || hit.blockId === 215) {
          delete session.containers[`${hit.x},${hit.y},${hit.z}`];
        }
        if (hit.blockId === 76) delete session.signs[`${hit.x},${hit.y},${hit.z}`];
        session.world.settleGravityFrom(hit.x, hit.y + 1, hit.z, session.pendingEdits);
        session.world.flowWaterFrom(hit.x, hit.y, hit.z, 14, session.pendingEdits);
        if (isRedstoneBlockId(hit.blockId)) {
          runRedstonePulse(hit.x, hit.y, hit.z);
        }
        if (session.p2pHost) session.p2pHost.sendHostBlock(hit.x, hit.y, hit.z, 0);
      } else if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'dig', x: hit.x, y: hit.y, z: hit.z, face: normalToFace(hit.nx, hit.ny, hit.nz) }));
      } else if (session.ws && session.ws.readyState === 1) {
        session.ws.send(JSON.stringify({ type: 'block_set', x: hit.x, y: hit.y, z: hit.z, blockId: 0 }));
      } else if (session.p2pClient) {
        session.p2pClient.sendBlock(hit.x, hit.y, hit.z, 0);
      }
    }

    function takeOneItem(itemId) {
      if (session.gameMode !== 'survival') return true;
      for (let i = 0; i < 36; i++) {
        const s = session.inventory[i];
        if (s && s.id === itemId && s.count > 0) {
          s.count--;
          if (s.count <= 0) session.inventory[i] = null;
          refreshHotbarUi();
          return true;
        }
      }
      return false;
    }

    function shootPlayerArrow(charge = 0.65) {
      if (session.gameMode === 'survival' && !takeOneItem(135)) {
        session.addChat('Bow', 'Need Arrows in your bag to shoot!', '#facc15');
        return false;
      }
      const heldSlot = session.gameMode === 'survival' ? session.inventory[session.player.selectedSlot] : null;
      const flameBonus = heldSlot?.ench?.flame ? 2 : 0;
      const c = Math.max(0.15, Math.min(1, charge));
      const spd = 16 + c * 18;
      const dmg = 3 + Math.round(c * 6) + flameBonus;
      const dir = session.player.getLookDir();
      if (session.projectiles.length >= 32) session.projectiles.shift();
      const proj = {
        x: session.player.x + dir.x * 0.65,
        y: session.player.y + session.player.eyeHeight - 0.1 + dir.y * 0.4,
        z: session.player.z + dir.z * 0.65,
        vx: dir.x * spd,
        vy: dir.y * spd + 1.8,
        vz: dir.z * spd,
        dmg,
        flame: Boolean(heldSlot?.ench?.flame),
        kind: 'arrow',
        fromMob: false,
        life: 4.0
      };
      session.projectiles.push(proj);
      if (session.p2pHost) session.p2pHost.sendProjectile(proj);
      else if (session.p2pClient) session.p2pClient.sendProjectile(proj);
      SoundFX?.playShoot?.();
      triggerSwing();
      damageHeldTool(1);
      if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'use_item' }));
      }
      return true;
    }

    function placeTargetBlock() {
      // 1. Check Mount Dismount, Fishing Rod, Bow Shooting, Boat & Food
      if (session.player.inBoat || session.player.inMinecart || session.player.ridingHorse) {
        session.player.inBoat = false;
        session.player.inMinecart = false;
        session.player.ridingHorse = false;
        triggerSwing();
        return;
      }
      const heldId = getHeldItemId();
      const heldDef = getItemDef(heldId);
      if (heldId === 134 && shootPlayerArrow()) return;
      if (heldId === 311 && session.player.gliding) {
        if (session.gameMode === 'survival') takeOneItem(311);
        session.player.boostElytra();
        SoundFX?.playFirework?.();
        unlockAdvancement('elytra');
        spawnParticles(Math.floor(session.player.x), Math.floor(session.player.y + 0.5), Math.floor(session.player.z), '#f43f5e');
        triggerSwing();
        return;
      }
      if (heldId === 314) {
        if (session.gameMode === 'survival') {
          session.inventory[session.player.selectedSlot] = { id: 153, count: 1 };
          refreshHotbarUi();
        }
        session.effects = {};
        if ($('effects-hud')) $('effects-hud').innerHTML = '';
        SoundFX?.playPotion?.();
        triggerSwing();
        session.addChat('Effect', 'Drank Milk Bucket — cleared all effects.', '#f8fafc');
        return;
      }
      if (heldId === 315 || heldId === 316) {
        const dirP = session.player.getLookDir();
        if (session.gameMode === 'survival') takeOneItem(heldId);
        if (session.projectiles.length >= 32) session.projectiles.shift();
        session.projectiles.push({
          x: session.player.x + dirP.x * 0.7,
          y: session.player.y + session.player.eyeHeight - 0.1,
          z: session.player.z + dirP.z * 0.7,
          vx: dirP.x * 16, vy: dirP.y * 16 + 2.4, vz: dirP.z * 16,
          fromMob: false, kind: heldId === 315 ? 'splash_heal' : 'splash_poison', life: 4.0
        });
        SoundFX?.playPotion?.();
        triggerSwing();
        return;
      }

      const dir = session.player.getLookDir();
      // Throw Ender Pearl (178) or Eye of Ender (179) (unless looking at End Portal Frame for 179)
      if (heldId === 178 || heldId === 179) {
        const frameHit = heldId === 179 ? session.world.raycast(session.player.x, session.player.y + session.player.eyeHeight, session.player.z, dir.x, dir.y, dir.z, 5.0) : null;
        if (heldId === 179 && frameHit?.hit && frameHit.blockId === 94 && session.mode === 'private') {
          if (session.gameMode === 'survival') takeOneItem(179);
          const lit = session.world.tryActivateEndPortal(frameHit.x, frameHit.y, frameHit.z, session.pendingEdits);
          triggerSwing();
          SoundFX?.playPortal?.();
          unlockAdvancement('eye_spy');
          session.addChat('Portal', lit ? 'The End Portal is OPEN! Step inside!' : 'Placed Eye of Ender into End Portal Frame.', '#a855f7');
          return;
        }
        if (session.gameMode === 'survival') takeOneItem(heldId);
        let vx = dir.x * 20, vy = dir.y * 20 + 2.2, vz = dir.z * 20;
        if (heldId === 179) {
          const sh = session.world.getStrongholdCoords?.() || { x: 104, y: 17, z: 104 };
          const sdx = sh.x - session.player.x, sdz = sh.z - session.player.z;
          const sl = Math.hypot(sdx, sdz) || 1;
          vx = (sdx / sl) * 9; vy = 4.5; vz = (sdz / sl) * 9;
          session.addChat('Eye of Ender', `Floating toward Stronghold (~${Math.round(sl)} blocks away)...`, '#a3e635');
        }
        session.projectiles.push({
          x: session.player.x + dir.x * 0.7, y: session.player.y + session.player.eyeHeight - 0.1, z: session.player.z + dir.z * 0.7,
          vx, vy, vz, fromMob: false, kind: heldId === 178 ? 'pearl' : 'eye', life: heldId === 178 ? 5.0 : 3.2
        });
        SoundFX?.playShoot?.();
        triggerSwing();
        return;
      }

      // Potions (180..184) & Food (including Golden Apple 185)
      if (heldId >= 180 && heldId <= 184 && heldDef?.effect) {
        if (session.gameMode === 'survival') {
          session.inventory[session.player.selectedSlot] = { id: 173, count: 1 };
          refreshHotbarUi();
        }
        session.effects[heldDef.effect] = Math.max(session.effects[heldDef.effect] || 0, heldDef.duration || 45);
        SoundFX?.playPotion?.();
        triggerSwing();
        session.addChat('Potion', `Active effect: ${heldDef.name} (${heldDef.duration}s)`, '#c084fc');
        return;
      }
      if (heldId === 162) {
        triggerSwing();
        if (session.fishing) {
          const f = session.fishing;
          session.fishing = null;
          if (f.bite) {
            const catchId = Math.random() < 0.14 ? (Math.random() < 0.5 ? 169 : 161) : 160;
            addToInventory(catchId, 1);
            addXp(2);
            SoundFX?.playFishingSplash?.();
            session.addChat('Fishing', `Caught ${getItemDef(catchId)?.name || 'Fish'}!`, '#38bdf8');
          } else {
            SoundFX?.playSwing?.();
          }
          damageHeldTool(1);
        } else {
          session.fishing = {
            x: session.player.x + dir.x * 0.7,
            y: session.player.y + session.player.eyeHeight - 0.1,
            z: session.player.z + dir.z * 0.7,
            vx: dir.x * 11,
            vy: dir.y * 11 + 2.4,
            vz: dir.z * 11,
            inWater: false,
            timer: 2.2 + Math.random() * 2.4,
            bite: false,
            life: 25
          };
          SoundFX?.playAttack?.();
        }
        return;
      }

      if (heldId === 156) {
        const liqHit = session.world.raycast(
          session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
          dir.x, dir.y, dir.z, 5.0, true
        );
        if ((liqHit.hit && liqHit.blockId === 11) || session.player.inWater) {
          if (liqHit.hit && liqHit.blockId === 11) {
            session.player.x = liqHit.x + 0.5;
            session.player.y = liqHit.y + 0.85;
            session.player.z = liqHit.z + 0.5;
          }
          session.player.inBoat = true;
          session.player.vy = 0;
          triggerSwing();
          SoundFX?.playSplash?.();
          session.addChat('Boat', 'Riding Oak Boat! Sneak or right-click to dismount.', '#38bdf8');
          return;
        }
      }

      if (session.gameMode === 'survival' && heldDef?.food > 0 && session.hunger < 20) {
        const slot = session.inventory[session.player.selectedSlot];
        if (slot && slot.count > 0) {
          slot.count--;
          if (slot.count <= 0) session.inventory[session.player.selectedSlot] = null;
          session.hunger = Math.min(20, session.hunger + heldDef.food);
          session.saturation = Math.min(20, (session.saturation || 0) + heldDef.food * 0.8);
          if (heldDef.effect) session.effects[heldDef.effect] = Math.max(session.effects[heldDef.effect] || 0, heldDef.duration || 15);
          SoundFX?.playEat();
          triggerSwing();
          renderStatusBars();
          refreshHotbarUi();
          if (session.javaWs && session.javaWs.readyState === 1) {
            session.javaWs.send(JSON.stringify({ type: 'use_item' }));
          }
          return;
        }
      }

      // 2. Check right-click pet taming / breeding / villager trade or entity interact
      if (session.mobs) {
        const hitMob = session.mobs.hitTest(
          session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
          dir.x, dir.y, dir.z, 4.2
        );
        if (hitMob) {
          const mob = hitMob.mob;
          if (mob.type === 'horse') {
            const res = session.mobs.tameOrTogglePet(mob, session.gameMode !== 'survival' ? true : heldId);
            if (res === 'tamed') {
              if (session.gameMode === 'survival' && (heldId === 121 || heldId === 131)) takeOneItem(heldId);
              spawnParticles(Math.floor(mob.x), Math.floor(mob.y + 1), Math.floor(mob.z), '#ef4444');
              SoundFX?.playCraft?.();
              triggerSwing();
              session.addChat('Horse', 'Tamed Horse! Right-click with a Saddle to ride.', '#fde047');
              return;
            }
            if (res === 'saddled') {
              if (session.gameMode === 'survival' && heldId === 169) takeOneItem(169);
              SoundFX?.playCraft?.();
              triggerSwing();
              session.addChat('Horse', 'Saddled Horse! Right-click to mount.', '#fde047');
              return;
            }
            if (res === 'ride') {
              session.player.x = mob.x; session.player.y = mob.y + 0.6; session.player.z = mob.z;
              session.player.ridingHorse = true;
              triggerSwing();
              session.addChat('Horse', 'Riding Horse! Press Sneak or Right-click to dismount.', '#38bdf8');
              return;
            }
            session.addChat('Horse', res === 'needs_saddle' ? 'Hold a Saddle (#169) to ride this Horse!' : 'Hold an Apple/Wheat or empty hand to tame Horse!', '#facc15');
            return;
          }
          if (mob.type === 'piglin') {
            if (heldId === 172) {
              if (session.gameMode === 'survival') takeOneItem(172);
              const barters = [178, 182, 23, 135, 173];
              const reward = barters[(Math.random() * barters.length) | 0];
              spawnDrop(reward, reward === 135 ? 6 : 1, mob.x, mob.y + 1.0, mob.z, (Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2, 0.15);
              SoundFX?.playCraft?.();
              triggerSwing();
              session.addChat('Piglin', `Piglin bartered ${getItemDef(reward)?.name || 'item'}!`, '#facc15');
            } else {
              session.addChat('Piglin', 'Hold a Gold Ingot (#172) to barter with Piglin.', '#fde047');
            }
            return;
          }
          if (mob.type === 'villager') {
            triggerSwing();
            openTradeModal();
            return;
          }
          if (mob.type === 'wolf' || mob.type === 'cat') {
            const tameItem = mob.type === 'cat' ? 160 : 139;
            const res = session.mobs.tameOrTogglePet(mob, session.gameMode !== 'survival' ? true : heldId);
            if (res === 'tamed') {
              if (session.gameMode === 'survival') takeOneItem(tameItem);
              spawnParticles(Math.floor(mob.x), Math.floor(mob.y + 1), Math.floor(mob.z), '#ef4444');
              SoundFX?.playCraft?.();
              triggerSwing();
              session.addChat('Pet', `Tamed a ${mob.name}! Right-click to toggle Sit / Follow.`, '#fde047');
              return;
            }
            if (res === 'sit' || res === 'follow') {
              triggerSwing();
              session.addChat('Pet', `${mob.name} is now ${res === 'sit' ? 'sitting' : 'following you'}!`, '#fde047');
              return;
            }
            if (res === 'needs_bone' || res === 'needs_fish') {
              session.addChat('Pet', res === 'needs_fish' ? 'Hold Raw Fish to tame this Cat!' : 'Hold a Bone to tame this Wolf!', '#facc15');
              return;
            }
          }
          if (session.mobs.breedMob(mob, heldId)) {
            if (session.gameMode === 'survival') takeOneItem(heldId);
            spawnParticles(Math.floor(mob.x), Math.floor(mob.y + 1), Math.floor(mob.z), '#f472b6');
            SoundFX?.playPickup?.();
            triggerSwing();
            return;
          }
        }
      }
      if (session.javaWs && session.javaWs.readyState === 1) {
        const rp = raycastRemoteEntity(4.2);
        if (rp) {
          triggerSwing();
          session.javaWs.send(JSON.stringify({ type: 'interact', entityId: rp.id, sneaking: keys.sneak }));
          return;
        }
      }

      // 2b. Empty Bucket (153) & Glass Bottle (173) scoop on Water (11) / Lava (49)
      if ((heldId === 153 || heldId === 173) && session.mode !== 'java-bridge') {
        const liqHit = session.world.raycast(
          session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
          dir.x, dir.y, dir.z, 5.0, true
        );
        if (heldId === 173 && liqHit.hit && liqHit.blockId === 11) {
          if (session.gameMode === 'survival') {
            takeOneItem(173);
            addToInventory(174, 1);
          }
          SoundFX?.playSplash?.();
          triggerSwing();
          return;
        }
        if (heldId === 153 && liqHit.hit && (liqHit.blockId === 11 || liqHit.blockId === 49)) {
          const scooped = liqHit.blockId;
          session.world.setBlock(liqHit.x, liqHit.y, liqHit.z, 0, true);
          if (session.mode === 'private') session.pendingEdits[`${liqHit.x},${liqHit.y},${liqHit.z}`] = 0;
          else if (session.p2pHost) session.p2pHost.sendHostBlock(liqHit.x, liqHit.y, liqHit.z, 0);
          else if (session.p2pClient) session.p2pClient.sendBlock(liqHit.x, liqHit.y, liqHit.z, 0);
          if (session.gameMode === 'survival') {
            const cur = session.inventory[session.player.selectedSlot];
            if (cur && cur.id === 153) {
              if (cur.count > 1) {
                cur.count--;
                addToInventory(scooped === 49 ? 155 : 154, 1);
              } else {
                session.inventory[session.player.selectedSlot] = { id: scooped === 49 ? 155 : 154, count: 1 };
              }
              refreshHotbarUi();
            }
          }
          SoundFX?.playSplash?.();
          triggerSwing();
          return;
        }
      }

      const hit = session.world.raycast(
        session.player.x, session.player.y + session.player.eyeHeight, session.player.z,
        dir.x, dir.y, dir.z, 5.0
      );

      if (!hit.hit) {
        if (session.javaWs && session.javaWs.readyState === 1 && heldId > 0) {
          triggerSwing();
          session.javaWs.send(JSON.stringify({ type: 'use_item' }));
        }
        return;
      }

      // 3. Interactive blocks (Door, Lever, Crafting Table, Chest, Furnace, Enchant, Anvil, Bed) when not sneaking
      const hitBlock = BLOCKS[hit.blockId];
      if (!keys.sneak && hitBlock?.interactive && session.mode !== 'java-bridge') {
        const k = `${hit.x},${hit.y},${hit.z}`;
        if (hitBlock.interactive === 'door') {
          const nextDoor = hit.blockId === 42 ? 43 : 42;
          const dm = session.world.getMeta(hit.x, hit.y, hit.z);
          session.world.setBlock(hit.x, hit.y, hit.z, nextDoor, true);
          if (dm) session.world.setMeta(hit.x, hit.y, hit.z, dm, true);
          if (session.mode === 'private') session.pendingEdits[k] = nextDoor;
          SoundFX?.playDoor();
          triggerSwing();
          return;
        }
        if (hitBlock.interactive === 'trapdoor') {
          const m = session.world.getMeta(hit.x, hit.y, hit.z);
          session.world.setMeta(hit.x, hit.y, hit.z, m ^ 4, true);
          if (session.mode === 'private') {
            const tntOut = [];
            session.world.updateRedstoneFrom(hit.x, hit.y, hit.z, session.pendingEdits, 14, tntOut);
          }
          SoundFX?.playDoor();
          triggerSwing();
          return;
        }
        if (hitBlock.interactive === 'button') {
          const m = session.world.getMeta(hit.x, hit.y, hit.z);
          session.world.setMeta(hit.x, hit.y, hit.z, m | 4, true);
          session.buttonTimers.push({ x: hit.x, y: hit.y, z: hit.z, t: 1.2 });
          if (session.mode === 'private') {
            const tntOut = [];
            session.world.updateRedstoneFrom(hit.x, hit.y, hit.z, session.pendingEdits, 14, tntOut);
            for (let i = 0; i < tntOut.length; i++) igniteTntAt(tntOut[i][0], tntOut[i][1], tntOut[i][2]);
          }
          SoundFX?.playClick?.();
          triggerSwing();
          return;
        }
        if (hitBlock.interactive === 'sign' && session.mode === 'private') {
          openSignModal(k);
          return;
        }
        if (hitBlock.interactive === 'lever') {
          const nextLever = hit.blockId === 57 ? 58 : 57;
          session.world.setBlock(hit.x, hit.y, hit.z, nextLever, true);
          if (session.mode === 'private') {
            session.pendingEdits[k] = nextLever;
            const tntOut = [];
            session.world.updateRedstoneFrom(hit.x, hit.y, hit.z, session.pendingEdits, 14, tntOut);
            for (let i = 0; i < tntOut.length; i++) igniteTntAt(tntOut[i][0], tntOut[i][1], tntOut[i][2]);
          }
          SoundFX?.playDoor();
          triggerSwing();
          return;
        }
        if (hitBlock.interactive === 'crafting') {
          setInventoryOpen(true, 3);
          return;
        }
        if (hitBlock.interactive === 'chest') {
          openChest(k);
          return;
        }
        if (hitBlock.interactive === 'furnace') {
          openFurnace(k);
          return;
        }
        if (hitBlock.interactive === 'enchant' && session.mode === 'private') {
          openEnchantModal(hit.x, hit.y, hit.z);
          return;
        }
        if (hitBlock.interactive === 'anvil' && session.mode === 'private') {
          openAnvilModal();
          return;
        }
        if (hitBlock.interactive === 'brewing' && session.mode === 'private') {
          openBrewModal();
          return;
        }
        if (hitBlock.interactive === 'smithing' && session.mode === 'private') {
          openSmithingModal();
          return;
        }
        if (hitBlock.interactive === 'beacon' && session.mode === 'private') {
          openBeaconModal(hit.x, hit.y, hit.z);
          return;
        }
        if (hitBlock.interactive === 'stonecutter' && session.mode === 'private') {
          openStonecutterModal();
          return;
        }
        if (hitBlock.interactive === 'shulker') {
          openChest(k, 'Shulker Box');
          return;
        }
        if (hitBlock.interactive === 'hopper' || hitBlock.interactive === 'dispenser') {
          openChest(k, hitBlock.name);
          return;
        }
        if (hitBlock.interactive === 'ender_chest') {
          openChest('ender_chest', 'Ender Chest', session.enderChest);
          return;
        }
        if (hitBlock.interactive === 'repeater') {
          const rm = session.world.getMeta(hit.x, hit.y, hit.z);
          const nextDelay = (((rm >> 3) + 1) & 1) << 3;
          session.world.setMeta(hit.x, hit.y, hit.z, (rm & 7) | nextDelay, true);
          if (session.mode === 'private') runRedstonePulse(hit.x, hit.y, hit.z);
          SoundFX?.playClick?.();
          triggerSwing();
          return;
        }
        if (hitBlock.interactive === 'jukebox') {
          const curDisc = session.containers[`juke_${k}`] || 0;
          if (curDisc) {
            addToInventory(curDisc, 1);
            delete session.containers[`juke_${k}`];
            SoundFX?.stopMusicDisc?.();
            session.addChat('Jukebox', `Ejected ${getItemDef(curDisc)?.name || 'Disc'}.`, '#38bdf8');
          } else if (heldId >= 320 && heldId <= 322) {
            if (session.gameMode === 'survival') takeOneItem(heldId);
            session.containers[`juke_${k}`] = heldId;
            SoundFX?.playMusicDisc?.(heldId);
            unlockAdvancement('jukebox');
            session.addChat('Jukebox', `Now Playing: ${getItemDef(heldId)?.name}!`, '#c084fc');
          } else {
            session.addChat('Jukebox', 'Hold a Music Disc (#320-#322) and right-click to play!', '#facc15');
          }
          triggerSwing();
          return;
        }
        if (hitBlock.interactive === 'campfire') {
          const cookRec = SMELT_RECIPES[heldId];
          if (cookRec && (heldId === 122 || heldId === 124 || heldId === 157 || heldId === 160 || heldId === 164)) {
            if (session.gameMode === 'survival') takeOneItem(heldId);
            session.campfires[k] = { out: cookRec.out, timer: 4.0, x: hit.x, y: hit.y, z: hit.z };
            SoundFX?.playPlace?.('wood');
            triggerSwing();
            session.addChat('Campfire', `Cooking ${getItemDef(heldId)?.name}...`, '#fb923c');
            return;
          }
        }
        if (hitBlock.interactive === 'bed' && session.mode === 'private') {
          session.spawnPoint = { x: hit.x + 0.5, y: hit.y + 1.0, z: hit.z + 0.5 };
          if (session.world.dayTime >= 12500 && session.world.dayTime <= 23500) {
            $('sleep-fade')?.classList.add('active');
            setTimeout(() => {
              session.world.dayTime = 1000;
              session.world.weather = 'clear';
              session.addChat('Bed', 'Slept through the night! Spawn point set.', '#facc15');
              setTimeout(() => $('sleep-fade')?.classList.remove('active'), 300);
            }, 460);
          } else {
            session.addChat('Bed', 'Respawn point set!', '#facc15');
          }
          return;
        }
      }

      // 3b. Tool interactions: Hoe -> Farmland, Flint & Steel -> TNT / Portal, Bone -> Fertilize, Water/Lava Bucket -> Liquid
      if (session.mode === 'private') {
        if ((heldId === 132 || heldId === 133) && (hit.blockId === 1 || hit.blockId === 2)) {
          if (session.world.getBlock(hit.x, hit.y + 1, hit.z) === 0) {
            session.world.setBlock(hit.x, hit.y, hit.z, 50, true);
            session.pendingEdits[`${hit.x},${hit.y},${hit.z}`] = 50;
            SoundFX?.playPlace('dirt');
            triggerSwing();
            damageHeldTool(1);
            return;
          }
        }
        if (heldId === 136 && hit.blockId === 67) {
          igniteTntAt(hit.x, hit.y, hit.z);
          triggerSwing();
          damageHeldTool(1);
          return;
        }
        if (heldId === 136 && hit.blockId === 23) {
          const ix = hit.x + hit.nx, iy = hit.y + hit.ny, iz = hit.z + hit.nz;
          if (session.world.tryIgnitePortal(ix, iy, iz, session.pendingEdits)) {
            SoundFX?.playPortal?.();
            triggerSwing();
            damageHeldTool(1);
            session.addChat('Portal', 'Nether Portal ignited! Step inside to travel.', '#c084fc');
            return;
          }
        }
        if (heldId === 136) {
          const fx = hit.x + hit.nx, fy = hit.y + hit.ny, fz = hit.z + hit.nz;
          if (fy >= 1 && fy < 127 && session.world.getBlock(fx, fy, fz) === 0) {
            session.world.setBlock(fx, fy, fz, 217, true);
            session.pendingEdits[`${fx},${fy},${fz}`] = 217;
            session.fires.add(`${fx},${fy},${fz}`);
            SoundFX?.playClick?.();
            triggerSwing();
            damageHeldTool(1);
            return;
          }
        }
        if (heldId === 139 && (hit.blockId === 51 || hit.blockId === 52 || hit.blockId === 54 || hit.blockId === 81 || hit.blockId === 82 || hit.blockId === 323)) {
          let grew = false;
          if (hit.blockId === 51 || hit.blockId === 52) {
            const nextCrop = hit.blockId === 51 ? 52 : 53;
            session.world.setBlock(hit.x, hit.y, hit.z, nextCrop, true);
            session.pendingEdits[`${hit.x},${hit.y},${hit.z}`] = nextCrop;
            grew = true;
          } else {
            grew = session.world.growTreeAt(hit.x, hit.y, hit.z, hit.blockId, session.pendingEdits);
            if (grew) session.crops.delete(`${hit.x},${hit.y},${hit.z}`);
          }
          if (grew) {
            spawnParticles(hit.x, hit.y, hit.z, '#84cc16');
            takeOneItem(139);
            triggerSwing();
            return;
          }
        }
        if (heldId === 170 && hit.blockId === 83) {
          session.player.x = hit.x + 0.5;
          session.player.y = hit.y + 0.15;
          session.player.z = hit.z + 0.5;
          session.player.inMinecart = true;
          session.player.vy = 0;
          triggerSwing();
          SoundFX?.playPlace('stone');
          session.addChat('Minecart', 'Riding Minecart! Sneak or Right-click to dismount.', '#38bdf8');
          return;
        }
        if (heldId === 154 || heldId === 155) {
          const lx = hit.x + hit.nx, ly = hit.y + hit.ny, lz = hit.z + hit.nz;
          if (ly >= 1 && ly < 127) {
            const liqId = heldId === 155 ? 49 : 11;
            session.world.setBlock(lx, ly, lz, liqId, true);
            session.pendingEdits[`${lx},${ly},${lz}`] = liqId;
            if (liqId === 11) session.world.flowWaterFrom(lx, ly, lz, 12, session.pendingEdits);
            else session.world.flowLavaFrom(lx, ly, lz, 6, session.pendingEdits);
            if (session.gameMode === 'survival') {
              session.inventory[session.player.selectedSlot] = { id: 153, count: 1 };
              refreshHotbarUi();
            }
            SoundFX?.playSplash?.();
            triggerSwing();
            return;
          }
        }
      }

      // 4. Normal block placement (plus Seeds -> Wheat Crop, Redstone Dust -> Redstone Wire)
      let placeId = heldId;
      let survSlot = null;
      if (session.gameMode === 'survival') {
        survSlot = session.inventory[session.player.selectedSlot];
        if (!survSlot || survSlot.count <= 0) {
          if (session.javaWs && session.javaWs.readyState === 1) {
            triggerSwing();
            session.javaWs.send(JSON.stringify({ type: 'place', x: hit.x, y: hit.y, z: hit.z, face: normalToFace(hit.nx, hit.ny, hit.nz) }));
          }
          return;
        }
        placeId = survSlot.id;
      } else {
        placeId = session.hotbar[session.player.selectedSlot];
      }

      if (placeId === 130 && hit.blockId === 50 && hit.ny === 1) placeId = 51;
      else if (placeId === 163 && hit.blockId === 50 && hit.ny === 1) placeId = 77;
      else if (placeId === 164 && hit.blockId === 50 && hit.ny === 1) placeId = 78;
      else if (placeId === 323) placeId = 323;
      else if (placeId === 137) placeId = 55;
      else if (!BLOCKS[placeId]) {
        if (session.javaWs && session.javaWs.readyState === 1) {
          triggerSwing();
          session.javaWs.send(JSON.stringify({ type: 'place', x: hit.x, y: hit.y, z: hit.z, face: normalToFace(hit.nx, hit.ny, hit.nz) }));
        }
        return;
      }

      const placeBlock = BLOCKS[placeId];
      if (!placeBlock || placeBlock.id === 0) return;

      const tx = hit.x + hit.nx;
      const ty = hit.y + hit.ny;
      const tz = hit.z + hit.nz;
      if (placeId === 323) {
        if (session.mode === 'private' && session.world.growTreeAt(tx, ty, tz, 323, session.pendingEdits)) {
          SoundFX?.playPlace?.('grass');
          triggerSwing();
          unlockAdvancement('cherry');
          if (session.gameMode === 'survival') takeOneItem(323);
        }
        return;
      }
      if (ty < 1 || ty >= 128) return;
      if (placeBlock.solid && session.player.wouldBlockOverlap(tx, ty, tz)) return;
      const existing = session.world.getBlock(tx, ty, tz);
      if (existing !== 0 && !(BLOCKS[existing] && BLOCKS[existing].liquid)) return;

      triggerSwing();
      let placeMeta = 0;
      if (placeId === 66 || placeId === 75) {
        if (hit.nz > 0) placeMeta = 0;
        else if (hit.nx < 0) placeMeta = 1;
        else if (hit.nz < 0) placeMeta = 2;
        else if (hit.nx > 0) placeMeta = 3;
        else placeMeta = yawToDir(session.player.yaw, true);
      } else if (placeBlock.directional || placeId === 76) {
        placeMeta = yawToDir(session.player.yaw, true);
      } else if (placeId === 41 || placeId === 42 || placeId === 39 || placeId === 74) {
        placeMeta = yawToDir(session.player.yaw, false);
      }
      session.world.setBlock(tx, ty, tz, placeId, true);
      if (placeMeta) session.world.setMeta(tx, ty, tz, placeMeta, true);
      SoundFX?.playPlace(placeBlock.mat);
      const placedShulkerItems = (placeId === 202 && survSlot?.shulkerItems) ? survSlot.shulkerItems.slice() : null;
      if (session.gameMode === 'survival' && survSlot) {
        survSlot.count--;
        if (survSlot.count <= 0) session.inventory[session.player.selectedSlot] = null;
        refreshHotbarUi();
      }
      if (session.mode === 'private' || session.mode === 'p2p-host') {
        session.pendingEdits[`${tx},${ty},${tz}`] = placeId;
        if (placeId === 38 && !session.containers[`${tx},${ty},${tz}`]) {
          session.containers[`${tx},${ty},${tz}`] = new Array(27).fill(null);
        }
        if (placeId === 202) {
          session.containers[`${tx},${ty},${tz}`] = placedShulkerItems || new Array(27).fill(null);
        }
        if ((placeId === 214 || placeId === 215) && !session.containers[`${tx},${ty},${tz}`]) {
          session.containers[`${tx},${ty},${tz}`] = new Array(27).fill(null);
        }
        if (placeId === 51 || placeId === 52 || placeId === 54 || placeId === 79 || placeId === 81 || placeId === 82) {
          session.crops.add(`${tx},${ty},${tz}`);
        }
        if (placeId === 10 || placeId === 20 || placeId === 221) {
          session.world.settleGravityFrom(tx, ty, tz, session.pendingEdits);
        }
        if (placeId === 11) session.world.flowWaterFrom(tx, ty, tz, 14, session.pendingEdits);
        if (placeId === 49) session.world.flowLavaFrom(tx, ty, tz, 6, session.pendingEdits);
        if (isRedstoneBlockId(placeId)) {
          runRedstonePulse(tx, ty, tz);
          if (placeId === 85) SoundFX?.playPiston?.();
        }
        if (placeId === 76) openSignModal(`${tx},${ty},${tz}`);
        // Wither T-pattern summon check when placing Wither Skull (222) onto Soul Sand (64)
        if (placeId === 222 && session.mobs && session.world.getBlock(tx, ty - 1, tz) === 64 && session.world.getBlock(tx, ty - 2, tz) === 64) {
          const armX = session.world.getBlock(tx - 1, ty - 1, tz) === 64 && session.world.getBlock(tx + 1, ty - 1, tz) === 64;
          const armZ = session.world.getBlock(tx, ty - 1, tz - 1) === 64 && session.world.getBlock(tx, ty - 1, tz + 1) === 64;
          if (armX || armZ) {
            const clearT = [[tx, ty, tz], [tx, ty - 1, tz], [tx, ty - 2, tz]];
            if (armX) clearT.push([tx - 1, ty - 1, tz], [tx + 1, ty - 1, tz]);
            else clearT.push([tx, ty - 1, tz - 1], [tx, ty - 1, tz + 1]);
            for (const [cx0, cy0, cz0] of clearT) {
              session.world.setBlock(cx0, cy0, cz0, 0, true);
              session.pendingEdits[`${cx0},${cy0},${cz0}`] = 0;
            }
            session.mobs.spawnMob('wither', tx + 0.5, ty + 0.5, tz + 0.5);
            SoundFX?.playWither?.();
            session.addChat('Boss', 'The Wither has been summoned!', '#f87171');
          }
        }
        if (session.p2pHost) session.p2pHost.sendHostBlock(tx, ty, tz, placeId, placeMeta);
      } else if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'place', x: hit.x, y: hit.y, z: hit.z, face: normalToFace(hit.nx, hit.ny, hit.nz) }));
      } else if (session.ws && session.ws.readyState === 1) {
        session.ws.send(JSON.stringify({ type: 'block_set', x: tx, y: ty, z: tz, blockId: placeId }));
      } else if (session.p2pHost) {
        session.p2pHost.sendHostBlock(tx, ty, tz, placeId, placeMeta);
      } else if (session.p2pClient) {
        session.p2pClient.sendBlock(tx, ty, tz, placeId, placeMeta);
      }
    }

    async function savePrivateWorld() {
      if ((session.mode !== 'private' && !(session.mode === 'p2p-host' && session.worldId))) return;
      const edits = session.pendingEdits;
      session.pendingEdits = {};
      const payload = {
        dayTime: session.world.dayTime,
        player: {
          x: session.player.x, y: session.player.y, z: session.player.z,
          yaw: session.player.yaw, pitch: session.player.pitch,
          gameMode: session.gameMode,
          difficulty: session.difficulty || 'normal',
          worldType: session.worldType || 'default',
          bonusChestPending: false,
          spawnedInWorld: true,
          health: session.health,
          hunger: session.hunger,
          saturation: session.saturation,
          xp: session.xp,
          xpLevel: session.xpLevel,
          armor: session.armor,
          offhand: session.offhand,
          enderChest: session.enderChest,
          guestInventories: session.guestInventories || {},
          brewFuel: session.brewFuel || 0,
          beacon: session.beacon || null,
          dimension: session.dimension,
          netherEdits: session.world.allNetherEdits || {},
          endEdits: session.world.allEndEdits || {},
          metaEdits: session.world.allMetaEdits || {},
          netherMetaEdits: session.world.allNetherMetaEdits || {},
          endMetaEdits: session.world.allEndMetaEdits || {},
          spawnPoint: session.spawnPoint,
          containers: session.containers,
          signs: session.signs,
          effects: session.effects,
          dragonDefeated: Boolean(session.dragonDefeated || session.mobs?.dragonDefeated),
          advancements: Array.from(session.advancements || []),
          inventory: session.inventory
        },
        edits: session.dimension === 'overworld' ? edits : {}
      };
      await getStore().saveWorld(session.worldId, payload).catch(() => {});
    }

    const autoSaveId = (session.mode === 'private' || (session.mode === 'p2p-host' && session.worldId)) ? setInterval(savePrivateWorld, 20000) : null;

    // Hotbar tap on phones
    const hotbarEl = $('hotbar');
    const onHotbarClick = (e) => {
      const slotEl = e.target.closest('.slot');
      if (!slotEl) return;
      const idx = Array.prototype.indexOf.call(hotbarEl.children, slotEl);
      if (idx >= 0) updateHotbarDom(idx);
    };
    hotbarEl.addEventListener('click', onHotbarClick);

    // Minecraft Bedrock Cross D-Pad (Thumb-Slide + Double-Tap Forward Sprint)
    const dpadEl = $('mc-dpad');
    const dpadGrid = dpadEl?.querySelector('.dpad-grid');
    let dpadTouchId = null;
    let lastForwardTap = 0;
    let dpadSprintLatch = false;

    const updateDpad = (clientX, clientY) => {
      if (!dpadGrid) return;
      const rect = dpadGrid.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dead = rect.width * 0.16;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const fwd = dy < -dead;
      const bak = dy > dead;
      const lft = dx < -dead;
      const rgt = dx > dead;
      keys.forward = fwd;
      keys.back = bak;
      keys.left = lft;
      keys.right = rgt;
      if (!fwd) dpadSprintLatch = false;
      keys.sprint = touchSprint || (dpadSprintLatch && fwd && (session.gameMode !== 'survival' || session.hunger > 6));
      $('dpad-up')?.classList.toggle('pressed', fwd);
      $('dpad-down')?.classList.toggle('pressed', bak);
      $('dpad-left')?.classList.toggle('pressed', lft);
      $('dpad-right')?.classList.toggle('pressed', rgt);
    };

    const resetDpad = () => {
      dpadTouchId = null;
      dpadSprintLatch = false;
      keys.forward = keys.back = keys.left = keys.right = false;
      keys.sprint = touchSprint;
      $('dpad-up')?.classList.remove('pressed');
      $('dpad-down')?.classList.remove('pressed');
      $('dpad-left')?.classList.remove('pressed');
      $('dpad-right')?.classList.remove('pressed');
    };

    const onDpadStart = (e) => {
      if (e.target.closest('#btn-sneak') || e.target.closest('#btn-sprint')) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      dpadTouchId = t.identifier;
      const prevFwd = keys.forward;
      updateDpad(t.clientX, t.clientY);
      if (keys.forward && !prevFwd) {
        const now = performance.now();
        if (now - lastForwardTap <= 280) {
          dpadSprintLatch = true;
          keys.sprint = session.gameMode !== 'survival' || session.hunger > 6;
          lastForwardTap = 0;
        } else {
          lastForwardTap = now;
        }
      }
    };
    const onDpadMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === dpadTouchId) {
          e.preventDefault();
          updateDpad(t.clientX, t.clientY);
        }
      }
    };
    const onDpadEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === dpadTouchId) resetDpad();
      }
    };
    if (dpadEl) {
      dpadEl.addEventListener('touchstart', onDpadStart, { passive: false });
      dpadEl.addEventListener('touchmove', onDpadMove, { passive: false });
      dpadEl.addEventListener('touchend', onDpadEnd);
      dpadEl.addEventListener('touchcancel', onDpadEnd);
    }

    // First-Time Mobile Control Picker
    const pickerEl = $('touch-picker-overlay');
    if (pickerEl) {
      pickerEl.querySelectorAll('[data-pick]').forEach((card) => {
        card.onclick = () => {
          settings.touchStyle = card.dataset.pick || 'joy_crosshair';
          settings.pickedTouchOnce = true;
          saveSettings(settings);
          touchPickerOpen = false;
          pickerEl.classList.add('hidden');
          syncTouchVisibility();
          syncHudVisibility();
        };
      });
      if (isTouchActive() && !settings.pickedTouchOnce) {
        touchPickerOpen = true;
        pickerEl.classList.remove('hidden');
        syncTouchVisibility();
        syncHudVisibility();
      }
    }

    // Floating / Fixed 360° Analog Push-to-Sprint Joystick & Mode-Aware Look Zone
    const joyZone = $('joy-zone');
    const joyBase = $('joy-base');
    const joyKnob = $('joy-knob');
    const joySprintTag = $('joy-sprint-tag');
    let joyTouchId = null;
    let joySprint = false;
    let joyCenterX = 0, joyCenterY = 0;
    let lookTouchId = null;
    let lookLastX = 0, lookLastY = 0;
    let lookStartX = 0, lookStartY = 0, lookStartTime = 0, lookMoved = false;
    let lookHoldTimer = null, lookHoldMining = false;

    const updateJoy = (clientX, clientY) => {
      const w = joyBase.offsetWidth || 112;
      const maxR = w * 0.42;
      let dx = clientX - joyCenterX;
      let dy = clientY - joyCenterY;
      const dist = Math.hypot(dx, dy);
      const sprintAllowed = session.gameMode !== 'survival' || session.hunger > 6;
      joySprint = Boolean(sprintAllowed && dist >= maxR * 1.15 && dy < -maxR * 0.45);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const nx = Math.max(-1, Math.min(1, dx / maxR));
      const ny = Math.max(-1, Math.min(1, dy / maxR));
      keys.analogX = Math.abs(nx) < 0.08 ? 0 : nx;
      keys.analogY = Math.abs(ny) < 0.08 ? 0 : ny;
      keys.forward = ny < -0.35;
      keys.back = ny > 0.35;
      keys.left = nx < -0.35;
      keys.right = nx > 0.35;
      keys.sprint = touchSprint || joySprint;
      joyBase.classList.toggle('sprinting', joySprint);
      joySprintTag?.classList.toggle('hidden', !joySprint);
    };

    const resetJoy = () => {
      joyTouchId = null;
      joySprint = false;
      keys.analogX = 0;
      keys.analogY = 0;
      keys.forward = keys.back = keys.left = keys.right = false;
      keys.sprint = touchSprint;
      joyKnob.style.transform = 'translate(0px, 0px)';
      joyBase.style.left = '';
      joyBase.style.top = '';
      joyBase.style.bottom = '';
      joyBase.classList.remove('sprinting');
      joySprintTag?.classList.add('hidden');
    };

    const onJoyStart = (e) => {
      e.preventDefault();
      const t = e.changedTouches[0];
      joyTouchId = t.identifier;
      const size = joyBase.offsetWidth || 112;
      const half = size * 0.5;
      if (settings.floatingJoy !== false) {
        const minX = half + 12;
        const maxX = Math.max(minX, window.innerWidth * 0.42 - half);
        const minY = half + 54;
        const maxY = Math.max(minY, window.innerHeight - half - 58);
        joyCenterX = Math.max(minX, Math.min(maxX, t.clientX));
        joyCenterY = Math.max(minY, Math.min(maxY, t.clientY));
        joyBase.style.left = `${(joyCenterX - half).toFixed(0)}px`;
        joyBase.style.top = `${(joyCenterY - half).toFixed(0)}px`;
        joyBase.style.bottom = 'auto';
      } else {
        const rect = joyBase.getBoundingClientRect();
        joyCenterX = rect.left + rect.width / 2;
        joyCenterY = rect.top + rect.height / 2;
      }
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

    if (joyZone) {
      joyZone.addEventListener('touchstart', onJoyStart, { passive: false });
      joyZone.addEventListener('touchmove', onJoyMove, { passive: false });
      joyZone.addEventListener('touchend', onJoyEnd);
      joyZone.addEventListener('touchcancel', onJoyEnd);
    }

    const lookZone = $('touch-look-zone');
    const clearLookHold = () => {
      if (lookHoldTimer) {
        clearTimeout(lookHoldTimer);
        lookHoldTimer = null;
      }
      if (lookHoldMining) {
        lookHoldMining = false;
        touchMining = false;
      }
    };
    const onLookStart = (e) => {
      e.preventDefault();
      if (lookTouchId === null) {
        const t = e.changedTouches[0];
        lookTouchId = t.identifier;
        lookLastX = t.clientX;
        lookLastY = t.clientY;
        lookStartX = t.clientX;
        lookStartY = t.clientY;
        lookStartTime = performance.now();
        lookMoved = false;
        clearLookHold();
        const tapScreenEnabled = (settings.touchStyle || 'joy_crosshair') !== 'joy_crosshair';
        if (tapScreenEnabled) {
          lookHoldTimer = setTimeout(() => {
            lookHoldTimer = null;
            if (!lookMoved && session.running && !isAnyModalOpen()) {
              if (tryAttackEntity()) return;
              if (session.gameMode === 'survival') {
                lookHoldMining = true;
                touchMining = true;
              } else {
                breakTargetBlock();
              }
            }
          }, 260);
        }
      }
    };
    const onLookMove = (e) => {
      const touchSens = (settings.sensitivity || 0.16) * 2.0;
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          e.preventDefault();
          if (!lookMoved && Math.hypot(t.clientX - lookStartX, t.clientY - lookStartY) > 10) {
            lookMoved = true;
            clearLookHold();
          }
          const dx = t.clientX - lookLastX;
          const dy = t.clientY - lookLastY;
          lookLastX = t.clientX;
          lookLastY = t.clientY;
          session.player.addLook(dx * touchSens, dy * touchSens);
        }
      }
    };
    const onLookEnd = (e) => {
      const tapScreenEnabled = (settings.touchStyle || 'joy_crosshair') !== 'joy_crosshair';
      for (const t of e.changedTouches) {
        if (t.identifier === lookTouchId) {
          const wasMining = lookHoldMining;
          clearLookHold();
          if (tapScreenEnabled && !wasMining && !lookMoved && performance.now() - lookStartTime < 260 && session.running && !isAnyModalOpen()) {
            placeTargetBlock();
          }
          lookTouchId = null;
        }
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
        if (tryAttackEntity()) return;
        if (session.gameMode === 'survival') touchMining = true;
        else breakTargetBlock();
      },
      () => { touchMining = false; }
    );
    bindHoldBtn(
      $('btn-place'),
      () => {
        if (getHeldItemId() === 134 && !isAnyModalOpen()) {
          session.bowCharging = true;
          session.bowCharge = 0.1;
          SoundFX?.playBowDraw?.();
        } else {
          placeTargetBlock();
        }
      },
      () => {
        if (session.bowCharging) {
          const c = session.bowCharge;
          session.bowCharging = false;
          session.bowCharge = 0;
          shootPlayerArrow(c);
        }
      }
    );
    const toggleCameraMode = () => {
      session.cameraMode = ((session.cameraMode | 0) + 1) % 3;
      const lbl = session.cameraMode === 0 ? '1st Person' : (session.cameraMode === 1 ? '3rd Person Back' : '3rd Person Front');
      session.addChat('Camera', `View: ${lbl}`, '#38bdf8');
    };
    if ($('cam-mode-btn')) $('cam-mode-btn').onclick = toggleCameraMode;
    $('btn-drop').onclick = () => dropActiveItem(false);
    const toggleTouchSneak = (e) => {
      e?.preventDefault?.();
      e?.stopPropagation?.();
      touchSneak = !touchSneak;
      keys.sneak = touchSneak;
      $('btn-sneak')?.classList.toggle('active', touchSneak);
      $('btn-sneak-right')?.classList.toggle('active', touchSneak);
    };
    $('btn-sneak')?.addEventListener('touchstart', toggleTouchSneak, { passive: false });
    if ($('btn-sneak')) $('btn-sneak').onclick = (e) => { if (e.pointerType !== 'touch') toggleTouchSneak(e); };
    $('btn-sneak-right')?.addEventListener('touchstart', toggleTouchSneak, { passive: false });
    if ($('btn-sneak-right')) $('btn-sneak-right').onclick = (e) => { if (e.pointerType !== 'touch') toggleTouchSneak(e); };
    $('btn-sprint').onclick = () => {
      touchSprint = !touchSprint;
      if (touchSprint && session.gameMode === 'survival' && session.hunger <= 6) touchSprint = false;
      keys.sprint = touchSprint;
      $('btn-sprint').classList.toggle('active', touchSprint);
    };
    let lastTouchJumpTap = 0;
    bindHoldBtn($('btn-jump'), () => {
      const now = performance.now();
      if (now - lastTouchJumpTap <= 280) {
        if (!session.player.onGround && !session.player.flying && session.armor?.[1]?.id === 310) {
          session.player.gliding = !session.player.gliding;
          session.addChat('Elytra', session.player.gliding ? 'Gliding active! Use Firework Rocket to boost!' : 'Elytra closed.', '#67e8f9');
        } else if (session.gameMode !== 'survival' || session.allowServerFly) {
          session.player.flying = !session.player.flying;
          syncTouchVisibility();
        }
        lastTouchJumpTap = 0;
      } else {
        lastTouchJumpTap = now;
      }
      keys.jump = true;
    }, () => { keys.jump = false; });
    bindHoldBtn($('btn-down'), () => { keys.sneak = true; }, () => { keys.sneak = touchSneak; });
    $('btn-fly').onclick = () => {
      if (session.gameMode === 'survival' && !session.allowServerFly) return;
      session.player.flying = !session.player.flying;
      syncTouchVisibility();
    };

    const syncFullscreenUi = () => {
      const fs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if ($('fullscreen-btn')) $('fullscreen-btn').textContent = fs ? '⤢' : '⛶';
      resize();
    };

    const toggleFullscreen = async () => {
      const doc = document;
      const root = doc.documentElement;
      const isFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      if (isFs) {
        try {
          await (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc);
        } catch {}
        syncFullscreenUi();
        return;
      }
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      if (typeof req === 'function') {
        try {
          await req.call(root, { navigationUI: 'hide' });
          screen.orientation?.lock?.('landscape').catch(() => {});
          syncFullscreenUi();
          return;
        } catch {}
      }
      window.scrollTo(0, 1);
      resize();
      session.addChat('Fullscreen', 'On iPhone/iPad Safari, tap Share → "Add to Home Screen" for true 100% fullscreen!', '#38bdf8');
    };

    if ($('fullscreen-btn')) $('fullscreen-btn').onclick = toggleFullscreen;
    if ($('pause-fullscreen-btn')) $('pause-fullscreen-btn').onclick = toggleFullscreen;
    document.addEventListener('fullscreenchange', syncFullscreenUi);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUi);

    const SLASH_HINTS = [
      '/gamemode creative', '/gamemode survival', '/gm c', '/gm s',
      '/time day', '/time night', '/time sunset',
      '/weather clear', '/weather rain', '/weather thunder',
      '/dim overworld', '/dim nether', '/dim end',
      '/tp ', '/give ', '/summon ',
      '/fly', '/heal', '/spawn', '/seed', '/kill', '/help'
    ];

    function updateChatHints(val) {
      const box = $('chat-hints');
      if (!box) return;
      if (!val || !val.startsWith('/')) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }
      const q = val.toLowerCase();
      const matches = SLASH_HINTS.filter((c) => c.startsWith(q)).slice(0, 6);
      if (matches.length === 0) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }
      box.innerHTML = '';
      for (const cmd of matches) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chat-hint-btn';
        b.textContent = cmd;
        b.onclick = () => {
          $('chat-input').value = cmd;
          $('chat-input').focus();
          updateChatHints(cmd);
        };
        box.appendChild(b);
      }
      box.classList.remove('hidden');
    }

    const onChatInput = () => updateChatHints($('chat-input').value);

    const openChat = (prefill = '') => {
      session.chatOpen = true;
      session.invOpen = false;
      $('inventory-overlay').classList.add('hidden');
      clearInputs();
      $('chat-form').classList.remove('hidden');
      $('chat-input').value = prefill;
      updateChatHints(prefill);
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
        !isAnyModalOpen()
      ) {
        setPaused(true);
      }
    };
    const onMouseMove = (e) => {
      if (document.pointerLockElement !== canvas || isAnyModalOpen()) return;
      const sens = settings.sensitivity || 0.16;
      session.player.addLook(e.movementX * sens, e.movementY * sens);
    };
    const onMouseDown = (e) => {
      if (!session.running || isAnyModalOpen() || isTouchActive()) return;
      if (document.pointerLockElement !== canvas) {
        safePointerLock();
        return;
      }
      if (e.button === 1) {
        e.preventDefault();
        pickTargetBlock();
        return;
      }
      if (e.button === 0) {
        if (tryAttackEntity()) return;
        if (session.gameMode !== 'survival') {
          breakTargetBlock();
        }
        mouseHeld = 0;
        mouseHoldTimer = 0.18;
      } else if (e.button === 2) {
        if (getHeldItemId() === 134) {
          session.bowCharging = true;
          session.bowCharge = 0.1;
          SoundFX?.playBowDraw?.();
        } else {
          placeTargetBlock();
        }
        mouseHeld = 2;
        mouseHoldTimer = 0.18;
      }
    };
    const onMouseUp = (e) => {
      if (e.button === 2 && session.bowCharging) {
        const c = session.bowCharge;
        session.bowCharging = false;
        session.bowCharge = 0;
        shootPlayerArrow(c);
      }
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
        if (e.code === 'Tab') {
          e.preventDefault();
          const firstHint = $('chat-hints')?.querySelector('.chat-hint-btn');
          if (firstHint) {
            $('chat-input').value = firstHint.textContent;
            updateChatHints(firstHint.textContent);
          }
          return;
        }
        if (e.code === 'Escape') {
          session.chatOpen = false;
          $('chat-form').classList.add('hidden');
          $('chat-input').value = '';
          updateChatHints('');
          syncHudVisibility();
          syncTouchVisibility();
          if (!isTouchActive()) safePointerLock();
        }
        return;
      }

      if (activeChestKey || activeFurnaceKey || activeEnchantOpen || activeAnvilOpen || activeTradeOpen || activeSignKey || activeBrewOpen || activeServerWin) {
        if (e.code === 'Escape' || e.code === 'KeyE') {
          e.preventDefault();
          closeAuxiliaryWindows(true);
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
          if (now - lastWTap <= 260 && (session.gameMode !== 'survival' || session.hunger > 6)) {
            sprintLatch = true;
            lastWTap = 0;
          } else {
            lastWTap = now;
          }
        }
        keys.forward = true;
        keys.sprint = (ctrlHeld || sprintLatch) && (session.gameMode !== 'survival' || session.hunger > 6);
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
            if (!session.player.onGround && !session.player.flying && session.armor?.[1]?.id === 310) {
              session.player.gliding = !session.player.gliding;
              session.addChat('Elytra', session.player.gliding ? 'Gliding active! Right-click Firework Rocket to boost!' : 'Elytra closed.', '#67e8f9');
            } else if (session.gameMode !== 'survival' || session.allowServerFly) {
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
        keys.sprint = session.gameMode !== 'survival' || session.hunger > 6;
      } else if (e.code === 'KeyF') {
        if (session.gameMode === 'survival' && !session.allowServerFly) {
          session.addChat('Survival', 'Fly is disabled in Survival. Use /gm c for Creative.', '#facc15');
        } else {
          session.player.flying = !session.player.flying;
          syncTouchVisibility();
        }
      } else if (e.code === 'KeyE' || e.code === 'KeyB') {
        e.preventDefault();
        setInventoryOpen(true);
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        dropActiveItem(ctrlHeld);
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        if (session.gameMode === 'survival' || session.mode === 'java-bridge') dropActiveItem(ctrlHeld);
        else pickTargetBlock();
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
      } else if (e.code === 'F5') {
        e.preventDefault();
        toggleCameraMode();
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

    const findItemIdByQuery = (q) => {
      if (/^\d+$/.test(q)) return Number(q);
      const norm = q.toLowerCase().replace(/[\s_-]+/g, '');
      for (const b of Object.values(BLOCKS)) {
        if (b && b.id > 0 && b.name.toLowerCase().replace(/[\s_-]+/g, '') === norm) return b.id;
      }
      for (const it of Object.values(ITEMS)) {
        if (it && it.name.toLowerCase().replace(/[\s_-]+/g, '') === norm) return it.id;
      }
      return 0;
    };

    const onChatSubmit = (e) => {
      e.preventDefault();
      const text = $('chat-input').value.trim();
      $('chat-input').value = '';
      updateChatHints('');
      session.chatOpen = false;
      $('chat-form').classList.add('hidden');
      syncHudVisibility();
      syncTouchVisibility();
      if (!isTouchActive()) safePointerLock();
      if (!text) return;

      if (session.mode === 'private' || (session.mode === 'p2p-host' && text.startsWith('/'))) {
        const lower = text.toLowerCase();
        if (lower.startsWith('/time ')) {
          const arg = lower.slice(6).trim();
          const presets = { day: 6000, noon: 6000, sunset: 12000, night: 18000, sunrise: 23000 };
          const nextT = arg in presets ? presets[arg] : Number(arg);
          if (Number.isFinite(nextT)) {
            session.world.dayTime = ((nextT | 0) % 24000 + 24000) % 24000;
            if (session.p2pHost) session.p2pHost.sendHostTime(session.world.dayTime);
            session.addChat('World', `Time set to ${session.world.dayTime}`, '#facc15');
          } else {
            session.addChat('World', 'Usage: /time <day|night|sunset|sunrise|0..24000>', '#f87171');
          }
        } else if (lower.startsWith('/weather ')) {
          const arg = lower.slice(9).trim();
          if (arg === 'clear' || arg === 'rain' || arg === 'thunder') {
            session.world.weather = arg;
            session.p2pHost?.sendWeather?.(arg);
            session.addChat('World', `Weather set to ${arg}`, '#38bdf8');
          } else {
            session.addChat('World', 'Usage: /weather <clear|rain|thunder>', '#f87171');
          }
        } else if (lower.startsWith('/dim ')) {
          const d = lower.slice(5).trim();
          if (d === 'overworld' || d === 'nether' || d === 'end') switchDimension(d);
          else session.addChat('World', 'Usage: /dim <overworld|nether|end>', '#f87171');
        } else if (lower === '/fly') {
          if (session.gameMode === 'survival') {
            session.addChat('Survival', 'Fly is disabled in Survival. Use /gamemode creative first.', '#f87171');
          } else {
            session.player.flying = !session.player.flying;
            syncTouchVisibility();
            session.addChat('World', `Fly: ${session.player.flying ? 'ON' : 'OFF'}`, '#facc15');
          }
        } else if (lower === '/gamemode survival' || lower === '/gm s' || lower === '/gm 0') {
          applyGameMode('survival');
          session.addChat('World', 'Game Mode: Survival', '#4ade80');
        } else if (lower === '/gamemode creative' || lower === '/gm c' || lower === '/gm 1') {
          applyGameMode('creative');
          session.addChat('World', 'Game Mode: Creative', '#38bdf8');
        } else if (lower === '/heal') {
          session.health = 20;
          session.hunger = 20;
          session.saturation = 10;
          renderStatusBars();
          session.addChat('World', 'Healed Health & Hunger to full!', '#4ade80');
        } else if (lower === '/seed') {
          session.addChat('World', `Seed: ${session.world.seed}`, '#fde047');
        } else if (lower === '/spawn') {
          const sp = session.world.findSafeSpawn();
          session.player.x = sp.x; session.player.y = sp.y; session.player.z = sp.z; session.player.vy = 0;
          session.addChat('World', 'Teleported to spawn', '#facc15');
        } else if (lower.startsWith('/tp ')) {
          const parts = text.slice(4).trim().split(/\s+/).map(Number);
          if (parts.length === 3 && parts.every(Number.isFinite)) {
            session.player.x = parts[0]; session.player.y = parts[1]; session.player.z = parts[2]; session.player.vy = 0;
            session.addChat('World', `Teleported to ${parts.join(', ')}`, '#facc15');
          } else {
            session.addChat('World', 'Usage: /tp x y z', '#f87171');
          }
        } else if (lower.startsWith('/give ')) {
          const parts = text.slice(6).trim().split(/\s+/);
          const id = findItemIdByQuery(parts[0]);
          const qty = Math.max(1, Math.min(64, Number(parts[1]) || 1));
          const def = getItemDef(id);
          if (def) {
            addToInventory(id, qty);
            session.addChat('World', `Gave ${qty}x ${def.name} (#${id})`, '#4ade80');
          } else {
            session.addChat('World', 'Usage: /give <id_or_name> [count] (e.g. /give diamond 5 or /give 154)', '#f87171');
          }
        } else if (lower.startsWith('/summon ')) {
          const kind = lower.slice(8).trim();
          const mob = session.mobs?.spawnAt?.(
            kind,
            session.world,
            session.player.x + Math.sin(session.player.yaw * Math.PI / 180) * -2.2,
            session.player.y + 0.3,
            session.player.z + Math.cos(session.player.yaw * Math.PI / 180) * -2.2
          );
          if (mob) session.addChat('World', `Summoned ${mob.name}!`, '#4ade80');
          else session.addChat('World', 'Types: pig, cow, sheep, chicken, horse, wolf, cat, villager, zombie, skeleton, creeper, spider, ghast, blaze, piglin, wither_skeleton, enderman, ender_dragon, wither, shulker', '#f87171');
        } else if (lower === '/kill') {
          session.dead = false;
          hitImmunity = 0;
          hurtPlayer(999, 'Fell out of the world.');
        } else if (lower === '/help') {
          session.addChat('World', 'Commands: /gm s|c, /time day|night|sunset, /weather clear|rain|thunder, /tp x y z, /give <id|name> [n], /summon <mob>, /fly, /heal, /seed, /spawn', '#facc15');
        } else {
          if (session.p2pHost) session.p2pHost.sendHostChat(text);
          else session.addChat(currentUser.username, text, currentUser.color);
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
      SoundFX?.stopMusic();
      await savePrivateWorld();
      if (session.javaWs) {
        try { session.javaWs.send(JSON.stringify({ type: 'disconnect' })); } catch {}
        try { session.javaWs.close(); } catch {}
      }
      session.ws?.close();
      session.p2pHost?.close();
      session.p2pClient?.close();
      if (typeof session.world.detachWorker === 'function') {
        session.world.detachWorker();
      }

      $('cam-mode-btn') && ($('cam-mode-btn').onclick = null);
      window.removeEventListener('resize', resize);
      document.removeEventListener('fullscreenchange', syncFullscreenUi);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenUi);
      clearLookHold();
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
      $('chat-input').removeEventListener('input', onChatInput);
      closeAuxiliaryWindows();
      session.drops.length = 0;
      session.particles.length = 0;
      session.mobs?.clear();
      $('nametag-layer').innerHTML = '';
      $('held-item-view').classList.add('hidden');
      $('underwater-tint').classList.add('hidden');
      $('damage-flash').classList.add('hidden');
      $('inventory-overlay').classList.add('hidden');
      $('touch-picker-overlay')?.classList.add('hidden');
      $('death-overlay').classList.add('hidden');
      $('mine-bar').classList.add('hidden');
      $('tab-players').classList.add('hidden');
      if (document.pointerLockElement === canvas) document.exitPointerLock?.();
      activeGameResize = null;
      activeApplyTouchAppearance = null;
      activeSyncTouchVisibility = null;
      activeSyncHudVisibility = null;
      activeApplyGameMode = null;
      activeRefreshHotbar = null;
      activeRenderSurvInv = null;
      gameSession = null;
      await enterLobby();
    }

    $('respawn-btn').onclick = () => {
      session.dead = false;
      session.health = 20;
      session.hunger = 20;
      session.air = 20;
      if (session.javaWs && session.javaWs.readyState === 1) {
        session.javaWs.send(JSON.stringify({ type: 'respawn' }));
      } else {
        const sp = session.spawnPoint || session.world.findSafeSpawn();
        session.player.x = sp.x; session.player.y = sp.y; session.player.z = sp.z;
        session.player.vy = 0; session.player.fallStartY = null;
      }
      $('death-overlay').classList.add('hidden');
      renderStatusBars();
      syncHudVisibility();
      syncTouchVisibility();
      if (!isTouchActive()) safePointerLock();
    };
    $('death-exit-btn').onclick = exitToLobby;

    if ($('open-settings-btn')) $('open-settings-btn').onclick = () => openSettingsOverlay('pause');
    $('resume-btn').onclick = () => setPaused(false);
    if ($('toggle-touch-pause')) {
      $('toggle-touch-pause').onclick = () => {
        touchMode = isTouchActive() ? 'off' : 'on';
        syncTouchVisibility();
      };
    }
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
    $('chat-input').addEventListener('input', onChatInput);

    let lastTs = performance.now();
    let fpsFrames = 0, fpsClock = 0, fps = 60, netClock = 0, envClock = 0;
    let autoFpsFrames = 0, autoFpsClock = 0, autoFpsCooldown = 6.0, lowFpsStreak = 0;
    let cropClock = 0, plateClock = 0, furnaceClock = 0, ctxLblClock = 0, lastPlaceLbl = '🧱';
    let lastBlocking = false;
    let stepDist = 0, swimClock = 0, wasInWater = false, mobAudioClock = 5, dropsSyncClock = 0, coordsClock = 0;
    let curFov = settings.fov || 75;

    function switchDimension(explicitDim = null) {
      const nextDim = explicitDim || (session.dimension === 'nether' || session.dimension === 'end' ? 'overworld' : 'nether');
      const oldKeys = Array.from(renderer.gpuChunks.keys());
      const prevDim = session.dimension;
      session.dimension = nextDim;
      session.world.setDimension(nextDim);
      let nx = 0, ny = 55, nz = 4;
      if (nextDim === 'end') {
        nx = 0; ny = 55; nz = 4;
      } else {
        const scale = nextDim === 'nether' ? 0.125 : (prevDim === 'end' ? 1 : 8);
        nx = prevDim === 'end' ? 8 : Math.round(session.player.x * scale);
        nz = prevDim === 'end' ? 8 : Math.round(session.player.z * scale);
        ny = nextDim === 'nether' ? 40 : Math.max(48, session.world.getSurfaceHeight(nx, nz) + 2);
      }
      session.world.pregenerateAround(nx, nz, 1);
      if (nextDim !== 'end') {
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            session.world.setBlock(nx + dx, ny - 1, nz + dz, 23, true);
            session.world.setBlock(nx + dx, ny, nz + dz, 0, true);
            session.world.setBlock(nx + dx, ny + 1, nz + dz, 0, true);
          }
        }
      }
      session.player.x = nx + 0.5;
      session.player.y = ny + 0.2;
      session.player.z = nz + 0.5;
      session.player.vy = 0;
      session.portalCooldown = 4.5;
      session.portalTimer = 0;
      renderer.syncChunks(session.world, oldKeys, Math.floor(nx / 16), Math.floor(nz / 16), 16);
      SoundFX?.playPortal?.();
      SoundFX?.setMusicDimension?.(nextDim);
      if (nextDim === 'nether') unlockAdvancement('nether');
      if (session.p2pHost) session.p2pHost.sendDimension?.(nextDim);
      session.addChat('Portal', `Entered ${nextDim === 'end' ? 'The End' : (nextDim === 'nether' ? 'The Nether' : 'The Overworld')}!`, '#c084fc');
    }
    session.switchDimensionRemote = (d) => switchDimension(d);

    const mobCallbacks = {
      onCreeperHiss: () => SoundFX?.playCreeperHiss?.(),
      onPlayerHit: (dmg, mobName, dxp, dzp) => {
        if (session.difficulty === 'peaceful') return;
        const scaled = session.difficulty === 'easy' ? Math.max(1, Math.round(dmg * 0.7)) : dmg;
        const len = Math.hypot(dxp, dzp) || 1;
        session.player.x += (dxp / len) * 0.35;
        session.player.z += (dzp / len) * 0.35;
        hurtPlayer(scaled, `Slain by ${mobName}.`);
      },
      onBreed: (mob) => {
        spawnParticles(Math.floor(mob.x), Math.floor(mob.y + 1), Math.floor(mob.z), '#f472b6');
        SoundFX?.playLevelUp?.();
      },
      onMobKilled: (killed, lootingLvl = 0) => {
        const rolls = 1 + (lootingLvl > 0 && Math.random() < 0.65 ? 1 : 0);
        for (const dropId of killed.drops || []) {
          spawnDrop(dropId, rolls, killed.x, killed.y + 0.4, killed.z, 0, 2.8, 0, 0.25);
        }
        if (killed.type === 'wither_skeleton' && Math.random() < (0.25 + lootingLvl * 0.12)) {
          spawnDrop(222, 1, killed.x, killed.y + 0.6, killed.z, 0, 2.8, 0, 0.25);
        }
        if (killed.type === 'wither') {
          unlockAdvancement('wither');
          addXp(60);
          SoundFX?.playWither?.();
          SoundFX?.playLevelUp?.();
          session.addChat('Boss', 'Withering Heights! The Wither dropped a Nether Star!', '#a855f7');
        } else if (killed.type === 'ender_dragon') {
          session.dragonDefeated = true;
          unlockAdvancement('free_the_end');
          addXp(50);
          SoundFX?.playDragon?.();
          SoundFX?.playLevelUp?.();
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (dx !== 0 || dz !== 0) {
                session.world.setBlock(dx, 51, dz, 95, true);
                session.pendingEdits[`${dx},51,${dz}`] = 95;
              }
            }
          }
          session.world.setBlock(0, 55, 0, 97, true);
          session.addChat('End', 'Free the End! Ender Dragon defeated! Return Portal & Dragon Egg spawned at (0, 51, 0)!', '#f472b6');
        } else {
          addXp(killed.hostile ? 5 : 3);
        }
      },
      onMobShoot: (m, dx, dy, dz) => {
        if (session.projectiles.length >= 32) session.projectiles.shift();
        const len = Math.hypot(dx, dy, dz) || 1;
        const isFast = m.type === 'ghast' || m.type === 'blaze' || m.type === 'ender_dragon' || m.type === 'wither' || m.type === 'shulker';
        const spd = m.type === 'shulker' ? 9 : (m.type === 'ghast' ? 14 : (m.type === 'wither' ? 18 : (isFast ? 19 : 18)));
        const kind = m.type === 'ghast' ? 'fireball'
          : (m.type === 'blaze' ? 'firebolt'
            : (m.type === 'ender_dragon' ? 'dragon_breath'
              : (m.type === 'wither' ? 'wither_skull'
                : (m.type === 'shulker' ? 'levitation_bullet' : 'arrow'))));
        session.projectiles.push({
          x: m.x, y: m.y + (m.type === 'ghast' || m.type === 'shulker' ? 0.5 : 1.35), z: m.z,
          vx: (dx / len) * spd,
          vy: (dy / len) * spd + (isFast ? 0 : 1.6),
          vz: (dz / len) * spd,
          fromMob: true,
          kind,
          life: 4.5
        });
        if (m.type === 'shulker') SoundFX?.playShulker?.();
        else SoundFX?.playShoot?.();
        if (m.type === 'ghast') SoundFX?.playGhast?.();
        else if (m.type === 'ender_dragon') SoundFX?.playDragon?.();
        else if (m.type === 'wither') SoundFX?.playWither?.();
      },
      onExplode: (ex, ey, ez, radius = 2.6, dmg = 8) => {
        SoundFX?.playExplode?.();
        const bx = Math.floor(ex), by = Math.floor(ey), bz = Math.floor(ez);
        spawnParticles(bx, by, bz, '#e2e8f0');
        spawnParticles(bx, by, bz, '#f97316');
        const r = Math.min(2.6, radius || 2.5);
        const ri = Math.ceil(r);
        if (session.mode === 'private') {
          for (let dy = -ri; dy <= ri; dy++) {
            const wy = by + dy;
            if (wy < 2 || wy >= 126) continue;
            for (let dx = -ri; dx <= ri; dx++) {
              for (let dz = -ri; dz <= ri; dz++) {
                if (dx * dx + dy * dy + dz * dz > r * r) continue;
                const bid = session.world.getBlock(bx + dx, wy, bz + dz);
                if (bid !== 0 && bid !== 12 && bid !== 23 && bid !== 63 && bid !== 11 && bid !== 49) {
                  session.world.setBlock(bx + dx, wy, bz + dz, 0, true);
                  session.pendingEdits[`${bx + dx},${wy},${bz + dz}`] = 0;
                }
              }
            }
          }
        }
        const pd = Math.hypot(session.player.x - ex, session.player.y + 0.8 - ey, session.player.z - ez);
        if (pd < r * 2.1) {
          const hitDmg = Math.max(1, Math.round(dmg * (1 - pd / (r * 2.3))));
          hurtPlayer(hitDmg, 'Blown up by Creeper.');
        }
        if (isTouchActive()) navigator.vibrate?.(40);
      }
    };

    session.onRemoteMobKilled = mobCallbacks.onMobKilled;

    function updateProjectiles(dt) {
      const list = session.projectiles;
      for (let i = list.length - 1; i >= 0; i--) {
        const pr = list[i];
        pr.life -= dt;
        if (pr.life <= 0) { list.splice(i, 1); continue; }
        if (pr.kind !== 'fireball' && pr.kind !== 'eye' && pr.kind !== 'wither_skull' && pr.kind !== 'levitation_bullet') pr.vy -= 16 * dt;
        else if (pr.kind === 'eye') pr.vy *= 0.96;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.z += pr.vz * dt;
        const hitB = BLOCKS[session.world.getBlock(Math.floor(pr.x), Math.floor(pr.y), Math.floor(pr.z))];
        if (hitB && hitB.solid && pr.kind !== 'eye') {
          if (pr.kind === 'pearl') {
            session.player.x = pr.x - pr.vx * dt * 2;
            session.player.y = Math.max(2, pr.y + 0.25);
            session.player.z = pr.z - pr.vz * dt * 2;
            session.player.vy = 0;
            hurtPlayer(2, 'Telefrag impact.');
            SoundFX?.playPortal?.();
            spawnParticles(Math.floor(session.player.x), Math.floor(session.player.y), Math.floor(session.player.z), '#14b8a6');
          } else if (pr.kind === 'splash_heal') {
            session.health = Math.min(20, session.health + 8);
            renderStatusBars();
            SoundFX?.playPotion?.();
            spawnParticles(Math.floor(pr.x), Math.floor(pr.y), Math.floor(pr.z), '#f43f5e');
          } else if (pr.kind === 'splash_poison') {
            SoundFX?.playPotion?.();
            spawnParticles(Math.floor(pr.x), Math.floor(pr.y), Math.floor(pr.z), '#84cc16');
            if (session.mobs) {
              for (const mm of session.mobs.list) {
                if ((mm.x - pr.x) ** 2 + (mm.y - pr.y) ** 2 + (mm.z - pr.z) ** 2 < 16) {
                  session.mobs.damageMob(mm, 6, 0, 0, mobCallbacks.onMobKilled);
                }
              }
            }
          } else if (pr.kind === 'fireball' || pr.kind === 'wither_skull') {
            mobCallbacks.onExplode(pr.x, pr.y, pr.z, pr.kind === 'wither_skull' ? 2.1 : 1.8, 6);
          } else {
            spawnParticles(Math.floor(pr.x), Math.floor(pr.y), Math.floor(pr.z), '#cbd5e1');
          }
          list.splice(i, 1);
          continue;
        }
        if (pr.fromMob) {
          const dx = pr.x - session.player.x;
          const dy = pr.y - (session.player.y + 0.9);
          const dz = pr.z - session.player.z;
          if (dx * dx + dy * dy + dz * dz < 0.72) {
            if (pr.kind === 'levitation_bullet') {
              session.player.vy = 4.8;
              hurtPlayer(3, 'Struck by Shulker bullet.');
            } else if (pr.kind === 'wither_skull') {
              session.effects.poison = Math.max(session.effects.poison || 0, 6);
              hurtPlayer(6, 'Withered away.');
            } else if (!((pr.kind === 'fireball' || pr.kind === 'firebolt') && (session.effects?.fire_res || 0) > 0)) {
              hurtPlayer(pr.kind === 'fireball' ? 6 : 3, pr.kind === 'dragon_breath' ? 'Burned by Dragon Breath.' : 'Hit by projectile.');
            }
            list.splice(i, 1);
          }
        } else if (session.mobs) {
          let hit = false;
          for (let j = 0; j < session.mobs.list.length; j++) {
            const m = session.mobs.list[j];
            const dx = pr.x - m.x;
            const dy = pr.y - (m.y + m.h * 0.5);
            const dz = pr.z - m.z;
            if (dx * dx + dy * dy + dz * dz < (m.w + 0.45) * (m.w + 0.45)) {
              SoundFX?.playAttack();
              if (pr.flame) { m.burnTimer = 4.0; spawnParticles(Math.floor(m.x), Math.floor(m.y + 1), Math.floor(m.z), '#f97316'); }
              session.mobs.damageMob(m, pr.kind === 'fireball' ? 20 : (pr.dmg || 5), pr.vx, pr.vz, mobCallbacks.onMobKilled);
              hit = true;
              break;
            }
          }
          if (hit) list.splice(i, 1);
        }
      }
    }

    function updatePressurePlates() {
      const plates = session.world._activePlates;
      if (!plates) return;
      const px = Math.floor(session.player.x);
      const py = Math.floor(session.player.y + 0.05);
      const pz = Math.floor(session.player.z);
      const pKey = `${px},${py},${pz}`;
      const onPlateNow = session.world.getBlock(px, py, pz) === 59;
      let changedKey = null;
      if (onPlateNow && !plates.has(pKey)) {
        plates.add(pKey);
        changedKey = pKey;
      } else if (!onPlateNow && plates.has(pKey)) {
        plates.delete(pKey);
        changedKey = pKey;
      }
      if (!changedKey && plates.size > 0) {
        for (const k of plates) {
          if (k !== pKey) {
            plates.delete(k);
            changedKey = k;
            break;
          }
        }
      }
      if (changedKey) {
        const parts = changedKey.split(',');
        const tntOut = [];
        session.world.updateRedstoneFrom(parts[0] | 0, parts[1] | 0, parts[2] | 0, session.pendingEdits, 14, tntOut);
        for (let i = 0; i < tntOut.length; i++) igniteTntAt(tntOut[i][0], tntOut[i][1], tntOut[i][2]);
      }
    }

    function tickCrops() {
      if (session.mode !== 'private' || session.crops.size === 0) return;
      for (const k of session.crops) {
        if (Math.random() > 0.35) continue;
        const p = k.split(',');
        const x = p[0] | 0, y = p[1] | 0, z = p[2] | 0;
        const id = session.world.getBlock(x, y, z);
        if (id === 51 || id === 52) {
          const next = id + 1;
          session.world.setBlock(x, y, z, next, true);
          session.pendingEdits[k] = next;
          if (next === 53) session.crops.delete(k);
        } else if (id === 54 || id === 81 || id === 82 || id === 323) {
          if (session.world.growTreeAt(x, y, z, id, session.pendingEdits)) {
            session.crops.delete(k);
          }
        } else if (id === 79) {
          let h = 1;
          while (h < 3 && session.world.getBlock(x, y - h, z) === 79) h++;
          if (h < 3 && session.world.getBlock(x, y + 1, z) === 0) {
            session.world.setBlock(x, y + 1, z, 79, true);
            session.pendingEdits[`${x},${y + 1},${z}`] = 79;
            session.crops.add(`${x},${y + 1},${z}`);
          }
          session.crops.delete(k);
        } else {
          session.crops.delete(k);
        }
      }
    }

    function tickFurnaces(stepDt) {
      if (session.mode !== 'private' && session.mode !== 'p2p-host') return;
      for (const [fKey, st] of Object.entries(session.containers)) {
        if (!st || Array.isArray(st) || typeof st !== 'object') continue;
        if (typeof st.burnTime !== 'number') continue;
        const rec = st.input ? SMELT_RECIPES[st.input.id] : null;
        let dirty = false;
        const outOk = rec && (!st.output || (st.output.id === rec.out && st.output.count + rec.count <= 64));
        if (st.burnTime > 0) {
          st.burnTime = Math.max(0, st.burnTime - stepDt);
        }
        if (st.burnTime <= 0 && outOk && st.fuel && FUEL_VALUES[st.fuel.id]) {
          const fuelUnits = FUEL_VALUES[st.fuel.id];
          st.burnMax = fuelUnits * 4.0;
          st.burnTime = st.burnMax;
          st.fuel.count--;
          if (st.fuel.count <= 0) st.fuel = null;
          dirty = true;
          if (activeFurnaceKey && session.containers[activeFurnaceKey] === st) furnaceUiUpdater?.();
        }
        if (st.burnTime > 0 && outOk) {
          st.cookTime = (st.cookTime || 0) + stepDt;
          if (st.cookTime >= (st.cookMax || 4.0)) {
            st.cookTime = 0;
            st.input.count--;
            if (st.input.count <= 0) st.input = null;
            if (!st.output) st.output = { id: rec.out, count: rec.count };
            else st.output.count += rec.count;
            dirty = true;
            SoundFX?.playCraft();
            if (activeFurnaceKey && session.containers[activeFurnaceKey] === st) furnaceUiUpdater?.();
          }
        } else {
          st.cookTime = Math.max(0, (st.cookTime || 0) - stepDt * 2);
        }
        if (dirty && session.p2pHost) session.p2pHost.sendContainerSet('furnace', fKey, st);
      }
      if (activeFurnaceKey) {
        const st = session.containers[activeFurnaceKey];
        if (st && !Array.isArray(st)) {
          const flamePct = st.burnTime > 0 ? Math.max(0, Math.min(100, Math.round((st.burnTime / Math.max(0.1, st.burnMax || 1)) * 100))) : 0;
          const cookPct = st.cookTime > 0 ? Math.max(0, Math.min(100, Math.round((st.cookTime / Math.max(0.1, st.cookMax || 4)) * 100))) : 0;
          const ff = $('furnace-flame-fill');
          const pf = $('furnace-prog-fill');
          if (ff) ff.style.width = `${flamePct}%`;
          if (pf) pf.style.width = `${cookPct}%`;
          if ($('furnace-status')) {
            const rec = st.input ? SMELT_RECIPES[st.input.id] : null;
            $('furnace-status').textContent = (st.burnTime > 0 && rec) ? `Smelting... ${cookPct}%` : (rec && st.fuel ? 'Igniting...' : (st.input ? (rec ? 'Add Fuel' : 'Cannot Smelt') : 'Load Input & Fuel'));
          }
        }
      }
    }

    function pollGamepad(dt) {
      const pads = navigator.getGamepads?.();
      if (!pads) return;
      let pad = null;
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
      }
      if (!pad) return;
      const prev = session._gpPrevButtons;
      const btnPressed = (idx) => Boolean(pad.buttons?.[idx]?.pressed);
      const justPressed = (idx) => btnPressed(idx) && !prev[idx];
      if (!isAnyModalOpen()) {
        const ax0 = pad.axes?.[0] || 0;
        const ax1 = pad.axes?.[1] || 0;
        const ax2 = pad.axes?.[2] || 0;
        const ax3 = pad.axes?.[3] || 0;
        if (Math.abs(ax0) > 0.2 || Math.abs(ax1) > 0.2) {
          keys.forward = ax1 < -0.2;
          keys.back = ax1 > 0.2;
          keys.left = ax0 < -0.2;
          keys.right = ax0 > 0.2;
        }
        if (Math.abs(ax2) > 0.18 || Math.abs(ax3) > 0.18) {
          session.player.yaw += ax2 * dt * 165;
          session.player.pitch = Math.max(-1.52, Math.min(1.52, session.player.pitch - ax3 * dt * 2.4));
        }
        keys.jump = btnPressed(0);
        keys.sneak = btnPressed(1) || btnPressed(10);
        if (justPressed(4)) updateHotbarDom((session.player.selectedSlot + 8) % 9);
        if (justPressed(5)) updateHotbarDom((session.player.selectedSlot + 1) % 9);
        if (justPressed(6)) {
          if (getHeldItemId() === 134) { session.bowCharging = true; session.bowCharge = 0.1; SoundFX?.playBowDraw?.(); }
          else placeTargetBlock();
        } else if (!btnPressed(6) && prev[6] && session.bowCharging) {
          const c = session.bowCharge; session.bowCharging = false; session.bowCharge = 0; shootPlayerArrow(c);
        }
        if (justPressed(7)) {
          if (!tryAttackEntity() && session.gameMode !== 'survival') breakTargetBlock();
        }
        if (btnPressed(7) && session.gameMode === 'survival') touchMining = true;
        else if (!btnPressed(7) && prev[7]) touchMining = false;
        if (justPressed(12)) toggleCameraMode();
        if (justPressed(2)) dropActiveItem(false);
      }
      if (justPressed(3)) toggleInventory();
      if (justPressed(9)) setPaused(!session.paused);
      const bLen = Math.min(16, pad.buttons?.length || 0);
      for (let i = 0; i < bLen; i++) prev[i] = pad.buttons[i].pressed ? 1 : 0;
    }

    function frame(now) {
      if (!session.running) return;
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      fpsFrames++;
      fpsClock += dt;
      if (fpsClock >= 1.0) { fps = fpsFrames; fpsFrames = 0; fpsClock -= 1.0; }

      if (autoFpsCooldown > 0) autoFpsCooldown -= dt;
      if (settings.autoFps === true && !isAnyModalOpen()) {
        autoFpsFrames++;
        autoFpsClock += dt;
        if (autoFpsClock >= 3.0) {
          const avgFps = autoFpsFrames / autoFpsClock;
          autoFpsFrames = 0;
          autoFpsClock = 0;
          if (avgFps < 30) lowFpsStreak++;
          else lowFpsStreak = 0;
          if (autoFpsCooldown <= 0) {
            if (lowFpsStreak >= 2) {
              lowFpsStreak = 0;
              if ((settings.resScale || 1) > 0.72) {
                settings.resScale = (settings.resScale || 1) > 0.9 ? 0.85 : 0.7;
                resize();
                autoFpsCooldown = 6.0;
              } else if ((settings.renderDist || 4) > 2) {
                settings.renderDist = (settings.renderDist || 4) - 1;
                autoFpsCooldown = 6.0;
              }
            } else if (avgFps >= 56 && (settings.resScale || 1) < 1.0) {
              settings.resScale = (settings.resScale || 0.7) < 0.8 ? 0.85 : 1.0;
              resize();
              autoFpsCooldown = 8.0;
            }
          }
        }
      }

      if (hitImmunity > 0) hitImmunity -= dt;
      if (session.portalCooldown > 0) session.portalCooldown -= dt;
      if (damageFlashTimer > 0) {
        damageFlashTimer -= dt;
        if (damageFlashTimer <= 0) $('damage-flash').classList.add('hidden');
      }

      // Smooth remote entity interpolation
      if (session.remotePlayers.size > 0) {
        const lk = Math.min(1, dt * 14);
        for (const rp of session.remotePlayers.values()) {
          if (typeof rp.tx !== 'number') continue;
          const dx = rp.tx - rp.x, dy = rp.ty - rp.y, dz = rp.tz - rp.z;
          if (dx * dx + dy * dy + dz * dz > 144) {
            rp.x = rp.tx; rp.y = rp.ty; rp.z = rp.tz;
          } else {
            rp.x += dx * lk; rp.y += dy * lk; rp.z += dz * lk;
          }
        }
      }

      if (!isAnyModalOpen()) {
        keys.autoJump = Boolean(settings.autoJump !== false && isTouchActive());
        keys.hasElytra = Boolean(session.gameMode !== 'creative' && session.armor?.[1]?.id === 310);
        session.blocking = Boolean(session.gameMode === 'survival' && session.offhand?.id === 152 && (keys.sneak || mouseHeld === 2));
        if (session.player.inBoat && keys.sneak) session.player.inBoat = false;
        if (session.blocking !== lastBlocking) {
          lastBlocking = session.blocking;
          $('offhand-hud')?.classList.toggle('blocking', lastBlocking);
        }
        session.player.update(dt, session.world, keys);
        const targetFov = (settings.fov || 75) + ((keys.sprint && keys.forward && !session.player.flying) ? 6 : 0);
        curFov += (targetFov - curFov) * Math.min(1, dt * 10);
        renderer.fov = curFov;

        if (session.javaWs && session.javaWs.readyState === 1) {
          if (keys.sneak !== session.lastSentSneak) {
            session.lastSentSneak = keys.sneak;
            session.javaWs.send(JSON.stringify({ type: 'action', action: keys.sneak ? 'start_sneak' : 'stop_sneak' }));
          }
          if (keys.sprint !== session.lastSentSprint) {
            session.lastSentSprint = keys.sprint;
            session.javaWs.send(JSON.stringify({ type: 'action', action: keys.sprint ? 'start_sprint' : 'stop_sprint' }));
          }
        }

        $('underwater-tint').classList.toggle('hidden', !session.player.headInWater);

        // Nether / End Portal travel check
        if (session.mode === 'private' && session.portalCooldown <= 0) {
          const pBlock = session.world.getBlock(Math.floor(session.player.x), Math.floor(session.player.y + 0.6), Math.floor(session.player.z));
          if (pBlock === 95) {
            switchDimension(session.dimension === 'end' ? 'overworld' : 'end');
          } else if (pBlock === 63) {
            session.portalTimer += dt;
            if (session.portalTimer >= 1.6) switchDimension();
          } else {
            session.portalTimer = 0;
          }
        }

        if (session.mode === 'private' || session.mode === 'p2p-host') {
          plateClock += dt;
          if (plateClock >= 0.12) { plateClock = 0; updatePressurePlates(); }
          furnaceClock += dt;
          if (furnaceClock >= 0.15) {
            tickFurnaces(furnaceClock);
            tickBrewing(furnaceClock);
            for (const [ck, cf] of Object.entries(session.campfires)) {
              cf.timer -= furnaceClock;
              if (cf.timer <= 0) {
                delete session.campfires[ck];
                spawnDrop(cf.out, 1, cf.x + 0.5, cf.y + 0.9, cf.z + 0.5, 0, 2.2, 0, 0.1);
                SoundFX?.playCraft?.();
              }
            }
            furnaceClock = 0;
          }
          cropClock += dt;
          if (cropClock >= 3.0) {
            cropClock = 0;
            tickCrops();
            // Hopper transfer + Beacon aura + Fire spread (throttled)
            for (const [hk, hData] of Object.entries(session.containers)) {
              if (!Array.isArray(hData)) continue;
              const pts = hk.split(',');
              if (pts.length !== 3) continue;
              const hx = pts[0] | 0, hy = pts[1] | 0, hz = pts[2] | 0;
              if (session.world.getBlock(hx, hy, hz) !== 214) continue;
              const above = session.containers[`${hx},${hy + 1},${hz}`];
              if (Array.isArray(above)) {
                const si = above.findIndex((s) => s && s.count > 0);
                const di = hData.findIndex((s) => !s);
                if (si >= 0 && di >= 0) {
                  hData[di] = { id: above[si].id, count: 1, ench: above[si].ench, dur: above[si].dur };
                  above[si].count--; if (above[si].count <= 0) above[si] = null;
                }
              }
              const below = session.containers[`${hx},${hy - 1},${hz}`];
              if (Array.isArray(below)) {
                const si = hData.findIndex((s) => s && s.count > 0);
                const di = below.findIndex((s) => !s);
                if (si >= 0 && di >= 0) {
                  below[di] = { id: hData[si].id, count: 1, ench: hData[si].ench, dur: hData[si].dur };
                  hData[si].count--; if (hData[si].count <= 0) hData[si] = null;
                }
              }
            }
            if (session.beacon && Math.hypot(session.player.x - session.beacon.x, session.player.z - session.beacon.z) <= 48) {
              session.effects[session.beacon.effect] = Math.max(session.effects[session.beacon.effect] || 0, 12);
            }
            if (session.fires.size > 0) {
              for (const fk of Array.from(session.fires).slice(0, 6)) {
                const fp = fk.split(',');
                session.world.tickFireAt(fp[0] | 0, fp[1] | 0, fp[2] | 0, session.pendingEdits);
                if (session.world.getBlock(fp[0] | 0, fp[1] | 0, fp[2] | 0) !== 217) session.fires.delete(fk);
              }
            }
          }
        }

        if (session.gameMode === 'survival' && session.mode !== 'java-bridge') {
          if (session.player.lastFallDamage > 0) {
            hurtPlayer(session.player.lastFallDamage, 'You hit the ground too hard.');
          }

          envClock += dt;
          if (keys.sprint && keys.forward) session.exhaustion += dt * 0.65;
          else if (session.player.moveSpeedNow > 0.5) session.exhaustion += dt * 0.12;

          if (envClock >= 0.5) {
            envClock = 0;
            let barDirty = false;
            if (session.exhaustion >= 4.0) {
              session.exhaustion -= 4.0;
              if ((session.saturation || 0) > 0) {
                session.saturation = Math.max(0, session.saturation - 1);
              } else if (session.hunger > 0) {
                session.hunger = Math.max(0, session.hunger - 1);
                if (session.hunger <= 6) {
                  sprintLatch = false;
                  touchSprint = false;
                  keys.sprint = false;
                  $('btn-sprint')?.classList.remove('active');
                }
                barDirty = true;
              }
            }
            if (session.player.headInWater) {
              session.air = Math.max(0, session.air - 1);
              barDirty = true;
              if (session.air === 0) hurtPlayer(2, 'You drowned.');
            } else if (session.air < 20) {
              session.air = 20;
              barDirty = true;
            }
            if (session.player.inLava) {
              if ((session.effects?.fire_res || 0) <= 0) hurtPlayer(4, 'You tried to swim in lava.');
            } else if (session.player.touchingCactus) {
              hurtPlayer(1, 'Pricked by a cactus.');
            }
            // Tick status effects every 0.5s
            if (session.effects) {
              session.player.statusSpeed = (session.effects.speed || 0) > 0 ? 1.42 : 1.0;
              if ((session.effects.regen || 0) > 0 && session.health < 20 && Math.floor(session.effects.regen * 2) % 3 === 0) {
                session.health = Math.min(20, session.health + 1);
                barDirty = true;
              }
              if ((session.effects.poison || 0) > 0 && session.health > 2 && Math.floor(session.effects.poison * 2) % 3 === 0) {
                session.health = Math.max(1, session.health - 1);
                barDirty = true;
              }
              const effHud = $('effects-hud');
              let effHtml = '';
              for (const k of ['speed', 'regen', 'fire_res', 'night_vision', 'poison', 'haste', 'strength']) {
                if ((session.effects[k] || 0) > 0) {
                  session.effects[k] = Math.max(0, session.effects[k] - 0.5);
                  if (session.effects[k] > 0) effHtml += `<div class="effect-pill">${k.replace('_', ' ')}: ${Math.ceil(session.effects[k])}s</div>`;
                }
              }
              if (effHud && effHud.innerHTML !== effHtml) effHud.innerHTML = effHtml;
            }
            if (session.hunger >= 18 && session.health < 20 && session.health > 0) {
              session.health = Math.min(20, session.health + 1);
              session.exhaustion += 1.5;
              barDirty = true;
            } else if (session.hunger === 0 && session.health > 2) {
              hurtPlayer(1, 'You starved.');
            }
            if (barDirty) renderStatusBars();
          }
        } else {
          $('underwater-tint').classList.toggle('hidden', !session.player.headInWater);
        }

        if (session.mobs) {
          if (session.mode === 'p2p-client') {
            session.mobs.interpolateRemote(dt);
          } else {
            const mobMode = session.difficulty === 'peaceful' ? 'creative' : session.gameMode;
            session.mobs.update(dt, session.world, session.player, mobMode, mobCallbacks);
            if (session.p2pHost) {
              mobSyncClock += dt;
              if (mobSyncClock >= 0.2) {
                mobSyncClock = 0;
                session.p2pHost.sendHostMobs(session.mobs.exportState());
              }
            }
          }
          mobAudioClock -= dt;
          if (mobAudioClock <= 0) {
            mobAudioClock = 7 + Math.random() * 4;
            for (let i = 0; i < session.mobs.list.length; i++) {
              const m = session.mobs.list[i];
              const md2 = (m.x - session.player.x) ** 2 + (m.z - session.player.z) ** 2;
              if (md2 <= 144) {
                SoundFX?.playMob(m.type);
                break;
              }
            }
          }
        }
        if (session.primedTnt.length > 0) {
          for (let i = session.primedTnt.length - 1; i >= 0; i--) {
            const t = session.primedTnt[i];
            t.fuse -= dt;
            if (t.fuse <= 0) {
              session.primedTnt.splice(i, 1);
              explodeTntAt(t.x + 0.5, t.y + 0.5, t.z + 0.5);
            }
          }
        }
        if (session.buttonTimers.length > 0) {
          for (let i = session.buttonTimers.length - 1; i >= 0; i--) {
            const bt = session.buttonTimers[i];
            bt.t -= dt;
            if (bt.t <= 0) {
              session.buttonTimers.splice(i, 1);
              if (session.world.getBlock(bt.x, bt.y, bt.z) === 75) {
                const m = session.world.getMeta(bt.x, bt.y, bt.z);
                session.world.setMeta(bt.x, bt.y, bt.z, m & 3, true);
                const tntOut = [];
                session.world.updateRedstoneFrom(bt.x, bt.y, bt.z, session.pendingEdits, 14, tntOut);
                for (let j = 0; j < tntOut.length; j++) igniteTntAt(tntOut[j][0], tntOut[j][1], tntOut[j][2]);
              }
            }
          }
        }
        if (session.fishing) {
          const f = session.fishing;
          f.life -= dt;
          if (f.life <= 0 || Math.hypot(f.x - session.player.x, f.z - session.player.z) > 26) {
            session.fishing = null;
          } else {
            const fb = session.world.getBlock(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z));
            if (fb === 11) {
              f.inWater = true;
              f.vx *= 0.8; f.vz *= 0.8;
              f.vy = (Math.floor(f.y) + 0.92 - f.y) * 4;
              f.timer -= dt;
              if (f.timer <= 0 && !f.bite) {
                f.bite = true;
                SoundFX?.playFishingSplash?.();
                spawnParticles(Math.floor(f.x), Math.floor(f.y), Math.floor(f.z), '#60a5fa');
                session.addChat('Fishing', 'Fish biting! Right-click / Use to reel in!', '#38bdf8');
              }
            } else if (!BLOCKS[fb]?.solid) {
              f.vy -= 14 * dt;
              f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
            } else {
              f.vx = f.vy = f.vz = 0;
            }
          }
        }
        if (session.projectiles.length > 0) updateProjectiles(dt);

        if (session.player.inWater && !wasInWater) {
          SoundFX?.playSplash();
        }
        wasInWater = Boolean(session.player.inWater);

        if (session.player.inWater && session.player.moveSpeedNow > 0.5) {
          swimClock -= dt;
          if (swimClock <= 0) {
            swimClock = 0.65;
            SoundFX?.playSwim();
          }
        } else if (session.player.onGround && !session.player.flying && !keys.sneak && session.player.moveSpeedNow > 0.4) {
          stepDist += session.player.moveSpeedNow * dt;
          if (stepDist >= 1.75) {
            stepDist = 0;
            const underId = session.world.getBlock(Math.floor(session.player.x), Math.floor(session.player.y - 0.12), Math.floor(session.player.z));
            SoundFX?.playStep(BLOCKS[underId]?.mat);
          }
        }

        pollGamepad(dt);
        if (session.bowCharging) {
          if (getHeldItemId() !== 134 || isAnyModalOpen()) {
            session.bowCharging = false;
            session.bowCharge = 0;
          } else {
            session.bowCharge = Math.min(1, session.bowCharge + dt / 0.85);
          }
        }
        const bowBar = $('bow-charge-bar');
        if (bowBar) {
          bowBar.classList.toggle('hidden', !session.bowCharging);
          if (session.bowCharging && $('bow-charge-fill')) {
            $('bow-charge-fill').style.width = `${Math.round(session.bowCharge * 100)}%`;
          }
        }

        if (mouseHeld !== null && document.pointerLockElement === canvas) {
          mouseHoldTimer -= dt;
          if (mouseHoldTimer <= 0) {
            mouseHoldTimer = 0.18;
            if (mouseHeld === 0 && session.gameMode !== 'survival') breakTargetBlock();
            else if (mouseHeld === 2 && !session.bowCharging) placeTargetBlock();
          }
        }
      }

      updateDropsAndParticles(dt);
      updateHeldItemVisual(dt);

      if (session.p2pHost) {
        dropsSyncClock += dt;
        if (dropsSyncClock >= 0.25) {
          dropsSyncClock = 0;
          const compact = [];
          for (let i = 0; i < session.drops.length; i++) {
            const d = session.drops[i];
            compact.push({ id: d.id, itemId: d.itemId, count: d.count || 1, x: d.x, y: d.y, z: d.z });
          }
          session.p2pHost.sendDropsSync(compact);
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
          session.p2pHost.sendHostMove(
            session.player.x, session.player.y, session.player.z,
            session.player.yaw, session.player.pitch,
            getHeldItemId(), session._armorIdsTmp, settings.skinId || 'classic'
          );
        } else if (session.p2pClient) {
          session.p2pClient.sendMove(
            session.player.x, session.player.y, session.player.z,
            session.player.yaw, session.player.pitch,
            getHeldItemId(), session._armorIdsTmp, settings.skinId || 'classic'
          );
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

      // Throttled smart action button label (zero per-frame allocations)
      if (isTouchActive()) {
        ctxLblClock += dt;
        if (ctxLblClock >= 0.16) {
          ctxLblClock = 0;
          const heldId = getHeldItemId();
          const heldDef = getItemDef(heldId);
          let nextLbl = '🧱';
          if (heldId === 134) nextLbl = 'Shoot';
          else if (session.gameMode === 'survival' && heldDef?.food > 0 && session.hunger < 20) nextLbl = 'Eat';
          else if (hit.hit && !keys.sneak && BLOCKS[hit.blockId]?.interactive) nextLbl = 'Open';
          else if (session.mobs) {
            const hm = session.mobs.hitTest(session.player.x, session.player.y + session.player.eyeHeight, session.player.z, dir.x, dir.y, dir.z, 4.2);
            if (hm && hm.mob.type === 'wolf') nextLbl = hm.mob.tamed ? (hm.mob.sitting ? 'Follow' : 'Sit') : 'Tame';
          }
          if (nextLbl !== lastPlaceLbl) {
            lastPlaceLbl = nextLbl;
            const lblEl = $('btn-place-lbl');
            if (lblEl) lblEl.textContent = nextLbl;
          }
        }
      }

      if (session.gameMode === 'survival' && !isAnyModalOpen()) {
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
            const effLvl = (session.inventory[session.player.selectedSlot]?.ench?.efficiency || 0) + ((session.effects?.haste || 0) > 0 ? 2 : 0);
            const dur = effLvl > 0 && Number.isFinite(info.duration) ? info.duration / (1 + 0.35 * effLvl) : info.duration;
            if (!Number.isFinite(dur)) {
              resetMine();
            } else {
              mineState = {
                x: hit.x, y: hit.y, z: hit.z, blockId: hit.blockId, heldId,
                elapsed: 0, duration: dur, canHarvest: info.canHarvest,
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
              triggerSwing();
              SoundFX?.playHit(BLOCKS[mineState.blockId]?.mat);
            }
            $('mine-bar').classList.remove('hidden');
            $('mine-bar-fill').style.width = `${Math.round(mineState.progress * 100)}%`;

            if (mineState.elapsed >= mineState.duration) {
              const bDef = BLOCKS[mineState.blockId];
              session.world.setBlock(mineState.x, mineState.y, mineState.z, 0, true);
              spawnParticles(mineState.x, mineState.y, mineState.z, bDef?.color);
              session.exhaustion += 0.2;
              if (isTouchActive()) navigator.vibrate?.(15);
              if (session.mode === 'private' || session.mode === 'p2p-host') {
                session.pendingEdits[`${mineState.x},${mineState.y},${mineState.z}`] = 0;
                session.crops.delete(`${mineState.x},${mineState.y},${mineState.z}`);
                const brokenKey = `${mineState.x},${mineState.y},${mineState.z}`;
                if (mineState.blockId === 37 || mineState.blockId === 38 || mineState.blockId === 214 || mineState.blockId === 215) {
                  delete session.containers[brokenKey];
                }
                if (mineState.blockId === 76) delete session.signs[brokenKey];
                session.world.settleGravityFrom(mineState.x, mineState.y + 1, mineState.z, session.pendingEdits);
                session.world.flowWaterFrom(mineState.x, mineState.y, mineState.z, 14, session.pendingEdits);
                if (isRedstoneBlockId(mineState.blockId)) {
                  runRedstonePulse(mineState.x, mineState.y, mineState.z);
                }
                if (mineState.canHarvest) {
                  handleSpecialBlockDropsAndXp(mineState.blockId, mineState.dropId, mineState.x, mineState.y, mineState.z);
                } else {
                  session.addChat('Survival', `Need a Pickaxe to harvest ${bDef?.name || 'this block'}!`, '#facc15');
                }
                if (session.p2pHost) session.p2pHost.sendHostBlock(mineState.x, mineState.y, mineState.z, 0);
                damageHeldTool(1);
              } else if (session.p2pClient) {
                session.p2pClient.sendBlock(mineState.x, mineState.y, mineState.z, 0);
                damageHeldTool(1);
              } else if (session.javaWs && session.javaWs.readyState === 1) {
                session.javaWs.send(JSON.stringify({
                  type: 'dig',
                  x: mineState.x, y: mineState.y, z: mineState.z,
                  face: normalToFace(hit.nx, hit.ny, hit.nz)
                }));
              }
              SoundFX?.playBreak(bDef?.mat);
              resetMine();
            }
          }
        } else {
          resetMine();
        }
      } else if (mineState) {
        resetMine();
      }

      if (session.player.hurtTilt) {
        session.player.hurtTilt *= Math.max(0, 1 - dt * 10);
        if (Math.abs(session.player.hurtTilt) < 0.002) session.player.hurtTilt = 0;
      }

      renderer.render(
        session.world,
        session.player,
        rd,
        hit,
        session.remotePlayers,
        mineState,
        session.mobs?.list,
        session.drops,
        session.particles,
        session.projectiles,
        (session.hideHud || isAnyModalOpen()) ? null : _handState
      );
      const boss = session.mobs?.list?.find((m) => m.type === 'ender_dragon' || m.type === 'wither');
      const bossBar = $('boss-bar');
      if (bossBar) {
        bossBar.classList.toggle('hidden', !boss || session.hideHud || touchEditMode);
        if (boss) {
          if ($('boss-name')) $('boss-name').textContent = boss.name || 'Boss';
          if ($('boss-bar-fill')) {
            $('boss-bar-fill').style.width = `${Math.max(0, Math.min(100, Math.round((boss.hp / boss.maxHp) * 100)))}%`;
          }
        }
      }
      updateNametags();

      coordsClock += dt;
      if (coordsClock >= 0.15) {
        coordsClock = 0;
        const chud = $('coords-hud');
        if (chud) {
          const showC = Boolean(settings.showCoords && !session.hideHud);
          chud.classList.toggle('hidden', !showC);
          if (showC) {
            chud.textContent = `Pos: ${Math.floor(session.player.x)}, ${Math.floor(session.player.y)}, ${Math.floor(session.player.z)}`;
          }
        }
        // Ambient Particles (Torch, Campfire, Portal, Enchanting Table)
        if (!session.hideHud && session.particles.length < 40) {
          const px0 = Math.floor(session.player.x), py0 = Math.floor(session.player.y + 1), pz0 = Math.floor(session.player.z);
          for (let attempt = 0; attempt < 4; attempt++) {
            const sx = px0 + (((Math.random() * 9) | 0) - 4);
            const sy = py0 + (((Math.random() * 5) | 0) - 2);
            const sz = pz0 + (((Math.random() * 9) | 0) - 4);
            const bid = session.world.getBlock(sx, sy, sz);
            if (bid === 36 || bid === 207) spawnParticles(sx, sy + 0.4, sz, bid === 207 ? '#9ca3af' : '#fb923c');
            else if (bid === 63 || bid === 95 || bid === 68) spawnParticles(sx, sy + 0.3, sz, '#c084fc');
          }
        }
        // P2P Client periodic inventory backup sync to host
        if (session.mode === 'p2p-client' && session.p2pClient && Math.random() < 0.08) {
          session.p2pClient.sendGuestInventory?.(session.inventory);
        }
        // Compass (317), Clock (318), Map (319) Tool HUD
        const heldNow = getHeldItemId();
        const thud = $('tool-hud');
        const ttxt = $('tool-hud-text');
        const mcvs = $('minimap-canvas');
        if (thud && ttxt) {
          const showTool = !session.hideHud && (heldNow === 317 || heldNow === 318 || heldNow === 319);
          thud.classList.toggle('hidden', !showTool);
          if (showTool) {
            if (heldNow === 317) {
              const tgt = session.spawnPoint || { x: 8.5, z: 8.5 };
              const dx = tgt.x - session.player.x, dz = tgt.z - session.player.z;
              const dist = Math.round(Math.hypot(dx, dz));
              const ang = Math.atan2(dz, dx) * 180 / Math.PI;
              const rel = ((ang - (session.player.yaw + 90) + 540) % 360) - 180;
              const arrow = Math.abs(rel) < 45 ? '⬆' : (rel > 45 && rel < 135 ? '➡' : (rel < -45 && rel > -135 ? '⬅' : '⬇'));
              ttxt.textContent = `🧭 Spawn ${arrow} ${dist}m`;
              mcvs?.classList.add('hidden');
            } else if (heldNow === 318) {
              const t = ((session.world.dayTime || 6000) % 24000 + 24000) % 24000;
              const isDay = t < 12500;
              const hr = Math.floor(((t + 6000) % 24000) / 1000);
              const mn = Math.floor((((t + 6000) % 1000) / 1000) * 60);
              ttxt.textContent = `${isDay ? '☀' : '🌙'} ${String(hr).padStart(2, '0')}:${String(mn).padStart(2, '0')}`;
              mcvs?.classList.add('hidden');
            } else if (heldNow === 319 && mcvs) {
              ttxt.textContent = '🗺 Map';
              mcvs.classList.remove('hidden');
              const ctx = mcvs.getContext('2d');
              const pxm = Math.floor(session.player.x), pzm = Math.floor(session.player.z);
              ctx.clearRect(0, 0, 96, 96);
              for (let dz = -15; dz <= 16; dz++) {
                for (let dx = -15; dx <= 16; dx++) {
                  const wx = pxm + dx, wz = pzm + dz;
                  let col = '#141923';
                  for (let y = 78; y >= 16; y--) {
                    const b = session.world.getBlock(wx, y, wz);
                    if (b !== 0) { col = BLOCKS[b]?.color || '#6b7280'; break; }
                  }
                  ctx.fillStyle = col;
                  ctx.fillRect((dx + 15) * 3, (dz + 15) * 3, 3, 3);
                }
              }
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(45, 45, 5, 5);
            }
          }
        }
      }

      if (session.showDebug) {
        const targetName = hit.hit && BLOCKS[hit.blockId] ? BLOCKS[hit.blockId].name : 'None';
        const resPct = Math.round((settings.resScale || 1) * 100);
        const bx = Math.floor(session.player.x);
        const by = Math.floor(session.player.y + 1);
        const bz = Math.floor(session.player.z);
        const bio = session.world.remoteOnly ? 'server' : session.world.getBiome(bx, bz);
        const lt = session.world.getLight(bx, by, bz);
        const mobCnt = session.mobs ? session.mobs.list.length : 0;
        $('debug-panel').textContent =
          `FPS: ${fps} | Chunks: ${renderer.lastDrawnChunks}/${renderer.lastTotalChunks} | Res: ${resPct}% | Biome: ${bio}\n` +
          `XYZ: ${session.player.x.toFixed(1)} / ${session.player.y.toFixed(1)} / ${session.player.z.toFixed(1)} | Light: ${lt.sky}S/${lt.block}B | Mobs: ${mobCnt} | Drops: ${session.drops.length}\n` +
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
        if (isSurvival && entry && typeof entry.dur === 'number' && def?.maxDurability) {
          const pct = Math.max(0, Math.min(100, Math.round((entry.dur / def.maxDurability) * 100)));
          if (pct < 100) {
            const wrap = document.createElement('span');
            wrap.className = 'dur';
            const fill = document.createElement('i');
            fill.style.width = `${pct}%`;
            fill.style.background = pct > 50 ? '#22c55e' : (pct > 20 ? '#eab308' : '#ef4444');
            wrap.appendChild(fill);
            slot.appendChild(wrap);
          }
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

  function syncGlobalSettingsControls() {
    $('pause-gamemode-wrap')?.classList.toggle('hidden', !gameSession || gameSession.mode !== 'private');
    if ($('pause-gamemode') && gameSession) $('pause-gamemode').value = gameSession.gameMode;
    if ($('pause-auto-jump')) $('pause-auto-jump').value = settings.autoJump === false ? 'off' : 'on';
    if ($('pause-show-coords')) $('pause-show-coords').value = settings.showCoords === true ? 'on' : 'off';
    if ($('pause-skin')) $('pause-skin').value = settings.skinId || 'classic';
    if ($('pause-hide-hud')) $('pause-hide-hud').value = gameSession?.hideHud ? 'on' : 'off';
    if ($('pause-touch-style')) $('pause-touch-style').value = settings.touchStyle || 'joy_crosshair';
    if ($('pause-touch-preset')) $('pause-touch-preset').value = settings.touchPreset || 'default';
    if ($('pause-floating-joy')) $('pause-floating-joy').value = settings.floatingJoy === false ? 'off' : 'on';
    if ($('pause-btn-size')) $('pause-btn-size').value = settings.btnSize || 'md';
    if ($('pause-btn-opacity')) $('pause-btn-opacity').value = String(settings.btnOpacity || 85);
    if ($('pause-btn-opacity-val')) $('pause-btn-opacity-val').textContent = `${settings.btnOpacity || 85}%`;
    if ($('pause-swap-js')) $('pause-swap-js').value = settings.swapJumpSneak ? 'on' : 'off';
    if ($('pause-touch-vis')) $('pause-touch-vis').value = settings.touchVis || 'auto';
    if ($('pause-sound')) $('pause-sound').value = settings.soundEnabled === false ? 'off' : 'on';
    if ($('pause-music')) $('pause-music').value = settings.musicEnabled === false ? 'off' : 'on';
    if ($('pause-render-dist')) $('pause-render-dist').value = String(settings.renderDist);
    if ($('pause-res-scale')) $('pause-res-scale').value = String(settings.resScale);
    if ($('pause-graphics')) $('pause-graphics').value = settings.fastLeaves ? 'fast' : 'fancy';
    if ($('pause-smooth-ao')) $('pause-smooth-ao').value = settings.smoothAo === false ? 'off' : 'on';
    if ($('pause-clouds')) $('pause-clouds').value = settings.clouds === false ? 'off' : 'on';
    if ($('pause-weather')) $('pause-weather').value = settings.weatherFx === false ? 'off' : 'on';
    if ($('pause-blob-shadows')) $('pause-blob-shadows').value = settings.blobShadows === false ? 'off' : 'on';
    if ($('pause-entity-tex')) $('pause-entity-tex').value = settings.entityTextures === false ? 'off' : 'on';
    if ($('pause-sign-text')) $('pause-sign-text').value = settings.signText === false ? 'off' : 'on';
    if ($('pause-biome-tint')) $('pause-biome-tint').value = settings.biomeTint === false ? 'off' : 'on';
    if ($('pause-auto-fps')) $('pause-auto-fps').value = settings.autoFps === true ? 'on' : 'off';
    if ($('pause-sens')) $('pause-sens').value = String(Math.round((settings.sensitivity || 0.16) * 100));
    if ($('pause-sens-val')) $('pause-sens-val').textContent = `${Math.round(((settings.sensitivity || 0.16) / 0.16) * 100)}%`;
    if ($('pause-fov')) $('pause-fov').value = String(settings.fov || 75);
    if ($('pause-fov-val')) $('pause-fov-val').textContent = String(settings.fov || 75);
  }

  function openSettingsOverlay(source = 'title') {
    settingsReturnTarget = source;
    syncGlobalSettingsControls();
    $('settings-overlay')?.classList.remove('hidden');
  }

  function initGlobalSettingsUi() {
    $('settings-back-btn')?.addEventListener('click', () => {
      $('settings-overlay')?.classList.add('hidden');
      if (settingsReturnTarget === 'pause' && gameSession) {
        $('pause-main-view')?.classList.remove('hidden');
      }
    });
    document.querySelectorAll('#pause-settings-view .mc-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const key = tabBtn.dataset.tab;
        document.querySelectorAll('#pause-settings-view .mc-tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
        document.querySelectorAll('#pause-settings-view .mc-tab-pane').forEach((p) => p.classList.toggle('hidden', p.id !== `pane-${key}`));
      });
    });
    $('pause-gamemode')?.addEventListener('change', (e) => {
      if (gameSession?.mode === 'private') activeApplyGameMode?.(e.target.value);
    });
    $('pause-sound')?.addEventListener('change', (e) => {
      settings.soundEnabled = e.target.value !== 'off';
      SoundFX?.setEnabled(settings.soundEnabled);
      saveSettings(settings);
    });
    $('pause-music')?.addEventListener('change', (e) => {
      settings.musicEnabled = e.target.value !== 'off';
      SoundFX?.setMusicEnabled(settings.musicEnabled);
      saveSettings(settings);
    });
    $('pause-render-dist')?.addEventListener('change', (e) => {
      settings.renderDist = Number(e.target.value) || 4;
      if ($('render-dist')) $('render-dist').value = String(settings.renderDist);
      saveSettings(settings);
    });
    $('pause-res-scale')?.addEventListener('change', (e) => {
      settings.resScale = Number(e.target.value) || 1.0;
      saveSettings(settings);
      activeGameResize?.();
    });
    $('pause-graphics')?.addEventListener('change', (e) => {
      settings.fastLeaves = e.target.value === 'fast';
      saveSettings(settings);
      if (renderer && gameSession) renderer.setOptions({ fastLeaves: settings.fastLeaves }, gameSession.world);
    });
    $('pause-smooth-ao')?.addEventListener('change', (e) => {
      settings.smoothAo = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer && gameSession) renderer.setOptions({ smoothAo: settings.smoothAo }, gameSession.world);
    });
    $('pause-clouds')?.addEventListener('change', (e) => {
      settings.clouds = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer) renderer.setOptions({ clouds: settings.clouds });
    });
    $('pause-weather')?.addEventListener('change', (e) => {
      settings.weatherFx = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer) renderer.setOptions({ weatherFx: settings.weatherFx });
    });
    $('pause-blob-shadows')?.addEventListener('change', (e) => {
      settings.blobShadows = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer) renderer.setOptions({ blobShadows: settings.blobShadows });
    });
    $('pause-entity-tex')?.addEventListener('change', (e) => {
      settings.entityTextures = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer) renderer.setOptions({ entityTextures: settings.entityTextures });
    });
    $('pause-sign-text')?.addEventListener('change', (e) => {
      settings.signText = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer) renderer.setOptions({ signText: settings.signText });
    });
    $('pause-biome-tint')?.addEventListener('change', (e) => {
      settings.biomeTint = e.target.value !== 'off';
      saveSettings(settings);
      if (renderer) renderer.setOptions({ biomeTint: settings.biomeTint });
    });
    // Custom Touch Button Repositioner
    const setupTouchReposition = () => {
      const bar = $('touch-edit-bar');
      const tc = $('touch-controls');
      if (!bar || !tc) return;
      const bindDrag = (el, key) => {
        if (!el) return;
        let dragStart = null;
        el.addEventListener('pointerdown', (ev) => {
          if (!tc.classList.contains('touch-editing')) return;
          ev.preventDefault();
          ev.stopPropagation();
          const cur = settings.touchOffsets?.[key] || [0, 0];
          dragStart = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, bx: cur[0], by: cur[1] };
          el.setPointerCapture?.(ev.pointerId);
        });
        el.addEventListener('pointermove', (ev) => {
          if (!dragStart || dragStart.id !== ev.pointerId) return;
          ev.preventDefault();
          const nx = Math.max(-140, Math.min(140, Math.round(dragStart.bx + (ev.clientX - dragStart.x))));
          const ny = Math.max(-140, Math.min(140, Math.round(dragStart.by + (ev.clientY - dragStart.y))));
          settings.touchOffsets = settings.touchOffsets || { dpad: [0, 0], joy: [0, 0], actions: [0, 0] };
          settings.touchOffsets[key] = [nx, ny];
          activeApplyTouchAppearance?.();
        });
        const endDrag = (ev) => { if (dragStart && dragStart.id === ev.pointerId) dragStart = null; };
        el.addEventListener('pointerup', endDrag);
        el.addEventListener('pointercancel', endDrag);
      };
      bindDrag($('mc-dpad'), 'dpad');
      bindDrag($('joy-base'), 'joy');
      bindDrag($('touch-actions'), 'actions');

      $('pause-touch-reposition-btn')?.addEventListener('click', () => {
        if (!gameSession) { alert('Enter a world first to reposition your live on-screen buttons!'); return; }
        $('settings-overlay')?.classList.add('hidden');
        gameSession.paused = false;
        $('pause-overlay')?.classList.add('hidden');
        touchEditMode = true;
        activeSyncHudVisibility?.();
        tc.classList.remove('hidden');
        tc.classList.add('touch-editing');
        bar.classList.remove('hidden');
      });
      $('touch-edit-reset')?.addEventListener('click', () => {
        settings.touchOffsets = { dpad: [0, 0], joy: [0, 0], actions: [0, 0] };
        saveSettings(settings);
        activeApplyTouchAppearance?.();
      });
      $('touch-edit-done')?.addEventListener('click', () => {
        touchEditMode = false;
        tc.classList.remove('touch-editing');
        bar.classList.add('hidden');
        saveSettings(settings);
        activeSyncHudVisibility?.();
        activeSyncTouchVisibility?.();
      });
    };
    setupTouchReposition();
    $('pause-touch-preset')?.addEventListener('change', (e) => {
      settings.touchPreset = e.target.value || 'default';
      saveSettings(settings);
      activeApplyTouchAppearance?.();
    });
    $('pause-skin')?.addEventListener('change', (e) => {
      settings.skinId = e.target.value || 'classic';
      saveSettings(settings);
      if (gameSession?.invOpen && gameSession.gameMode === 'survival') activeRenderSurvInv?.();
    });
    $('pause-skin-file')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          pendingCustomSkinImg = img;
          settings.skinId = 'custom';
          if ($('pause-skin')) $('pause-skin').value = 'custom';
          saveSettings(settings);
          renderer?.setCustomSkinImage?.(img);
          if (gameSession?.invOpen && gameSession.gameMode === 'survival') activeRenderSurvInv?.();
          gameSession?.addChat?.('Skin', `Loaded local PNG skin "${file.name}" in browser memory.`, '#38bdf8');
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
    $('pause-auto-fps')?.addEventListener('change', (e) => {
      settings.autoFps = e.target.value === 'on';
      saveSettings(settings);
    });
    $('pause-touch-style')?.addEventListener('change', (e) => {
      settings.touchStyle = e.target.value || 'joy_crosshair';
      settings.pickedTouchOnce = true;
      saveSettings(settings);
      activeSyncTouchVisibility?.();
    });
    $('pause-auto-jump')?.addEventListener('change', (e) => {
      settings.autoJump = e.target.value !== 'off';
      saveSettings(settings);
    });
    $('pause-show-coords')?.addEventListener('change', (e) => {
      settings.showCoords = e.target.value === 'on';
      saveSettings(settings);
      $('coords-hud')?.classList.toggle('hidden', !settings.showCoords);
    });
    $('pause-hide-hud')?.addEventListener('change', (e) => {
      if (!gameSession) return;
      gameSession.hideHud = e.target.value === 'on';
      activeSyncHudVisibility?.();
    });
    $('pause-floating-joy')?.addEventListener('change', (e) => {
      settings.floatingJoy = e.target.value !== 'off';
      saveSettings(settings);
    });
    $('pause-btn-size')?.addEventListener('change', (e) => {
      settings.btnSize = e.target.value || 'md';
      saveSettings(settings);
      activeApplyTouchAppearance?.();
    });
    $('pause-btn-opacity')?.addEventListener('input', (e) => {
      const v = Number(e.target.value) || 85;
      settings.btnOpacity = v;
      if ($('pause-btn-opacity-val')) $('pause-btn-opacity-val').textContent = `${v}%`;
      saveSettings(settings);
      activeApplyTouchAppearance?.();
    });
    $('pause-swap-js')?.addEventListener('change', (e) => {
      settings.swapJumpSneak = e.target.value === 'on';
      saveSettings(settings);
      activeApplyTouchAppearance?.();
    });
    $('pause-touch-vis')?.addEventListener('change', (e) => {
      settings.touchVis = e.target.value || 'auto';
      touchMode = settings.touchVis;
      saveSettings(settings);
      activeSyncTouchVisibility?.();
    });
    $('pause-pack-input')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          pendingCustomAtlasImg = img;
          if (renderer && typeof renderer.applyCustomAtlasImage === 'function') {
            renderer.applyCustomAtlasImage(img);
            activeRefreshHotbar?.();
            if (gameSession?.invOpen && gameSession.gameMode === 'survival') activeRenderSurvInv?.();
            gameSession?.addChat?.('Pack', `Loaded local texture pack "${file.name}" in browser memory.`, '#38bdf8');
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
    $('pause-pack-reset')?.addEventListener('change', () => {});
    $('pause-pack-reset')?.addEventListener('click', () => {
      pendingCustomAtlasImg = null;
      if (renderer && typeof renderer.resetDefaultAtlas === 'function') {
        renderer.resetDefaultAtlas();
        if ($('pause-pack-input')) $('pause-pack-input').value = '';
        activeRefreshHotbar?.();
        if (gameSession?.invOpen && gameSession.gameMode === 'survival') activeRenderSurvInv?.();
        gameSession?.addChat?.('Pack', 'Restored default procedural textures.', '#38bdf8');
      }
    });
    $('pause-sens')?.addEventListener('input', (e) => {
      const v = Number(e.target.value) || 16;
      settings.sensitivity = v / 100;
      if ($('pause-sens-val')) $('pause-sens-val').textContent = `${Math.round((settings.sensitivity / 0.16) * 100)}%`;
      saveSettings(settings);
    });
    $('pause-fov')?.addEventListener('input', (e) => {
      settings.fov = Number(e.target.value) || 75;
      if ($('pause-fov-val')) $('pause-fov-val').textContent = String(settings.fov);
      saveSettings(settings);
      renderer?.setOptions?.({ fov: settings.fov });
    });
  }

  initGlobalSettingsUi();

  // Boot
  (async () => {
    showView('title-view');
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
    } catch {
      try {
        const g = await LocalDB.me();
        if (g && g.user && g.user.isGuest) {
          isGuestMode = true;
          currentUser = g.user;
        }
      } catch {
      }
    }
    updateTitleUserBadge();
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  })();
})();
