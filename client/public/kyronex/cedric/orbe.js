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

  let mode='idle', raw=0, energy=0, think=false, frame=0, ms=0, t=0, ax=0, ay=0;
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

  const n=104, points=[], project=[];
  for(let i=0;i<n;i++){
    const y=1-2*(i+.5)/n,p=Math.acos(y),a=i*2.39996323;
    points.push([Math.sin(p)*Math.cos(a),y,Math.sin(p)*Math.sin(a)]);
    project.push({x:0,y:0,z:0});
  }
  const themes={idle:[246,55,47],think:[255,168,63],speak:[255,89,72]};
  const rgba=([r,g,b],a)=>'rgba('+r+','+g+','+b+','+clamp(a,0,1)+')';
  function resize(){
    const dpr=clamp(window.devicePixelRatio||1,1,1.6);
    const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    repaint();
  }
  function draw(now){
    frame=0;if(document.hidden)return;
    const dt=ms?clamp((now-ms)/1000,.008,.055):.016;
    ms=now;state();if(!motion.matches)wake();
    const isThink=mode==='think', voice=mode==='speak';
    energy=motion.matches?0:energy+(raw-energy)*(raw>energy?.43:.19);
    if(!motion.matches){t+=dt;ax+=dt*(voice?.8:isThink?.63:.22);ay+=dt*(voice?1.32+energy*.52:isThink?1.05:.33);}
    const W=canvas.width,H=canvas.height,cx=W/2,cy=H/2,u=Math.min(W,H);
    if(u<4)return;
    const hue=themes[mode],tw=motion.matches?0:Math.sin(t*(isThink?4.0:1.55));
    const radius=u*(.286+(isThink?.022:0)+(voice?energy*.058:tw*.014));
    ctx.clearRect(0,0,W,H);
    const halo=ctx.createRadialGradient(cx,cy,0,cx,cy,u*.47);
    halo.addColorStop(0,rgba(hue,.20+(voice?energy*.40:isThink?.22:.06)));
    halo.addColorStop(.58,rgba(hue,.075+(voice?energy*.17:isThink?.11:.025)));halo.addColorStop(1,rgba(hue,0));
    ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);

    for(let j=0;j<3;j++){
      const start=t*(isThink?1.4+j*.42:voice?1.15+j*.36:.3+j*.12)+j*2.17;
      ctx.strokeStyle=rgba(hue,(isThink?.33:voice?.25+energy*.38:.15)/(1+j*.2));
      ctx.lineWidth=u*(.005+j*.001);
      ctx.beginPath();ctx.ellipse(cx,cy,radius*(1.14+j*.13),radius*(.54+j*.18),.65*(j-1)+Math.sin(start)*.35,start,start+(isThink?3.8:voice?3.2+energy:2.1));ctx.stroke();
    }
    const sx=Math.sin(ax),cxr=Math.cos(ax),sy=Math.sin(ay),cyr=Math.cos(ay);
    for(let i=0;i<n;i++){
      const [x,y,z]=points[i], a=x*cyr+z*sy,b=-x*sy+z*cyr;
      const c=y*cxr-b*sx,d=y*sx+b*cxr;
      const wave=motion.matches?1:1+(voice?energy*.20:isThink?.105:.035)*Math.sin(t*(voice?13:5.0)+i*.23);
      const perspective=2.6/(2.6+d),p=project[i];
      p.x=cx+a*radius*perspective*wave;p.y=cy+c*radius*perspective*wave;p.z=d;
    }
    project.slice().sort((a,b)=>a.z-b.z).forEach(p=>{
      const depth=(p.z+1)/2;
      ctx.fillStyle=rgba(hue,.28+depth*.62);
      ctx.beginPath();ctx.arc(p.x,p.y,u*(.004+depth*.007+(voice?energy*.006:0)),0,TAU);ctx.fill();
    });
    ctx.fillStyle=rgba(hue,.49+(voice?energy*.4:isThink?.3:0));ctx.beginPath();
    ctx.arc(cx,cy,u*(.025+(voice?energy*.062:isThink?.013+tw*.006:.004)),0,TAU);ctx.fill();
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
