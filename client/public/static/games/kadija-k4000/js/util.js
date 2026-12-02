(function (K) {
  'use strict';
  const SANS = '"Segoe UI","Liberation Sans","DejaVu Sans",sans-serif';
  const MONO = 'Consolas,"Cascadia Mono","Liberation Mono","DejaVu Sans Mono",monospace';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function text(ctx, str, x, y, opt) {
    const o = opt || {};
    ctx.save();
    ctx.font = (o.weight || 600) + ' ' + (o.size || 16) + 'px ' + (o.mono ? MONO : SANS);
    ctx.fillStyle = o.color || '#ffb000';
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'middle';
    if (o.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 8;
    }
    ctx.fillText(String(str), x, y);
    ctx.restore();
  }

  K.util = { SANS: SANS, MONO: MONO, clamp: clamp, lerp: lerp, mulberry32: mulberry32, roundRect: roundRect, text: text };
})(window.KADIJA = window.KADIJA || {});
