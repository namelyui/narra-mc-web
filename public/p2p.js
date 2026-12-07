(function (global) {
  'use strict';

  const ICE_SERVERS = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];

  function createPeerConnection() {
    return new RTCPeerConnection({ iceServers: ICE_SERVERS });
  }

  function waitForIceComplete(pc, timeoutMs = 4000) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      const timer = setTimeout(done, timeoutMs);
      pc.addEventListener('icegatheringstatechange', onChange);
    });
  }

  async function signalRequest(action, method, query = '', body = null) {
    const url = `/api/signal?action=${encodeURIComponent(action)}${query}`;
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Signal HTTP ${res.status}`);
    return data;
  }

  function encodeB64(obj) {
    const json = JSON.stringify(obj);
    return btoa(unescape(encodeURIComponent(json)));
  }

  function decodeB64(str) {
    return JSON.parse(decodeURIComponent(escape(atob(str.trim()))));
  }

  /**
   * Runs directly on the Host player's phone/PC: accepts WebRTC DataChannels,
   * shares world seed + edits, and relays player moves/blocks/chat peer-to-peer.
   */
  class P2PHost {
    constructor({ user, world, guestInventories, gameMode, onMessage, onPeerCount }) {
      this.user = user;
      this.world = world;
      this.guestInventories = guestInventories || {};
      this.gameMode = gameMode || 'survival';
      this.onMessage = onMessage;
      this.onPeerCount = onPeerCount;
      this.peers = new Map(); // peerId -> { pc, dc, username, color, x, y, z, yaw, pitch }
      this.chatHistory = [];
      this.code = null;
      this.hostToken = null;
      this.pollTimer = null;
      this.closed = false;
      this.localPos = { x: 8.5, y: 45, z: 8.5, yaw: 0, pitch: 0, heldId: 0, armorIds: null, skinId: 'classic' };
    }

    async startAutoRoom() {
      const res = await signalRequest('host', 'POST', '', {});
      this.code = res.code;
      this.hostToken = res.hostToken;
      this.pollTimer = setInterval(() => this._pollOffers(), 1200);
      return this.code;
    }

    async createManualOffer() {
      const peerId = 'm_' + Math.random().toString(36).slice(2, 8);
      const pc = createPeerConnection();
      const dc = pc.createDataChannel('narra');
      const peer = this._registerPeer(peerId, 'Guest', '#fb923c', pc, dc);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceComplete(pc);
      return {
        peerId,
        inviteCode: encodeB64({ peerId, sdp: pc.localDescription })
      };
    }

    async acceptManualAnswer(peerId, answerCode) {
      const peer = this.peers.get(peerId);
      if (!peer) throw new Error('Pending manual peer not found.');
      const parsed = decodeB64(answerCode);
      if (parsed.username) peer.username = parsed.username;
      await peer.pc.setRemoteDescription(parsed.sdp);
    }

    async _pollOffers() {
      if (this.closed || !this.code) return;
      try {
        const res = await signalRequest(
          'poll',
          'GET',
          `&code=${encodeURIComponent(this.code)}&hostToken=${encodeURIComponent(this.hostToken)}`
        );
        for (const req of res.offers || []) {
          await this._acceptAutoOffer(req.peerId, req.username, req.offer);
        }
      } catch {
        // Retry silently on transient network glitches
      }
    }

    async _acceptAutoOffer(peerId, username, offer) {
      const pc = createPeerConnection();
      const peer = this._registerPeer(peerId, username || 'Friend', '#4ade80', pc, null);
      pc.ondatachannel = (ev) => {
        this._wireDataChannel(peer, ev.channel);
      };
      await pc.setRemoteDescription(offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceComplete(pc);
      await signalRequest('answer', 'POST', '', {
        code: this.code,
        hostToken: this.hostToken,
        peerId,
        answer: pc.localDescription
      });
    }

    _registerPeer(peerId, username, color, pc, dc) {
      const peer = {
        id: peerId,
        username,
        color,
        pc,
        dc,
        x: this.localPos.x,
        y: this.localPos.y,
        z: this.localPos.z,
        yaw: 0,
        pitch: 0,
        heldId: 0,
        armorIds: null,
        skinId: 'classic',
        ready: false
      };
      this.peers.set(peerId, peer);
      if (dc) this._wireDataChannel(peer, dc);
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') {
          this._removePeer(peerId);
        }
      };
      return peer;
    }

    _wireDataChannel(peer, dc) {
      peer.dc = dc;
      dc.onopen = () => {
        peer.ready = true;
        const players = [
          {
            id: 'host',
            username: this.user.username,
            color: this.user.color,
            ...this.localPos
          }
        ];
        for (const [id, p] of this.peers.entries()) {
          if (id !== peer.id && p.ready) {
            players.push({
              id,
              username: p.username,
              color: p.color,
              x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
              heldId: p.heldId || 0,
              armorIds: p.armorIds || null,
              skinId: p.skinId || 'classic'
            });
          }
        }
        this._sendTo(peer, {
          type: 'init',
          seed: this.world.seed,
          dayTime: this.world.dayTime,
          weather: this.world.weather || 'clear',
          dimension: this.world.dimension || 'overworld',
          gameMode: this.gameMode || 'survival',
          guestInventory: this.guestInventories?.[peer.username] || null,
          edits: this.world.allEdits,
          metaEdits: this.world.allMetaEdits || {},
          players,
          chatHistory: this.chatHistory
        });
        const joinEvt = {
          type: 'player_join',
          id: peer.id,
          username: peer.username,
          color: peer.color,
          x: peer.x, y: peer.y, z: peer.z, yaw: 0, pitch: 0
        };
        this._broadcast(joinEvt, peer.id);
        this.onMessage?.(joinEvt);
        this.onPeerCount?.(this.peers.size);
      };
      dc.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        this._handlePeerMessage(peer, msg);
      };
      dc.onclose = () => this._removePeer(peer.id);
    }

    _handlePeerMessage(peer, msg) {
      if (msg.type === 'hello' && typeof msg.username === 'string') {
        peer.username = msg.username.slice(0, 20);
        if (msg.color) peer.color = msg.color;
        if (typeof msg.skinId === 'string') peer.skinId = msg.skinId;
        return;
      }
      if (msg.type === 'move') {
        peer.x = msg.x; peer.y = msg.y; peer.z = msg.z;
        peer.yaw = msg.yaw; peer.pitch = msg.pitch;
        peer.heldId = msg.heldId | 0;
        if (Array.isArray(msg.armorIds)) peer.armorIds = msg.armorIds;
        if (typeof msg.skinId === 'string') peer.skinId = msg.skinId;
        const out = {
          type: 'player_move',
          id: peer.id,
          username: peer.username,
          color: peer.color,
          x: peer.x, y: peer.y, z: peer.z, yaw: peer.yaw, pitch: peer.pitch,
          heldId: peer.heldId,
          armorIds: peer.armorIds,
          skinId: peer.skinId
        };
        this._broadcast(out, peer.id);
        this.onMessage?.(out);
      } else if (msg.type === 'block_set') {
        const bx = msg.x | 0, by = msg.y | 0, bz = msg.z | 0, blockId = msg.blockId | 0;
        if (by < 1 || by > 127 || blockId < 0 || blockId > 255) return;
        const out = { type: 'block_set', x: bx, y: by, z: bz, blockId, meta: msg.meta | 0, by: peer.username };
        this._broadcast(out, peer.id);
        this.onMessage?.(out);
      } else if (msg.type === 'mob_hit') {
        this.onMessage?.({
          type: 'mob_hit',
          mobId: (msg.mobId ?? msg.id) | 0,
          dmg: Math.max(1, Math.min(20, msg.dmg | 0)),
          dx: Number(msg.dx ?? msg.kx) || 0,
          dz: Number(msg.dz ?? msg.kz) || 0
        });
      } else if (msg.type === 'tnt_ignite') {
        const out = { type: 'tnt_ignite', x: msg.x | 0, y: msg.y | 0, z: msg.z | 0 };
        this._broadcast(out, peer.id);
        this.onMessage?.(out);
      } else if (msg.type === 'projectile_spawn') {
        const out = {
          type: 'projectile_spawn',
          kind: msg.kind || 'arrow',
          x: Number(msg.x) || 0, y: Number(msg.y) || 0, z: Number(msg.z) || 0,
          vx: Number(msg.vx) || 0, vy: Number(msg.vy) || 0, vz: Number(msg.vz) || 0,
          dmg: Math.max(1, Math.min(20, Number(msg.dmg) || 4))
        };
        this._broadcast(out, peer.id);
        this.onMessage?.(out);
      } else if (msg.type === 'container_set') {
        const out = { type: 'container_set', kind: msg.kind, key: String(msg.key || ''), data: msg.data };
        this._broadcast(out, peer.id);
        this.onMessage?.(out);
      } else if (msg.type === 'inv_sync' && Array.isArray(msg.inventory)) {
        const cleanInv = msg.inventory.slice(0, 36);
        this.guestInventories[peer.username] = cleanInv;
        this.onMessage?.({ type: 'inv_sync', username: peer.username, inventory: cleanInv });
      } else if (msg.type === 'chat' && typeof msg.text === 'string') {
        const text = msg.text.trim().slice(0, 180);
        if (!text) return;
        const out = { type: 'chat', username: peer.username, color: peer.color, text, ts: Date.now() };
        this.chatHistory.push(out);
        if (this.chatHistory.length > 30) this.chatHistory.shift();
        this._broadcast(out);
        this.onMessage?.(out);
      }
    }

    _removePeer(peerId) {
      const p = this.peers.get(peerId);
      if (!p) return;
      this.peers.delete(peerId);
      try { p.pc.close(); } catch {}
      const leaveEvt = { type: 'player_leave', id: peerId, username: p.username };
      this._broadcast(leaveEvt);
      this.onMessage?.(leaveEvt);
      this.onPeerCount?.(this.peers.size);
    }

    _sendTo(peer, obj) {
      if (peer.dc && peer.dc.readyState === 'open') {
        peer.dc.send(JSON.stringify(obj));
      }
    }

    _broadcast(obj, excludeId = null) {
      const raw = JSON.stringify(obj);
      for (const [id, p] of this.peers.entries()) {
        if (id !== excludeId && p.dc && p.dc.readyState === 'open') {
          p.dc.send(raw);
        }
      }
    }

    sendHostMove(x, y, z, yaw, pitch, heldId = 0, armorIds = null, skinId = 'classic') {
      this.localPos = { x, y, z, yaw, pitch, heldId, armorIds, skinId };
      this._broadcast({
        type: 'player_move',
        id: 'host',
        username: this.user.username,
        color: this.user.color,
        x, y, z, yaw, pitch,
        heldId, armorIds, skinId
      });
    }

    sendHostBlock(x, y, z, blockId, meta = 0) {
      this._broadcast({ type: 'block_set', x, y, z, blockId, meta: meta | 0, by: this.user.username });
    }

    sendHostMobs(mobs) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'mobs_sync', mobs });
    }

    sendWeather(weather) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'weather_set', weather });
    }

    sendTntIgnite(x, y, z) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'tnt_ignite', x: x | 0, y: y | 0, z: z | 0 });
    }

    sendProjectile(proj) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'projectile_spawn', ...proj });
    }

    sendDropsSync(drops) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'drops_sync', drops });
    }

    sendContainerSet(kind, key, data) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'container_set', kind, key, data });
    }

    sendDimension(dimension) {
      if (this.peers.size === 0) return;
      this._broadcast({ type: 'dimension_set', dimension });
    }

    sendHostChat(text) {
      const clean = text.trim().slice(0, 180);
      if (!clean) return;
      if (clean === '/time day' || clean === '/time night') {
        const dayTime = clean === '/time day' ? 6000 : 18000;
        const tEvt = { type: 'time_set', dayTime };
        this._broadcast(tEvt);
        this.onMessage?.(tEvt);
        const sys = { type: 'chat', username: 'Host', color: '#facc15', text: `Time set to ${clean.slice(6)}`, ts: Date.now() };
        this._broadcast(sys);
        this.onMessage?.(sys);
        return;
      }
      const out = { type: 'chat', username: this.user.username, color: this.user.color, text: clean, ts: Date.now() };
      this.chatHistory.push(out);
      if (this.chatHistory.length > 30) this.chatHistory.shift();
      this._broadcast(out);
      this.onMessage?.(out);
    }

    close() {
      this.closed = true;
      if (this.pollTimer) clearInterval(this.pollTimer);
      for (const p of this.peers.values()) {
        try { p.pc.close(); } catch {}
      }
      this.peers.clear();
    }
  }

  /**
   * Guest side for direct WebRTC peer-to-peer connection to a P2PHost.
   */
  class P2PClient {
    constructor({ user, onInit, onMessage, onClose }) {
      this.user = user;
      this.onInit = onInit;
      this.onMessage = onMessage;
      this.onClose = onClose;
      this.pc = createPeerConnection();
      this.dc = null;
    }

    async joinAutoRoom(code) {
      const cleanCode = (code || '').trim().toUpperCase();
      if (!cleanCode) throw new Error('Enter a room code.');

      const dc = this.pc.createDataChannel('narra');
      this._wireChannel(dc);

      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      await waitForIceComplete(this.pc);

      const joinRes = await signalRequest('join', 'POST', '', {
        code: cleanCode,
        username: this.user.username,
        offer: this.pc.localDescription
      });

      const deadline = Date.now() + 18000;
      while (Date.now() < deadline) {
        const ans = await signalRequest(
          'answer',
          'GET',
          `&code=${encodeURIComponent(cleanCode)}&peerId=${encodeURIComponent(joinRes.peerId)}`
        );
        if (ans.answer) {
          await this.pc.setRemoteDescription(ans.answer);
          return;
        }
        await new Promise((r) => setTimeout(r, 700));
      }
      throw new Error('Timed out waiting for host to accept connection.');
    }

    async acceptManualInvite(inviteCode) {
      const parsed = decodeB64(inviteCode);
      this.pc.ondatachannel = (ev) => this._wireChannel(ev.channel);
      await this.pc.setRemoteDescription(parsed.sdp);
      const answer = await this.pc.createAnswer();
      await this.pc.setLocalDescription(answer);
      await waitForIceComplete(this.pc);
      return encodeB64({
        peerId: parsed.peerId,
        username: this.user.username,
        sdp: this.pc.localDescription
      });
    }

    _wireChannel(dc) {
      this.dc = dc;
      dc.onopen = () => {
        dc.send(JSON.stringify({ type: 'hello', username: this.user.username, color: this.user.color }));
      };
      dc.onmessage = (ev) => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (msg.type === 'init') {
          this.onInit?.(msg);
        } else {
          this.onMessage?.(msg);
        }
      };
      dc.onclose = () => this.onClose?.();
      this.pc.onconnectionstatechange = () => {
        if (this.pc.connectionState === 'failed' || this.pc.connectionState === 'closed') {
          this.onClose?.();
        }
      };
    }

    sendMove(x, y, z, yaw, pitch, heldId = 0, armorIds = null, skinId = 'classic') {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'move', x, y, z, yaw, pitch, heldId, armorIds, skinId }));
      }
    }

    sendBlock(x, y, z, blockId, meta = 0) {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'block_set', x, y, z, blockId, meta: meta | 0 }));
      }
    }

    sendMobHit(id, dmg, kx, kz) {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'mob_hit', mobId: id, id, dmg, dx: kx, dz: kz, kx, kz }));
      }
    }

    sendTntIgnite(x, y, z) {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'tnt_ignite', x: x | 0, y: y | 0, z: z | 0 }));
      }
    }

    sendProjectile(proj) {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'projectile_spawn', ...proj }));
      }
    }

    sendContainerSet(kind, key, data) {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'container_set', kind, key, data }));
      }
    }

    sendGuestInventory(inventory) {
      if (this.dc && this.dc.readyState === 'open' && Array.isArray(inventory)) {
        this.dc.send(JSON.stringify({ type: 'inv_sync', inventory: inventory.slice(0, 36) }));
      }
    }

    sendChat(text) {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify({ type: 'chat', text }));
      }
    }

    close() {
      try { this.pc.close(); } catch {}
    }
  }

  global.NarraP2P = { P2PHost, P2PClient };
})(typeof window !== 'undefined' ? window : globalThis);
