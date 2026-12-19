(function (K) {
  'use strict';
  const U = K.util;
  const C = K.config;

  function star(ctx, x, y, r, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.38;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function michael(ctx, actor, unit, nvg) {
    const u = unit || 1;
    const dir = actor.dir >= 0 ? 1 : -1;
    const pose = actor.pose || 'run';
    const swing = (pose === 'run' || pose === 'dash' || pose === 'hide') ? Math.sin(actor.phase * Math.PI * 2) : 0;
    const bob = (pose === 'run' || pose === 'dash') ? Math.abs(Math.sin(actor.phase * Math.PI * 2)) * 4 : 0;
    const crouch = pose === 'crouch' || pose === 'hide';
    const band = C.classColor[actor.klass] || C.classColor.med;
    ctx.save();
    ctx.translate(actor.x, actor.y - bob * u);
    ctx.scale(dir * u, u);
    if (nvg) {
      ctx.save();
      ctx.shadowColor = '#ffb45a';
      ctx.shadowBlur = 22;
      ctx.fillStyle = 'rgba(255,150,40,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, crouch ? -40 : -50, 22, crouch ? 34 : 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (actor.emerge != null && actor.emerge < 1) {
      ctx.beginPath();
      ctx.rect(-80, -110 * actor.emerge, 160, 140);
      ctx.clip();
    }
    if (pose === 'hit') ctx.rotate(-0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    const leg = crouch ? 0.4 : swing * 0.55;
    ctx.strokeStyle = '#24457c';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, crouch ? -28 : -40);
    ctx.lineTo(-4 - leg * 16, crouch ? -8 : -2);
    ctx.moveTo(4, crouch ? -28 : -40);
    ctx.lineTo(4 + leg * 16, crouch ? -8 : -2);
    ctx.stroke();
    ctx.strokeStyle = '#f2f2f4';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-4 - leg * 16, crouch ? -8 : -2);
    ctx.lineTo(-8 - leg * 18, crouch ? -2 : 2);
    ctx.moveTo(4 + leg * 16, crouch ? -8 : -2);
    ctx.lineTo(10 + leg * 14, crouch ? -2 : 2);
    ctx.stroke();

    const lean = pose === 'dash' ? -0.18 : pose === 'taunt' ? 0.05 : 0;
    ctx.rotate(lean);
    U.roundRect(ctx, -13, crouch ? -48 : -64, 26, crouch ? 24 : 28, 5);
    ctx.fillStyle = '#101114';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(-12, crouch ? -46 : -62, 5, crouch ? 18 : 22);
    ctx.fillStyle = '#f4f4f6';
    ctx.beginPath();
    ctx.moveTo(-4, crouch ? -46 : -62);
    ctx.lineTo(4, crouch ? -46 : -62);
    ctx.lineTo(0, crouch ? -36 : -50);
    ctx.fill();

    ctx.strokeStyle = '#1a1c22';
    ctx.lineWidth = 6;
    ctx.beginPath();
    if (pose === 'taunt') {
      ctx.moveTo(-8, crouch ? -44 : -58);
      ctx.lineTo(-16, crouch ? -62 : -78);
      ctx.moveTo(8, crouch ? -44 : -58);
      ctx.lineTo(14, -36);
    } else if (pose === 'hit') {
      ctx.moveTo(-8, -58);
      ctx.lineTo(-22, -70);
      ctx.moveTo(8, -58);
      ctx.lineTo(22, -68);
    } else {
      ctx.moveTo(-8, crouch ? -44 : -58);
      ctx.lineTo(-14, -40 + swing * 10);
      ctx.moveTo(8, crouch ? -44 : -58);
      ctx.lineTo(16, -46 - swing * 10);
    }
    ctx.stroke();

    ctx.fillStyle = nvg ? '#ffb15a' : '#d7a57a';
    ctx.beginPath();
    ctx.arc(0, crouch ? -56 : -74, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(0, crouch ? -60 : -78, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-9, crouch ? -62 : -80, 18, 5);
    ctx.fillStyle = '#1b1b1b';
    ctx.fillRect(-6, crouch ? -56 : -74, 2, 2);
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.moveTo(0, crouch ? -78 : -98);
    ctx.lineTo(5, crouch ? -73 : -93);
    ctx.lineTo(0, crouch ? -68 : -88);
    ctx.lineTo(-5, crouch ? -73 : -93);
    ctx.closePath();
    ctx.fill();
    if (pose === 'taunt') {
      ctx.strokeStyle = '#6a3a28';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(2, crouch ? -52 : -70, 3, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
    if (pose === 'hit') {
      star(ctx, 22, -78, 7, '#ffe14a');
      star(ctx, -18, -88, 5, '#ffb000');
    }
    ctx.restore();
  }

  function kitt(ctx, actor, unit, nvg) {
    const u = unit || 1;
    const dir = actor.dir >= 0 ? 1 : -1;
    const spin = actor.phase * 8;
    ctx.save();
    ctx.translate(actor.x, actor.y);
    ctx.scale(dir * u, u);
    if (nvg) {
      ctx.save();
      ctx.shadowColor = '#ff5a2a';
      ctx.shadowBlur = 24;
      ctx.fillStyle = 'rgba(255,70,30,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, -28, 86, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (actor.emerge != null && actor.emerge < 1) {
      ctx.beginPath();
      ctx.rect(-100, -70 * actor.emerge, 200, 90);
      ctx.clip();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 70, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    function wheel(x) {
      ctx.save();
      ctx.translate(x, -12);
      ctx.rotate(spin);
      ctx.fillStyle = '#111';
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c8c8cc';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(0, -8);
      ctx.lineTo(0, 8);
      ctx.stroke();
      ctx.restore();
    }
    wheel(-48);
    wheel(46);

    ctx.fillStyle = '#070709';
    ctx.beginPath();
    ctx.moveTo(-78, -18);
    ctx.lineTo(-70, -28);
    ctx.lineTo(-20, -30);
    ctx.lineTo(-4, -46);
    ctx.lineTo(28, -48);
    ctx.lineTo(46, -32);
    ctx.lineTo(78, -28);
    ctx.lineTo(84, -18);
    ctx.lineTo(78, -14);
    ctx.lineTo(58, -14);
    ctx.lineTo(54, -10);
    ctx.lineTo(36, -10);
    ctx.lineTo(32, -14);
    ctx.lineTo(-34, -14);
    ctx.lineTo(-40, -10);
    ctx.lineTo(-60, -10);
    ctx.lineTo(-66, -14);
    ctx.lineTo(-80, -16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.moveTo(-68, -27);
    ctx.lineTo(-22, -29);
    ctx.lineTo(-8, -42);
    ctx.lineTo(8, -30);
    ctx.lineTo(-20, -28);
    ctx.fill();
    const glass = ctx.createLinearGradient(0, -48, 0, -30);
    glass.addColorStop(0, '#9fd4ff');
    glass.addColorStop(1, '#1a3a52');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.moveTo(-2, -44);
    ctx.lineTo(26, -46);
    ctx.lineTo(40, -32);
    ctx.lineTo(6, -32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9d9de';
    ctx.fillRect(-78, -20, 156, 2);
    const sweep = (actor.phase * 1.4) % 1;
    ctx.fillStyle = '#3a0000';
    ctx.fillRect(64, -24, 18, 5);
    ctx.fillStyle = '#ff1e1e';
    ctx.fillRect(64 + sweep * 12, -24, 6, 5);
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(62, -22, 3, 2);
    ctx.globalAlpha = 1;
    if (actor.pose === 'smoke') {
      ctx.fillStyle = 'rgba(180,180,180,0.45)';
      ctx.beginPath();
      ctx.ellipse(-20, -28, 46, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(10, -36, 30, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function shield(ctx, actor, unit, time) {
    const u = unit || 1;
    ctx.save();
    ctx.translate(actor.x, actor.y - 40 * u);
    ctx.strokeStyle = 'rgba(90, 210, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.55 + Math.sin(time * 18) * 0.15;
    ctx.beginPath();
    ctx.ellipse(0, 0, 34 * u, 48 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function bird(ctx, item) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.strokeStyle = '#1b1b1b';
    ctx.lineWidth = 1.6;
    const flap = Math.sin(item.life * 24) * 4;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(0, flap);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.restore();
  }

  function crosshair(ctx, x, y, target, time) {
    const locked = !!target;
    const r = locked ? 16 : 22;
    const color = locked ? (C.classColor[target.actor.klass] || '#ff2a2a') : '#ff9a1f';
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(locked ? time * 2.2 : 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.3, Math.PI * 2 - 0.3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-r - 8, 0);
    ctx.lineTo(-r + 2, 0);
    ctx.moveTo(r + 8, 0);
    ctx.lineTo(r - 2, 0);
    ctx.moveTo(0, -r - 8);
    ctx.lineTo(0, -r + 2);
    ctx.moveTo(0, r + 8);
    ctx.lineTo(0, r - 2);
    ctx.stroke();
    ctx.fillStyle = locked ? color : '#ffe14a';
    ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();
    if (locked && target.box) {
      const box = target.box;
      const halfW = Math.max(12, box.hw + 7);
      const halfH = Math.max(18, box.hh + 7);
      const arm = Math.min(12, halfW * 0.28, halfH * 0.22);
      ctx.save();
      ctx.setLineDash([]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(box.cx-halfW,box.cy-halfH+arm);ctx.lineTo(box.cx-halfW,box.cy-halfH);ctx.lineTo(box.cx-halfW+arm,box.cy-halfH);
      ctx.moveTo(box.cx+halfW-arm,box.cy-halfH);ctx.lineTo(box.cx+halfW,box.cy-halfH);ctx.lineTo(box.cx+halfW,box.cy-halfH+arm);
      ctx.moveTo(box.cx+halfW,box.cy+halfH-arm);ctx.lineTo(box.cx+halfW,box.cy+halfH);ctx.lineTo(box.cx+halfW-arm,box.cy+halfH);
      ctx.moveTo(box.cx-halfW+arm,box.cy+halfH);ctx.lineTo(box.cx-halfW,box.cy+halfH);ctx.lineTo(box.cx-halfW,box.cy+halfH-arm);
      ctx.stroke();
      ctx.font = '700 11px ' + U.MONO;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = color;
      ctx.fillText((C.className[target.actor.klass] || 'CIBLE') + '  ·  VERROUILLÉ',box.cx,box.cy-halfH-5);
      ctx.restore();
    }
  }

  function laser(ctx, beam) {
    const alpha = Math.max(0, beam.life / 0.18);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,70,10,0.35)';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(beam.x0, beam.y0);
    ctx.lineTo(beam.x1, beam.y1);
    ctx.stroke();
    ctx.strokeStyle = '#ffb000';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#fff6e0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = beam.hit ? '#fff8e8' : '#ffd0a0';
    ctx.beginPath();
    ctx.arc(beam.x1, beam.y1, beam.hit ? 14 : 6, 0, Math.PI * 2);
    ctx.fill();
    if (beam.hit) {
      ctx.strokeStyle = 'rgba(255,220,140,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(beam.x1, beam.y1, 22 * (1.2 - alpha), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function logo(ctx, x, y, time, scale) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const reveal = U.clamp(time / 0.8, 0, 1);
    ctx.fillStyle = '#ff9a1f';
    ctx.font = '800 84px ' + U.SANS;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = reveal;
    ctx.fillText('KADIJA', 0, 0);
    ctx.font = '700 34px ' + U.MONO;
    ctx.fillStyle = '#ff3b1a';
    ctx.fillText('K4000', 0, 58);
    ctx.globalAlpha = 1;
    const sweep = (time * 0.65) % 1;
    ctx.fillStyle = 'rgba(255,154,31,0.85)';
    ctx.fillRect(-180 + sweep * 300, 28, 70, 4);
    ctx.fillStyle = '#ffb000';
    ctx.font = '600 14px ' + U.MONO;
    ctx.fillText('SYSTÈME DE COMBAT  ·  PROTOTYPE', 0, 96);
    ctx.restore();
  }

  K.sprites = {
    michael: michael,
    kitt: kitt,
    shield: shield,
    bird: bird,
    crosshair: crosshair,
    laser: laser,
    logo: logo,
    star: star
  };
})(window.KADIJA = window.KADIJA || {});
