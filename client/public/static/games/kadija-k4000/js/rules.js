(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') {
    window.KADIJA = window.KADIJA || {};
    window.KADIJA.rules = api;
  } else if (root) {
    root.KADIJA = root.KADIJA || {};
    root.KADIJA.rules = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function passLine(round) {
    const r = Math.max(1, round | 0);
    if (r <= 10) return 6;
    if (r <= 12) return 7;
    if (r <= 14) return 8;
    if (r <= 19) return 9;
    return 10;
  }

  function scoreTable(round) {
    const r = Math.max(1, round | 0);
    if (r <= 5) return { slow: 500, med: 1000, fast: 1500, perfect: 10000 };
    if (r <= 10) return { slow: 800, med: 1600, fast: 2400, perfect: 10000 };
    if (r <= 15) return { slow: 1000, med: 2000, fast: 3000, perfect: 15000 };
    if (r <= 20) return { slow: 1000, med: 2000, fast: 3000, perfect: 20000 };
    return { slow: 1000, med: 2000, fast: 3000, perfect: 30000 };
  }

  function shotScore(round, klass, timeRatio, shotsUnused) {
    const table = scoreTable(round);
    const base = table[klass] || table.med;
    const ratio = timeRatio < 0 ? 0 : timeRatio > 1 ? 1 : timeRatio;
    const speedBonus = Math.round(base * Math.max(0, 0.5 * (1 - ratio)));
    const unused = Math.max(0, shotsUnused | 0);
    const precisionBonus = unused * Math.round(base * 0.15);
    return { base: base, speedBonus: speedBonus, precisionBonus: precisionBonus, total: base + speedBonus + precisionBonus };
  }

  function waveDuration(round, mode) {
    const r = Math.max(1, round | 0);
    if (mode === 'D') return Math.max(2.5, 5.4 - (r - 1) * 0.18);
    let t = 6.5 - Math.min(3.0, (r - 1) * 0.13);
    if (mode === 'E') t += 0.45;
    return Math.max(3.2, t);
  }

  function speedScale(round, mode) {
    const r = Math.max(1, round | 0);
    if (mode === 'D') return 1 + (r - 1) * 0.12;
    return 1 + (r - 1) * 0.075;
  }

  function classMultiplier(klass) {
    if (klass === 'fast') return 1.45;
    if (klass === 'slow') return 0.9;
    return 1.15;
  }

  function rollClass(round, rng) {
    const r = Math.max(1, round | 0);
    const fastP = Math.min(0.46, 0.08 + r * 0.02);
    const medP = Math.min(0.4, 0.22 + r * 0.012);
    const x = rng();
    if (x < fastP) return 'fast';
    if (x < fastP + medP) return 'med';
    return 'slow';
  }

  function environmentFor(round, mode) {
    if (mode === 'E') return 'night';
    const order = ['prairie', 'forest', 'desert', 'road', 'night', 'flag'];
    const index = Math.max(0, Math.min(order.length - 1, Math.floor((Math.max(1, round | 0) - 1) / 2)));
    return order[index];
  }

  function ellipseHit(px, py, cx, cy, hw, hh) {
    if (!(hw > 0) || !(hh > 0)) return false;
    const dx = (px - cx) / hw;
    const dy = (py - cy) / hh;
    return dx * dx + dy * dy <= 1;
  }

  function hitbox(actor, unit) {
    const u = unit > 0 ? unit : 1;
    const crouch = actor.pose === 'crouch' || actor.pose === 'hide';
    if (actor.kind === 'kitt') {
      return { cx: actor.x, cy: actor.y - 22 * u, hw: 78 * u, hh: 18 * u };
    }
    return {
      cx: actor.x,
      cy: actor.y - (crouch ? 28 : 44) * u,
      hw: (crouch ? 16 : 17) * u,
      hh: (crouch ? 18 : 34) * u
    };
  }

  function qualifies(list, score) {
    if (!(score > 0)) return false;
    const rows = list || [];
    if (rows.length < 5) return true;
    let lowest = rows[0].score;
    for (let i = 1; i < rows.length; i++) if (rows[i].score < lowest) lowest = rows[i].score;
    return score > lowest;
  }

  return {
    passLine: passLine,
    scoreTable: scoreTable,
    shotScore: shotScore,
    waveDuration: waveDuration,
    speedScale: speedScale,
    classMultiplier: classMultiplier,
    rollClass: rollClass,
    environmentFor: environmentFor,
    ellipseHit: ellipseHit,
    hitbox: hitbox,
    qualifies: qualifies
  };
});
