(function (K) {
  'use strict';
  const U = K.util;

  function lamp(ctx, x, y, color, on) {
    ctx.fillStyle = on ? color : '#140e0a';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  function screw(ctx, x, y) {
    ctx.fillStyle = '#2a241c';
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a5840';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 2, y);
    ctx.lineTo(x + 2, y);
    ctx.stroke();
  }

  function panel(ctx, x, y, w, h, title) {
    const shell = ctx.createLinearGradient(x, y, x, y + h);
    shell.addColorStop(0, '#1a1d26');
    shell.addColorStop(0.2, '#0c0e14');
    shell.addColorStop(1, '#08090d');
    U.roundRect(ctx, x, y, w, h, 8);
    ctx.fillStyle = shell;
    ctx.fill();
    ctx.strokeStyle = '#5a4630';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,180,80,0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    if (title) U.text(ctx, title, x + 10, y + 14, { size: 10, mono: true, color: '#ffb000' });
  }

  function screen(ctx, x, y, w, h) {
    const glass = ctx.createLinearGradient(x, y, x, y + h);
    glass.addColorStop(0, '#042018');
    glass.addColorStop(1, '#010806');
    ctx.fillStyle = glass;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(57,255,136,0.18)';
    ctx.lineWidth = 1;
    for (let gy = y + 8; gy < y + h; gy += 7) {
      ctx.beginPath();
      ctx.moveTo(x + 4, gy);
      ctx.lineTo(x + w - 4, gy);
      ctx.stroke();
    }
  }

  function portrait(ctx, model, y, h, w, t) {
    const margin=18,gap=10,side=w*.24,mid=w-margin*2-side*2-gap*2,bx=margin+side+gap,rx=bx+mid+gap;
    const panelH=Math.min(h*.60,260),center=y+panelH*.52;
    const type={mono:true,align:'center',color:'#f9cd73',weight:700};
    panel(ctx,margin,y,side,panelH,'');
    panel(ctx,bx,y,mid,panelH,'');
    panel(ctx,rx,y,side,panelH,'');
    U.text(ctx,'MUNITIONS',margin+side/2,y+22,{...type,size:19});
    U.text(ctx,'KARR',bx+mid/2,y+24,{...type,size:27});
    U.text(ctx,'RADAR',rx+side/2,y+22,{...type,size:19});
    const ammo=model.ammo==null?3:model.ammo;
    for(let i=0;i<3;i++){
      const sx=margin+side*.15+i*side*.24;
      ctx.fillStyle=i<ammo?'#f8ae43':'#4a3322';
      ctx.fillRect(sx,center-18,side*.18,36);
    }
    U.text(ctx,'TIRS '+ammo,margin+side/2,center+49,{...type,size:19});
    U.text(ctx,model.mode==='D'?'VIES '+model.lives:'MANCHE '+String(model.round).padStart(2,'0'),margin+side/2,y+panelH-22,{...type,size:13});
    const realVoice=model.speaking?(model.voiceEnergy||.35):.12;
    const rail=mid*.65/11;
    for(let i=0;i<11;i++){
      const x=bx+mid*.175+i*rail, level=.28+.64*Math.abs(Math.sin(t*(model.speaking?12:2)+i*.55))*realVoice;
      const len=Math.max(9,(panelH*.34)*level);
      ctx.fillStyle=model.speaking?(i%2?'#ff922d':'#ffd268'):'#714921';
      ctx.fillRect(x,center-len,rail*.62,len*2);
    }
    U.text(ctx,model.speaking?'EN PAROLE':'EN VEILLE',bx+mid/2,y+panelH-26,{...type,size:16});
    const rcx=rx+side/2,rr=Math.min(side*.29,panelH*.21);
    ctx.strokeStyle='#4aa47d';ctx.lineWidth=1.5;ctx.beginPath();
    [1,.62,.27].forEach(k=>{ctx.moveTo(rcx+rr*k,center);ctx.arc(rcx,center,rr*k,0,Math.PI*2);});
    ctx.moveTo(rcx,center);ctx.lineTo(rcx+Math.cos(t*1.6)*rr,center+Math.sin(t*1.6)*rr);ctx.stroke();
    (model.blips||[]).forEach(b=>{ctx.fillStyle=b.kind==='kitt'?'#ff6e65':'#f9cd73';ctx.fillRect(rcx+Math.cos(b.a)*rr*b.d-2,center+Math.sin(b.a)*rr*b.d*.72-2,4,4);});
    U.text(ctx,model.locked?'VERROUILLÉ':'RECHERCHE',rcx,y+panelH-21,{...type,size:13});
    // A slim yoke outline under the instruments, reminiscent of the classic wedge dashboards.
    const bottom=y+panelH+Math.min(31,h*.08);
    ctx.strokeStyle='#66513c';ctx.lineWidth=2;ctx.beginPath();
    ctx.moveTo(w*.18,bottom);ctx.lineTo(w*.33,bottom+22);ctx.lineTo(w*.67,bottom+22);ctx.lineTo(w*.82,bottom);
    ctx.stroke();
  }

  function draw(ctx, model) {
    const L = model.layout;
    const y0 = L.windBottom;
    const h = L.h - y0;
    const w = L.w;
    const boot = model.boot == null ? 1 : model.boot;
    const t = model.time || 0;

    const shell = ctx.createLinearGradient(0, y0, 0, L.h);
    shell.addColorStop(0, '#6d533b');
    shell.addColorStop(0.04, '#1c1814');
    shell.addColorStop(0.23, '#171d25');
    shell.addColorStop(0.5, '#10141b');
    shell.addColorStop(1, '#05060a');
    ctx.fillStyle = shell;
    ctx.fillRect(0, y0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, y0 + 30 + i * (h / 8));
      ctx.lineTo(w, y0 + 28 + i * (h / 8));
      ctx.stroke();
    }
    screw(ctx, 18, y0 + 18);
    screw(ctx, w - 18, y0 + 18);
    screw(ctx, 18, L.h - 16);
    screw(ctx, w - 18, L.h - 16);

    const lip = ctx.createLinearGradient(0, y0, 0, y0 + 18);
    lip.addColorStop(0, 'rgba(255,190,90,0.28)');
    lip.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = lip;
    ctx.fillRect(0, y0, w, 18);

    const labels = ['SYS', 'SCAN', 'ARM', 'LOCK', 'PWR', 'ECM', 'LSR', 'OIL', 'TEMP', 'AUTO'];
    const gap = (w - 56) / labels.length;
    const sweep = (t * 0.35) % 1;
    for (let i = 0; i < labels.length; i++) {
      const on = boot > i / labels.length && (model.lamps[labels[i]] || Math.abs(i / labels.length - sweep) < 0.08);
      const lockOn = labels[i] === 'LOCK' && model.locked;
      ctx.fillStyle = on ? (lockOn ? '#ff2a2a' : '#ff9a1f') : '#24180e';
      U.roundRect(ctx, 28 + i * gap, y0 + 22, gap - 12, 9, 2);
      ctx.fill();
      U.text(ctx, labels[i], 28 + i * gap, y0 + 44, { size: 8, mono: true, color: on ? '#ffd27a' : '#5a4630' });
    }
    U.text(ctx, 'KARR  ·  KADIJA K4000  ·  GUY CHAPELIER', w / 2, L.h - 12, { size: 10, mono: true, align: 'center', color: '#8a6840' });

    if (boot < 0.15) return;

    const rowY = y0 + 54;
    if(w<L.h){
      portrait(ctx,model,rowY,h-65,w,t);
      return;
    }
    const rowH = h - 74;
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
        const by = rowY + 26 + i * ((rowH - 36) / 5);
        const bw = colW - 36;
        const lit = btn[1];
        const face = ctx.createLinearGradient(26, by, 26, by + 22);
        face.addColorStop(0, lit ? '#ffb15a' : '#3a2a1c');
        face.addColorStop(1, lit ? '#c24100' : '#1a100a');
        U.roundRect(ctx, 26, by, bw, 22, 5);
        ctx.fillStyle = face;
        ctx.fill();
        ctx.strokeStyle = lit ? '#ffe1a0' : '#4a3420';
        ctx.stroke();
        U.text(ctx, btn[0], 26 + bw / 2, by + 11, { size: 11, mono: true, align: 'center', color: lit ? '#1a0c00' : '#c89860' });
      });
    }

    if (boot > 0.35) {
      const x = 14 + colW;
      const pw = colW * 1.15;
      panel(ctx, x, rowY, pw, rowH, 'ÉCRAN TACTIQUE');
      screen(ctx, x + 8, rowY + 22, pw - 16, rowH - 32);
      const scanY = rowY + 22 + ((t * 28) % (rowH - 32));
      ctx.fillStyle = 'rgba(80,255,160,0.08)';
      ctx.fillRect(x + 8, scanY, pw - 16, 3);
      U.text(ctx, model.modeName || 'KARR', x + 16, rowY + 38, { size: 13, mono: true, color: '#7dffb0' });
      U.text(ctx, 'MANCHE ' + String(model.round || 1).padStart(2, '0'), x + 16, rowY + 56, { size: 12, mono: true, color: '#d6ffe4' });
      U.text(ctx, 'SCORE ' + String(model.score || 0).padStart(6, '0'), x + 16, rowY + 74, { size: 12, mono: true, color: '#d6ffe4' });
      const quota = model.mode === 'D' ? 'VIES ' + (model.lives || 0) : 'QUOTA ' + (model.pass || 6);
      U.text(ctx, quota, x + 16, rowY + 92, { size: 12, mono: true, color: '#ffe14a' });
      const slots = model.slots || [];
      for (let i = 0; i < 10; i++) {
        const sx = x + 16 + (i % 5) * 22;
        const sy = rowY + 108 + Math.floor(i / 5) * 16;
        ctx.fillStyle = slots[i] === 'hit' ? '#39ff88' : slots[i] === 'miss' ? '#ff3b3b' : '#0c2818';
        ctx.fillRect(sx, sy, 16, 9);
        ctx.strokeStyle = '#1f6a38';
        ctx.strokeRect(sx, sy, 16, 9);
      }
      const caption = model.voiceText ? model.voiceText.slice(0, 32) : 'EN ATTENTE';
      U.text(ctx, caption, x + 14, rowY + rowH - 16, { size: 9, mono: true, color: '#b8ff9a' });
    }

    if (boot > 0.5) {
      const cx = w * 0.455;
      const cy = rowY + rowH * 0.58;
      const radius = Math.min(colW * 0.61, rowH * 0.42,w*.086);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(model.wheel || 0);
      const rim = ctx.createLinearGradient(-radius, 0, radius, 0);
      rim.addColorStop(0, '#2a2e38');
      rim.addColorStop(0.5, '#8a909c');
      rim.addColorStop(1, '#1c2028');
      ctx.strokeStyle = rim;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0.5, Math.PI * 2 - 0.5);
      ctx.stroke();
      ctx.strokeStyle = model.speaking ? '#ff9a1f' : '#4a4034';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius - 12, t % (Math.PI * 2), (t % (Math.PI * 2)) + (model.speaking ? 2.2 : 0.8));
      ctx.stroke();
      ctx.strokeStyle = '#12141a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -radius + 16);
      ctx.lineTo(0, -20);
      ctx.moveTo(-radius * 0.62, radius * 0.42);
      ctx.lineTo(-14, 12);
      ctx.moveTo(radius * 0.62, radius * 0.42);
      ctx.lineTo(14, 12);
      ctx.stroke();
      const hub = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      hub.addColorStop(0, model.speaking ? '#ffb000' : '#3a2a16');
      hub.addColorStop(1, '#07080c');
      ctx.fillStyle = hub;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      U.text(ctx, 'K', 0, 1, { size: 18, align: 'center', color: '#ffe7c2', weight: 800 });
      ctx.restore();
      U.text(ctx, 'VOLANT KARR', cx, rowY + 16, { size: 10, mono: true, align: 'center', color: '#c8a060' });
    }

    if (boot > 0.62) {
      const x = w * 0.522;
      const pw = w * 0.148;
      panel(ctx, x, rowY, pw, rowH, 'MODULE VOCAL');
      screen(ctx, x + 8, rowY + 24, pw - 16, rowH - 64);
      const mid = rowY + 24 + (rowH - 64) / 2;
      const innerW = pw - 28;
      ctx.beginPath();
      ctx.strokeStyle = model.speaking ? '#ffe14a' : '#1f6a38';
      ctx.lineWidth = 2;
      for (let i = 0; i < 42; i++) {
        const px = x + 14 + (i / 41) * innerW;
        const wave = model.speaking
          ? Math.sin(t * 16 + i * 0.55) * (8 + model.voiceEnergy * 26)
          : Math.sin(t * 2 + i * 0.3) * 2;
        const py = mid + wave;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      U.text(ctx, 'GUY CHAPELIER', x + pw / 2, rowY + rowH - 28, { size: 11, mono: true, align: 'center', color: '#ffe14a' });
      U.text(ctx, model.speaking ? 'EN PAROLE' : 'VEILLE', x + pw / 2, rowY + rowH - 12, { size: 9, mono: true, align: 'center', color: '#c89048' });
    }

    if (boot > 0.75) {
      const x = w * 0.677;
      const pw = w * 0.151;
      panel(ctx, x, rowY, pw, rowH, 'RADAR');
      const rcx = x + pw * 0.5;
      const rcy = rowY + rowH * 0.48;
      const rr = Math.min(pw * 0.36, rowH * 0.32);
      ctx.fillStyle = 'rgba(4,24,14,0.85)';
      ctx.beginPath();
      ctx.arc(rcx, rcy, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#39ff88';
      ctx.globalAlpha = 0.45;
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
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(rcx, rcy);
      ctx.rotate(t * 1.7);
      const sweepGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
      sweepGrad.addColorStop(0, 'rgba(57,255,136,0.35)');
      sweepGrad.addColorStop(1, 'rgba(57,255,136,0)');
      ctx.fillStyle = sweepGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, rr, -0.55, 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      (model.blips || []).forEach(function (blip) {
        const dist = rr * blip.d;
        ctx.fillStyle = blip.kind === 'kitt' ? '#ff3b3b' : '#ffe14a';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(rcx + Math.cos(blip.a) * dist, rcy + Math.sin(blip.a) * dist * 0.72, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      });
      U.text(ctx, model.locked ? 'VERROUILLÉ' : 'RECHERCHE', x + pw / 2, rowY + rowH - 14, { size: 10, mono: true, align: 'center', color: model.locked ? '#ff5a3a' : '#39ff88' });
    }

    if (boot > 0.88) {
      const x = w * 0.835;
      const pw = w * .151;
      panel(ctx, x, rowY, pw, rowH, 'CONDUITE');
      const ammo = model.ammo == null ? 3 : model.ammo;
      for (let i = 0; i < 3; i++) {
        const ax = x + 16 + i * ((pw - 20) / 3);
        const loaded = i < ammo;
        U.roundRect(ctx, ax, rowY + 28, (pw - 36) / 3, 28, 4);
        ctx.fillStyle = loaded ? '#ff7a18' : '#1a100c';
        ctx.fill();
        ctx.strokeStyle = loaded ? '#ffe1a0' : '#3a2418';
        ctx.stroke();
      }
      U.text(ctx, 'TIRS ' + ammo, x + pw / 2, rowY + 74, { size: 12, mono: true, align: 'center', color: ammo === 0 ? '#ff5a3a' : '#ffe14a' });
      const bars = [
        ['PWR', 0.72 + Math.sin(t * 2) * 0.05],
        ['ECM', model.shield ? 0.9 : 0.22],
        ['LSR', model.heat || 0.15],
        ['TMP', 0.4 + Math.sin(t) * 0.04]
      ];
      bars.forEach(function (bar, i) {
        const by = rowY + 92 + i * 16;
        U.text(ctx, bar[0], x + 10, by, { size: 9, mono: true, color: '#c89048' });
        ctx.fillStyle = '#140e0a';
        ctx.fillRect(x + 38, by - 6, pw - 52, 8);
        const amount = Math.max(0, Math.min(1, bar[1]));
        ctx.fillStyle = bar[0] === 'LSR' && amount > 0.6 ? '#ff4a1a' : '#ff9a1f';
        ctx.fillRect(x + 38, by - 6, (pw - 52) * amount, 8);
      });
      const lights = ['#ff2a2a', '#ff9a1f', '#39ff88', '#ffe14a'];
      for (let i = 0; i < 4; i++) {
        const on = i === 0 ? model.mood === 'miss' : i === 2 ? model.mood === 'hit' : ((Math.floor(t * 3) + i) % 4 === 0);
        lamp(ctx, x + 22 + i * 18, rowY + rowH - 16, lights[i], on);
      }
    }

    if (model.mood === 'fire') {
      ctx.fillStyle = 'rgba(255,120,20,0.12)';
      ctx.fillRect(0, y0, w, h);
    } else if (model.mood === 'miss') {
      ctx.fillStyle = 'rgba(255,30,20,0.07)';
      ctx.fillRect(0, y0, w, h);
    }
  }

  K.cockpit = { draw: draw };
})(window.KADIJA = window.KADIJA || {});
