(function (K) {
  'use strict';
  const key = K.config.storageKey;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function blank() {
    return {
      v: 1,
      settings: clone(K.config.defaults),
      records: { A: [], B: [], C: [], D: [], E: [] }
    };
  }

  function load() {
    const data = blank();
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return data;
      const parsed = JSON.parse(raw);
      let migrateVoice = false;
      if (parsed && parsed.settings) {
        data.settings = Object.assign(data.settings, parsed.settings);
        if (!parsed.settings.voicePack) {
          data.settings.voiceMode = 'guy';
          data.settings.voicePack = 'guy';
          migrateVoice = true;
        }
      }
      if (parsed && parsed.records) {
        ['A', 'B', 'C', 'D', 'E'].forEach(function (id) {
          if (Array.isArray(parsed.records[id])) data.records[id] = parsed.records[id].slice(0, 5);
        });
      }
    if (migrateVoice) {
        try { localStorage.setItem(key, JSON.stringify(data)); } catch (err) { /* quota */ }
      }
    } catch (err) {
      data.recovered = true;
    }
    return data;
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      return true;
    } catch (err) {
      return false;
    }
  }

  function topScore(mode) {
    const rows = state.records[mode] || [];
    let best = 0;
    for (let i = 0; i < rows.length; i++) if (rows[i].score > best) best = rows[i].score;
    return best;
  }

  function submit(mode, name, score, round) {
    if (!K.rules.qualifies(state.records[mode], score)) return false;
    const rows = state.records[mode] || (state.records[mode] = []);
    rows.push({
      name: (name || 'KRR').toString().slice(0, 3).toUpperCase(),
      score: score | 0,
      round: round | 0,
      date: new Date().toISOString()
    });
    rows.sort(function (a, b) { return b.score - a.score; });
    state.records[mode] = rows.slice(0, 5);
    save();
    return true;
  }

  function resetRecords() {
    state.records = { A: [], B: [], C: [], D: [], E: [] };
    save();
  }

  K.storage = {
    get data() { return state; },
    get settings() { return state.settings; },
    save: save,
    topScore: topScore,
    submit: submit,
    resetRecords: resetRecords,
    reload: function () { state = load(); }
  };
})(window.KADIJA = window.KADIJA || {});
