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
  function prepare(source,bytes){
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

  let mode='idle', raw=0, energy=0, think=false, frame=0, ms=0, t=0;
  Object.defineProperty(window,'KyronexOrb',{configurable:true,value:{prepare,current:()=>({mode,raw,energy})}});
  function state(){
    const source=[reply,intro].find(p=>p&&playing.has(p)&&!p.paused&&!p.ended&&!p.muted&&p.volume>0);
    const next=source?'speak':think?'think':'idle';
    if(next!==mode||document.body.dataset.orbMode!==next){
      mode=next;document.body.dataset.orbMode=mode;
      const text={idle:'En veille',think:'KITT réfléchit',speak:'KITT parle'}[mode];
      if(label&&label.textContent!==text)label.textContent=text;
    }
    const clip=source&&clips.get(source.currentSrc||source.src);
    raw=clip?(clip.values[Math.floor(source.currentTime/clip.period)]||0):0;
  }
  function repaint(){state();if(motion.matches&&!document.hidden)draw(performance.now());else wake();}
  for(const p of [reply,intro].filter(Boolean)){
    p.addEventListener('playing',()=>{playing.add(p);if(p===intro)loadIntro(p);repaint();});
    for(const ev of ['pause','ended','waiting','seeking','emptied','error']){
      p.addEventListener(ev,()=>{playing.delete(p);repaint();});
    }
    p.addEventListener('seeked',()=>{if(!p.paused&&!p.ended&&p.readyState>=3)playing.add(p);repaint();});
    p.addEventListener('volumechange',repaint);
    if(!p.paused&&!p.ended&&p.readyState>=3)playing.add(p);
  }
  document.addEventListener('kyronex:chat-start',()=>{think=true;repaint();});
  document.addEventListener('kyronex:chat-idle',()=>{think=false;repaint();});

  // ROM08 only: procedural filaments, not a video and not a microphone analyser.
  canvas.dataset.renderer='esprit-de-lumiere';
  const rgb={
    idle:{ruby:[218,24,61],warm:[255,133,117],spark:[255,204,164]},
    think:{ruby:[224,42,62],warm:[255,173,104],spark:[255,221,169]},
    speak:{ruby:[247,38,78],warm:[255,150,106],spark:[255,222,184]}
  };
  const rgba=([r,g,b],a)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')';
  const hash=i=>((Math.sin(i*129.173+91.713)*43758.5453)%1+1)%1;
  const sparks=Array.from({length:43},(_,i)=>[hash(i),hash(i+43),hash(i+86),hash(i+129),hash(i+172)]);
  const filaments=[
    {tilt:-.77,flat:.45,phase:.75,scale:.98},
    {tilt:.46,flat:.62,phase:2.08,scale:.99},
    {tilt:1.04,flat:.31,phase:3.74,scale:1.18},
    {tilt:-.19,flat:.72,phase:5.27,scale:.79},
    {tilt:.08,flat:.29,phase:3.31,scale:1.18}
  ];
  function resize(){
    const cssW=Math.max(1,canvas.clientWidth),cssH=Math.max(1,canvas.clientHeight);
    const dpr=clamp(window.devicePixelRatio||1,1,1.35);
    const factor=Math.min(dpr,1000/Math.max(cssW,cssH));
    const w=Math.max(1,Math.round(cssW*factor)),h=Math.max(1,Math.round(cssH*factor));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    repaint();
  }
  function bloom(x,y,r,center,fade){
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,center);g.addColorStop(.31,fade);g.addColorStop(1,'transparent');
    ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  function draw(now){
    frame=0;if(document.hidden)return;
    const reduced=motion.matches;
    if(!reduced&&ms&&now-ms<30){wake();return;}
    const dt=ms?clamp((now-ms)/1000,.008,.075):.033;
    ms=now;state();if(!reduced)wake();
    const isThink=mode==='think', voice=mode==='speak';
    energy=reduced?0:energy+(raw-energy)*(raw>energy?.43:.19);
    if(!reduced)t+=dt;
    const W=canvas.width,H=canvas.height,cx=W/2,cy=H/2,u=Math.min(W,H);
    if(u<4)return;
    const tone=rgb[mode], breathe=reduced?0:Math.sin(t*1.10);
    const live=voice?energy:0, base=(isThink?.268:.252)+breathe*.013;
    const R=u*(base+live*.062);
    ctx.clearRect(0,0,W,H);
    ctx.globalCompositeOperation='source-over';
    bloom(cx,cy,u*.465,rgba(tone.ruby,.18+live*.22),rgba(tone.ruby,.085+live*.115));
    bloom(cx+u*.026,cy-u*.038,u*.29,rgba(tone.warm,.052+live*.11),rgba(tone.ruby,.037+live*.06));

    const step=u*(.68+live*.18), grad=ctx.createLinearGradient(cx-step*.63,cy+step*.28,cx+step*.50,cy-step*.32);
    grad.addColorStop(0,rgba(tone.ruby,.02)); grad.addColorStop(.20,rgba(tone.ruby,.31+live*.21));
    grad.addColorStop(.44,rgba(tone.warm,.61+live*.25)); grad.addColorStop(.64,rgba(tone.spark,.69+live*.22));
    grad.addColorStop(.84,rgba(tone.ruby,.33+live*.21)); grad.addColorStop(1,rgba(tone.ruby,.008));
    ctx.lineJoin='round';ctx.lineCap='round';
    for(let i=0;i<filaments.length;i++){
      const f=filaments[i], phase=f.phase+t*(.15+i*.023+(isThink?.105:live*.21));
      const tilt=f.tilt+Math.sin(t*.38+i*2.7)*.10, ct=Math.cos(tilt), st=Math.sin(tilt);
      const n=u>450?62:42, span=4.2+(i%3)*.51+live*.43;
      const shape=R*f.scale;
      // Two offset paths describe the filament and a faint outer wisp.
      for(let pass=0;pass<2;pass++){
        ctx.beginPath();
        for(let j=0;j<=n;j++){
          const a=phase+span*j/n, wave=1+Math.sin(a*2.8+f.phase-t*.73)*(.13+live*.066)+.079*Math.sin(a*4.4-t*.58+i);
          const drift=(pass?.050:0)*Math.sin(j/n*Math.PI+.3);
          const x=Math.cos(a)*shape*(wave+drift), y=Math.sin(a)*shape*(f.flat+.08*Math.sin(a*2+t*.64))*(wave+drift)+.132*shape*Math.sin(a*2.04+phase*.93);
          const X=cx+x*ct-y*st,Y=cy+x*st+y*ct;
          if(j===0)ctx.moveTo(X,Y);else ctx.lineTo(X,Y);
        }
        ctx.lineWidth=Math.max(.6,u*(pass?.0012:.009));
        ctx.strokeStyle=pass?rgba(tone.ruby,.21+live*.23):rgba(tone.ruby,.10+live*.11);
        ctx.stroke();
        if(!pass){
          ctx.strokeStyle=grad;ctx.lineWidth=Math.max(.65,u*(.00185+live*.00165));ctx.stroke();
        }
      }
    }

    for(let i=0;i<(u>420?sparks.length:34);i++){
      const [a,b,c,d,e]=sparks[i], ang=a*TAU+t*(.035+b*.080+(live*.115));
      const rr=R*(.42+b*.95)*(.91+.15*Math.sin(t*.43+c*TAU));
      const x=cx+Math.cos(ang)*rr, y=cy+Math.sin(ang)*rr*(.63+c*.39);
      const glint=(.43+.56*Math.sin(t*(.64+d*.95)+e*TAU)**2)*(.40+b*.48);
      const size=Math.max(.54,u*(.0011+d*.0016+live*.0013));
      ctx.fillStyle=rgba(i%4?tone.warm:tone.spark,.22+glint*.51+live*.18);
      ctx.beginPath();ctx.arc(x,y,size,0,TAU);ctx.fill();
      if(i%7===0){
        ctx.strokeStyle=rgba(tone.spark,.19+glint*.24+live*.12);ctx.lineWidth=Math.max(.50,size*.35);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.009*u*(.5-b),y-size*2.7);ctx.stroke();
      }
    }
    const root=u*(.031+breathe*.002+live*.017);
    bloom(cx,cy,root*3.6,rgba(tone.warm,.43+live*.28),rgba(tone.ruby,.28+live*.17));
    const seed=ctx.createRadialGradient(cx-root*.26,cy-root*.27,0,cx,cy,root*1.16);
    seed.addColorStop(0,'rgba(255,244,218,.98)');
    seed.addColorStop(.21,rgba(tone.spark,.97));
    seed.addColorStop(.49,rgba(tone.warm,.82));
    seed.addColorStop(.81,rgba(tone.ruby,.38));seed.addColorStop(1,'transparent');
    ctx.fillStyle=seed;ctx.beginPath();ctx.arc(cx,cy,root*1.17,0,TAU);ctx.fill();
  }
  function wake(){if(!frame&&!motion.matches&&!document.hidden)frame=requestAnimationFrame(draw);}
  window.addEventListener('resize',resize,{passive:true});
  if(typeof ResizeObserver==='function')new ResizeObserver(resize).observe(canvas);
  motion.addEventListener?.('change',()=>{if(frame){cancelAnimationFrame(frame);frame=0;}repaint();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&frame){cancelAnimationFrame(frame);frame=0;}
    else if(!document.hidden){ms=0;repaint();}
  });
  resize();
})();
