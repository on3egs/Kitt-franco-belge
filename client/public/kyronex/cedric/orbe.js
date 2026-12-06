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

  let mode='idle', raw=0, energy=0, think=false, frame=0, timer=0, ms=0, t=0, thinkSince=0, due=0;
  let drawnW=0,drawnH=0,sector=-1, cycle=-1, pulseSince=-Infinity, repeated='', repeatCount=0, repeatAt=0, cooldown=0;
  const GAP=45000, COOLDOWN=12000, PULSE=.95;
  const period=()=>mode==='idle'?1000/12:1000/24;
  const stress=()=>!motion.matches&&t-pulseSince<PULSE;
  const sectors=[];
  function chooseSector(){
    if(!sectors.length){
      sectors.push(0,1,2,3);
      for(let i=sectors.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [sectors[i],sectors[j]]=[sectors[j],sectors[i]];
      }
      if(sectors[0]===sector)[sectors[0],sectors[1]]=[sectors[1],sectors[0]];
    }
    sector=sectors.shift();
  }
  Object.defineProperty(window,'KyronexOrb',{configurable:true,value:{prepare,current:()=>({mode,raw,energy})}});
  function state(){
    const source=[reply,intro].find(p=>p&&playing.has(p)&&!p.paused&&!p.ended&&!p.muted&&p.volume>0);
    const next=source?'speak':think?'think':'idle';
    if(next!==mode||document.body.dataset.orbMode!==next){
      mode=next;document.body.dataset.orbMode=mode;
      if(mode==='think'){thinkSince=t;cycle=-1;}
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

  // Procedural filaments; current follows the chat state, never the microphone.
  canvas.dataset.renderer='esprit-de-lumiere';
  const hash=i=>((Math.sin(i*129.173+91.713)*43758.5453)%1+1)%1;
  const sparks=Array.from({length:104},(_,i)=>[hash(i),hash(i+151),hash(i+311),hash(i+573)]);
  const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')';
  function resize(){
    const cssW=Math.max(1,canvas.clientWidth),cssH=Math.max(1,canvas.clientHeight);
    const factor=Math.min(clamp(window.devicePixelRatio||1,1,1.2),900/Math.max(cssW,cssH));
    const w=Math.max(1,Math.round(cssW*factor)),h=Math.max(1,Math.round(cssH*factor));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;} if(!ms||drawnW!==w||drawnH!==h){drawnW=w;drawnH=h;repaint();}
  }
  function bloom(x,y,r,center,fade){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,center);g.addColorStop(.31,fade);g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }

  // The travelling charge samples the very same filaments drawn below.
  const wispPoint=(k,s,t,live,cx,cy,R)=>{
    const ph=k*2.39996,z=4*s*(1-s),a=ph+t*.28+s*(2.45+k*.10)+live*.20*Math.sin(t*4+ph);
    return [
      cx+R*(Math.cos(a)*(.22+.17*s)*z+Math.sin(a*1.3)*(.62+live*.25)*s+Math.sin(ph)*.30*s),
      cy+R*(.10*Math.cos(ph)*z-s**1.25*(.96+live*.27+.20*Math.sin(ph))+Math.cos(a)*(.18+.29*s)*z)
    ];
  };
  function signal(cx,cy,R,u,t,reduced){
    if(reduced){
      bloom(cx,cy,u*.034,'rgba(255,230,200,.42)','rgba(238,100,158,.26)');
      return;
    }
    const all=stress();
    const age=all?(t-pulseSince)/PULSE*2.7:t-thinkSince;
    const c=Math.floor(Math.max(0,age)/2.7);
    if(!all&&c!==cycle){cycle=c;chooseSector();}
    const p=(Math.max(0,age)%2.7)/2.7;
    const inbound=p<.40, outbound=p>.60;
    const core=Math.max(0,1-Math.abs(p-.52)/.13);
    if(core){
      const shape=core*core*(3-2*core);
      bloom(cx,cy,u*(.018+.046*shape),all?rgba(255,61,44,.68+shape*.25):rgba(255,243,210,.48+shape*.40),all?rgba(247,26,34,.55*shape):rgba(255,138,130,.48*shape));
      ctx.save();ctx.translate(cx,cy);ctx.scale(1+shape*.13,1+shape*.35);
      bloom(0,0,u*(.009+.016*shape),all?rgba(255,125,94,.96):rgba(255,249,223,.96),all?rgba(255,40,30,.87*shape):rgba(255,185,146,.84*shape));
      ctx.restore();
    }
    if(!inbound&&!outbound)return;
    const move=inbound?1-p/.40:(p-.60)/.40;
    const end=Math.min(1.38,move*1.38);
    for(const direction of (all?[0,1,2,3]:[sector])){
      const angle=direction*Math.PI/2, ca=Math.cos(angle),sa=Math.sin(angle);
      for(const k of (all?[2,8]:u<440?[2,8]:[2,8,13])){
        const unrotated=s=>{
          if(s<=1)return wispPoint(k,Math.max(0,s),t,0,cx,cy,R);
          const [x,y]=wispPoint(k,1,t,0,cx,cy,R);
          const q=s-1,z=Math.sin(q*24+k)*R*.07*q;
          return [x+(x-cx)*q*1.40+z,y+(y-cy)*q*1.3];
        };
        const wired=s=>{
          const [x,y]=unrotated(s), dx=x-cx,dy=y-cy;
          return [cx+dx*ca-dy*sa,cy+dx*sa+dy*ca];
        };
        for(let j=0;j<12;j++){
          const s=end+(inbound?j:-j)*.021;
          if(s<0||s>1.38)continue;
          const a=wired(s),b=wired(s+(inbound?.02:-.02));
          const glow=1-j/12;
          ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
          ctx.strokeStyle=rgba(255,152,196,glow*.23);ctx.lineWidth=u*.006;ctx.stroke();
          ctx.strokeStyle=all?rgba(255,108,97,glow*.83):rgba(255,230,201,glow*.83);ctx.lineWidth=Math.max(.68,u*.00134);ctx.stroke();
        }
        for(const s of [.26,.53,.78,1]){
          const glow=Math.max(0,1-Math.abs(s-end)/.13);
          if(glow<.04)continue;
          const [x,y]=wired(s);
          bloom(x,y,u*(.006+glow*.006),rgba(255,245,223,glow*.92),rgba(255,146,176,glow*.61));
        }
      }
    }
  }

  function draw(now){
    frame=0;if(document.hidden)return;
    const reduced=motion.matches;
    const dt=ms?clamp((now-ms)/1000,.008,.12):.0417;
    ms=now;state();
    if(!reduced){t+=dt; const step=stress()?1000/24:period();due=!due||now-due>step?now+step:due+step;wake();}
    energy=reduced?0:energy+(raw-energy)*(1-Math.exp(-dt/(raw>energy?.06:.16)));
    const W=canvas.width,H=canvas.height,u=Math.min(W,H);if(u<4)return;
    const live=mode==='speak'?energy:0, breathe=reduced?0:Math.sin(t*1.35);
    const pulse=stress()?Math.sin(Math.PI*clamp((t-pulseSince)/PULSE,0,1))**2:0;
    const cx=W/2+u*.012*Math.sin(t*.8),cy=H/2+u*.013*Math.sin(t*1.37),R=u*(.207+breathe*.009+live*.043+(mode==='think'?.008:0)+pulse*.055);
    ctx.clearRect(0,0,W,H);ctx.globalCompositeOperation='source-over';ctx.lineCap='round';ctx.lineJoin='round';
    bloom(cx,cy,R*2.15,rgba(174,19,65,.135+live*.12),rgba(115,17,50,.075+live*.064));
    bloom(cx,cy,R*.71,rgba(242,42,112,.17+live*.24),rgba(188,24,80,.11+live*.12));
    if(pulse)bloom(cx,cy,R*1.7,rgba(233,33,26,pulse*.37),rgba(194,16,19,pulse*.16));
    for(let k=0;k<13;k++){
      const ph=k*2.39996,rot=ph+t*.13,ct=Math.cos(rot),st=Math.sin(rot);
      const rho=R*(.64+.035*k),pitch=.34+.25*Math.sin(t*.31+ph);
      const phase=t*(.145+k*.008)+ph, N=u>=440?60:42;
      const grad=ctx.createLinearGradient(cx-R*ct,cy-R*st,cx+R*ct,cy+R*st);
      grad.addColorStop(0,rgba(145,26,70,.20+live*.20));
      grad.addColorStop(.26,rgba(238,71,120,.27+live*.26));
      grad.addColorStop(.58,rgba(255,131,166,.31+live*.23));
      grad.addColorStop(.84,rgba(229,53,107,.24+live*.26));
      grad.addColorStop(1,rgba(171,29,77,.14+live*.22));
      ctx.beginPath();
      for(let j=0;j<=N;j++){
        const a=j/N*TAU+phase, pulse=Math.sin(a*3+ph-t*1.9);
        const x=(rho+R*.085*pulse)*Math.cos(a),y=(rho+R*.11*pulse)*Math.sin(a)*pitch;
        const X=cx+x*ct-y*st,Y=cy+x*st+y*ct;
        if(!j||(k>=6&&j%10===5))ctx.moveTo(X,Y);else ctx.lineTo(X,Y);
      }
      ctx.strokeStyle=rgba(203,30,95,.055+live*.085);ctx.lineWidth=Math.max(.65,u*.005);ctx.stroke();
      ctx.strokeStyle=grad;ctx.lineWidth=Math.max(.45,u*(.00085+live*.00020));ctx.stroke();
    }
    for(let k=0;k<16;k++){
      ctx.beginPath();
      for(let i=0;i<38;i++){
        const [x,y]=wispPoint(k,i/37,t,live,cx,cy,R);
        if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.strokeStyle=rgba(227,74,129,.059+live*.12);ctx.lineWidth=Math.max(.42,.00072*u);ctx.stroke();
    }
    for(let i=0;i<sparks.length;i++){
      const [a,b,c,d]=sparks[i],az=a*TAU+t*(.12+.32*d),rr=R*(.49+b*.92)*(.88+.12*Math.sin(t+c*TAU));
      const x=cx+Math.cos(az)*rr+u*.014*Math.sin(t+c*TAU),y=cy+Math.sin(az)*rr*.80-R*.10*Math.sin(az+c*TAU);
      const glint=(.35+.65*Math.sin(t*(.72+d)+c*TAU)**2)*(.35+live*.50);
      const size=Math.max(.48,u*(.0011+.0017*glint));
      ctx.fillStyle=rgba(254,137,156,.21+glint*.56);
      ctx.beginPath();ctx.arc(x,y,size,0,TAU);ctx.fill();
    }
    const root=u*(.010+live*.007+pulse*.018);
    if(pulse)bloom(cx,cy,root*5,rgba(255,46,19,pulse*.70),rgba(218,22,22,pulse*.30));
    bloom(cx,cy,root*5,rgba(255,83,147,.62+live*.21),rgba(230,44,114,.26+live*.22));
    bloom(cx,cy,root*1.7,'rgba(255,241,234,.98)',rgba(255,144,167,.81));
    ctx.fillStyle='#ffe2d9';ctx.beginPath();ctx.arc(cx,cy,Math.max(1.05,root*.31),0,TAU);ctx.fill();
    if(mode==='think'||pulse)signal(cx,cy,R,u,t,reduced);
  }
  function wake(){
    if(frame||timer||motion.matches||document.hidden)return;
    const schedule=()=>{timer=0;if(!motion.matches&&!document.hidden)frame=requestAnimationFrame(draw);};
    const wait=due-performance.now()-7;
    if(wait>3)timer=setTimeout(schedule,wait);else schedule();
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
