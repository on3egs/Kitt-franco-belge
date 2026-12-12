(function (K) {
  'use strict';
  const U = K.util;

  function build(envId, seed, width) {
    const rnd = U.mulberry32(seed || 1);
    const w = width || 1280;
    const trees = [];
    const count = envId === 'forest' ? 10 : envId === 'desert' ? 4 : envId === 'flag' ? 3 : 7;
    for (let i = 0; i < count; i++) {
      trees.push({
        x: 40 + rnd() * (w - 80),
        s: 0.75 + rnd() * 0.7,
        kind: envId === 'desert' ? 'cactus' : envId === 'flag' ? 'pole' : 'oak'
      });
    }
    trees.sort(function (a, b) { return a.s - b.s; });
    const bushes = [];
    const bushCount = envId === 'desert' ? 4 : 8;
    for (let i = 0; i < bushCount; i++) {
      bushes.push({
        x: 60 + rnd() * (w - 120),
        s: 0.7 + rnd() * 0.8,
        front: i % 2 === 0
      });
    }
    const clouds = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({ x: rnd() * w, y: 30 + rnd() * 70, s: 0.6 + rnd() * 1.1, spd: 8 + rnd() * 16 });
    }
    const blades = [];
    for (let i = 0; i < 170; i++) {
      blades.push({ x: rnd() * w, h: 16 + rnd() * 28, lean: rnd() * 6 - 3 });
    }
    return { trees: trees, bushes: bushes, clouds: clouds, blades: blades, birds: [], dust: [] };
  }

  function occluders(scene, ground) {
    const list = [];
    scene.bushes.forEach(function (bush) {
      list.push({ x: bush.x, y: ground, w: 34 * bush.s, h: 28 });
    });
    return list;
  }

  function disturb(scene, x, y) {
    for (let i = 0; i < 3; i++) {
      scene.birds.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y - 10,
        vx: (Math.random() - 0.5) * 80,
        vy: -70 - Math.random() * 50,
        life: 1.6 + Math.random()
      });
    }
    if (scene.birds.length > 24) scene.birds.splice(0, scene.birds.length - 24);
    for (let i = 0; i < 4; i++) {
      scene.dust.push({ x: x, y: y, vx: (Math.random() - 0.5) * 40, life: 0.4 });
    }
    if (scene.dust.length > 40) scene.dust.splice(0, scene.dust.length - 40);
  }

  function update(scene, dt, width) {
    scene.clouds.forEach(function (cloud) {
      cloud.x += cloud.spd * dt;
      if (cloud.x > width + 160) cloud.x = -180;
    });
    for (let i = scene.birds.length - 1; i >= 0; i--) {
      const bird = scene.birds[i];
      bird.x += bird.vx * dt;
      bird.y += bird.vy * dt;
      bird.vy -= 18 * dt;
      bird.life -= dt;
      if (bird.life <= 0) scene.birds.splice(i, 1);
    }
    for (let i = scene.dust.length - 1; i >= 0; i--) {
      const speck = scene.dust[i];
      speck.x += speck.vx * dt;
      speck.life -= dt;
      if (speck.life <= 0) scene.dust.splice(i, 1);
    }
  }

  function drawSky(ctx, env, scene, L, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, L.windBottom);
    sky.addColorStop(0, env.skyTop);
    sky.addColorStop(0.55, env.skyMid);
    sky.addColorStop(1, env.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, L.w, L.windBottom);
    if (env.name === 'NUIT') {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) {
        const sx = (i * 97) % L.w;
        const sy = (i * 53) % (L.horizon - 10);
        ctx.globalAlpha = 0.4 + (i % 5) * 0.1;
        ctx.fillRect(sx, sy, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = env.sun;
      ctx.beginPath();
      ctx.arc(L.w * 0.78, 78, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = env.sun;
      ctx.beginPath();
      ctx.arc(L.w * 0.82, 74, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    scene.clouds.forEach(function (cloud) {
      ctx.fillStyle = env.cloud;
      ctx.beginPath();
      ctx.ellipse(cloud.x, cloud.y, 46 * cloud.s, 16 * cloud.s, 0, 0, Math.PI * 2);
      ctx.ellipse(cloud.x + 28 * cloud.s, cloud.y + 4, 30 * cloud.s, 12 * cloud.s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = env.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, L.horizon);
    for (let x = 0; x <= L.w; x += 40) {
      const y = L.horizon - 36 - Math.sin(x * 0.01 + 1) * 18 - Math.sin(x * 0.02) * 8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(L.w, L.windBottom);
    ctx.lineTo(0, L.windBottom);
    ctx.fill();
    ctx.fillStyle = env.hill;
    ctx.beginPath();
    ctx.moveTo(0, L.horizon + 8);
    for (let x = 0; x <= L.w; x += 30) {
      ctx.lineTo(x, L.horizon + 4 + Math.sin(x * 0.018 + time * 0.2) * 6);
    }
    ctx.lineTo(L.w, L.windBottom);
    ctx.lineTo(0, L.windBottom);
    ctx.fill();
  }

  function drawTree(ctx, tree, ground, env) {
    const s = tree.s;
    if (tree.kind === 'cactus') {
      ctx.fillStyle = env.tree;
      ctx.fillRect(tree.x - 6 * s, ground - 70 * s, 12 * s, 70 * s);
      ctx.fillRect(tree.x - 22 * s, ground - 48 * s, 16 * s, 8 * s);
      ctx.fillRect(tree.x + 6 * s, ground - 40 * s, 16 * s, 8 * s);
      ctx.fillRect(tree.x - 22 * s, ground - 64 * s, 8 * s, 20 * s);
      ctx.fillRect(tree.x + 14 * s, ground - 58 * s, 8 * s, 22 * s);
      return;
    }
    if (tree.kind === 'pole') {
      ctx.fillStyle = '#8d9398';
      ctx.fillRect(tree.x, ground - 90 * s, 4, 90 * s);
      ctx.fillStyle = '#c8ced4';
      ctx.fillRect(tree.x - 16 * s, ground - 96 * s, 36 * s, 10 * s);
      return;
    }
    ctx.fillStyle = env.trunk;
    ctx.fillRect(tree.x - 6 * s, ground - 46 * s, 12 * s, 48 * s);
    ctx.fillStyle = '#08140c';
    ctx.beginPath();
    ctx.arc(tree.x, ground - 78 * s, 34 * s, 0, Math.PI * 2);
    ctx.arc(tree.x - 24 * s, ground - 56 * s, 24 * s, 0, Math.PI * 2);
    ctx.arc(tree.x + 22 * s, ground - 52 * s, 22 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = env.tree;
    ctx.beginPath();
    ctx.arc(tree.x, ground - 82 * s, 30 * s, 0, Math.PI * 2);
    ctx.arc(tree.x - 22 * s, ground - 60 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(tree.x + 20 * s, ground - 56 * s, 18 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(180,255,140,0.18)';
    ctx.beginPath();
    ctx.arc(tree.x - 8 * s, ground - 92 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBush(ctx, bush, ground, env) {
    ctx.fillStyle = env.grassDark;
    ctx.beginPath();
    ctx.ellipse(bush.x, ground - 10, 28 * bush.s, 14 * bush.s, 0, 0, Math.PI * 2);
    ctx.ellipse(bush.x - 12 * bush.s, ground - 16, 16 * bush.s, 12 * bush.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawGrass(ctx, scene, env, L, time, focusX, quality) {
    const step = quality === 'low' ? 2 : 1;
    ctx.strokeStyle = env.grass;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < scene.blades.length; i += step) {
      const blade = scene.blades[i];
      const near = focusX == null ? 0 : Math.max(0, 1 - Math.abs(blade.x - focusX) / 90);
      const wave = Math.sin(time * 2.4 + blade.x * 0.035) * (5 + near * 8);
      const base = L.ground + 8;
      ctx.moveTo(blade.x, base + 10);
      ctx.quadraticCurveTo(blade.x + wave * 0.4, base - blade.h * 0.45, blade.x + blade.lean + wave, base - blade.h);
    }
    ctx.stroke();
  }

  function drawRoad(ctx, env, L) {
    if (env.name !== 'ROUTE') return;
    ctx.fillStyle = '#3a3e44';
    ctx.fillRect(0, L.ground - 21, L.w, 32);
    ctx.fillStyle='#24282b';ctx.fillRect(0,L.ground+10,L.w,3);
    ctx.fillStyle='#c1a977';ctx.fillRect(0,L.ground-20,L.w,1);ctx.fillRect(0,L.ground+8,L.w,1);
    ctx.strokeStyle = env.accent;
    ctx.lineWidth = 3;
    ctx.setLineDash([18, 16]);
    ctx.beginPath();
    ctx.moveTo(0, L.ground - 4);
    ctx.lineTo(L.w, L.ground - 4);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawFlagBase(ctx, env, L) {
    if (env.name !== 'BASE F.L.A.G.') return;
    ctx.fillStyle = '#2a3038';
    ctx.fillRect(L.w * 0.62, L.horizon - 10, L.w * 0.28, L.ground - L.horizon + 10);
    ctx.fillStyle = '#1a1e24';
    ctx.fillRect(L.w * 0.7, L.horizon + 20, 70, 46);
    ctx.fillStyle = '#ff9a1f';
    U.text(ctx, 'F.L.A.G.', L.w * 0.66, L.horizon + 8, { size: 16, mono: true, color: '#ffb000' });
    ctx.strokeStyle = '#9aa3aa';
    ctx.lineWidth = 2;
    for (let x = 40; x < L.w * 0.45; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, L.ground - 36);
      ctx.lineTo(x, L.ground - 4);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(30, L.ground - 36);
    ctx.lineTo(L.w * 0.45, L.ground - 36);
    ctx.stroke();
  }

  function drawDepth(ctx, frame, env) {
    const L=frame.layout, w=L.w, h=L.horizon, g=L.ground, t=frame.time;
    const night=frame.env==='night', desert=frame.env==='desert', forest=frame.env==='forest';
    ctx.save();
    // Atmospheric silhouette, below the sky and above the existing landscape. No hitboxes changed.
    ctx.fillStyle=night?'#24334b':desert?'#885744':forest?'#30484b':'#60726a';
    ctx.beginPath();ctx.moveTo(0,h+8);
    for(let i=0;i<=24;i++){
      const x=w*i/24, peak=(.5+.5*Math.sin(i*.65))*20+(i%3)*9;
      ctx.lineTo(x,h-peak);
    }
    ctx.lineTo(w,h+20);ctx.lineTo(0,h+20);ctx.fill();
    const mist=ctx.createLinearGradient(0,h-34,0,h+47);
    mist.addColorStop(0,'#0000');mist.addColorStop(.58,night?'#819bc72b':desert?'#ffd89c55':'#f4e3b03c');mist.addColorStop(1,'#0000');
    ctx.fillStyle=mist;ctx.fillRect(0,h-34,w,81);
    ctx.globalAlpha=.17;ctx.strokeStyle=night?'#bdd3f2':desert?'#ffd496':'#ddce92';
    ctx.beginPath();
    for(let i=0;i<34;i++){
      const d=(i*17%35)/35, x=(i*73%101)/101*w, y=h+20+d*(g-h-10);
      ctx.moveTo(x,y);ctx.lineTo(Math.min(w,x+6+d*26),y);
    }
    ctx.stroke();ctx.globalAlpha=1;
    if(night||frame.env==='road'){
      ctx.fillStyle=night?'#121b2c':'#515d60';
      for(let i=0;i<9;i++){
        const x=w*(.07+i*.11), y=h+22+(i%3)*7;
        ctx.fillRect(x,y-20,2,20);ctx.fillRect(x-1,y-20,8,2);
        ctx.fillStyle=night?'#ffcd76':'#fff0aa';ctx.fillRect(x+5,y-20,3,2);
        ctx.fillStyle=night?'#121b2c':'#515d60';
      }
    }
    if(frame.quality!=='low'&&!K.storage.settings.reducedFlash&&(forest||desert)){
      ctx.globalAlpha=.22;ctx.fillStyle=forest?'#e7e594':'#ffd699';
      for(let i=0;i<12;i++){
        const x=((i*127+t*(4+i%3))%w+w)%w, y=h-30+(i*29%84);
        ctx.fillRect(x,y,forest?2:9,1);
      }
    }
    ctx.restore();
  }

  function drawBack(ctx, frame) {
    const env = K.config.envs[frame.env];
    const L = frame.layout;
    const scene = frame.scene;
    drawSky(ctx, env, scene, L, frame.time);
    const field = ctx.createLinearGradient(0, L.horizon, 0, L.windBottom);
    field.addColorStop(0, env.hill);
    field.addColorStop(0.35, env.grassDark);
    field.addColorStop(1, env.grass);
    ctx.fillStyle = field;
    ctx.fillRect(0, L.horizon + 8, L.w, L.windBottom - L.horizon);
    ctx.fillStyle = env.soil;
    ctx.fillRect(0, L.ground - 4, L.w, L.windBottom - L.ground + 8);
    drawDepth(ctx,frame,env);
    scene.trees.forEach(function (tree) { drawTree(ctx, tree, L.ground, env); });
    drawFlagBase(ctx, env, L);
    drawRoad(ctx, env, L);
    scene.bushes.forEach(function (bush) {
      if (!bush.front) drawBush(ctx, bush, L.ground, env);
    });
    drawGrass(ctx, scene, env, L, frame.time, frame.focusX, frame.quality);
  }

  function drawFront(ctx, frame) {
    const env = K.config.envs[frame.env];
    const L = frame.layout;
    const scene = frame.scene;
    scene.bushes.forEach(function (bush) {
      if (bush.front) drawBush(ctx, bush, L.ground, env);
    });
    ctx.strokeStyle = env.grassFront;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const step = frame.quality === 'low' ? 3 : 1;
    for (let i = 0; i < scene.blades.length; i += step) {
      const blade = scene.blades[i];
      if (i % 2 === 0) continue;
      const wave = Math.sin(frame.time * 2.6 + blade.x * 0.05) * 7;
      const base = L.windBottom - 8;
      ctx.moveTo(blade.x, base);
      ctx.quadraticCurveTo(blade.x + wave, base - 20, blade.x + wave * 1.3, base - 34 - (blade.h % 12));
    }
    ctx.stroke();
    scene.dust.forEach(function (speck) {
      ctx.globalAlpha = Math.max(0, speck.life * 2);
      ctx.fillStyle = env.soil;
      ctx.fillRect(speck.x, speck.y, 3, 2);
    });
    ctx.globalAlpha = 1;
    scene.birds.forEach(function (item) { K.sprites.bird(ctx, item); });

    ctx.save();
    ctx.beginPath();
    U.roundRect(ctx, 10, 10, L.w - 20, L.windBottom - 16, 18);
    ctx.clip();
    const gloss = ctx.createLinearGradient(0, 0, L.w, L.windBottom);
    gloss.addColorStop(0, 'rgba(255,255,255,0.14)');
    gloss.addColorStop(0.25, 'rgba(255,255,255,0)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    if (frame.quality !== 'low') ctx.fillRect(0, 0, L.w, L.windBottom);
    const sweep = (frame.time * 0.35) % 1;
    ctx.fillStyle = 'rgba(255,154,31,0.16)';
    ctx.fillRect(sweep * L.w - 30, 18, 18, 6);
    ctx.restore();

    if (frame.nvg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgba(80, 160, 70, 0.55)';
      ctx.fillRect(0, 0, L.w, L.windBottom);
      ctx.globalCompositeOperation = 'source-over';
      const vignette = ctx.createRadialGradient(L.w / 2, L.windBottom * 0.45, L.w * 0.15, L.w / 2, L.windBottom * 0.45, L.w * 0.62);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, L.w, L.windBottom);
      ctx.restore();
    }

    ctx.fillStyle = '#07080c';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(46, 0);
    ctx.lineTo(22, L.windBottom);
    ctx.lineTo(0, L.windBottom);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(L.w, 0);
    ctx.lineTo(L.w - 46, 0);
    ctx.lineTo(L.w - 22, L.windBottom);
    ctx.lineTo(L.w, L.windBottom);
    ctx.fill();
    ctx.fillRect(0, 0, L.w, 16);
    ctx.strokeStyle='#837052';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(46,4);ctx.lineTo(22,L.windBottom-12);
    ctx.moveTo(L.w-46,4);ctx.lineTo(L.w-22,L.windBottom-12);ctx.stroke();
    ctx.fillStyle = '#12141c';
    ctx.fillRect(0, L.windBottom - 18, L.w, 18);
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.moveTo(0, L.windBottom);
    ctx.quadraticCurveTo(L.w * 0.5, L.windBottom - 28, L.w, L.windBottom);
    ctx.lineTo(L.w, L.windBottom + 2);
    ctx.lineTo(0, L.windBottom + 2);
    ctx.fill();
  }

  K.world = { build: build, occluders: occluders, disturb: disturb, update: update, drawBack: drawBack, drawFront: drawFront };
})(window.KADIJA = window.KADIJA || {});
