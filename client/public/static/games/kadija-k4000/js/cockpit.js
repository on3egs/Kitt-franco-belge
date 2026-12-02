(function (K) {
  'use strict';
  const U = K.util;

  function lamp(ctx, x, y, color, on) {
    ctx.fillStyle = on ? color : '#1a120c';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function ledColumn(ctx, x, y, h, level) {
    const rows = 12;
    for (let i = 0; i < rows; i++) {
      const on = (rows - i) / rows <= level;
      ctx.fillStyle = on ? (i < 3 ? '#ff4a1a' : i < 6 ? '#ff9a1f' : '#ffe14a') : '#2a1c0c';
      ctx.fillRect(x, y + i * (h / rows), 8, h / rows - 2);
    }
  }

  function panel(ctx, x, y, w, h, title) {
    U.roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = '#0c0e14';
    ctx.fill();
    ctx.strokeStyle = '#3a2a16';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (title) {
      U.text(ctx, title, x + 8, y + 12, { size: 10, mono: true, color: '#ffb000' });
    }
  }

  function draw(ctx, model) {
    const L = model.layout;
    const y0 = L.windBottom;
    const h = L.h - y0;
    const w = L.w;
    const boot = model.boot == null ? 1 : model.boot;
    const t = model.time || 0;

    const shell = ctx.createLinearGradient(0, y0, 0, L.h);
    shell.addColorStop(0, '#2a241c');
    shell.addColorStop(0.08, '#12141a');
    shell.addColorStop(1, '#07080c');
    ctx.fillStyle = shell;
    ctx.fillRect(0, y0, w, h);

    ctx.fillStyle = '#1a140e';
    ctx.fillRect(12, y0 + 8, w - 24, 16);
    const labels = ['SYS', 'SCAN', 'ARM', 'LOCK', 'PWR', 'ECM', 'LSR', 'OIL', 'TEMP', 'AUTO'];
    const gap = (w - 48) / labels.length;
    for (let i = 0; i < labels.length; i++) {
      const on = boot > i / labels.length && (model.lamps[labels[i]] || (i + Math.floor(t * 2)) % 5 === 0);
      ctx.fillStyle = on ? (labels[i] === 'LOCK' && model.locked ? '#ff2a2a' : '#ff9a1f') : '#2a2118';
      ctx.fillRect(24 + i * gap, y0 + 11, gap - 10, 8);
      U.text(ctx, labels[i], 24 + i * gap, y0 + 28, { size: 8, mono: true, color: on ? '#ffb000' : '#5a4630' });
    }

    if (boot < 0.15) return;

    const rowY = y0 + 40;
    const rowH = h - 52;
    const colW = (w - 36) / 6;

    if (boot > 0.2) {
      panel(ctx, 14, rowY, colW - 8, rowH, 'POD GAUCHE');
      const buttons = [
        ['ARM', model.lamps.ARM],
        ['LASER', model.mood === 'fire'],
        ['SCAN', true],
        ['ECM', model.shield],
        ['ALIM', true]
      ];
      buttons.forEach(function (btn, i) {
        const by = rowY + 28 + i * ((rowH - 40) / 5);
        U.roundRect(ctx, 26, by, colW - 34, 22, 4);
        ctx.fillStyle = btn[1] ? '#ff6a00' : '#24180e';
        ctx.fill();
        U.text(ctx, btn[0], 26 + (colW - 34) / 2, by + 11, { size: 11, mono: true, align: 'center', color: btn[1] ? '#1a0c00' : '#aa7a40' });
      });
    }

    if (boot > 0.35) {
      const x = 14 + colW;
      panel(ctx, x, rowY, colW * 1.15, rowH, 'ÉCRAN TACTIQUE');
      ctx.fillStyle = '#03160c';
      ctx.fillRect(x + 8, rowY + 22, colW * 1.15 - 16, rowH - 32);
      U.text(ctx, model.modeName || 'KARR', x + 14, rowY + 36, { size: 12, mono: true, color: '#39ff88' });
      U.text(ctx, 'MANCHE ' + String(model.round || 1).padStart(2, '0'), x + 14, rowY + 54, { size: 12, mono: true, color: '#7dffb0' });
      U.text(ctx, 'SCORE ' + String(model.score || 0).padStart(6, '0'), x + 14, rowY + 72, { size: 12, mono: true, color: '#7dffb0' });
      const quota = model.mode === 'D' ? 'VIES ' + (model.lives || 0) : 'QUOTA ' + (model.pass || 6);
      U.text(ctx, quota, x + 14, rowY + 90, { size: 12, mono: true, color: '#d6ff57' });
      const slots = model.slots || [];
      for (let i = 0; i < 10; i++) {
        const sx = x + 14 + (i % 5) * 22;
        const sy = rowY + 112 + Math.floor(i / 5) * 18;
        ctx.fillStyle = slots[i] === 'hit' ? '#39ff88' : slots[i] === 'miss' ? '#ff3b3b' : '#143222';
        ctx.fillRect(sx, sy, 16, 10);
      }
      if (model.voiceText) {
        U.text(ctx, model.voiceText.slice(0, 28), x + 12, rowY + rowH - 16, { size: 9, mono: true, color: '#b8ff9a' });
      }
    }

    if (boot > 0.5) {
      const cx = w * 0.5;
      const cy = rowY + rowH * 0.58;
      const radius = Math.min(colW * 0.72, rowH * 0.42);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(model.wheel || 0);
      ctx.strokeStyle = '#1b1e28';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0.55, Math.PI * 2 - 0.55);
      ctx.stroke();
      ctx.strokeStyle = '#3a3e4a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(0, -18);
      ctx.moveTo(-radius * 0.7, radius * 0.45);
      ctx.lineTo(-16, 10);
      ctx.moveTo(radius * 0.7, radius * 0.45);
      ctx.lineTo(16, 10);
      ctx.stroke();
      ctx.fillStyle = '#0a0c12';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = model.speaking ? '#ff9a1f' : '#6a4a20';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, t % (Math.PI * 2), (t % (Math.PI * 2)) + 1.4);
      ctx.stroke();
      U.text(ctx, 'K', 0, 1, { size: 16, align: 'center', color: '#ffb000', weight: 800 });
      ctx.restore();
      U.text(ctx, 'VOLANT KARR', cx, rowY + 14, { size: 10, mono: true, align: 'center', color: '#8a6a3a' });
    }

    if (boot > 0.62) {
      const x = w * 0.5 + colW * 0.55;
      panel(ctx, x, rowY, colW * 1.05, rowH, 'MODULE VOCAL');
      ctx.fillStyle = '#1a1008';
      ctx.fillRect(x + 8, rowY + 24, colW * 1.05 - 16, rowH - 58);
      const level = model.speaking ? (0.25 + model.voiceEnergy * 0.75) : (0.08 + Math.sin(t * 3) * 0.04);
      const cols = 10;
      const innerW = colW * 1.05 - 28;
      for (let i = 0; i < cols; i++) {
        const wobble = model.speaking ? Math.abs(Math.sin(t * 14 + i)) : 0.25;
        ledColumn(ctx, x + 14 + i * (innerW / cols), rowY + 30, rowH - 78, Math.max(0.08, Math.min(1, level * wobble * 1.4)));
      }
      U.text(ctx, 'K.A.R.R.', x + (colW * 1.05) / 2, rowY + rowH - 18, { size: 13, mono: true, align: 'center', color: '#ffe14a' });
    }

    if (boot > 0.75) {
      const x = w - 14 - colW * 2.15;
      panel(ctx, x, rowY, colW * 1.15, rowH, 'RADAR');
      const rcx = x + colW * 0.58;
      const rcy = rowY + rowH * 0.52;
      const rr = Math.min(colW * 0.42, rowH * 0.32);
      ctx.strokeStyle = '#1f6a38';
      ctx.lineWidth = 1;
      for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        ctx.arc(rcx, rcy, rr * ring / 3, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(rcx - rr, rcy);
      ctx.lineTo(rcx + rr, rcy);
      ctx.moveTo(rcx, rcy - rr);
      ctx.lineTo(rcx, rcy + rr);
      ctx.stroke();
      ctx.save();
      ctx.translate(rcx, rcy);
      ctx.rotate(t * 1.6);
      ctx.fillStyle = 'rgba(57,255,136,0.18)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rr, -0.4, 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      (model.blips || []).forEach(function (blip) {
        const ang = blip.a;
        const dist = rr * blip.d;
        ctx.fillStyle = blip.kind === 'kitt' ? '#ff3b3b' : '#ffe14a';
        ctx.beginPath();
        ctx.arc(rcx + Math.cos(ang) * dist, rcy + Math.sin(ang) * dist * 0.72, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
      U.text(ctx, model.locked ? 'VERROUILLÉ' : 'RECHERCHE', x + 10, rowY + rowH - 14, { size: 10, mono: true, color: model.locked ? '#ff5a3a' : '#39ff88' });
    }

    if (boot > 0.88) {
      const x = w - 14 - colW * 0.98;
      panel(ctx, x, rowY, colW * 0.9, rowH, 'CONDUITE');
      U.text(ctx, String(model.ammo == null ? 3 : model.ammo), x + colW * 0.42, rowY + 48, { size: 32, mono: true, align: 'center', color: model.ammo === 0 ? '#ff3b3b' : '#ffe14a' });
      U.text(ctx, 'TIRS', x + colW * 0.42, rowY + 72, { size: 10, mono: true, align: 'center', color: '#aa7a40' });
      const bars = [
        ['PWR', 0.72 + Math.sin(t * 2) * 0.05],
        ['ECM', model.shield ? 0.9 : 0.22],
        ['LSR', model.heat || 0.15],
        ['TMP', 0.4 + Math.sin(t) * 0.04]
      ];
      bars.forEach(function (bar, i) {
        const by = rowY + 90 + i * 18;
        U.text(ctx, bar[0], x + 10, by, { size: 9, mono: true, color: '#c89048' });
        ctx.fillStyle = '#24180e';
        ctx.fillRect(x + 38, by - 5, colW * 0.9 - 52, 8);
        ctx.fillStyle = bar[0] === 'LSR' && bar[1] > 0.6 ? '#ff4a1a' : '#ff9a1f';
        ctx.fillRect(x + 38, by - 5, (colW * 0.9 - 52) * Math.max(0, Math.min(1, bar[1])), 8);
      });
      const lights = ['#ff2a2a', '#ff9a1f', '#39ff88', '#ffe14a'];
      for (let i = 0; i < 4; i++) {
        const on = i === 0 ? model.mood === 'miss' : i === 2 ? model.mood === 'hit' : ((Math.floor(t * 3) + i) % 4 === 0);
        lamp(ctx, x + 18 + i * 18, rowY + rowH - 16, lights[i], on);
      }
    }

    ctx.fillStyle = 'rgba(255,180,60,0.05)';
    ctx.fillRect(0, y0, w, 2);
    if (model.mood === 'fire') {
      ctx.fillStyle = 'rgba(255,120,20,0.16)';
      ctx.fillRect(0, y0, w, h);
    } else if (model.mood === 'miss') {
      ctx.fillStyle = 'rgba(255,30,20,0.08)';
      ctx.fillRect(0, y0, w, h);
    }
  }

  K.cockpit = { draw: draw };
})(window.KADIJA = window.KADIJA || {});
