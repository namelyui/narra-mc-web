(function (global) {
  'use strict';

  const DB_NAME = 'narramc_db';
  const DB_VERSION = 1;
  const COLORS = ['#38bdf8', '#4ade80', '#fb923c', '#f472b6', '#a78bfa', '#facc15', '#2dd4bf', '#f87171'];

  // Compact pure-JS SHA-256 fallback so non-HTTPS LAN phones also work
  function sha256Fallback(str) {
    const utf8 = new TextEncoder().encode(str);
    const words = [];
    for (let i = 0; i < utf8.length; i++) {
      words[i >> 2] = (words[i >> 2] || 0) | (utf8[i] << (24 - (i % 4) * 8));
    }
    const bitLen = utf8.length * 8;
    words[bitLen >> 5] = (words[bitLen >> 5] || 0) | (0x80 << (24 - (bitLen % 32)));
    words[((bitLen + 64 >> 9) << 4) + 15] = bitLen;

    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const W = new Array(64);
    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    for (let i = 0; i < words.length; i += 16) {
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        if (t < 16) W[t] = words[i + t] | 0;
        else {
          const s0 = rotr(7, W[t - 15]) ^ rotr(18, W[t - 15]) ^ (W[t - 15] >>> 3);
          const s1 = rotr(17, W[t - 2]) ^ rotr(19, W[t - 2]) ^ (W[t - 2] >>> 10);
          W[t] = (W[t - 16] + s0 + W[t - 7] + s1) | 0;
        }
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + K[t] + W[t]) | 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = [
        (H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0,
        (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0
      ];
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  async function hashSalted(password, salt) {
    const input = `${salt}:${password}`;
    if (global.crypto && global.crypto.subtle) {
      const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(input);
  }

  function randomHex(bytes = 8) {
    const arr = new Uint8Array(bytes);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < bytes; i++) arr[i] = (Math.random() * 256) | 0;
    }
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'usernameLower' });
        }
        if (!db.objectStoreNames.contains('worlds')) {
          const ws = db.createObjectStore('worlds', { keyPath: 'id' });
          ws.createIndex('ownerId', 'ownerId', { unique: false });
        }
        if (!db.objectStoreNames.contains('kv')) {
          db.createObjectStore('kv', { keyPath: 'k' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    });
  }

  function txReq(store, op) {
    return new Promise((resolve, reject) => {
      const r = op(store);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }

  async function withStore(storeName, mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      Promise.resolve(fn(store))
        .then((val) => {
          tx.oncomplete = () => resolve(val);
          tx.onerror = () => reject(tx.error);
        })
        .catch(reject);
    });
  }

  async function getAllUsersCount() {
    return withStore('users', 'readonly', (s) => txReq(s, (st) => st.count()));
  }

  async function register(username, password) {
    const clean = (username || '').trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) {
      throw new Error('Username must be 3-20 characters (letters, numbers, underscore).');
    }
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const lower = clean.toLowerCase();
    const existing = await withStore('users', 'readonly', (s) => txReq(s, (st) => st.get(lower)));
    if (existing) throw new Error('That username is already taken on this device.');

    const count = await getAllUsersCount();
    const salt = randomHex(12);
    const user = {
      id: 'local_' + randomHex(8),
      username: clean,
      usernameLower: lower,
      color: COLORS[count % COLORS.length],
      salt,
      passwordHash: await hashSalted(password, salt),
      createdAt: Date.now()
    };
    await withStore('users', 'readwrite', (s) => txReq(s, (st) => st.put(user)));
    await withStore('kv', 'readwrite', (s) => txReq(s, (st) => st.put({ k: 'session', userLower: lower })));
    return { user: { id: user.id, username: user.username, color: user.color } };
  }

  async function login(username, password) {
    const lower = (username || '').trim().toLowerCase();
    const user = await withStore('users', 'readonly', (s) => txReq(s, (st) => st.get(lower)));
    if (!user) throw new Error('Invalid username or password.');
    const hash = await hashSalted(password || '', user.salt);
    if (hash !== user.passwordHash) throw new Error('Invalid username or password.');
    await withStore('kv', 'readwrite', (s) => txReq(s, (st) => st.put({ k: 'session', userLower: lower })));
    return { user: { id: user.id, username: user.username, color: user.color } };
  }

  async function enterGuest(customName) {
    let guest = await withStore('kv', 'readonly', (s) => txReq(s, (st) => st.get('guest_user')));
    const clean = (customName || '').trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20);
    if (!guest || !guest.user) {
      const suffix = String(1000 + Math.floor(Math.random() * 9000));
      guest = {
        k: 'guest_user',
        user: {
          id: 'guest_local',
          username: clean || `Guest_${suffix}`,
          color: '#facc15',
          isGuest: true
        }
      };
      await withStore('kv', 'readwrite', (s) => txReq(s, (st) => st.put(guest)));
    } else if (clean && clean !== guest.user.username) {
      guest.user.username = clean;
      await withStore('kv', 'readwrite', (s) => txReq(s, (st) => st.put(guest)));
    }
    await withStore('kv', 'readwrite', (s) => txReq(s, (st) => st.put({ k: 'session', guest: true })));
    return { user: guest.user };
  }

  async function logout() {
    await withStore('kv', 'readwrite', (s) => txReq(s, (st) => st.delete('session')));
    return { ok: true };
  }

  async function exportAllGuestWorlds() {
    const all = await withStore('worlds', 'readonly', (s) =>
      txReq(s, (st) => st.index('ownerId').getAll('guest_local'))
    );
    return Array.isArray(all) ? all : [];
  }

  async function clearGuestData() {
    const worlds = await exportAllGuestWorlds();
    if (worlds.length > 0) {
      await withStore('worlds', 'readwrite', async (s) => {
        for (const w of worlds) {
          await txReq(s, (st) => st.delete(w.id));
        }
      });
    }
    await withStore('kv', 'readwrite', async (s) => {
      await txReq(s, (st) => st.delete('guest_user'));
      await txReq(s, (st) => st.delete('session'));
    });
    return { ok: true, deleted: worlds.length };
  }

  async function me() {
    const sess = await withStore('kv', 'readonly', (s) => txReq(s, (st) => st.get('session')));
    if (!sess) throw new Error('Not signed in');
    if (sess.guest) {
      const guest = await withStore('kv', 'readonly', (s) => txReq(s, (st) => st.get('guest_user')));
      if (!guest || !guest.user) throw new Error('Not signed in');
      return { user: guest.user };
    }
    if (!sess.userLower) throw new Error('Not signed in');
    const user = await withStore('users', 'readonly', (s) => txReq(s, (st) => st.get(sess.userLower)));
    if (!user) throw new Error('Not signed in');
    return { user: { id: user.id, username: user.username, color: user.color } };
  }

  async function requireUser() {
    const { user } = await me();
    return user;
  }

  async function listWorlds() {
    const user = await requireUser();
    const all = await withStore('worlds', 'readonly', (s) =>
      txReq(s, (st) => st.index('ownerId').getAll(user.id))
    );
    const worlds = (all || [])
      .map((w) => ({
        id: w.id,
        name: w.name,
        seed: w.seed,
        updatedAt: w.updatedAt,
        editCount: w.edits ? Object.keys(w.edits).length : 0
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return { worlds };
  }

  async function createWorld(name, seedRaw) {
    const user = await requireUser();
    const cleanName = (name || '').trim().slice(0, 32) || 'New World';
    const seed = seedRaw !== undefined && seedRaw !== '' && Number.isFinite(Number(seedRaw))
      ? (Number(seedRaw) | 0)
      : ((Math.random() * 0x7fffffff) | 0);
    const world = {
      id: 'w_' + randomHex(6),
      ownerId: user.id,
      name: cleanName,
      seed,
      dayTime: 6000,
      player: null,
      edits: {},
      updatedAt: Date.now()
    };
    await withStore('worlds', 'readwrite', (s) => txReq(s, (st) => st.put(world)));
    return { world };
  }

  async function getWorld(id) {
    const user = await requireUser();
    const w = await withStore('worlds', 'readonly', (s) => txReq(s, (st) => st.get(id)));
    if (!w || w.ownerId !== user.id) throw new Error('World not found');
    return { world: w };
  }

  async function saveWorld(id, patch) {
    const user = await requireUser();
    const w = await withStore('worlds', 'readonly', (s) => txReq(s, (st) => st.get(id)));
    if (!w || w.ownerId !== user.id) throw new Error('World not found');
    if (typeof patch.name === 'string' && patch.name.trim()) w.name = patch.name.trim().slice(0, 32);
    if (typeof patch.dayTime === 'number') w.dayTime = patch.dayTime;
    if (patch.player) w.player = patch.player;
    if (patch.edits) {
      w.edits = w.edits || {};
      for (const [k, v] of Object.entries(patch.edits)) {
        w.edits[k] = v;
      }
    }
    w.updatedAt = Date.now();
    await withStore('worlds', 'readwrite', (s) => txReq(s, (st) => st.put(w)));
    return { ok: true, updatedAt: w.updatedAt };
  }

  async function deleteWorld(id) {
    const user = await requireUser();
    const w = await withStore('worlds', 'readonly', (s) => txReq(s, (st) => st.get(id)));
    if (!w || w.ownerId !== user.id) throw new Error('World not found');
    await withStore('worlds', 'readwrite', (s) => txReq(s, (st) => st.delete(id)));
    return { ok: true };
  }

  async function importWorldJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const user = await requireUser();
    const list = (parsed && Array.isArray(parsed.worlds)) ? parsed.worlds : [parsed];
    const imported = [];
    for (const item of list) {
      if (!item || typeof item !== 'object') continue;
      const world = {
        id: 'w_' + randomHex(6),
        ownerId: user.id,
        name: (typeof item.name === 'string' ? item.name : 'Imported World').slice(0, 32),
        seed: Number.isFinite(Number(item.seed)) ? (Number(item.seed) | 0) : 420775,
        dayTime: Number.isFinite(Number(item.dayTime)) ? (Number(item.dayTime) | 0) : 6000,
        player: item.player && typeof item.player === 'object' ? item.player : null,
        edits: item.edits && typeof item.edits === 'object' ? item.edits : {},
        updatedAt: Date.now()
      };
      await withStore('worlds', 'readwrite', (s) => txReq(s, (st) => st.put(world)));
      imported.push(world);
    }
    return { world: imported[0] || null, worlds: imported };
  }

  global.NarraStorage = {
    register,
    login,
    enterGuest,
    logout,
    exportAllGuestWorlds,
    clearGuestData,
    me,
    listWorlds,
    createWorld,
    getWorld,
    saveWorld,
    deleteWorld,
    importWorldJson
  };
})(typeof window !== 'undefined' ? window : globalThis);
