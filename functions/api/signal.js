// Cloudflare Pages Function for global 6-letter WebRTC room-code signaling.
// Stores short-lived SDP handshakes in Supabase so ANY two edge isolates anywhere connect reliably.

const SUPABASE_REST = 'https://suhgdtxcitxoyqskiiqs.supabase.co/rest/v1/p2p_signals';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN1aGdkdHhjaXR4b3lxc2tpaXFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNTgxMTYsImV4cCI6MjExMTczNDExNn0.W5wywpMfr8ux1iyRwhLRS4huuRzlKNIJiibrdGZxYVE';
const ROOM_TTL_MS = 10 * 60 * 1000;
const fallbackRooms = new Map();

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
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

async function sbFetch(path, opts = {}) {
  const headers = {
    apikey: SUPABASE_ANON,
    Authorization: `Bearer ${SUPABASE_ANON}`,
    'Content-Type': 'application/json',
    ...(opts.headers || {})
  };
  const res = await fetch(`${SUPABASE_REST}${path}`, { ...opts, headers });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  return { ok: res.ok, status: res.status, data };
}

async function pruneOldRooms() {
  const cutoffIso = new Date(Date.now() - ROOM_TTL_MS).toISOString();
  await sbFetch(`?updated_at=lt.${encodeURIComponent(cutoffIso)}`, { method: 'DELETE' }).catch(() => {});
  const now = Date.now();
  for (const [code, r] of fallbackRooms.entries()) {
    if (now - r.updatedAt > ROOM_TTL_MS) fallbackRooms.delete(code);
  }
}

async function getRoom(code) {
  const clean = encodeURIComponent(code);
  const res = await sbFetch(`?code=eq.${clean}&select=code,host_token,offers,answers,updated_at`);
  if (!res.ok) throw new Error('Supabase read error');
  const row = Array.isArray(res.data) ? res.data[0] : null;
  if (!row) return null;
  if (Date.now() - Date.parse(row.updated_at || '') > ROOM_TTL_MS) {
    await sbFetch(`?code=eq.${clean}`, { method: 'DELETE' }).catch(() => {});
    return null;
  }
  return row;
}

async function patchRoom(code, patch) {
  const res = await sbFetch(`?code=eq.${encodeURIComponent(code)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() })
  });
  if (!res.ok) throw new Error('Supabase update error');
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';

  if (action === 'ping') {
    return json(200, { ok: true, mode: 'supabase-global' });
  }

  try {
    await pruneOldRooms();

    if (request.method === 'POST' && action === 'host') {
      const hostToken = crypto.randomUUID();
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = genCode();
        const res = await sbFetch('', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({
            code,
            host_token: hostToken,
            offers: [],
            answers: {},
            updated_at: new Date().toISOString()
          })
        });
        if (res.ok) return json(201, { code, hostToken });
      }
      const code = genCode();
      fallbackRooms.set(code, { hostToken, offers: [], answers: new Map(), updatedAt: Date.now() });
      return json(201, { code, hostToken });
    }

    if (request.method === 'POST' && action === 'join') {
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || '').trim().toUpperCase();
      if (!code) return json(404, { error: 'Room code is required.' });
      const room = await getRoom(code);
      if (!room) return json(404, { error: 'Room code not found or expired.' });
      const peerId = 'p_' + crypto.randomUUID().slice(0, 8);
      const offers = Array.isArray(room.offers) ? room.offers.slice(-15) : [];
      offers.push({
        peerId,
        username: String(body.username || 'Friend').slice(0, 20),
        offer: body.offer
      });
      await patchRoom(code, { offers });
      return json(200, { peerId });
    }

    if (request.method === 'GET' && action === 'poll') {
      const code = (url.searchParams.get('code') || '').trim().toUpperCase();
      const token = url.searchParams.get('hostToken') || '';
      const room = await getRoom(code);
      if (!room) return json(404, { error: 'Room expired.' });
      if (room.host_token !== token) return json(403, { error: 'Invalid host token.' });
      const offers = Array.isArray(room.offers) ? room.offers : [];
      if (offers.length > 0) {
        await patchRoom(code, { offers: [] });
      } else {
        await patchRoom(code, {});
      }
      return json(200, { offers });
    }

    if (request.method === 'POST' && action === 'answer') {
      const body = await request.json().catch(() => ({}));
      const code = String(body.code || '').trim().toUpperCase();
      const room = await getRoom(code);
      if (!room) return json(404, { error: 'Room not found.' });
      if (room.host_token !== body.hostToken) return json(403, { error: 'Invalid host token.' });
      const answers = (room.answers && typeof room.answers === 'object') ? { ...room.answers } : {};
      answers[String(body.peerId || '')] = body.answer;
      await patchRoom(code, { answers });
      return json(200, { ok: true });
    }

    if (request.method === 'GET' && action === 'answer') {
      const code = (url.searchParams.get('code') || '').trim().toUpperCase();
      const peerId = url.searchParams.get('peerId') || '';
      const room = await getRoom(code);
      if (!room) return json(404, { error: 'Room not found.' });
      const answers = (room.answers && typeof room.answers === 'object') ? { ...room.answers } : {};
      if (!(peerId in answers)) return json(200, { pending: true });
      const answer = answers[peerId];
      delete answers[peerId];
      await patchRoom(code, { answers });
      return json(200, { answer });
    }

    return json(400, { error: 'Unsupported signal action.' });
  } catch (err) {
    return json(500, { error: err.message || 'Signal error' });
  }
}
