(function (K) {
  'use strict';
  let ctx = null;
  let master = null;
  let voiceBus = null;
  let echo = null;
  let drone = [];
  let volume = 0.8;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;
      master.connect(comp);
      comp.connect(ctx.destination);

      voiceBus = ctx.createGain();
      voiceBus.gain.value = 0.92;
      const warmth = ctx.createBiquadFilter();
      warmth.type = 'highpass';
      warmth.frequency.value = 90;
      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2800;
      presence.Q.value = 0.7;
      presence.gain.value = 1.5;
      voiceBus.connect(warmth);
      warmth.connect(presence);
      presence.connect(master);

      echo = ctx.createDelay(0.4);
      echo.delayTime.value = 0.11;
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 2400;
      const echoGain = ctx.createGain();
      echoGain.gain.value = 0.28;
      echo.connect(echoFilter);
      echoFilter.connect(echoGain);
      echoGain.connect(master);
      echoGain.connect(echo);
      return true;
    } catch (err) {
      ctx = null;
      return false;
    }
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function now() {
    return ensure() ? ctx.currentTime : 0;
  }

  function setVolume(step) {
    volume = Math.max(0, Math.min(10, step | 0)) / 10;
    if (master && !muted) master.gain.value = volume;
  }

  function setMuted(flag) {
    muted = !!flag;
    if (master) master.gain.value = muted ? 0 : volume;
  }

  function audible() {
    return ensure() && volume > 0 && !muted;
  }

  function envGain(start, dur, peak) {
    const g = ctx.createGain();
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.03, dur));
    return g;
  }

  function tone(freq, dur, type, gain, slide, dest) {
    if (!audible()) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = envGain(t0, dur, gain || 0.08);
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
    osc.connect(g);
    g.connect(dest || master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  function noise(dur, gain, freq, q) {
    if (!audible()) return;
    const t0 = ctx.currentTime;
    const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const white = Math.random() * 2 - 1;
      last = last * 0.96 + white * 0.04;
      data[i] = white * 0.65 + last * 8;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq || 900, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, (freq || 900) * 0.45), t0 + dur);
    filter.Q.value = q || 0.8;
    const g = envGain(t0, dur, gain || 0.08);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  function startDrone() {
    if (!ensure() || drone.length) return;
    const base = ctx.createOscillator();
    const over = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();
    base.type = 'sawtooth';
    base.frequency.value = 52;
    over.type = 'triangle';
    over.frequency.value = 104;
    gain.gain.value = 0.045;
    lfo.frequency.value = 0.16;
    lfoGain.gain.value = 0.02;
    const mix = ctx.createGain();
    mix.gain.value = 0.55;
    base.connect(gain);
    over.connect(mix);
    mix.connect(gain);
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    gain.connect(master);
    base.start();
    over.start();
    lfo.start();
    drone = [base, over, lfo, gain];
  }

  function stopDrone() {
    drone.forEach(function (node) {
      try { if (node.stop) node.stop(); } catch (err) { /* déjà arrêté */ }
      try { node.disconnect(); } catch (err) { /* déjà déconnecté */ }
    });
    drone = [];
  }

  function playVoice(buffer) {
    if (!ensure() || !buffer) return null;
    unlock();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(voiceBus);
    if (!muted && volume > 0) src.start();
    return src;
  }

  K.audio = {
    unlock: unlock,
    ensure: ensure,
    setVolume: setVolume,
    setMuted: setMuted,
    get muted() { return muted; },
    playVoice: playVoice,
    context: function () { return ensure() ? ctx : null; },
    startDrone: startDrone,
    stopDrone: stopDrone,
    tick: function () { tone(880, 0.045, 'square', 0.035); tone(1320, 0.03, 'triangle', 0.02); },
    confirm: function () { tone(520, 0.08, 'triangle', 0.05); tone(780, 0.12, 'triangle', 0.04); tone(1040, 0.14, 'sine', 0.03); },
    back: function () { tone(280, 0.1, 'triangle', 0.05, 120); noise(0.08, 0.03, 400, 0.6); },
    laser: function () {
      noise(0.16, 0.16, 2400, 0.55);
      tone(1400, 0.13, 'sawtooth', 0.07, 180, echo);
      tone(720, 0.09, 'square', 0.05, 140);
      tone(220, 0.18, 'sine', 0.04, 70);
    },
    hit: function () {
      noise(0.12, 0.14, 1600, 1.2);
      tone(660, 0.08, 'square', 0.05);
      tone(990, 0.14, 'triangle', 0.045);
      tone(1480, 0.1, 'sine', 0.03);
    },
    miss: function () { noise(0.16, 0.07, 280, 0.5); tone(140, 0.2, 'sine', 0.07, 48); },
    alert: function () { tone(196, 0.12, 'square', 0.05); tone(155, 0.18, 'sawtooth', 0.04, 90); },
    lock: function () { tone(740, 0.05, 'square', 0.04); tone(980, 0.05, 'square', 0.035); tone(1320, 0.08, 'triangle', 0.03); },
    bird: function () { tone(1500 + Math.random() * 700, 0.1, 'sine', 0.025, 2400); },
    rustle: function () { noise(0.2, 0.04, 620, 0.6); },
    startup: function () {
      tone(70, 0.85, 'sawtooth', 0.04, 360);
      tone(140, 0.7, 'triangle', 0.03, 520);
      noise(0.55, 0.045, 500, 0.4);
    },
    perfect: function () {
      tone(523, 0.12, 'triangle', 0.05);
      tone(659, 0.14, 'triangle', 0.045);
      tone(784, 0.18, 'sine', 0.04);
      tone(1046, 0.22, 'sine', 0.03);
    },
    fail: function () { noise(0.25, 0.06, 180, 0.4); tone(220, 0.28, 'sawtooth', 0.05, 55); },
    scanner: function () { tone(180, 0.22, 'sine', 0.035, 90, echo); }
  };
})(window.KADIJA = window.KADIJA || {});
