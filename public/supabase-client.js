(function (global) {
  'use strict';

  const SESSION_KEY = 'narramc_sb_session';
  const COLORS = ['#38bdf8', '#4ade80', '#fb923c', '#f472b6', '#a78bfa', '#facc15', '#2dd4bf', '#f87171'];

  function cfg() {
    return global.NARRA_CLOUD_CONFIG || {};
  }

  function isConfigured() {
    const c = cfg();
    return Boolean(c.supabaseUrl && c.supabaseAnonKey && !c.supabaseAnonKey.includes('REPLACE'));
  }

  function toEmail(username) {
    const clean = (username || '').trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) {
      throw new Error('Username must be 3-20 characters (letters, numbers, underscore).');
    }
    return { username: clean, email: `${clean.toLowerCase()}@narramc.app` };
  }

  function loadSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveSession(sess) {
    if (!sess) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  }

  async function sbFetch(path, opts = {}, token = null) {
    const { supabaseUrl, supabaseAnonKey } = cfg();
    const headers = {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      ...(opts.headers || {})
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${supabaseUrl}${path}`, { ...opts, headers });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) {
      const msg = (data && (data.msg || data.error_description || data.message || data.error)) || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data;
  }

  async function ensureSession() {
    const sess = loadSession();
    if (!sess || !sess.access_token) throw new Error('Not signed in');
    if (sess.expires_at && Date.now() / 1000 > sess.expires_at - 30) {
      if (!sess.refresh_token) {
        saveSession(null);
        throw new Error('Session expired');
      }
      try {
        const refreshed = await sbFetch('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: sess.refresh_token })
        });
        const next = {
          access_token: refreshed.access_token,
          refresh_token: refreshed.refresh_token || sess.refresh_token,
          expires_at: Math.floor(Date.now() / 1000) + (refreshed.expires_in || 3600),
          user: sess.user
        };
        saveSession(next);
        return next;
      } catch {
        saveSession(null);
        throw new Error('Session expired');
      }
    }
    return sess;
  }

  function randomColor(seedStr) {
    let h = 0;
    for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) | 0;
    return COLORS[Math.abs(h) % COLORS.length];
  }

  function randomId(prefix) {
    const arr = new Uint8Array(6);
    if (global.crypto?.getRandomValues) global.crypto.getRandomValues(arr);
    else for (let i = 0; i < 6; i++) arr[i] = (Math.random() * 256) | 0;
    return prefix + Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function ensureProfile(token, uid, username) {
    const rows = await sbFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=id,username,color`, { method: 'GET' }, token);
    if (Array.isArray(rows) && rows.length > 0) return rows[0];
    const profile = { id: uid, username, color: randomColor(username) };
    await sbFetch('/rest/v1/profiles', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(profile)
    }, token);
    return profile;
  }

  async function register(rawUsername, password) {
    const { username, email } = toEmail(rawUsername);
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    const res = await sbFetch('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, data: { username } })
    });

    let accessToken = res.access_token;
    let refreshToken = res.refresh_token;
    let expiresIn = res.expires_in || 3600;
    let uid = res.user?.id;

    if (!accessToken) {
      return login(username, password);
    }

    const profile = await ensureProfile(accessToken, uid, username);
    const sess = {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: Math.floor(Date.now() / 1000) + expiresIn,
      user: { id: profile.id, username: profile.username, color: profile.color }
    };
    saveSession(sess);
    return { user: sess.user };
  }

  async function login(rawUsername, password) {
    const { username, email } = toEmail(rawUsername);
    const res = await sbFetch('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    const uid = res.user?.id;
    const profile = await ensureProfile(res.access_token, uid, res.user?.user_metadata?.username || username);
    const sess = {
      access_token: res.access_token,
      refresh_token: res.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (res.expires_in || 3600),
      user: { id: profile.id, username: profile.username, color: profile.color }
    };
    saveSession(sess);
    return { user: sess.user };
  }

  async function logout() {
    const sess = loadSession();
    if (sess?.access_token) {
      await sbFetch('/auth/v1/logout', { method: 'POST' }, sess.access_token).catch(() => {});
    }
    saveSession(null);
    return { ok: true };
  }

  async function me() {
    const sess = await ensureSession();
    const u = await sbFetch('/auth/v1/user', { method: 'GET' }, sess.access_token);
    if (!u || !u.id) throw new Error('Not signed in');
    return { user: sess.user };
  }

  function rowToWorld(row) {
    return {
      id: row.id,
      name: row.name,
      seed: row.seed,
      dayTime: row.day_time,
      player: row.player || null,
      edits: row.edits || {},
      updatedAt: row.updated_at ? Date.parse(row.updated_at) : Date.now(),
      editCount: row.edits ? Object.keys(row.edits).length : 0
    };
  }

  async function listWorlds() {
    const sess = await ensureSession();
    const rows = await sbFetch(
      '/rest/v1/worlds?select=id,name,seed,day_time,edits,updated_at&order=updated_at.desc',
      { method: 'GET' },
      sess.access_token
    );
    return { worlds: (rows || []).map(rowToWorld) };
  }

  async function createWorld(name, seedRaw) {
    const sess = await ensureSession();
    const cleanName = (name || '').trim().slice(0, 32) || 'New World';
    const seed = seedRaw !== undefined && seedRaw !== '' && Number.isFinite(Number(seedRaw))
      ? (Number(seedRaw) | 0)
      : ((Math.random() * 0x7fffffff) | 0);
    const row = {
      id: randomId('w_'),
      owner_id: sess.user.id,
      name: cleanName,
      seed,
      day_time: 6000,
      player: null,
      edits: {},
      updated_at: new Date().toISOString()
    };
    const inserted = await sbFetch('/rest/v1/worlds', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(row)
    }, sess.access_token);
    return { world: rowToWorld(Array.isArray(inserted) ? inserted[0] : row) };
  }

  async function getWorld(id) {
    const sess = await ensureSession();
    const rows = await sbFetch(
      `/rest/v1/worlds?id=eq.${encodeURIComponent(id)}&select=*`,
      { method: 'GET' },
      sess.access_token
    );
    if (!rows || rows.length === 0) throw new Error('World not found');
    return { world: rowToWorld(rows[0]) };
  }

  async function saveWorld(id, patch) {
    const sess = await ensureSession();
    const body = { updated_at: new Date().toISOString() };
    if (typeof patch.dayTime === 'number') body.day_time = patch.dayTime | 0;
    if (patch.player) body.player = patch.player;
    if (patch.edits && Object.keys(patch.edits).length > 0) {
      const existing = await getWorld(id);
      body.edits = { ...(existing.world.edits || {}), ...patch.edits };
    }
    await sbFetch(`/rest/v1/worlds?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body)
    }, sess.access_token);
    return { ok: true };
  }

  async function deleteWorld(id) {
    const sess = await ensureSession();
    await sbFetch(`/rest/v1/worlds?id=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }, sess.access_token);
    return { ok: true };
  }

  async function importWorldJson(jsonText) {
    const parsed = JSON.parse(jsonText);
    const { world } = await createWorld(parsed.name || 'Imported World', parsed.seed);
    await saveWorld(world.id, {
      dayTime: Number.isFinite(Number(parsed.dayTime)) ? (Number(parsed.dayTime) | 0) : 6000,
      player: parsed.player || null,
      edits: parsed.edits || {}
    });
    return { world };
  }

  global.NarraSupabase = {
    isConfigured,
    register,
    login,
    logout,
    me,
    listWorlds,
    createWorld,
    getWorld,
    saveWorld,
    deleteWorld,
    importWorldJson
  };
})(typeof window !== 'undefined' ? window : globalThis);
