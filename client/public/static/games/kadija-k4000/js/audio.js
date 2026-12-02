(function (K) {
  'use strict';
  let ctx = null;
  let master = null;
  let drone = null;
  let droneGain = null;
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
      master.connect(ctx.destination);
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

  function setVolume(step) {
    volume = Math.max(0, Math.min(10, step | 0)) / 10;
    if (master && !muted) master.gain.value = volume;
  }

  function setMuted(flag) {
    muted = !!flag;
    if (master) master.gain.value = muted ? 0 : volume;
  }

  function tone(freq, dur, type, gain, slide) {
    if (!ensure() || volume <= 0 || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
    g.gain.setValueAtTime(gain || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, freq) {
    if (!ensure() || volume <= 0 || muted) return;
    const t0 = ctx.currentTime;
    const n = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 900;
    filter.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain || 0.08, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  function startDrone() {
    if (!ensure() || drone) return;
    const sr = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, sr * 2, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      data[i] = Math.sin(2 * Math.PI * 55 * t) * 0.35 + Math.sin(2 * Math.PI * 82.5 * t) * 0.12 + (Math.random() * 2 - 1) * 0.03;
    }
    drone = ctx.createBufferSource();
    drone.buffer = buffer;
    drone.loop = true;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.18;
    drone.connect(droneGain);
    droneGain.connect(master);
    drone.start();
  }

  function stopDrone() {
    if (!drone) return;
    try { drone.stop(); } catch (err) { /* already stopped */ }
    drone.disconnect();
    droneGain.disconnect();
    drone = null;
    droneGain = null;
  }

  K.audio = {
    unlock: unlock,
    setVolume: setVolume,
    setMuted: setMuted,
    get muted() { return muted; },
    startDrone: startDrone,
    stopDrone: stopDrone,
    tick: function () { tone(740, 0.04, 'square', 0.04); },
    confirm: function () { tone(520, 0.07, 'square', 0.05); tone(780, 0.09, 'square', 0.04); },
    back: function () { tone(240, 0.08, 'square', 0.05, 140); },
    laser: function () { noise(0.09, 0.12, 1800); tone(920, 0.12, 'sawtooth', 0.07, 180); },
    hit: function () { tone(660, 0.08, 'square', 0.06); tone(990, 0.12, 'square', 0.05); },
    miss: function () { tone(110, 0.14, 'triangle', 0.08, 60); },
    alert: function () { tone(180, 0.16, 'square', 0.06); },
    lock: function () { tone(880, 0.05, 'square', 0.04); tone(1320, 0.07, 'square', 0.035); },
    bird: function () { tone(1400 + Math.random() * 800, 0.09, 'sine', 0.03, 2200); },
    rustle: function () { noise(0.18, 0.05, 500); },
    startup: function () { tone(80, 0.7, 'sawtooth', 0.04, 320); noise(0.5, 0.04, 400); },
    perfect: function () { tone(523, 0.12, 'square', 0.05); tone(659, 0.12, 'square', 0.05); tone(784, 0.18, 'square', 0.05); },
    fail: function () { tone(200, 0.2, 'sawtooth', 0.05, 70); },
    scanner: function () { tone(140, 0.22, 'sawtooth', 0.03, 90); }
  };
})(window.KADIJA = window.KADIJA || {});
