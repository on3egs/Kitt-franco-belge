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


  // Esprit de braise : le centre se tord, ses cordons poussent et se replient.
  // Pas d'anneau rigide ni grille : l'iris entier est le geste.
  canvas.dataset.renderer='organe-de-braise';
  const baseLayer=document.createElement('canvas'), base=baseLayer.getContext('2d');
  const hash=i=>((Math.sin(i*129.173+91.713)*43758.5453)%1+1)%1;
  const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')';
  const strands=Array.from({length:26},(_,i)=>({
    angle:i*2.39996323, depth:hash(i+72), phase:hash(i+7)*TAU,
    length:.48+.44*hash(i+29), curl:(i%2?-1:1)*(.46+hash(i+40)*1.6)
  }));
  function radial(context,x,y,r,stops){
    const g=context.createRadialGradient(x,y,0,x,y,Math.max(1,r));
    for(const [at,color] of stops)g.addColorStop(at,color);
    context.fillStyle=g;context.beginPath();context.arc(x,y,r,0,TAU);context.fill();
  }
  function geometry(w,h){return [w*.5,h*.49,Math.min(w,h)*.47];}
  function drawBase(){
    const W=baseLayer.width,H=baseLayer.height,[x,y,R]=geometry(W,H);
    if(!base||R<2)return;
    base.clearRect(0,0,W,H);
    radial(base,x-R*.18,y+R*.11,R*1.07,[[0,'#2c121ddb'],[.47,'#1d0c18ae'],[.83,'#17091444'],[1,'#15071300']]);
    radial(base,x+R*.31,y-R*.23,R*.64,[[0,'#3c131c65'],[.52,'#27101843'],[1,'#230d1700']]);
  }
  function resize(){
    const cssW=Math.max(1,canvas.clientWidth),cssH=Math.max(1,canvas.clientHeight);
    const factor=Math.min(clamp(devicePixelRatio||1,1,1.35),900/Math.max(cssW,cssH));
    const w=Math.max(1,Math.round(cssW*factor)), h=Math.max(1,Math.round(cssH*factor));
    if(drawnW===w&&drawnH===h)return;
    canvas.width=baseLayer.width=drawnW=w;
    canvas.height=baseLayer.height=drawnH=h;
    drawBase();repaint();
  }
  let activation=0, flux=0, flare=0;
  function draw(now){
    frame=0;if(document.hidden)return;
    const reduced=motion.matches;
    const dt=ms?clamp((now-ms)/1000,.008,.18):.0417;
    ms=now;state();
    if(!reduced){t+=dt;due=now+period();wake();}
    energy=reduced?0:energy+(raw-energy)*(1-Math.exp(-dt/(raw>energy?.047:.18)));
    const W=canvas.width,H=canvas.height,[x,y,R]=geometry(W,H);
    if(R<2)return;
    const speaking=mode==='speak', thinking=mode==='think', goal=thinking||speaking?1:0;
    activation=reduced?goal:activation+(goal-activation)*(1-Math.exp(-dt/.24));
    const voice=speaking?energy:0;
    const angry=stress()?Math.sin(Math.PI*clamp((t-pulseSince)/PULSE,0,1))**2:0;
    if(!reduced){
      flux+=dt*(.31+.55*activation+1.6*voice);
      flare+=(voice-flare)*Math.min(1,dt*19);
    }
    const time=reduced?1.4:flux;
    const breath=.92+.05*Math.sin(t*.95)+voice*.075;
    const gather=thinking?.5+.5*Math.sin(time*2.3):.16;
    const span=R*(breath-.07*gather+.095*voice+.03*angry);
    const cx=x+R*.028*Math.sin(time*1.17),cy=y+R*.029*Math.cos(time*.99);
    ctx.clearRect(0,0,W,H);ctx.drawImage(baseLayer,0,0);
    ctx.lineJoin='round';ctx.lineCap='round';
    const hue=speaking?[255,74,66]:[243,103,63];
    radial(ctx,cx,cy,R*(.61+.15*voice),[[0,rgba(...hue,.19+.18*activation+.20*voice)],[.4,rgba(...hue,.075+.10*voice)],[1,rgba(...hue,0)]]);
    // Three floating, asymmetrical edges of the plasma volume, never a closed circle.
    for(let i=0;i<3;i++){
      const drift=time*(i%2?.24:-.18)+i*2.08;
      ctx.beginPath();
      for(let j=0;j<=32;j++){
        const a=drift+j*.049, wobble=.82+.073*Math.sin(a*4+time*.9)+.056*Math.cos(a*7-time*.64+i);
        const xx=cx+Math.cos(a)*span*wobble,yy=cy+Math.sin(a)*span*wobble*.89;
        if(j)ctx.lineTo(xx,yy);else ctx.moveTo(xx,yy);
      }
      const rim=ctx.createLinearGradient(cx-span,cy+span*.43,cx+span,cy-span*.43);
      rim.addColorStop(0,'#e2493f00');rim.addColorStop(.31,rgba(239,54,49,.09+.07*activation));
      rim.addColorStop(.54,rgba(255,136,82,.21+.12*voice));rim.addColorStop(.79,rgba(255,150,95,.12+.07*activation));
      rim.addColorStop(1,'#e2493f00');
      ctx.strokeStyle=rim;ctx.lineWidth=R*.014;ctx.stroke();
    }
    // Continuous tendrils, forming and dissolving around a shared root.
    for(let i=0;i<strands.length;i++){
      const n=strands[i];
      const a=n.angle+.30*Math.sin(time*.49+n.phase*.32)+(n.depth-.5)*.24*voice;
      const l=(.11+n.length)*(1+.09*Math.sin(time*1.22+n.phase)+.19*voice);
      const bend=n.curl*(.83+.24*Math.sin(time+n.phase));
      const root=R*(.06+.073*(n.depth+.30*voice));
      const x0=cx+Math.cos(a+.6)*root,y0=cy+Math.sin(a+.6)*root;
      const x3=cx+Math.cos(a+bend*.93)*span*l,y3=cy+Math.sin(a+bend*.93)*span*l*.90;
      const x1=cx+Math.cos(a-bend*.86)*span*l*.34,y1=cy+Math.sin(a-bend*.86)*span*l*.38;
      const x2=cx+Math.cos(a+bend*.34)*span*l*.87,y2=cy+Math.sin(a+bend*.34)*span*l*.95;
      const front=n.depth;
      ctx.beginPath();ctx.moveTo(x0,y0);ctx.bezierCurveTo(x1,y1,x2,y2,x3,y3);
      const g=ctx.createLinearGradient(x0,y0,x3,y3);
      g.addColorStop(0,rgba(251,170,113,.12+.30*front+.10*voice));
      g.addColorStop(.31,rgba(240,58+Math.round(54*front),47,.18+.38*front+.18*activation));
      g.addColorStop(.63,rgba(front>.65?255:188,front>.65?139:40,front>.65?100:67,.14+.33*front+.19*voice));
      g.addColorStop(.88,rgba(254,102,79,.16*front+.10*voice));
      g.addColorStop(1,'#f1563a00');
      if(front>.35){
        ctx.strokeStyle=rgba(255,67,49,.075+.07*activation+.09*voice);
        ctx.lineWidth=Math.max(2,R*(.023+front*.017+voice*.033));ctx.stroke();
      }
      ctx.strokeStyle=g;ctx.lineWidth=Math.max(.65,R*(.004+.010*front+.011*voice));ctx.stroke();
      if(front>.56){
        const coreline=ctx.createLinearGradient(x0,y0,x3,y3);
        coreline.addColorStop(0,'#fff0c800');coreline.addColorStop(.39,rgba(255,194,118,.24+.26*front+.13*voice));
        coreline.addColorStop(.7,rgba(255,133,98,.1+.17*voice));coreline.addColorStop(1,'#fff0c800');
        ctx.strokeStyle=coreline;ctx.lineWidth=Math.max(.54,R*(.0032+voice*.006));ctx.stroke();
        const qx=.125*x0+.375*(x1+x2)+.125*x3,qy=.125*y0+.375*(y1+y2)+.125*y3;
        const tail=a+bend*.55+.22*Math.sin(time+n.phase)+(i%2?.47:-.44);
        const bx=cx+Math.cos(tail)*span*l*.97,by=cy+Math.sin(tail)*span*l*.87;
        const bg=ctx.createLinearGradient(qx,qy,bx,by);bg.addColorStop(0,rgba(255,152,99,.29+.14*voice));bg.addColorStop(1,'#eb755100');
        ctx.beginPath();ctx.moveTo(qx,qy);ctx.quadraticCurveTo(x2+(bx-x2)*.34,y2+(by-y2)*.23,bx,by);
        ctx.strokeStyle=bg;ctx.lineWidth=Math.max(.54,R*.0047);ctx.stroke();
      }
      if(!reduced&&(thinking||speaking)&&n.depth>.42){
        const u=(time*(speaking?1.33:.81)+i*.113+n.phase/TAU)%1;
        const s=speaking?u:1-u,k=1-s,b=3*s*k;
        const px=k*k*k*x0+b*k*x1+b*s*x2+s*s*s*x3;
        const py=k*k*k*y0+b*k*y1+b*s*y2+s*s*s*y3;
        const intensity=Math.sin(Math.PI*u)**2*(speaking?.17+.7*voice:.36+.25*gather)*n.depth;
        const pr=R*(.014+.021*front)*(1+.7*voice);
        radial(ctx,px,py,pr,[[0,rgba(255,213,147,intensity)],[.38,rgba(255,105,66,intensity*.61)],[1,'#f45c2900']]);
      }
    }
    // A soft, off-axis porous core, not a sharp lamp.
    const rr=R*(.15+.032*Math.sin(time*1.9)+.052*gather+.09*voice+.05*angry);
    radial(ctx,cx-R*.02,cy,rr*2.32,[[0,rgba(255,135,80,.51+.40*flare)],[.31,rgba(230,44,31,.37+.22*voice)],[.72,rgba(221,53,40,.11+.11*activation)],[1,'#f6531d00']]);
    for(let i=0;i<3;i++){
      const a=time*(i%2?.64:-.53)+i*2.09;
      radial(ctx,cx+Math.cos(a)*rr*.47,cy+Math.sin(a)*rr*.33,rr*(.61+i*.12),
        [[0,rgba(255,215,154,.23+.24*voice)],[.31,rgba(255,139,92,.24+.19*activation)],[1,'#e6372100']]);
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
