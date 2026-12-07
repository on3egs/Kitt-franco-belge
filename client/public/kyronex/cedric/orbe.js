(function() {
  if(document.body.dataset.stage==='kyronext+')return;
  const canvas = document.getElementById('orb');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const voiceboxAnalyser = null;

  // Pré-allouer le buffer fréquences (évite GC chaque frame)
  const freqBuf = new Uint8Array(64);

  // Résolution : suivre le viewport
  function resize() {
    canvas.width  = Math.max(1, canvas.clientWidth);
    canvas.height = Math.max(1, canvas.clientHeight);
  }
  resize();
  window.addEventListener('resize', () => { resize(); if (reduce.matches && !_orbRafId) draw(); });

  // ── Distribution de Fibonacci sur la sphère ──
  const N = window.innerWidth <= 600 ? 80 : 130;
  const pts = [];
  const golden = Math.PI * (1 + Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const theta = Math.acos(1 - 2 * (i + 0.5) / N);
    const phi   = golden * i;
    pts.push([
      Math.sin(theta) * Math.cos(phi),
      Math.sin(theta) * Math.sin(phi),
      Math.cos(theta)
    ]);
  }

  let ax = 0, ay = 0, t = 0;
  const proj = new Array(N); // réutilisé chaque frame

  let _orbRafId = null;
  function draw() {
    _orbRafId = (!document.hidden && !reduce.matches) ? requestAnimationFrame(draw) : null;

    const W = canvas.width, H = canvas.height;
    const cx = W * 0.5, cy = H * 0.5;
    const speaking = document.body.classList.contains('kitt-working');

    // ── Énergie audio ──
    let energy = speaking ? 0.13 : 0;
    let hasAudio = false;
    if (voiceboxAnalyser && speaking) {
      voiceboxAnalyser.getByteFrequencyData(freqBuf);
      let sum = 0;
      for (let i = 0; i < freqBuf.length; i++) sum += freqBuf[i];
      energy = sum / (freqBuf.length * 255);
      hasAudio = true;
    }

    t += 0.016;

    // ── Traîne sur canvas transparent (destination-out) ──
    // Efface progressivement le canvas sans fond opaque
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = speaking ? 0.18 : 0.10;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // ── Vitesse de rotation ──
    const speed = speaking ? 1 + energy * 3.5 : 0.55;
    ay += 0.006 * speed;
    ax += 0.0022 * speed;
    const cay = Math.cos(ay), say = Math.sin(ay);
    const cax = Math.cos(ax), sax = Math.sin(ax);

    // ── Rayon + pulsation ──
    const baseR    = Math.min(W, H) * 0.21;
    const idlePulse  = 1 + 0.045 * Math.sin(t * 1.1);
    const speakPulse = 1 + energy * 0.48;
    const R = baseR * (speaking ? speakPulse : idlePulse);

    // ── Projeter les N points ──
    for (let i = 0; i < N; i++) {
      let [px, py, pz] = pts[i];

      if (hasAudio) {
        // Distorsion par fréquence audio
        const fi = Math.floor((i / N) * freqBuf.length * 0.7);
        const fv = freqBuf[fi] / 255;
        const d  = 1 + fv * 0.40;
        px *= d; py *= d; pz *= d;
      } else {
        // Déformation organique idle
        const n = 1 + 0.028 * Math.sin(t * 0.75 + i * 0.9);
        px *= n; py *= n; pz *= n;
      }

      // Rotation Y
      const x1 = px * cay + pz * say;
      const z1 = -px * say + pz * cay;
      // Rotation X
      const y2 = py * cax - z1 * sax;
      const z2 = py * sax + z1 * cax;

      // Projection perspective simple
      const fov  = 2.8;
      const s    = fov / (fov + z2);
      const sx   = cx + x1 * R * s;
      const sy   = cy + y2 * R * s;
      const depth = (z2 + 1.5) / 3.0; // 0..1

      proj[i] = { sx, sy, depth, z: z2, i };
    }

    // ── Trier back-to-front ──
    proj.sort((a, b) => a.z - b.z);

    // ── Halo central ──
    const haloR = R * 0.75;
    const haloA = speaking
      ? 0.18 + energy * 0.22
      : 0.10 + 0.04 * Math.sin(t * 0.85);
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    grd.addColorStop(0,    `rgba(255,80,0,${haloA})`);
    grd.addColorStop(0.4,  `rgba(220,20,0,${(haloA * 0.5).toFixed(3)})`);
    grd.addColorStop(0.75, `rgba(160,0,0,${(haloA * 0.15).toFixed(3)})`);
    grd.addColorStop(1,    'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // ── Lignes de connexion (mode speaking uniquement) ──
    if (speaking && energy > 0.07) {
      ctx.shadowBlur = 0;
      const maxD  = 42 + energy * 38;
      const maxD2 = maxD * maxD;
      const front = [];
      for (let i = 0; i < N; i++) {
        if (proj[i].depth > 0.38) front.push(proj[i]);
      }
      const lim = Math.min(front.length, 50);
      for (let i = 0; i < lim; i++) {
        for (let j = i + 1; j < lim; j++) {
          const dx = front[i].sx - front[j].sx;
          const dy = front[i].sy - front[j].sy;
          const d2 = dx * dx + dy * dy;
          if (d2 < maxD2) {
            const la = (1 - Math.sqrt(d2) / maxD) * energy * 0.55;
            ctx.strokeStyle = `rgba(255,75,0,${la.toFixed(3)})`;
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(front[i].sx, front[i].sy);
            ctx.lineTo(front[j].sx, front[j].sy);
            ctx.stroke();
          }
        }
      }
    }

    // ── Points de la sphère ──
    ctx.shadowColor = '#ff3300';
    ctx.shadowBlur  = speaking ? 16 + energy * 14 : 5;
    for (let k = 0; k < N; k++) {
      const p = proj[k];
      if (p.depth < 0.05) continue;
      const dotR  = speaking ? 2.5 + p.depth * 5.0 : 1.8 + p.depth * 3.0;
      const alpha = speaking
        ? 0.55 + p.depth * 0.45
        : 0.35 + p.depth * 0.45;
      const em = window._kittOrbEmotion || { r: 255, g: 0, b: 0 };
      const rr = Math.min(255, em.r + Math.floor(p.depth * 55));
      const gg = speaking ? Math.min(255, em.g + Math.floor(energy * 90)) : em.g;
      ctx.fillStyle = `rgba(${rr},${gg},${em.b},${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  _orbRafId = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && _orbRafId) {cancelAnimationFrame(_orbRafId);_orbRafId=null;} else if (!document.hidden && !_orbRafId) _orbRafId=requestAnimationFrame(draw);
  });
})();


(() => {
  'use strict';
  const canvas=document.querySelector('#orb'), ctx=canvas?.getContext('2d');
  if(!ctx||document.body.dataset.stage!=='kyronext+')return;
  const reply=document.querySelector('#rom-reply-audio'), intro=document.querySelector('#rom-voice-audio');
  const label=document.querySelector('#orb-status'), motion=matchMedia('(prefers-reduced-motion: reduce)');
  const clips=new Map(), playing=new Set(), sampleLoads=new Set(), win=.024, TAU=2*Math.PI;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const tag=(d,o)=>String.fromCharCode(d.getUint8(o),d.getUint8(o+1),d.getUint8(o+2),d.getUint8(o+3));

  // Measure the WAV we already have. Never route or alter audio, and never read the microphone.
  const pendingEnvelopes=new Map();
  let envelopeTask=false;
  const idleTask=fn=>typeof requestIdleCallback==='function'
    ?requestIdleCallback(fn,{timeout:90}):setTimeout(fn,16);
  function prepare(source,bytes){
    if(!source||!bytes||bytes.byteLength<44||bytes.byteLength>3000000||
       document.hidden||motion.matches)return false;
    pendingEnvelopes.set(source,bytes);
    while(pendingEnvelopes.size>4)pendingEnvelopes.delete(pendingEnvelopes.keys().next().value);
    if(!envelopeTask){
      envelopeTask=true;idleTask(scanPending);
    }
    return true;
  }
  function scanPending(){
    envelopeTask=false;
    if(document.hidden||motion.matches){pendingEnvelopes.clear();return;}
    const next=pendingEnvelopes.entries().next().value;
    if(!next)return;
    pendingEnvelopes.delete(next[0]);
    try{scanEnvelope(...next);}catch{}
    if(pendingEnvelopes.size){envelopeTask=true;idleTask(scanPending);}
  }
  function scanEnvelope(source,bytes){
    const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    if(!source||d.byteLength<44||d.byteLength>3000000||tag(d,0)!=='RIFF'||tag(d,8)!=='WAVE')return false;
    let rate=0,channels=0,format=0,bits=0,align=0,start=0,size=0;
    for(let i=12;i+8<=d.byteLength;){
      const kind=tag(d,i), n=d.getUint32(i+4,true), o=i+8;
      if(n>d.byteLength-o)break;
      if(kind==='fmt '&&n>=16){
        format=d.getUint16(o,true);channels=d.getUint16(o+2,true);rate=d.getUint32(o+4,true);
        align=d.getUint16(o+12,true);bits=d.getUint16(o+14,true);
      }
      if(kind==='data'){start=o;size=n;break;}
      i=o+n+(n&1);
    }
    if(!start||!size||channels<1||channels>8||rate<6000||rate>192000||
        !((format===1&&bits===16)||(format===3&&bits===32))||align!==channels*(bits/8))return false;
    const frames=Math.floor(size/align), block=Math.max(1,Math.round(rate*win));
    const values=new Float32Array(Math.ceil(frames/block));
    for(let i=0;i<values.length;i++){
      const end=Math.min(frames,(i+1)*block);let sum=0,count=0;
      for(let f=i*block;f<end;f+=8){
        const o=start+f*align;
        const x=format===1?d.getInt16(o,true)/32768:d.getFloat32(o,true);
        if(Number.isFinite(x)){sum+=x*x;count++;}
      }
      values[i]=count?Math.sqrt(sum/count):0;
    }
    const sorted=values.filter(x=>x>.014).sort();
    const ref=clamp(sorted[Math.floor(sorted.length*.88)]||.06,.045,.36);
    for(let i=0;i<values.length;i++)values[i]=clamp((values[i]-.012)/ref,0,1);
    clips.set(source,{values,period:block/rate});
    if(clips.size>18)clips.delete(clips.keys().next().value);
    return true;
  }
  function loadIntro(player){
    const src=player.currentSrc||player.src;
    if(!src||!src.startsWith(location.origin+'/')||clips.has(src)||sampleLoads.has(src))return;
    sampleLoads.add(src);
    fetch(src,{credentials:'same-origin'}).then(r=>r.ok?r.arrayBuffer():null)
      .then(b=>{if(b)prepare(src,new Uint8Array(b));}).catch(()=>{}).finally(()=>sampleLoads.delete(src));
  }

  let mode='idle', raw=0, energy=0, think=false, frame=0, timer=0, ms=0, t=0, due=0;
  let drawnW=0,drawnH=0,sector=-1, cycle=-1, pulseSince=-Infinity, repeated='', repeatCount=0, repeatAt=0, cooldown=0;
  const GAP=45000, COOLDOWN=12000, PULSE=.95;
  const period=()=>mode==='idle'?(stress()?1000/24:1000/6):1000/24;
  const stress=()=>!motion.matches&&t-pulseSince<PULSE;
  const sectorQueue=[];
  function chooseSector(){
    if(!sectorQueue.length){
      sectorQueue.push(0,1,2,3,4,5,6,7);
      for(let i=sectorQueue.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [sectorQueue[i],sectorQueue[j]]=[sectorQueue[j],sectorQueue[i]];
      }
      if(sectorQueue[0]===sector)[sectorQueue[0],sectorQueue[1]]=[sectorQueue[1],sectorQueue[0]];
    }
    sector=sectorQueue.shift();
  }
  Object.defineProperty(window,'KyronexOrb',{configurable:true,value:{prepare,current:()=>({mode,raw,energy})}});
  function state(){
    const source=[reply,intro].find(p=>p&&playing.has(p)&&!p.paused&&!p.ended&&!p.muted&&p.volume>0);
    const next=source?'speak':think?'think':'idle';
    if(next!==mode||document.body.dataset.orbMode!==next){
      mode=next;document.body.dataset.orbMode=mode;
      if(mode!=='idle')cycle=-1;
      const text={idle:'En veille',think:'KITT réfléchit',speak:'KITT parle'}[mode];
      if(label&&label.textContent!==text)label.textContent=text;
    }
    const clip=source&&clips.get(source.currentSrc||source.src);
    raw=clip?(clip.values[Math.floor(source.currentTime/clip.period)]||0):0;
  }
  function stopFrame(){if(frame)cancelAnimationFrame(frame); if(timer)clearTimeout(timer); frame=timer=0;}
  function repaint(){state();stopFrame();due=0;if(!document.hidden){if(motion.matches)frame=requestAnimationFrame(draw);else wake();}}
  for(const p of [reply,intro].filter(Boolean)){
    p.addEventListener('playing',()=>{playing.add(p);if(p===intro)loadIntro(p);repaint();});
    for(const ev of ['pause','ended','waiting','seeking','emptied','error']){
      p.addEventListener(ev,()=>{playing.delete(p);repaint();});
    }
    p.addEventListener('seeked',()=>{if(!p.paused&&!p.ended&&p.readyState>=3)playing.add(p);repaint();});
    p.addEventListener('volumechange',()=>{const was=mode;state();if(was!==mode)repaint();});
    if(!p.paused&&!p.ended&&p.readyState>=3)playing.add(p);
  }
  document.addEventListener('kyronex:chat-start',()=>{
    const p=Array.from(document.querySelectorAll('#messages p[data-speaker="driver"]')).at(-1);
    const question=(p?.textContent||'').replace(/^Vous\s*:\s*/i,'').normalize('NFKC').toLocaleLowerCase('fr')
      .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim();
    const now=performance.now();
    if(question){
      repeatCount=question===repeated&&now-repeatAt<=GAP?repeatCount+1:1;
      repeated=question;repeatAt=now;
      if(repeatCount>=3&&now>=cooldown){
        if(!document.hidden&&!motion.matches)pulseSince=t;
        cooldown=now+COOLDOWN;repeatCount=0;
      }
    }
    think=true;repaint();
  });
  document.addEventListener('kyronex:chat-idle',()=>{think=false;repaint();});

  // Etape 10 · synapses ambrées / verre rubis. Le décor est rasterisé une
  // fois à la taille du canvas ; chaque image recalcule uniquement l'énergie.
  canvas.dataset.renderer='esprit-de-lumiere';
  const baseLayer=document.createElement('canvas'), base=baseLayer.getContext('2d');
  const hash=i=>((Math.sin(i*129.173+91.713)*43758.5453)%1+1)%1;
  const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')';
  const sectors=Array.from({length:8},(_,k)=>{
    const a=TAU*(k+.3)/8;
    const points=Array.from({length:5},(_,i)=>{
      const r=[1.04,.846,.64,.41,.19][i],d=a+(hash(44+k*11+i)*2-1)*(.13+.04*i);
      return [Math.cos(d)*r,Math.sin(d)*r];
    });
    points.push([0,0]);return points;
  });
  const nebula=Array.from({length:220},(_,i)=>{
    const a=TAU*hash(i+121), rr=Math.sqrt(hash(i+652))*.997;
    return [rr*Math.cos(a),rr*Math.sin(a),hash(i+3),hash(i+72)];
  });
  const palette=['#b35956','#f99789','#b97791','#e3b584'];
  const gauss=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
  function radial(context,x,y,r,stops){
    const g=context.createRadialGradient(x,y,0,x,y,r);
    for(const [at,color] of stops)g.addColorStop(at,color);
    context.fillStyle=g;context.beginPath();context.arc(x,y,r,0,TAU);context.fill();
  }
  function geometry(w,h){return [w/2,h/2,Math.min(w,h)*.438];}
  function path(context,points,x,y,R){
    context.beginPath();
    points.forEach(([px,py],i)=>{if(i)context.lineTo(x+px*R,y+py*R);else context.moveTo(x+px*R,y+py*R);});
  }
  function drawBase(){
    const W=baseLayer.width,H=baseLayer.height,[x,y,R]=geometry(W,H);
    if(!base||R<2)return;
    base.clearRect(0,0,W,H);
    base.lineCap='round';base.lineJoin='round';
    radial(base,x,y,R*1.13,[[0,'#2e101eda'],[.64,'#2d1021b5'],[.84,'#2107189c'],[.96,'#bc386237'],[1,'#290d1e00']]);
    // Coque circulaire à liseré spectral.
    base.save();base.beginPath();base.arc(x,y,R*.997,0,TAU);base.clip();
    radial(base,x-R*.31,y-R*.39,R*1.31,[[0,'#b52e6f4a'],[.42,'#61204a43'],[.79,'#370e3e3b'],[1,'#14071612']]);
    for(let i=0;i<20;i++){
      const bend=(i%2?.54:-.54)+i*.011,h=.075+.022*i;
      base.save();base.translate(x,y);base.rotate(bend);
      base.strokeStyle=rgba(203,93,145,.085+(i%4)*.03);base.lineWidth=Math.max(.56,R*.003);
      base.beginPath();base.ellipse(0,0,R*(.66+i*.015),R*h,0,0,TAU);base.stroke();base.restore();
    }
    for(let k=0;k<8;k++){
      const points=sectors[k];
      path(base,points,x,y,R);base.strokeStyle='#ed6c9854';base.lineWidth=Math.max(.55,R*.0047);base.stroke();
      for(let j=1;j<5;j++){
        const [p,q]=points[j], [r,s]=sectors[(k+1)%8][j],a=(p+r)*.57,b=(q+s)*.57;
        base.beginPath();base.moveTo(x+p*R,y+q*R);base.quadraticCurveTo(x+a*R,y+b*R,x+r*R,y+s*R);
        base.strokeStyle=j%2?'#b482b84c':'#d0a47a46';base.lineWidth=Math.max(.5,R*.0028);base.stroke();
        base.fillStyle='#ff9f91a9';base.beginPath();base.arc(x+p*R,y+q*R,R*(.0075+j*.001),0,TAU);base.fill();
      }
    }
    for(const [px,py,b,d] of nebula){
      base.globalAlpha=.13+b*.61;base.fillStyle=palette[Math.floor(d*4)];
      base.beginPath();base.arc(x+px*R,y+py*R,Math.max(.4,R*(.0029+b*.005)),0,TAU);base.fill();
    }
    base.restore();
    const rim=base.createLinearGradient(x-R,y-R,x+R,y+R);
    rim.addColorStop(0,'#f8bcac9a');rim.addColorStop(.26,'#d0708eb1');rim.addColorStop(.55,'#91184e3c');rim.addColorStop(1,'#fc633fbe');
    base.strokeStyle=rim;base.lineWidth=Math.max(1,R*.005);
    base.beginPath();base.arc(x,y,R*.997,0,TAU);base.stroke();
    base.strokeStyle='#d2508c36';base.lineWidth=Math.max(.6,R*.003);
    base.beginPath();base.arc(x,y,R*.975,.12,TAU-.35);base.stroke();
    for(let i=0;i<72;i++){
      const a=i/72*TAU, from=i%6===0?1.008:1.021,to=i%6===0?1.038:1.028;
      base.strokeStyle=i%6===0?'#e495857c':'#ae718242';
      base.beginPath();base.moveTo(x+Math.cos(a)*R*from,y+Math.sin(a)*R*from);
      base.lineTo(x+Math.cos(a)*R*to,y+Math.sin(a)*R*to);base.stroke();
    }
  }
  function resize(){
    const cssW=Math.max(1,canvas.clientWidth),cssH=Math.max(1,canvas.clientHeight);
    const factor=Math.min(clamp(devicePixelRatio||1,1,1.18),820/Math.max(cssW,cssH));
    const w=Math.max(1,Math.round(cssW*factor)), h=Math.max(1,Math.round(cssH*factor));
    if(drawnW===w&&drawnH===h)return;
    canvas.width=baseLayer.width=drawnW=w;
    canvas.height=baseLayer.height=drawnH=h;
    drawBase();repaint();
  }
  const routeA=[], routeB=[];
  function makeRoute(route,dir,nonce){
    route.length=0;
    const points=sectors[dir];
    let last=points[0];
    points.forEach(([px,py],i)=>{
      if(i){
        const vx=px-last[0],vy=py-last[1];
        for(let l=1;l<5;l++){
          const q=l/5,z=(hash(nonce*43+dir*11+i*5+l)*2-1)*.39;
          route.push([last[0]+vx*q-vy*z,last[1]+vy*q+vx*z]);
        }
      }
      route.push([px,py]);last=points[i];
    });
  }
  function spark(route,progress,color,x,y,R,glow){
    const j=progress*(route.length-1), from=Math.max(0,Math.floor(j)-8), i=Math.floor(j), end=Math.min(i+1,route.length-1);
    const fx=route[i][0]+(route[end][0]-route[i][0])*(j-i),fy=route[i][1]+(route[end][1]-route[i][1])*(j-i);
    ctx.beginPath();ctx.moveTo(x+route[from][0]*R,y+route[from][1]*R);
    for(let k=from+1;k<=i;k++)ctx.lineTo(x+route[k][0]*R,y+route[k][1]*R);
    ctx.lineTo(x+fx*R,y+fy*R);
    ctx.globalAlpha=.24*glow;ctx.strokeStyle=color;ctx.lineWidth=R*.034;ctx.stroke();
    ctx.globalAlpha=.48*glow;ctx.lineWidth=R*.014;ctx.stroke();
    ctx.globalAlpha=glow;ctx.lineWidth=Math.max(.85,R*.0048);ctx.strokeStyle='#ffecda';ctx.stroke();
    ctx.fillStyle=color;ctx.beginPath();ctx.arc(x+fx*R,y+fy*R,Math.max(1.2,R*.017),0,TAU);ctx.fill();
    ctx.globalAlpha=1;
  }
  let duration=1.6, nextStart=0, nonce=0, activation=0;
  function signalFor(now){
    if(mode==='idle')return 0;
    if(cycle<0||now-nextStart>=duration){
      cycle=0;nextStart=now;nonce++;chooseSector();const incoming=sector;
      chooseSector();makeRoute(routeA,incoming,nonce);
      makeRoute(routeB,sector,nonce+17);routeB.reverse();
      duration=(mode==='think'?1.44:1.58)+hash(nonce+67)*.54;
    }
    return clamp((now-nextStart)/duration,0,1);
  }
  function draw(now){
    frame=0;if(document.hidden)return;
    const reduced=motion.matches;
    const dt=ms?clamp((now-ms)/1000,.008,.18):.0417;
    ms=now;state();
    if(!reduced){t+=dt;due=now+period();wake();}
    energy=reduced?0:energy+(raw-energy)*(1-Math.exp(-dt/(raw>energy?.06:.16)));
    const W=canvas.width,H=canvas.height,[x,y,R]=geometry(W,H);
    if(R<2)return;
    const target=mode==='idle'?0:1;
    activation=reduced?target:activation+(target-activation)*(1-Math.exp(-dt/.16));
    const phase=reduced?0:signalFor(t), voice=mode==='speak'?energy:0;
    const overload=stress()?Math.sin(Math.PI*clamp((t-pulseSince)/PULSE,0,1))**2:0;
    const core=(target&&!reduced?gauss(phase,.56,.14):0);
    const pulse=.23+.17*voice+.16*core+.21*overload;
    ctx.clearRect(0,0,W,H);ctx.drawImage(baseLayer,0,0);ctx.lineCap='round';ctx.lineJoin='round';
    const glowCol=mode==='speak'?[253,94,119]:[255,139,92];
    if(activation>.022){
      const [r,g,b]=glowCol;
      radial(ctx,x,y,R*(.66+core*.11),[[0,rgba(r,g,b,pulse*activation)],[.18,rgba(r,g,b,pulse*.62*activation)],[.68,rgba(r,g,b,.045*activation)],[1,rgba(r,g,b,0)]]);
      if(!reduced&&target){
        if(phase<=.54){
          spark(routeA,phase/.54,'#ffc487',x,y,R,Math.min(1,.52+voice+phase*.6));
        }else if(phase>.56){
          spark(routeB,(phase-.56)/.44,mode==='speak'?'#ff8dac':'#f9919d',x,y,R,.83-(phase-.56)*.6);
        }
      }
    }
    const root=R*(.054+.048*core+.038*voice+.063*overload);
    radial(ctx,x,y,root*3.4,[[0,rgba(255,230,202,.72+core*.22)],[.26,rgba(250,106,119,.34+activation*.27)],[.67,rgba(244,61,126,.055+core*.16)],[1,'#ee437000']]);
    radial(ctx,x,y,root*1.12,[[0,'#fff4d3'],[.36,'#ffb9abdc'],[1,'#e373a018']]);
    ctx.strokeStyle=rgba(246,175,155,.34+core*.28);ctx.lineWidth=Math.max(.55,R*.0036);
    ctx.beginPath();ctx.arc(x,y,root*(1.34+.3*core),0,TAU);ctx.stroke();
    if(overload&&!reduced){
      for(let i=0;i<8;i++){
        path(ctx,sectors[i],x,y,R);ctx.strokeStyle=rgba(255,88,70,overload*.26);
        ctx.lineWidth=Math.max(.65,R*.006);ctx.stroke();
      }
    }
  }
  function wake(){
    if(frame||timer||motion.matches||document.hidden)return;
    const schedule=()=>{timer=0;if(!motion.matches&&!document.hidden)frame=requestAnimationFrame(draw);};
    const wait=due-performance.now();
    if(wait>4)timer=setTimeout(schedule,wait);else schedule();
  }
  window.addEventListener('resize',resize,{passive:true});
  if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(canvas);
  motion.addEventListener?.('change',()=>{if(motion.matches)pulseSince=-Infinity;ms=0;repaint();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){pulseSince=-Infinity;stopFrame();}
    else if(!document.hidden){ms=0;repaint();}
  });
  resize();
})();
