// Cloudflare Pages Function for lightweight 6-letter WebRTC room-code signaling.
// Only used for the 1-second connection handshake; all gameplay runs peer-to-peer.

const ROOM_TTL_MS = 5 * 60 * 1000;
const rooms = new Map();

function pruneRooms() {
  const now = Date.now();
  for (const [code, r] of rooms.entries()) {
    if (now - r.updatedAt > ROOM_TTL_MS) {
      rooms.delete(code);
    }
  }
}

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function json(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

export async function onRequest(context) {
  pruneRooms();
  const { request } = context;
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';

  try {
    if (request.method === 'POST' && action === 'host') {
      let code = genCode();
      while (rooms.has(code)) code = genCode();
      const hostToken = crypto.randomUUID();
      rooms.set(code, { hostToken, offers: [], answers: new Map(), updatedAt: Date.now() });
      return json(201, { code, hostToken });
    }

    if (request.method === 'POST' && action === 'join') {
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) return json(404, { error: 'Room code not found or expired.' });
      const peerId = 'p_' + crypto.randomUUID().slice(0, 8);
      room.offers.push({
        peerId,
        username: String(body.username || 'Friend').slice(0, 20),
        offer: body.offer
      });
      room.updatedAt = Date.now();
      return json(200, { peerId });
    }

    if (request.method === 'GET' && action === 'poll') {
      const code = (url.searchParams.get('code') || '').trim().toUpperCase();
      const token = url.searchParams.get('hostToken') || '';
      const room = rooms.get(code);
      if (!room) return json(404, { error: 'Room expired.' });
      if (room.hostToken !== token) return json(403, { error: 'Invalid host token.' });
      const offers = room.offers.splice(0, room.offers.length);
      room.updatedAt = Date.now();
      return json(200, { offers });
    }

    if (request.method === 'POST' && action === 'answer') {
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) return json(404, { error: 'Room not found.' });
      if (room.hostToken !== body.hostToken) return json(403, { error: 'Invalid host token.' });
      room.answers.set(String(body.peerId || ''), body.answer);
      room.updatedAt = Date.now();
      return json(200, { ok: true });
    }

    if (request.method === 'GET' && action === 'answer') {
      const code = (url.searchParams.get('code') || '').trim().toUpperCase();
      const peerId = url.searchParams.get('peerId') || '';
      const room = rooms.get(code);
      if (!room) return json(404, { error: 'Room not found.' });
      if (!room.answers.has(peerId)) return json(200, { pending: true });
      const answer = room.answers.get(peerId);
      room.answers.delete(peerId);
      room.updatedAt = Date.now();
      return json(200, { answer });
    }

    return json(400, { error: 'Unsupported signal action.' });
  } catch (err) {
    return json(500, { error: err.message || 'Signal error' });
  }
}
