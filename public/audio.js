(function (global) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let musicEnabled = true;
  let noiseBuf = null;
  let musicTimer = null;
  let musicActive = false;
  let musicFilter = null;

  // Original calm pentatonic notes (C4..E5) + Nether & End palettes
  const MUSIC_NOTES = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25];
  const NETHER_NOTES = [110.00, 123.47, 130.81, 146.83, 164.81, 196.00];
  const END_NOTES = [146.83, 174.61, 207.65, 220.00, 261.63, 311.13];
  let musicIdx = 0;
  let musicDim = 'overworld';

  function ensureCtx() {
    if (!enabled) return null;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!noiseBuf) {
        const len = Math.floor(ctx.sampleRate * 0.16);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      if (!musicFilter) {
        musicFilter = ctx.createBiquadFilter();
        musicFilter.type = 'lowpass';
        musicFilter.frequency.setValueAtTime(900, ctx.currentTime);
        musicFilter.connect(ctx.destination);
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function matFreq(mat) {
    if (mat === 'wood') return 260;
    if (mat === 'grass' || mat === 'dirt' || mat === 'sand' || mat === 'snow') return 420;
    if (mat === 'glass') return 1650;
    return 560; // stone / default
  }

  function playBurst({ freq = 480, dur = 0.06, vol = 0.12, type = 'triangle', useNoise = true, jitter = 0.10, noiseOnly = false }) {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const pitchMul = jitter > 0 ? (1 + (Math.random() * 2 - 1) * jitter) : 1;
      const f = Math.max(60, freq * pitchMul);

      if (!noiseOnly) {
        const g = ac.createGain();
        g.gain.setValueAtTime(vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        g.connect(ac.destination);

        const osc = ac.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(60, f * 0.55), now + dur);
        osc.connect(g);
        osc.start(now);
        osc.stop(now + dur);
      }

      if (useNoise && noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const filt = ac.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(f * 1.4, now);
        filt.Q.setValueAtTime(1.2, now);
        const ng = ac.createGain();
        ng.gain.setValueAtTime(vol * (noiseOnly ? 1.0 : 0.65), now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(filt);
        filt.connect(ng);
        ng.connect(ac.destination);
        src.start(now);
        src.stop(now + dur);
      }
    } catch {
    }
  }

  function playPianoNote(freq, dur = 2.6, vol = 0.032) {
    if (!enabled || !musicEnabled || !ctx || ctx.state !== 'running' || !musicFilter) return;
    try {
      const now = ctx.currentTime;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      g.connect(musicFilter);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(g);
      osc1.start(now);
      osc1.stop(now + dur + 0.05);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, now);
      g2.gain.linearRampToValueAtTime(vol * 0.25, now + 0.05);
      g2.gain.exponentialRampToValueAtTime(0.0001, now + dur * 0.6);
      g2.connect(musicFilter);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc2.connect(g2);
      osc2.start(now);
      osc2.stop(now + dur * 0.65);
    } catch {
    }
  }

  function scheduleNextMusic() {
    if (!musicActive) return;
    if (enabled && musicEnabled && ctx && ctx.state === 'running') {
      const pool = musicDim === 'nether' ? NETHER_NOTES : (musicDim === 'end' ? END_NOTES : MUSIC_NOTES);
      musicIdx = (musicIdx + 1 + Math.floor(Math.random() * 3)) % pool.length;
      const note = pool[musicIdx];
      playPianoNote(note, musicDim === 'nether' ? 3.2 : 2.6, musicDim === 'end' ? 0.026 : 0.030);
      if (Math.random() < 0.35) {
        const fifth = pool[(musicIdx + 2) % pool.length];
        setTimeout(() => playPianoNote(fifth * 0.5, 2.8, 0.020), 220);
      }
    }
    const pauseLong = Math.random() < 0.16;
    const delayMs = pauseLong ? (6000 + Math.random() * 4000) : (1800 + Math.random() * 2000);
    musicTimer = setTimeout(scheduleNextMusic, delayMs);
  }

  function setMusicDimension(dim) {
    musicDim = (dim === 'nether' || dim === 'end') ? dim : 'overworld';
    if (musicFilter && ctx) {
      const targetFreq = musicDim === 'nether' ? 520 : (musicDim === 'end' ? 760 : 950);
      try {
        musicFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.4);
      } catch {
      }
    }
  }

  function startMusic() {
    if (musicActive) return;
    musicActive = true;
    if (musicTimer) clearTimeout(musicTimer);
    musicTimer = setTimeout(scheduleNextMusic, 1400);
  }

  function stopMusic() {
    musicActive = false;
    if (musicTimer) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
  }

  function setEnabled(val) {
    enabled = Boolean(val);
    if (!enabled) stopMusic();
    else if (musicEnabled && global.document && !musicActive) startMusic();
  }

  function isEnabled() {
    return enabled;
  }

  function setMusicEnabled(val) {
    musicEnabled = Boolean(val);
    if (!musicEnabled) stopMusic();
    else if (enabled && !musicActive) startMusic();
  }

  function isMusicEnabled() {
    return musicEnabled;
  }

  function playHit(mat) {
    playBurst({ freq: matFreq(mat) * 0.9, dur: 0.04, vol: 0.06, useNoise: true });
  }

  function playBreak(mat) {
    playBurst({ freq: matFreq(mat), dur: 0.09, vol: 0.14, useNoise: true });
  }

  function playPlace(mat) {
    playBurst({ freq: matFreq(mat) * 1.15, dur: 0.06, vol: 0.11, useNoise: false });
  }

  function playStep(mat) {
    if (mat === 'wood') {
      playBurst({ freq: 195, dur: 0.038, vol: 0.042, type: 'triangle', useNoise: true });
    } else if (mat === 'stone') {
      playBurst({ freq: 440, dur: 0.032, vol: 0.045, type: 'sine', useNoise: true });
    } else if (mat === 'glass') {
      playBurst({ freq: 1300, dur: 0.030, vol: 0.035, type: 'sine', useNoise: false });
    } else {
      // grass, dirt, sand, snow
      playBurst({ freq: 520, dur: 0.045, vol: 0.045, useNoise: true, noiseOnly: true });
    }
  }

  function playPickup() {
    playBurst({ freq: 880, dur: 0.07, vol: 0.09, type: 'sine', useNoise: false });
  }

  function playHurt() {
    playBurst({ freq: 190, dur: 0.11, vol: 0.16, type: 'sawtooth', useNoise: true });
  }

  function playCraft() {
    playBurst({ freq: 660, dur: 0.08, vol: 0.11, type: 'triangle', useNoise: false });
  }

  function playEat() {
    playBurst({ freq: 340, dur: 0.07, vol: 0.11, type: 'square', useNoise: true });
  }

  function playDoor() {
    playBurst({ freq: 240, dur: 0.09, vol: 0.10, type: 'triangle', useNoise: true });
  }

  function playAttack() {
    playBurst({ freq: 280, dur: 0.08, vol: 0.12, type: 'sawtooth', useNoise: true });
  }

  function playSplash() {
    playBurst({ freq: 520, dur: 0.12, vol: 0.09, type: 'sine', useNoise: true });
  }

  function playSwim() {
    playBurst({ freq: 410, dur: 0.09, vol: 0.045, useNoise: true, noiseOnly: true });
  }

  function playMob(type) {
    if (type === 'zombie') {
      playBurst({ freq: 135, dur: 0.16, vol: 0.065, type: 'sawtooth', useNoise: false });
    } else if (type === 'skeleton') {
      playBurst({ freq: 520, dur: 0.06, vol: 0.05, type: 'triangle', useNoise: true });
    } else if (type === 'creeper') {
      playBurst({ freq: 920, dur: 0.14, vol: 0.05, useNoise: true, noiseOnly: true });
    } else if (type === 'spider') {
      playBurst({ freq: 1150, dur: 0.08, vol: 0.04, useNoise: true, noiseOnly: true });
    } else {
      // passive pig / cow / sheep gentle grunt
      playBurst({ freq: 210, dur: 0.11, vol: 0.05, type: 'triangle', useNoise: false });
    }
  }

  function playShoot() {
    playBurst({ freq: 720, dur: 0.09, vol: 0.10, type: 'triangle', useNoise: true });
  }

  function playExplode() {
    playBurst({ freq: 85, dur: 0.28, vol: 0.22, type: 'sawtooth', useNoise: true });
  }

  function playPortal() {
    playBurst({ freq: 310, dur: 0.25, vol: 0.12, type: 'sine', useNoise: true });
  }

  function playClick() {
    playBurst({ freq: 720, dur: 0.038, vol: 0.08, type: 'square', useNoise: false, jitter: 0.03 });
  }

  function playLevelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      setTimeout(() => playBurst({ freq: f, dur: 0.14, vol: 0.09, type: 'triangle', useNoise: false, jitter: 0 }), idx * 70);
    });
  }

  function playAnvil() {
    playBurst({ freq: 440, dur: 0.18, vol: 0.14, type: 'triangle', useNoise: true, jitter: 0.04 });
    setTimeout(() => playBurst({ freq: 660, dur: 0.14, vol: 0.09, type: 'sine', useNoise: false, jitter: 0.02 }), 55);
  }

  function playBowDraw() {
    playBurst({ freq: 240, dur: 0.07, vol: 0.05, type: 'triangle', useNoise: true, jitter: 0.04 });
  }

  function playCreeperHiss() {
    const ac = ensureCtx();
    if (!ac || !noiseBuf) return;
    try {
      const now = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(2400, now + 0.36);
      bp.Q.setValueAtTime(2.5, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      src.connect(bp);
      bp.connect(g);
      g.connect(ac.destination);
      src.start(now);
      src.stop(now + 0.39);
    } catch {
    }
  }

  function playVillager() {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(235, now);
      osc.frequency.linearRampToValueAtTime(205, now + 0.24);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(750, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.connect(lp);
      lp.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.27);
    } catch {
    }
  }

  function playGhast() {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(780, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.42);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    } catch {
    }
  }

  function playDragon() {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(56, now + 0.44);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      osc.connect(lp);
      lp.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.47);
      if (noiseBuf) {
        const ns = ac.createBufferSource();
        ns.buffer = noiseBuf;
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.07, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        ns.connect(lp);
        ns.start(now);
        ns.stop(now + 0.36);
      }
    } catch {
    }
  }

  function playPotion() {
    const notes = [523.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      setTimeout(() => playBurst({ freq: f, dur: 0.11, vol: 0.07, type: 'sine', useNoise: false, jitter: 0.01 }), idx * 55);
    });
  }

  function playFishingSplash() {
    playBurst({ freq: 420, dur: 0.10, vol: 0.10, type: 'sine', useNoise: true, jitter: 0.12 });
    setTimeout(() => playBurst({ freq: 660, dur: 0.07, vol: 0.07, type: 'sine', useNoise: false, jitter: 0.04 }), 45);
  }

  function playPiston() {
    playBurst({ freq: 135, dur: 0.09, vol: 0.12, type: 'triangle', useNoise: true, jitter: 0.05 });
  }

  function playThunder() {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(92, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 1.35);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(320, now);
      lp.frequency.exponentialRampToValueAtTime(95, now + 1.35);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(lp); lp.connect(g); g.connect(ac.destination);
      osc.start(now); osc.stop(now + 1.42);
      if (noiseBuf) {
        const ns = ac.createBufferSource();
        ns.buffer = noiseBuf;
        ns.loop = true;
        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.18, now);
        ng.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        ns.connect(lp); ns.start(now); ns.stop(now + 1.22);
      }
    } catch {}
  }

  function playCrit() {
    playBurst({ freq: 620, dur: 0.08, vol: 0.14, type: 'sawtooth', useNoise: true, jitter: 0.05 });
    setTimeout(() => playBurst({ freq: 920, dur: 0.06, vol: 0.09, type: 'triangle', useNoise: false, jitter: 0.02 }), 28);
  }

  function playFirework() {
    playBurst({ freq: 520, dur: 0.14, vol: 0.08, type: 'sine', useNoise: true, jitter: 0.06 });
    setTimeout(() => playBurst({ freq: 180, dur: 0.12, vol: 0.14, type: 'triangle', useNoise: true, jitter: 0.1 }), 130);
  }

  function playBeacon() {
    [261.63, 392.00, 523.25].forEach((f, idx) => {
      setTimeout(() => playBurst({ freq: f, dur: 0.24, vol: 0.07, type: 'sine', useNoise: false, jitter: 0 }), idx * 60);
    });
  }

  function playShulker() {
    playBurst({ freq: 480, dur: 0.07, vol: 0.11, type: 'square', useNoise: false, jitter: 0.08 });
  }

  function playWither() {
    playBurst({ freq: 95, dur: 0.32, vol: 0.16, type: 'sawtooth', useNoise: true, jitter: 0.06 });
    setTimeout(() => playBurst({ freq: 128, dur: 0.28, vol: 0.12, type: 'square', useNoise: false, jitter: 0.04 }), 70);
  }

  let discTimer = null;
  let discStep = 0;
  const DISC_PATTERNS = {
    320: [261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 293.66, 349.23],
    321: [220.00, 261.63, 329.63, 293.66, 392.00, 440.00, 392.00, 329.63],
    322: [146.83, 174.61, 220.00, 207.65, 261.63, 220.00, 174.61, 164.81]
  };
  function stopMusicDisc() {
    if (discTimer) { clearInterval(discTimer); discTimer = null; }
  }
  function playMusicDisc(discId) {
    stopMusicDisc();
    const seq = DISC_PATTERNS[discId] || DISC_PATTERNS[320];
    discStep = 0;
    const type = discId === 320 ? 'square' : (discId === 321 ? 'triangle' : 'sawtooth');
    discTimer = setInterval(() => {
      if (!enabled) return;
      const f = seq[discStep % seq.length];
      discStep++;
      playBurst({ freq: f, dur: 0.22, vol: 0.055, type, useNoise: false, jitter: 0 });
    }, 260);
  }

  global.NarraAudio = {
    setEnabled,
    isEnabled,
    setMusicEnabled,
    isMusicEnabled,
    setMusicDimension,
    startMusic,
    stopMusic,
    playHit,
    playBreak,
    playPlace,
    playStep,
    playPickup,
    playHurt,
    playCraft,
    playEat,
    playDoor,
    playAttack,
    playSplash,
    playSwim,
    playMob,
    playShoot,
    playExplode,
    playPortal,
    playClick,
    playLevelUp,
    playAnvil,
    playBowDraw,
    playCreeperHiss,
    playVillager,
    playGhast,
    playDragon,
    playPotion,
    playFishingSplash,
    playPiston,
    playThunder,
    playCrit,
    playFirework,
    playBeacon,
    playShulker,
    playWither,
    playMusicDisc,
    stopMusicDisc
  };
})(typeof window !== 'undefined' ? window : globalThis);
