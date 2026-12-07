'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');
const { acceptUpgrade } = require('./lib/ws');

const AVATAR_COLORS = [
  '#38bdf8', '#4ade80', '#fb923c', '#f472b6',
  '#a78bfa', '#facc15', '#2dd4bf', '#f87171'
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

function writeJsonAtomic(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = filePath + '.tmp-' + process.pid + '-' + Date.now();
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, salt, expectedHex) {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHex, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function parseCookies(req) {
  const header = req.headers.cookie;
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      cookies[k] = decodeURIComponent(v);
    }
  }
  return cookies;
}

function sendJson(res, status, obj, extraHeaders = {}) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    ...extraHeaders
  });
  res.end(body);
}

function readBodyJson(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(Object.assign(new Error('Request body too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function createServer(options = {}) {
  const dataDir = path.resolve(options.dataDir || process.env.DATA_DIR || path.join(__dirname, 'data'));
  const publicDir = path.resolve(options.publicDir || path.join(__dirname, 'public'));
  const port = options.port !== undefined ? options.port : Number(process.env.PORT || 3000);
  const host = options.host || process.env.HOST || '0.0.0.0';

  const usersFile = path.join(dataDir, 'users.json');
  const worldsDir = path.join(dataDir, 'worlds');
  const roomsDir = path.join(dataDir, 'rooms');
  fs.mkdirSync(worldsDir, { recursive: true });
  fs.mkdirSync(roomsDir, { recursive: true });

  // Load users: { byId: { id -> userObj }, byName: { lowerUsername -> id } }
  const usersStore = readJsonSafe(usersFile, { byId: {}, byName: {} });
  if (!usersStore.byId) usersStore.byId = {};
  if (!usersStore.byName) usersStore.byName = {};

  const sessions = new Map(); // sid -> { userId, expiresAt }
  const rooms = new Map(); // roomId -> room state
  const signalRooms = new Map(); // 6-char P2P signaling code -> { hostToken, offers, answers, updatedAt }

  function pruneSignalRooms() {
    const now = Date.now();
    for (const [code, r] of signalRooms.entries()) {
      if (now - r.updatedAt > 5 * 60 * 1000) {
        signalRooms.delete(code);
      }
    }
  }

  function genSignalCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 6; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function saveUsers() {
    writeJsonAtomic(usersFile, usersStore);
  }

  function getUserWorldsPath(userId) {
    return path.join(worldsDir, `${userId}.json`);
  }

  function loadUserWorlds(userId) {
    return readJsonSafe(getUserWorldsPath(userId), { worlds: {} });
  }

  function saveUserWorlds(userId, store) {
    writeJsonAtomic(getUserWorldsPath(userId), store);
  }

  function getAuthUser(req) {
    const cookies = parseCookies(req);
    const sid = cookies.narramc_sid;
    if (!sid) return null;
    const sess = sessions.get(sid);
    if (!sess) return null;
    if (Date.now() > sess.expiresAt) {
      sessions.delete(sid);
      return null;
    }
    return usersStore.byId[sess.userId] || null;
  }

  function createSessionCookie(userId) {
    const sid = crypto.randomBytes(24).toString('hex');
    sessions.set(sid, { userId, expiresAt: Date.now() + 7 * 24 * 3600 * 1000 });
    return `narramc_sid=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${7 * 24 * 3600}`;
  }

  function publicUser(u) {
    return { id: u.id, username: u.username, color: u.color };
  }

  function getOrCreateRoom(roomId) {
    if (rooms.has(roomId)) return rooms.get(roomId);
    const roomFile = path.join(roomsDir, `${roomId}.json`);
    const saved = readJsonSafe(roomFile, null);
    let seed = 0;
    for (let i = 0; i < roomId.length; i++) {
      seed = ((seed * 31) + roomId.charCodeAt(i)) | 0;
    }
    const room = {
      id: roomId,
      seed: saved && typeof saved.seed === 'number' ? saved.seed : (420775 ^ seed),
      dayTime: saved && typeof saved.dayTime === 'number' ? saved.dayTime : 6000,
      edits: saved && saved.edits ? saved.edits : {},
      clients: new Map(), // clientId -> { ws, user, x, y, z, yaw, pitch }
      chatHistory: [],
      dirty: false,
      saveTimer: null
    };
    rooms.set(roomId, room);
    return room;
  }

  function saveRoomNow(room) {
    if (!room.dirty) return;
    room.dirty = false;
    writeJsonAtomic(path.join(roomsDir, `${room.id}.json`), {
      id: room.id,
      seed: room.seed,
      dayTime: room.dayTime,
      edits: room.edits
    });
  }

  function scheduleRoomSave(room) {
    room.dirty = true;
    if (room.saveTimer) return;
    room.saveTimer = setTimeout(() => {
      room.saveTimer = null;
      saveRoomNow(room);
    }, 1500);
    room.saveTimer.unref();
  }

  // Ensure public lobby always exists
  getOrCreateRoom('lobby');

  function broadcastRoom(room, msg, excludeClientId = null) {
    const raw = JSON.stringify(msg);
    for (const [cid, client] of room.clients.entries()) {
      if (cid !== excludeClientId) {
        client.ws.sendText(raw);
      }
    }
  }

  const server = http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = reqUrl.pathname;

      // --- Auth Endpoints ---
      if (req.method === 'POST' && pathname === '/api/register') {
        const body = await readBodyJson(req, 16 * 1024);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
          return sendJson(res, 400, { error: 'Username must be 3-20 characters (letters, numbers, underscore).' });
        }
        if (password.length < 6 || password.length > 128) {
          return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
        }
        const key = username.toLowerCase();
        if (usersStore.byName[key]) {
          return sendJson(res, 409, { error: 'That username is already taken.' });
        }
        const id = 'u_' + crypto.randomBytes(8).toString('hex');
        const salt = crypto.randomBytes(16).toString('hex');
        const user = {
          id,
          username,
          color: AVATAR_COLORS[Object.keys(usersStore.byId).length % AVATAR_COLORS.length],
          salt,
          passwordHash: hashPassword(password, salt),
          createdAt: Date.now()
        };
        usersStore.byId[id] = user;
        usersStore.byName[key] = id;
        saveUsers();
        return sendJson(res, 201, { user: publicUser(user) }, { 'Set-Cookie': createSessionCookie(id) });
      }

      if (req.method === 'POST' && pathname === '/api/login') {
        const body = await readBodyJson(req, 16 * 1024);
        const username = typeof body.username === 'string' ? body.username.trim() : '';
        const password = typeof body.password === 'string' ? body.password : '';
        const uid = usersStore.byName[username.toLowerCase()];
        const user = uid ? usersStore.byId[uid] : null;
        if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
          return sendJson(res, 401, { error: 'Invalid username or password.' });
        }
        return sendJson(res, 200, { user: publicUser(user) }, { 'Set-Cookie': createSessionCookie(user.id) });
      }

      if (req.method === 'POST' && pathname === '/api/logout') {
        const cookies = parseCookies(req);
        if (cookies.narramc_sid) sessions.delete(cookies.narramc_sid);
        return sendJson(res, 200, { ok: true }, {
          'Set-Cookie': 'narramc_sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0'
        });
      }

      if (req.method === 'GET' && pathname === '/api/me') {
        const user = getAuthUser(req);
        if (!user) return sendJson(res, 401, { error: 'Not signed in' });
        return sendJson(res, 200, { user: publicUser(user) });
      }

      // --- Private Per-Account Worlds ---
      if (pathname === '/api/worlds' || pathname.startsWith('/api/worlds/')) {
        const user = getAuthUser(req);
        if (!user) return sendJson(res, 401, { error: 'Please sign in first.' });
        const store = loadUserWorlds(user.id);

        if (req.method === 'GET' && pathname === '/api/worlds') {
          const list = Object.values(store.worlds)
            .map((w) => ({
              id: w.id,
              name: w.name,
              seed: w.seed,
              updatedAt: w.updatedAt,
              editCount: w.edits ? Object.keys(w.edits).length : 0
            }))
            .sort((a, b) => b.updatedAt - a.updatedAt);
          return sendJson(res, 200, { worlds: list });
        }

        if (req.method === 'POST' && pathname === '/api/worlds') {
          const body = await readBodyJson(req, 16 * 1024);
          const rawName = typeof body.name === 'string' ? body.name.trim() : '';
          const name = rawName ? rawName.slice(0, 32) : 'New World';
          const seed = Number.isFinite(Number(body.seed)) && body.seed !== ''
            ? (Number(body.seed) | 0)
            : ((Math.random() * 0x7fffffff) | 0);
          const id = 'w_' + crypto.randomBytes(6).toString('hex');
          const world = {
            id,
            name,
            seed,
            dayTime: 6000,
            player: null,
            edits: {},
            updatedAt: Date.now()
          };
          store.worlds[id] = world;
          saveUserWorlds(user.id, store);
          return sendJson(res, 201, { world });
        }

        const worldId = pathname.slice('/api/worlds/'.length);
        if (!/^[a-zA-Z0-9_-]{2,32}$/.test(worldId)) {
          return sendJson(res, 400, { error: 'Invalid world id' });
        }
        const world = store.worlds[worldId];
        if (!world) {
          return sendJson(res, 404, { error: 'World not found' });
        }

        if (req.method === 'GET') {
          return sendJson(res, 200, { world });
        }

        if (req.method === 'PUT') {
          const body = await readBodyJson(req, 2 * 1024 * 1024);
          if (typeof body.dayTime === 'number' && Number.isFinite(body.dayTime)) {
            world.dayTime = ((body.dayTime | 0) % 24000 + 24000) % 24000;
          }
          if (body.player && typeof body.player === 'object') {
            world.player = {
              x: Number(body.player.x) || 8,
              y: Number(body.player.y) || 40,
              z: Number(body.player.z) || 8,
              yaw: Number(body.player.yaw) || 0,
              pitch: Number(body.player.pitch) || 0
            };
          }
          if (body.edits && typeof body.edits === 'object') {
            if (!world.edits) world.edits = {};
            for (const [k, v] of Object.entries(body.edits)) {
              if (/^-?\d+,\d+,-?\d+$/.test(k) && Number.isInteger(v) && v >= 0 && v <= 15) {
                world.edits[k] = v;
              }
            }
          }
          world.updatedAt = Date.now();
          saveUserWorlds(user.id, store);
          return sendJson(res, 200, { ok: true, updatedAt: world.updatedAt });
        }

        if (req.method === 'DELETE') {
          delete store.worlds[worldId];
          saveUserWorlds(user.id, store);
          return sendJson(res, 200, { ok: true });
        }
      }

      // --- WebRTC P2P Room-Code Signaling ---
      if (pathname === '/api/signal') {
        pruneSignalRooms();
        const action = reqUrl.searchParams.get('action') || '';
        if (req.method === 'POST' && action === 'host') {
          let code = genSignalCode();
          while (signalRooms.has(code)) code = genSignalCode();
          const hostToken = crypto.randomBytes(12).toString('hex');
          signalRooms.set(code, { hostToken, offers: [], answers: new Map(), updatedAt: Date.now() });
          return sendJson(res, 201, { code, hostToken });
        }
        if (req.method === 'POST' && action === 'join') {
          const body = await readBodyJson(req, 64 * 1024);
          const code = String(body.code || '').trim().toUpperCase();
          const sr = signalRooms.get(code);
          if (!sr) return sendJson(res, 404, { error: 'Room code not found or expired.' });
          const peerId = 'p_' + crypto.randomBytes(6).toString('hex');
          sr.offers.push({
            peerId,
            username: String(body.username || 'Friend').slice(0, 20),
            offer: body.offer
          });
          sr.updatedAt = Date.now();
          return sendJson(res, 200, { peerId });
        }
        if (req.method === 'GET' && action === 'poll') {
          const code = (reqUrl.searchParams.get('code') || '').trim().toUpperCase();
          const token = reqUrl.searchParams.get('hostToken') || '';
          const sr = signalRooms.get(code);
          if (!sr) return sendJson(res, 404, { error: 'Room expired.' });
          if (sr.hostToken !== token) return sendJson(res, 403, { error: 'Invalid host token.' });
          const offers = sr.offers.splice(0, sr.offers.length);
          sr.updatedAt = Date.now();
          return sendJson(res, 200, { offers });
        }
        if (req.method === 'POST' && action === 'answer') {
          const body = await readBodyJson(req, 64 * 1024);
          const code = String(body.code || '').trim().toUpperCase();
          const sr = signalRooms.get(code);
          if (!sr) return sendJson(res, 404, { error: 'Room not found.' });
          if (sr.hostToken !== body.hostToken) return sendJson(res, 403, { error: 'Invalid host token.' });
          sr.answers.set(String(body.peerId || ''), body.answer);
          sr.updatedAt = Date.now();
          return sendJson(res, 200, { ok: true });
        }
        if (req.method === 'GET' && action === 'answer') {
          const code = (reqUrl.searchParams.get('code') || '').trim().toUpperCase();
          const peerId = reqUrl.searchParams.get('peerId') || '';
          const sr = signalRooms.get(code);
          if (!sr) return sendJson(res, 404, { error: 'Room not found.' });
          if (!sr.answers.has(peerId)) return sendJson(res, 200, { pending: true });
          const answer = sr.answers.get(peerId);
          sr.answers.delete(peerId);
          sr.updatedAt = Date.now();
          return sendJson(res, 200, { answer });
        }
        return sendJson(res, 400, { error: 'Unsupported signal action.' });
      }

      // --- Multiplayer Room Directory ---
      if (req.method === 'GET' && pathname === '/api/rooms') {
        const list = [];
        for (const r of rooms.values()) {
          list.push({
            id: r.id,
            players: r.clients.size,
            editCount: Object.keys(r.edits).length
          });
        }
        return sendJson(res, 200, { rooms: list });
      }

      if (req.method === 'GET' && pathname === '/health') {
        return sendJson(res, 200, { ok: true });
      }

      // --- Static Files ---
      if (req.method === 'GET') {
        let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const resolved = path.resolve(publicDir, rel);
        if (!resolved.startsWith(publicDir + path.sep) && resolved !== publicDir) {
          res.writeHead(403);
          return res.end('Forbidden');
        }
        if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          const ext = path.extname(resolved).toLowerCase();
          res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
          return fs.createReadStream(resolved).pipe(res);
        }
      }

      res.writeHead(404);
      res.end('Not found');
    } catch (err) {
      const status = err.status || 500;
      sendJson(res, status, { error: err.message || 'Internal error' });
    }
  });

  // --- WebSocket Multiplayer Upgrade ---
  server.on('upgrade', (req, socket) => {
    const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (reqUrl.pathname !== '/ws') {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
      return;
    }

    const user = getAuthUser(req);
    if (!user) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const rawRoom = (reqUrl.searchParams.get('room') || 'lobby').trim();
    if (!/^[a-zA-Z0-9_-]{2,24}$/.test(rawRoom)) {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const room = getOrCreateRoom(rawRoom);
    const clientId = 'c_' + crypto.randomBytes(6).toString('hex');

    let ws = null;
    ws = acceptUpgrade(
      req,
      socket,
      (rawMsg) => {
        let msg;
        try {
          msg = JSON.parse(rawMsg);
        } catch {
          return;
        }
        const entry = room.clients.get(clientId);
        if (!entry) return;

        if (msg.type === 'move') {
          entry.x = Number(msg.x) || 0;
          entry.y = Number(msg.y) || 0;
          entry.z = Number(msg.z) || 0;
          entry.yaw = Number(msg.yaw) || 0;
          entry.pitch = Number(msg.pitch) || 0;
          broadcastRoom(room, {
            type: 'player_move',
            id: clientId,
            username: user.username,
            color: user.color,
            x: entry.x,
            y: entry.y,
            z: entry.z,
            yaw: entry.yaw,
            pitch: entry.pitch
          }, clientId);
        } else if (msg.type === 'block_set') {
          const bx = msg.x | 0;
          const by = msg.y | 0;
          const bz = msg.z | 0;
          const blockId = msg.blockId | 0;
          if (by < 1 || by > 127 || blockId < 0 || blockId > 255) return;
          const key = `${bx},${by},${bz}`;
          room.edits[key] = blockId;
          scheduleRoomSave(room);
          broadcastRoom(room, {
            type: 'block_set',
            x: bx,
            y: by,
            z: bz,
            blockId,
            by: user.username
          });
        } else if (msg.type === 'chat' && typeof msg.text === 'string') {
          const text = msg.text.trim().slice(0, 180);
          if (!text) return;
          if (text === '/time day' || text === '/time night') {
            room.dayTime = text === '/time day' ? 6000 : 18000;
            scheduleRoomSave(room);
            broadcastRoom(room, { type: 'time_set', dayTime: room.dayTime });
            const sys = { type: 'chat', username: 'Server', color: '#facc15', text: `${user.username} set time to ${text.slice(6)}`, ts: Date.now() };
            room.chatHistory.push(sys);
            if (room.chatHistory.length > 30) room.chatHistory.shift();
            broadcastRoom(room, sys);
            return;
          }
          const chatMsg = { type: 'chat', username: user.username, color: user.color, text, ts: Date.now() };
          room.chatHistory.push(chatMsg);
          if (room.chatHistory.length > 30) room.chatHistory.shift();
          broadcastRoom(room, chatMsg);
        }
      },
      () => {
        if (room.clients.delete(clientId)) {
          broadcastRoom(room, { type: 'player_leave', id: clientId, username: user.username });
        }
      }
    );

    if (!ws) return;

    const clientEntry = { ws, user, x: 8, y: 45, z: 8, yaw: 0, pitch: 0 };
    const existingPlayers = [];
    for (const [cid, c] of room.clients.entries()) {
      existingPlayers.push({
        id: cid,
        username: c.user.username,
        color: c.user.color,
        x: c.x,
        y: c.y,
        z: c.z,
        yaw: c.yaw,
        pitch: c.pitch
      });
    }
    room.clients.set(clientId, clientEntry);

    ws.sendJson({
      type: 'init',
      clientId,
      roomId: room.id,
      seed: room.seed,
      dayTime: room.dayTime,
      edits: room.edits,
      players: existingPlayers,
      chatHistory: room.chatHistory
    });

    broadcastRoom(room, {
      type: 'player_join',
      id: clientId,
      username: user.username,
      color: user.color,
      x: clientEntry.x,
      y: clientEntry.y,
      z: clientEntry.z,
      yaw: 0,
      pitch: 0
    }, clientId);
  });

  function flushAll() {
    for (const room of rooms.values()) {
      if (room.saveTimer) {
        clearTimeout(room.saveTimer);
        room.saveTimer = null;
      }
      saveRoomNow(room);
      for (const c of room.clients.values()) {
        c.ws.close(1001, 'Server shutting down');
      }
      room.clients.clear();
    }
  }

  return {
    server,
    start() {
      return new Promise((resolve) => {
        server.listen(port, host, () => resolve(server.address()));
      });
    },
    stop() {
      flushAll();
      return new Promise((resolve) => server.close(() => resolve()));
    }
  };
}

if (require.main === module) {
  const app = createServer();
  app.start().then((addr) => {
    console.log(`NarraMC Web running at http://localhost:${addr.port}`);
  });
  process.on('SIGINT', async () => {
    await app.stop();
    process.exit(0);
  });
  process.on('SIGTERM', async () => {
    await app.stop();
    process.exit(0);
  });
}

module.exports = { createServer };
