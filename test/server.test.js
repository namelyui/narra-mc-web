'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const crypto = require('node:crypto');
const { createServer } = require('../server');

function extractCookie(res) {
  const raw = res.headers.get('set-cookie');
  if (!raw) return '';
  return raw.split(';')[0];
}

function connectTestWs(port, room, cookie) {
  return new Promise((resolve, reject) => {
    const key = crypto.randomBytes(16).toString('base64');
    const socket = net.connect(port, '127.0.0.1');
    const queue = [];
    const waiters = [];
    let buf = Buffer.alloc(0);
    let handshakeDone = false;

    function pushMsg(obj) {
      if (waiters.length > 0) {
        const w = waiters.shift();
        w(obj);
      } else {
        queue.push(obj);
      }
    }

    function sendMasked(obj) {
      const payload = Buffer.from(JSON.stringify(obj), 'utf8');
      const mask = crypto.randomBytes(4);
      let header;
      if (payload.length < 126) {
        header = Buffer.alloc(6);
        header[0] = 0x81;
        header[1] = 0x80 | payload.length;
        mask.copy(header, 2);
      } else {
        header = Buffer.alloc(8);
        header[0] = 0x81;
        header[1] = 0x80 | 126;
        header.writeUInt16BE(payload.length, 2);
        mask.copy(header, 4);
      }
      const masked = Buffer.from(payload);
      for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i & 3];
      socket.write(Buffer.concat([header, masked]));
    }

    function parseFrames() {
      while (buf.length >= 2) {
        const opcode = buf[0] & 0x0f;
        let len = buf[1] & 0x7f;
        let off = 2;
        if (len === 126) {
          if (buf.length < 4) return;
          len = buf.readUInt16BE(2);
          off = 4;
        } else if (len === 127) {
          if (buf.length < 10) return;
          len = buf.readUInt32BE(6);
          off = 10;
        }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (opcode === 0x1) {
          pushMsg(JSON.parse(payload.toString('utf8')));
        }
      }
    }

    socket.on('connect', () => {
      socket.write(
        `GET /ws?room=${encodeURIComponent(room)} HTTP/1.1\r\n` +
        `Host: 127.0.0.1:${port}\r\n` +
        `Upgrade: websocket\r\n` +
        `Connection: Upgrade\r\n` +
        `Sec-WebSocket-Key: ${key}\r\n` +
        `Sec-WebSocket-Version: 13\r\n` +
        (cookie ? `Cookie: ${cookie}\r\n` : '') +
        '\r\n'
      );
    });

    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!handshakeDone) {
        const idx = buf.indexOf('\r\n\r\n');
        if (idx === -1) return;
        const head = buf.subarray(0, idx).toString('utf8');
        buf = buf.subarray(idx + 4);
        if (!head.startsWith('HTTP/1.1 101')) {
          socket.destroy();
          reject(new Error(head.split('\r\n')[0]));
          return;
        }
        handshakeDone = true;
        resolve({
          sendJson: sendMasked,
          nextMessage(timeoutMs = 3000) {
            if (queue.length > 0) return Promise.resolve(queue.shift());
            return new Promise((res, rej) => {
              const t = setTimeout(() => rej(new Error('WS timeout')), timeoutMs);
              waiters.push((m) => { clearTimeout(t); res(m); });
            });
          },
          close() { socket.destroy(); }
        });
      }
      parseFrames();
    });

    socket.on('error', reject);
  });
}

test('accounts, private world isolation, static pages, and multiplayer WebSocket sync', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'narra-web-test-'));
  const app = createServer({ dataDir: tmpDir, port: 0, host: '127.0.0.1' });
  const addr = await app.start();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    // 1. Static & health endpoints
    const homeRes = await fetch(`${base}/`);
    assert.equal(homeRes.status, 200);
    const html = await homeRes.text();
    assert.match(html, /NarraMC Web/);

    const healthRes = await fetch(`${base}/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { ok: true });

    // 2. Register alice & bob (separate accounts)
    const regAlice = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'secret_password_1' })
    });
    assert.equal(regAlice.status, 201);
    const aliceCookie = extractCookie(regAlice);
    assert.ok(aliceCookie.startsWith('narramc_sid='));

    const dupAlice = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Alice', password: 'secret_password_1' })
    });
    assert.equal(dupAlice.status, 409);

    const regBob = await fetch(`${base}/api/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'bob', password: 'bob_password_2' })
    });
    assert.equal(regBob.status, 201);
    const bobCookie = extractCookie(regBob);

    // Ensure raw password is NOT stored in users.json
    const usersJson = fs.readFileSync(path.join(tmpDir, 'users.json'), 'utf8');
    assert.ok(!usersJson.includes('secret_password_1'));

    // Wrong password rejected; valid login succeeds
    const badLogin = await fetch(`${base}/api/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alice', password: 'wrong' })
    });
    assert.equal(badLogin.status, 401);

    const meRes = await fetch(`${base}/api/me`, { headers: { Cookie: aliceCookie } });
    assert.equal(meRes.status, 200);
    assert.equal((await meRes.json()).user.username, 'alice');

    // 3. Private per-account world isolation
    const createWorld = await fetch(`${base}/api/worlds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: aliceCookie },
      body: JSON.stringify({ name: 'Alice Castle', seed: 12345 })
    });
    assert.equal(createWorld.status, 201);
    const { world: aliceWorld } = await createWorld.json();

    const saveWorld = await fetch(`${base}/api/worlds/${aliceWorld.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: aliceCookie },
      body: JSON.stringify({
        dayTime: 12000,
        player: { x: 10.5, y: 40, z: -3.5, yaw: 45, pitch: 0 },
        edits: { '10,39,-3': 8 }
      })
    });
    assert.equal(saveWorld.status, 200);

    // Bob cannot see or read Alice's private world
    const bobWorlds = await fetch(`${base}/api/worlds`, { headers: { Cookie: bobCookie } });
    assert.equal((await bobWorlds.json()).worlds.length, 0);

    const bobSteal = await fetch(`${base}/api/worlds/${aliceWorld.id}`, { headers: { Cookie: bobCookie } });
    assert.equal(bobSteal.status, 404);

    // Alice reloads her saved edits
    const aliceReload = await fetch(`${base}/api/worlds/${aliceWorld.id}`, { headers: { Cookie: aliceCookie } });
    const reloaded = (await aliceReload.json()).world;
    assert.equal(reloaded.edits['10,39,-3'], 8);
    assert.equal(reloaded.player.x, 10.5);

    // 4. WebSocket multiplayer room sync + auth guard
    await assert.rejects(() => connectTestWs(addr.port, 'friends1', ''), /401/);

    const wsAlice = await connectTestWs(addr.port, 'friends1', aliceCookie);
    const aliceInit = await wsAlice.nextMessage();
    assert.equal(aliceInit.type, 'init');
    assert.equal(aliceInit.roomId, 'friends1');

    const wsBob = await connectTestWs(addr.port, 'friends1', bobCookie);
    const bobInit = await wsBob.nextMessage();
    assert.equal(bobInit.type, 'init');
    assert.equal(bobInit.players.length, 1);
    assert.equal(bobInit.players[0].username, 'alice');

    const joinNotice = await wsAlice.nextMessage();
    assert.equal(joinNotice.type, 'player_join');
    assert.equal(joinNotice.username, 'bob');

    // Alice places a block & sends chat; Bob receives both
    wsAlice.sendJson({ type: 'block_set', x: 5, y: 35, z: 5, blockId: 8 });
    const blockMsg = await wsBob.nextMessage();
    assert.equal(blockMsg.type, 'block_set');
    assert.equal(blockMsg.blockId, 8);

    wsAlice.sendJson({ type: 'chat', text: 'Hi Bob!' });
    const chatMsg = await wsBob.nextMessage();
    assert.equal(chatMsg.type, 'chat');
    assert.equal(chatMsg.username, 'alice');
    assert.equal(chatMsg.text, 'Hi Bob!');

    wsAlice.close();
    wsBob.close();

    // New joiner sees persisted room block edit
    const wsBob2 = await connectTestWs(addr.port, 'friends1', bobCookie);
    const bob2Init = await wsBob2.nextMessage();
    assert.equal(bob2Init.edits['5,35,5'], 8);
    wsBob2.close();

    // 5. Static P2P/storage scripts & WebRTC room-code signaling flow
    for (const asset of ['/storage.js', '/p2p.js', '/world.js', '/engine.js', '/app.js']) {
      const assetRes = await fetch(`${base}${asset}`);
      assert.equal(assetRes.status, 200, `${asset} should be served`);
    }

    const sigHost = await fetch(`${base}/api/signal?action=host`, { method: 'POST' });
    assert.equal(sigHost.status, 201);
    const { code, hostToken } = await sigHost.json();
    assert.equal(code.length, 6);

    const sigJoin = await fetch(`${base}/api/signal?action=join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, username: 'bob', offer: { type: 'offer', sdp: 'fake-offer' } })
    });
    assert.equal(sigJoin.status, 200);
    const { peerId } = await sigJoin.json();
    assert.ok(peerId);

    const badPoll = await fetch(`${base}/api/signal?action=poll&code=${code}&hostToken=wrong`);
    assert.equal(badPoll.status, 403);

    const sigPoll = await fetch(`${base}/api/signal?action=poll&code=${code}&hostToken=${hostToken}`);
    assert.equal(sigPoll.status, 200);
    const { offers } = await sigPoll.json();
    assert.equal(offers.length, 1);
    assert.equal(offers[0].peerId, peerId);

    const waitAns = await fetch(`${base}/api/signal?action=answer&code=${code}&peerId=${peerId}`);
    assert.deepEqual(await waitAns.json(), { pending: true });

    const postAns = await fetch(`${base}/api/signal?action=answer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, hostToken, peerId, answer: { type: 'answer', sdp: 'fake-answer' } })
    });
    assert.equal(postAns.status, 200);

    const getAns = await fetch(`${base}/api/signal?action=answer&code=${code}&peerId=${peerId}`);
    assert.deepEqual(await getAns.json(), { answer: { type: 'answer', sdp: 'fake-answer' } });
  } finally {
    await app.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
