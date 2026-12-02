(function (global) {
  'use strict';

  let ctx = null;
  let enabled = true;
  let noiseBuf = null;

  function ensureCtx() {
    if (!enabled) return null;
    try {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (!noiseBuf) {
        const len = Math.floor(ctx.sampleRate * 0.14);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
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

  function playBurst({ freq = 480, dur = 0.06, vol = 0.12, type = 'triangle', useNoise = true }) {
    const ac = ensureCtx();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      g.connect(ac.destination);

      const osc = ac.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.55), now + dur);
      osc.connect(g);
      osc.start(now);
      osc.stop(now + dur);

      if (useNoise && noiseBuf) {
        const src = ac.createBufferSource();
        src.buffer = noiseBuf;
        const filt = ac.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(freq * 1.4, now);
        filt.Q.setValueAtTime(1.2, now);
        const ng = ac.createGain();
        ng.gain.setValueAtTime(vol * 0.65, now);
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

  function setEnabled(val) {
    enabled = Boolean(val);
  }

  function isEnabled() {
    return enabled;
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
    playBurst({ freq: 520, dur: 0.11, vol: 0.09, type: 'sine', useNoise: true });
  }

  global.NarraAudio = {
    setEnabled,
    isEnabled,
    playHit,
    playBreak,
    playPlace,
    playPickup,
    playHurt,
    playCraft,
    playEat,
    playDoor,
    playAttack,
    playSplash
  };
})(typeof window !== 'undefined' ? window : globalThis);
