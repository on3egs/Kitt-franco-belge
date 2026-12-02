(function (K) {
  'use strict';
  const LINES = {
    init: 'Initialisation du système de combat.',
    online: 'KARR en ligne.',
    michael: 'Michael Knight détecté.',
    kitt: 'Présence de KITT confirmée.',
    lock: 'Cible verrouillée.',
    miss: 'Tir manqué.',
    poor: 'Votre précision est insuffisante.',
    done: 'Mission accomplie.',
    superior: 'KARR est supérieur à KITT.',
    record: 'Nouveau record enregistré.',
    hit: 'Cible neutralisée.',
    escape: 'La cible s\'échappe.',
    ammo: 'Munitions épuisées.',
    shield: 'Interférence. KITT protège la cible.',
    night: 'Vision nocturne activée.',
    pass: 'Niveau validé. Poursuite en cours.',
    perfect: 'Précision parfaite.',
    fail: 'Mission interrompue.',
    modeA: 'Mode poursuite. Michael Knight.',
    modeB: 'Mode engagement. KITT en visuel.',
    modeC: 'Poursuite double. Deux cibles.',
    modeD: 'Mode survie. Aucune marge d\'erreur.',
    modeE: 'Mission nocturne. Radar et vision thermique.',
    demo: 'Démonstration automatique.',
    module: 'Module vocal Guy Chapelier. KARR à l\'écoute.'
  };

  const cache = Object.create(null);
  let active = null;
  let queued = null;
  let energy = 0;
  let phase = 0;
  let voiceNode = null;

  function mode() {
    return (K.storage && K.storage.settings.voiceMode) || 'guy';
  }

  function visualDuration(text) {
    return Math.max(0.95, text.length * 0.052);
  }

  function level() {
    const step = (K.storage && K.storage.settings.volume) || 0;
    return Math.max(0, Math.min(1, step / 10));
  }

  function stopVoice() {
    if (!voiceNode) return;
    try { voiceNode.stop(); } catch (err) { /* déjà terminé */ }
    try { voiceNode.disconnect(); } catch (err) { /* déjà retiré */ }
    voiceNode = null;
  }

  function loadGuy(id) {
    if (cache[id]) return cache[id];
    const pending = fetch('audio/guy/' + id + '.wav')
      .then(function (res) {
        if (!res.ok) throw new Error('voix');
        return res.arrayBuffer();
      })
      .then(decode)
      .catch(function () {
        delete cache[id];
        return null;
      });
    cache[id] = pending;
    return pending;
  }

  function decode(bytes) {
    if (!K.audio.ensure()) return Promise.resolve(null);
    const audioCtx = K.audio.context();
    if (!audioCtx) return Promise.resolve(null);
    return audioCtx.decodeAudioData(bytes.slice(0));
  }

  function playGuy(id) {
    if (mode() !== 'guy' || !id || !LINES[id]) return;
    loadGuy(id).then(function (buffer) {
      if (!buffer || !active || active.id !== id) return;
      stopVoice();
      voiceNode = K.audio.playVoice(buffer);
      active.left = Math.max(active.left, buffer.duration);
    });
  }

  function speakSynth(text) {
    if (mode() !== 'synth' || !window.speechSynthesis) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.rate = 0.96;
      utter.pitch = 0.62;
      utter.volume = level();
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utter);
    } catch (err) { /* synthèse indisponible */ }
  }

  function speakPiper(text) {
    if (mode() !== 'piper') return;
    const url = (K.storage.settings.piperUrl || '').trim();
    if (!url) return;
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, 1500);
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, lang: 'fr' }),
      signal: ctrl.signal
    }).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) throw new Error('piper');
      return res.arrayBuffer();
    }).then(function (buf) {
      return decode(buf);
    }).then(function (decoded) {
      if (!decoded) return;
      stopVoice();
      voiceNode = K.audio.playVoice(decoded);
    }).catch(function () {
      clearTimeout(timer);
    });
  }

  function begin(text, priority, id) {
    stopVoice();
    active = { text: text, priority: priority, id: id || '', left: visualDuration(text) };
    if (mode() === 'guy') playGuy(active.id);
    else if (mode() === 'synth') speakSynth(text);
    else if (mode() === 'piper') speakPiper(text);
  }

  function say(id, priority) {
    const text = LINES[id] || id;
    sayText(text, priority || 0, LINES[id] ? id : '');
  }

  function sayText(text, priority, id) {
    const p = priority || 0;
    if (!text) return;
    const item = { text: text, priority: p, id: id || '' };
    if (active && p < active.priority) {
      if (!queued || p >= queued.priority) queued = item;
      return;
    }
    if (active && p === active.priority) {
      queued = item;
      return;
    }
    begin(text, p, item.id);
  }

  function update(dt) {
    phase += dt;
    if (!active) {
      energy += (0 - energy) * Math.min(1, dt * 8);
      return;
    }
    active.left -= dt;
    const syllable = 0.35 + 0.65 * Math.abs(Math.sin(phase * 17.5));
    energy += (syllable - energy) * Math.min(1, dt * 16);
    if (active.left <= 0) {
      const next = queued;
      queued = null;
      active = null;
      stopVoice();
      if (next) begin(next.text, next.priority, next.id);
    }
  }

  K.voice = {
    LINES: LINES,
    say: say,
    sayText: sayText,
    update: update,
    energy: function () { return energy; },
    text: function () { return active ? active.text : ''; },
    speaking: function () { return !!active; }
  };
})(window.KADIJA = window.KADIJA || {});
