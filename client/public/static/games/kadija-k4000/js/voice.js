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
    demo: 'Démonstration automatique.'
  };

  let active = null;
  let queued = null;
  let energy = 0;
  let phase = 0;

  function mode() {
    return (K.storage && K.storage.settings.voiceMode) || 'visual';
  }

  function visualDuration(text) {
    return Math.max(0.95, text.length * 0.052);
  }

  function speakSynth(text) {
    if (mode() !== 'synth' || !window.speechSynthesis) return;
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.rate = 0.96;
      utter.pitch = 0.62;
      utter.volume = Math.max(0, Math.min(1, (K.storage.settings.volume || 0) / 10));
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
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const audioCtx = K.voice._piperCtx || (K.voice._piperCtx = new AC());
      return audioCtx.decodeAudioData(buf.slice(0)).then(function (decoded) {
        const src = audioCtx.createBufferSource();
        src.buffer = decoded;
        src.connect(audioCtx.destination);
        src.start();
      });
    }).catch(function () {
      clearTimeout(timer);
      if (window.speechSynthesis) {
        const previous = K.storage.settings.voiceMode;
        K.storage.settings.voiceMode = 'synth';
        speakSynth(text);
        K.storage.settings.voiceMode = previous;
      }
    });
  }

  function begin(text, priority) {
    active = { text: text, priority: priority, left: visualDuration(text) };
    speakSynth(text);
    speakPiper(text);
  }

  function say(id, priority) {
    const text = LINES[id] || id;
    sayText(text, priority || 0);
  }

  function sayText(text, priority) {
    const p = priority || 0;
    if (!text) return;
    if (active && p < active.priority) {
      if (!queued || p >= queued.priority) queued = { text: text, priority: p };
      return;
    }
    if (active && p === active.priority) {
      queued = { text: text, priority: p };
      return;
    }
    begin(text, p);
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
      active = queued;
      queued = null;
      if (active) begin(active.text, active.priority);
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
