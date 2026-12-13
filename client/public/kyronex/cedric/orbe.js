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


/* Cerveau de KITT — Canvas 2D natif, sans dépendance. */
(function (world) {
  'use strict';
  const TAU = Math.PI * 2, SPHERE = 150, LINK = 48, MAX_DEGREE = 6, MAX_PULSES = 360;
  const BG = '#070203';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const phases = Object.freeze({idle:'VEILLE', listening:'ÉCOUTE', arrival:'ARRIVÉE', thinking:'RÉFLEXION', response:'RÉPONSE'});
  let sharedContext = null;
  const mediaPaths = new WeakMap();

  function randomFrom(seed) {
    if (seed == null) return Math.random;
    let x = (Number(seed) >>> 0) || 0x9e3779b9;
    return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; };
  }
  function buildGraph(rng, count) {
    const nodes = [], candidates = [], edges = [];
    for (let i=0;i<count;i++) {
      const z=2*rng()-1, a=TAU*rng(), q=Math.sqrt(1-z*z), r=SPHERE*Math.pow(rng(),.53);
      nodes.push({x:r*q*Math.cos(a),y:r*q*Math.sin(a),z:r*z,glow:0,adj:[]});
    }
    for (let i=0;i<count;i++) for (let j=i+1;j<count;j++) {
      const a=nodes[i], b=nodes[j], dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z, d2=dx*dx+dy*dy+dz*dz;
      if(d2<LINK*LINK)candidates.push({i,j,d2});
    }
    candidates.sort((a,b)=>a.d2-b.d2);
    // Reserve capacity for small components before filling the shortest links.
    for(const degree of [2,MAX_DEGREE]) for(const e of candidates) {
      const a=nodes[e.i], b=nodes[e.j];
      if(a.adj.length>=degree||b.adj.length>=degree||a.adj.includes(e.j))continue;
      a.adj.push(e.j);b.adj.push(e.i);edges.push(e);
    }
    return {nodes,edges};
  }
  function sprite(doc, stops, size=96) {
    const c=doc.createElement('canvas');c.width=c.height=size;
    const g=c.getContext('2d'), h=size/2, grad=g.createRadialGradient(h,h,0,h,h,h);
    for(const [at,col] of stops)grad.addColorStop(at,col);
    g.fillStyle=grad;g.fillRect(0,0,size,size);
    return c;
  }
  function audioContext() {
    if(sharedContext?.state==='closed')sharedContext=null;
    const HtmlAudio=world.AudioContext||world.webkitAudioContext;
    if(!sharedContext&&HtmlAudio)sharedContext=new HtmlAudio();
    return sharedContext;
  }
  function sameOriginMedia(media, doc) {
    const src=media.currentSrc||media.src;
    if(!src)return false;
    try{
      const u=new URL(src,doc.baseURI);
      return u.protocol==='data:'||u.protocol==='file:'||u.origin===new URL(doc.baseURI).origin;
    } catch {return false;}
  }

  function createKittBrain(canvas, options={}) {
    if(!canvas||typeof canvas.getContext!=='function')throw new TypeError('Un canvas HTML est requis.');
    const doc=canvas.ownerDocument, w=doc.defaultView||world, g=canvas.getContext('2d',{alpha:false});
    if(!g)throw new Error('Canvas 2D indisponible.');
    const rng=randomFrom(options.seed), count=clamp(Math.round(Number(options.neurons)||170),24,260);
    const {nodes,edges}=buildGraph(rng,count);
    const motion=w.matchMedia?.('(prefers-reduced-motion: reduce)');
    const coarse=w.matchMedia?.('(pointer: coarse)').matches;
    const fps=clamp(Number(options.fps)|| (coarse?30:60),12,60);
    const maxDpr=clamp(Number(options.maxDpr)||3,1,4);
    const reduced=()=>options.reduceMotion===true||(options.reduceMotion!==false&&motion?.matches===true);
    const P=Array.from({length:count},()=>({x:0,y:0,z:0,p:1}));
    const sorted=Array.from({length:count},(_,i)=>i);
    const bins=Array.from({length:7},()=>[]);
    const stars=Array.from({length:32},()=>({x:rng(),y:rng(),r:.36+rng()*.94,a:.15+rng()*.50}));
    const sprites={
      nerve:sprite(doc,[[0,'rgba(255,235,174,1)'],[.11,'rgba(255,212,125,.86)'],[.32,'rgba(255,102,31,.38)'],[.66,'rgba(248,49,20,.13)'],[1,'rgba(218,16,6,0)']]),
      heat:sprite(doc,[[0,'#fff8dd'],[.14,'#ffe9b7'],[.37,'rgba(255,136,35,.58)'],[.75,'rgba(244,47,19,.14)'],[1,'rgba(255,27,6,0)']]),
      core:sprite(doc,[[0,'#fffdf2'],[.12,'#fff4c9'],[.285,'rgba(255,207,132,.93)'],[.45,'rgba(255,113,36,.50)'],[.70,'rgba(204,36,13,.16)'],[1,'rgba(231,28,8,0)']],128),
      aura:sprite(doc,[[0,'rgba(128,12,10,.37)'],[.38,'rgba(128,10,8,.35)'],[.66,'rgba(167,20,11,.19)'],[.86,'rgba(148,7,5,.075)'],[1,'rgba(112,6,4,0)']],128),
      nerveDot:sprite(doc,[[0,'#fff9e0'],[.24,'rgba(255,219,135,.91)'],[.49,'rgba(255,119,30,.56)'],[1,'rgba(241,36,9,0)']],64)
    };
    const loops=[
      {major:1.04,minor:.29,tilt:.29,speed:.23,dot:.59,offset:.10},
      {major:1.11,minor:.45,tilt:1.33,speed:-.18,dot:-.43,offset:2.41},
      {major:1.00,minor:.22,tilt:-.96,speed:.14,dot:.78,offset:4.59}
    ];
    const pulses=[], births=[], bolts=[];
    const FULL_ARRIVAL=.9, DEMO=[3,3.9,5.5,10];
    let phase='idle',phaseAt=0,frame=0,last=0,drawAt=0,clock=0, destroyed=false;
    let nextBolt=0,nextSeed=0,rotation=.22,tilt=.40,width=0,height=0,scale=1,cx=0,cy=0;
    let volume=0, measuredRms=0, previousAudio=null, audioOwner=null, analyser=null, audioBuffer=null, audioKind='none';
    let wantsAudio=null, audioTicket=0, demoAt=null, demoIndex=-1, fresh=true, totalPulses=0, totalBolts=0;
    let drawCount=0, maximumPulsesSeen=0;
    const rmsSample=1024;
    canvas.dataset.karrPhase=phase;
    const status=typeof options.onPhaseChange==='function'?options.onPhaseChange:null;
    const avgDegree=edges.length*2/count;

    function spriteAt(s,x,y,r,a=1){
      if(a<.005||r<.4)return;
      g.globalAlpha=clamp(a,0,1);g.drawImage(s,x-r,y-r,2*r,2*r);
    }
    function resize(){
      const b=canvas.getBoundingClientRect();
      width=Math.max(1,b.width);height=Math.max(1,b.height);
      const ratio=clamp(w.devicePixelRatio||1,1,maxDpr);
      const W=Math.round(width*ratio),H=Math.round(height*ratio);
      if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
      g.setTransform(W/width,0,0,H/height,0,0);
      scale=Math.min(width,height)/620;cx=width/2;cy=height/2;
      fresh=true;project();paint(0);
    }
    function clearAudio(){
      audioTicket++;wantsAudio=null;
      if(audioOwner&&analyser)try{audioOwner.disconnect(analyser);}catch{}
      audioOwner=null;analyser=null;audioBuffer=null;audioKind='none';previousAudio=null;measuredRms=0;
    }
    function isAnalyser(value){return Boolean(value&&typeof value.getFloatTimeDomainData==='function'&&value.fftSize>=32);}
    function connectAudio(input,ticket) {
      if(!input||ticket!==audioTicket||destroyed||phase!=='response')return false;
      if(isAnalyser(input)){
        analyser=input;audioBuffer=new Float32Array(input.fftSize);audioKind='analyser';wantsAudio=null;return true;
      }
      const media=typeof input.play==='function'&&'currentTime' in input;
      const stream=typeof input.getAudioTracks==='function'?input:(media?input.srcObject:null);
      if(media&&!stream&&!sameOriginMedia(input,doc))return false;
      try{
        const ac=options.audioContext||audioContext();
        if(!ac)return false;
        if(ac.state!=='running')return false;
        let source,kind;
        if(stream&&typeof stream.getAudioTracks==='function'&&stream.getAudioTracks().length){
          source=ac.createMediaStreamSource(stream);kind='stream'; // Analysis only; never echoes the stream.
        }else if(media){
          const cached=mediaPaths.get(input);
          if(cached&&cached.context!==ac)return false;
          if(cached)source=cached.source;
          else{
            source=ac.createMediaElementSource(input);
            source.connect(ac.destination); // Preserve the media element's usual audible output.
            mediaPaths.set(input,{context:ac,source});
          }
          kind='media';
        }else return false;
        const tap=ac.createAnalyser();
        tap.fftSize=rmsSample;tap.smoothingTimeConstant=.58;
        source.connect(tap);
        analyser=tap;audioOwner=source;audioBuffer=new Float32Array(tap.fftSize);previousAudio=input;
        audioKind=kind;wantsAudio=null;return true;
      }catch{return false;}
    }
    function unlockAudio(){
      let ac;
      try{ac=options.audioContext||audioContext();}catch{return Promise.resolve(false);}
      if(!ac)return Promise.resolve(false);
      if(ac.state==='running'){if(wantsAudio)connectAudio(wantsAudio,audioTicket);return Promise.resolve(true);}
      return ac.resume().then(()=>{
        if(wantsAudio)connectAudio(wantsAudio,audioTicket);
        return ac.state==='running';
      }).catch(()=>false);
    }
    function setPhase(next,input) {
      if(destroyed)return;
      if(phase===next){
        if(next==='response'&&input&&input!==previousAudio&&input!==wantsAudio){
          clearAudio();wantsAudio=input;
          if(!connectAudio(input,audioTicket))void unlockAudio();
        }
        return;
      }
      if(phase==='response')clearAudio();
      phase=next;phaseAt=clock;nextBolt=clock;nextSeed=clock;
      // Bolts belong to their phase. Old synaptic pulses are allowed to drain.
      bolts.length=0; births.length=0;
      if(next==='response'){
        volume=0;
        if(input){wantsAudio=input;if(!connectAudio(input,audioTicket))void unlockAudio();}
        if(!reduced())for(let i=0;i<8;i++)makeRadial(false,i*TAU/8+(rng()-.5)*.51);
        nextBolt=clock+.083;
      }else if(next==='arrival'){
        if(!reduced()){
          for(let i=0;i<6;i++)makeRadial(true,i*TAU/6+(rng()-.5)*.63);
          for(let i=0;i<9;i++){const n=nodes[(rng()*count)|0];n.glow=Math.max(.56,n.glow);}
        }
        nextBolt=clock+.08;
      }
      canvas.dataset.karrPhase=next;
      if(status)status(next,phases[next]);
      fresh=reduced();
    }
    function endDemo(){
      demoAt=null;demoIndex=-1;
    }
    function manual(next,input){
      endDemo();setPhase(next,input);
    }
    function demo(){
      if(destroyed)return;
      clearAudio();pulses.length=0;volume=0;
      for(const node of nodes)node.glow=0;
      setPhase('idle');demoAt=clock;demoIndex=0;
      setPhase('listening');
    }
    function demoStep(){
      if(demoAt===null)return;
      const now=clock-demoAt;
      if(demoIndex===0&&now>=DEMO[0]){demoIndex=1;setPhase('arrival');}
      if(demoIndex===1&&now>=DEMO[1]){demoIndex=2;setPhase('thinking');}
      if(demoIndex===2&&now>=DEMO[2]){demoIndex=3;setPhase('response');}
      if(demoIndex===3&&now>=DEMO[3]){endDemo();setPhase('idle');}
    }
    function project(){
      const ca=Math.cos(rotation),sa=Math.sin(rotation),ct=Math.cos(tilt),st=Math.sin(tilt);
      for(let i=0;i<count;i++){
        const a=nodes[i],b=P[i], x=a.x*ca-a.z*sa, zz=a.x*sa+a.z*ca;
        const y=a.y*ct-zz*st,z=a.y*st+zz*ct,p=460/(460-z);
        b.x=cx+x*p*scale;b.y=cy+y*p*scale;b.z=z;b.p=p;
      }
    }
    function addPulse(from,to,hop) {
      if(phase!=='thinking'||pulses.length+births.length>=MAX_PULSES)return;
      births.push({from,to,hop,t:0,span:.16+Math.sqrt((nodes[from].x-nodes[to].x)**2+(nodes[from].y-nodes[to].y)**2+(nodes[from].z-nodes[to].z)**2)*.0027+rng()*.13});
    }
    function seed(max=6) {
      for(let k=0;k<max;k++){
        const from=(rng()*count)|0,a=nodes[from].adj;
        if(a.length)addPulse(from,a[(rng()*a.length)|0],0);
      }
    }
    function stepPulses(dt){
      const late=pulses.length;
      for(let k=late-1;k>=0;k--){
        const p=pulses[k];p.t+=dt;
        if(p.t<p.span)continue;
        const node=nodes[p.to];node.glow=Math.min(1.7,node.glow+.64);
        pulses[k]=pulses[pulses.length-1];pulses.pop();
        if(phase!=='thinking'||p.hop>=11)continue;
        const a=node.adj,len=a.length, start=(rng()*len)|0;
        let first=-1;
        if(rng()<.75)for(let j=0;j<len;j++){
          const to=a[(start+j)%len];if(to!==p.from){first=to;addPulse(p.to,to,p.hop+1);break;}
        }
        if(rng()<.40)for(let j=0;j<len;j++){
          const to=a[(start+len-j)%len];if(to!==p.from&&to!==first){addPulse(p.to,to,p.hop+1);break;}
        }
      }
      if(phase==='thinking'&&clock>=nextSeed){
        seed(pulses.length<38?8:pulses.length<160?4:1);
        nextSeed=clock+(pulses.length<100?.071:.12);
      }
      totalPulses+=births.length;
      for(const p of births)pulses.push(p);
      births.length=0;
      maximumPulsesSeen=Math.max(maximumPulsesSeen,pulses.length);
    }
    function subdivide(ax,ay,bx,by,level,wiggle,out){
      if(!level){out.push(bx,by);return;}
      const d=Math.hypot(bx-ax,by-ay)||1,k=(rng()*2-1)*Math.min(d*.34,wiggle);
      const mx=(ax+bx)/2-(by-ay)/d*k,my=(ay+by)/2+(bx-ax)/d*k;
      subdivide(ax,ay,mx,my,level-1,wiggle*.55,out);
      subdivide(mx,my,bx,by,level-1,wiggle*.55,out);
    }
    function makeBolt(ax,ay,bx,by,arc=false){
      if(reduced()||bolts.length>=42)return;
      const rough=arc?12:37, points=[ax,ay];
      subdivide(ax,ay,bx,by,arc?3:5,rough,points);
      let branch=null;
      if(rng()<(arc?.22:.49)){
        const index=(Math.floor(points.length*.22+rng()*points.length*.23)&~1);
        const x=points[index],y=points[index+1];
        const a=Math.atan2(by-ay,bx-ax)+(rng()<.5?-1:1)*(.33+rng()*.63),len=(arc?15:35)+rng()*(arc?24:72);
        branch=[x,y];subdivide(x,y,x+Math.cos(a)*len,y+Math.sin(a)*len,3,rough*.43,branch);
      }
      bolts.push({points,branch,age:0,life:arc?.070+rng()*.11:.078+rng()*.14,arc});
      totalBolts++;
    }
    function makeRadial(inbound,a=TAU*rng()){
      const r=260+90*rng(),x=Math.cos(a)*r,y=Math.sin(a)*r;
      const q=9*rng(),u=Math.cos(a+.7)*q,v=Math.sin(a+.7)*q;
      if(inbound)makeBolt(x,y,u,v);else makeBolt(u,v,x,y);
    }
    function makeArc(){
      const e=edges[(rng()*edges.length)|0];
      if(!e)return;
      const a=P[e.i],b=P[e.j];if(scale<=0)return;
      makeBolt((a.x-cx)/scale,(a.y-cy)/scale,(b.x-cx)/scale,(b.y-cy)/scale,true);
    }
    function sample(dt){
      let goal=0;
      if(phase==='response'){
        if(demoAt!==null){
          const s=clock-phaseAt,q=(s*3.35)%1;
          const pause=(s>1.16&&s<1.38)||(s>2.42&&s<2.66)||(s>3.64&&s<3.86);
          goal=pause?0:(.18+.68*Math.sin(Math.PI*q)**2)*(.61+.38*Math.sin(s*3.86+.68)**2);
          measuredRms=0;
        }else if(analyser&&audioBuffer){
          if(audioBuffer.length!==analyser.fftSize)audioBuffer=new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(audioBuffer);
          let total=0;for(let i=0;i<audioBuffer.length;i++)total+=audioBuffer[i]*audioBuffer[i];
          measuredRms=Math.sqrt(total/audioBuffer.length);
          goal=clamp((measuredRms-.008)*4.5,0,1);
        }
      }
      volume+=(goal-volume)*(1-Math.exp(-dt/(goal>volume?.059:.18)));
      if(phase==='response'&&clock-phaseAt>.025&&clock>=nextBolt){
        if(clock-phaseAt<.35){
          for(let i=0;i<3;i++)makeRadial(false);
          nextBolt=clock+.063;
        }else if(volume>.045){
          makeRadial(false);
          if(volume>.28&&rng()<volume*.82)makeArc();
          if(volume>.67&&rng()<.42)makeRadial(false);
          nextBolt=clock+.05+.21*(1-volume);
        }else nextBolt=clock+.044;
      }else if(phase==='arrival'&&clock>=nextBolt&&clock-phaseAt<.86){
        const n=clock-phaseAt<.46?4:2;
        for(let i=0;i<n;i++)makeRadial(true);
        nodes[(rng()*count)|0].glow=.75;
        nextBolt=clock+.063+rng()*.065;
      }
    }
    function drawPoly(points){
      g.beginPath();g.moveTo(cx+points[0]*scale,cy+points[1]*scale);
      for(let i=2;i<points.length;i+=2)g.lineTo(cx+points[i]*scale,cy+points[i+1]*scale);
    }
    function paintBolts(){
      g.lineJoin='round';g.lineCap='round';
      const colors=['#ed3c13','#ff9143','#fff2c7'];
      for(const b of bolts){
        const fade=clamp(1-b.age/b.life,0,1)**1.55, p=b.points;
        for(let i=0;i<3;i++){
          const strength=[.18,.53,.78][i];
          g.strokeStyle=colors[i];g.lineWidth=Math.max(.48,scale*[9.4,2.4,.78][i]*(b.arc?.66:1));
          g.globalAlpha=fade*strength;drawPoly(p);g.stroke();
          if(b.branch){g.globalAlpha*=.50;drawPoly(b.branch);g.stroke();}
        }
        spriteAt(sprites.heat,cx+p[p.length-2]*scale,cy+p[p.length-1]*scale,(b.arc?11:25)*scale,fade*.56);
      }
    }
    function drawRing(back) {
      for(const ring of loops){
        const a=ring.tilt+Math.sin(clock*ring.speed+ring.offset)*.34,ca=Math.cos(a),sa=Math.sin(a);
        const A=SPHERE*ring.major*scale,B=SPHERE*(ring.minor+.085*Math.cos(clock*ring.speed+ring.offset))*scale;
        g.lineWidth=Math.max(.54,scale*.86);g.strokeStyle=back?'#9c2c14':'#ed6732';
        g.globalAlpha=back?.26:.48;
        g.beginPath();g.ellipse(cx,cy,A,B,a,back?Math.PI:0,back?TAU:Math.PI);g.stroke();
        const q=((clock*ring.dot+ring.offset)%TAU+TAU)%TAU;
        if(back!==(Math.sin(q)<0))continue;
        const x=Math.cos(q)*A,y=Math.sin(q)*B;
        spriteAt(sprites.heat,cx+x*ca-y*sa,cy+x*sa+y*ca,(back?9.5:15)*scale,back?.57:.81);
      }
    }
    function paint(dt){
      if(!scale)return;
      drawCount++;
      g.globalCompositeOperation='source-over';g.globalAlpha=fresh?1:1-Math.pow(.68,clamp(dt,.006,.12)*60);
      g.fillStyle=BG;g.fillRect(0,0,width,height);fresh=false;
      for(const a of stars){
        g.globalAlpha=a.a*.47;g.fillStyle='#ddada2';g.beginPath();g.arc(a.x*width,a.y*height,a.r*clamp(scale,.62,1.3),0,TAU);g.fill();
      }
      const age=clock-phaseAt;
      const impact=phase==='arrival'?Math.sin(Math.PI*clamp(age/FULL_ARRIVAL,0,1))**1.25:0;
      const startReply=phase==='response'&&age<.35?Math.sin(Math.PI*age/.35)*.38:0;
      const listenInput=phase==='listening'&&!reduced()?clamp(Number(options.listenLevel?.())||0,0,1):0;
      const listen=phase==='listening'&&!reduced()?(.017+.075*listenInput)*Math.sin(clock*5.2):0;
      const breath=reduced()?1:1+listen+.057*Math.sin(clock*1.95);
      const v=phase==='response'&&!reduced()?volume:0, intensity=impact*.29+v*.26+startReply*.16+listenInput*.34;
      g.globalCompositeOperation='lighter';
      spriteAt(sprites.aura,cx,cy,scale*(243+v*25+listenInput*54),.68+intensity);
      // Fine outer rim keeps the neural mass visibly spherical over bright UI layers.
      g.beginPath();g.arc(cx,cy,SPHERE*scale*1.015,0,TAU);
      g.strokeStyle='#ff7440';g.lineWidth=Math.max(.55,scale*1.15);
      g.globalAlpha=.075+intensity*.13;g.stroke();
      // Twin traces follow speech energy, orbiting only during inference.
      if(phase==='thinking'||phase==='response'||phase==='listening'){
        const busy=phase==='thinking', level=busy?.4:Math.min(1,v+listenInput);
        const angle=busy&&!reduced()?clock*1.65:0;
        g.save();
        g.strokeStyle=phase==='listening'?'#65e5ff':busy?'#ffba58':'#ff5539';
        g.lineCap='round';
        for(let k=0;k<2;k++){
          const mid=angle+k*Math.PI;
          for(let j=0;j<7;j++){
            const start=mid+(j-3)*.106*(1+level);
            g.globalAlpha=(.35+.55*level)*(1-Math.abs(j-3)*.19);
            g.lineWidth=Math.max(1,scale*(1.6+level*2.7));
            g.beginPath();g.arc(cx,cy,SPHERE*scale*1.046,start-.035,start+.035);g.stroke();
          }
        }
        g.restore();
      }
      drawRing(true);
      for(const bucket of bins)bucket.length=0;
      for(const e of edges){
        const a=P[e.i],b=P[e.j], z=clamp((a.z+b.z+300)/600,0,1);
        bins[Math.min(6,(z*7)|0)].push(e);
      }
      g.strokeStyle='#e65326';g.lineWidth=Math.max(.45,scale*.71);
      for(let j=0;j<bins.length;j++){
        g.globalAlpha=.037+.032*j+(phase==='thinking'?.035:0)+listenInput*.11;
        g.beginPath();for(const e of bins[j]){const a=P[e.i],b=P[e.j];g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);}g.stroke();
      }
      sorted.sort((a,b)=>P[a].z-P[b].z);
      for(const i of sorted){
        const a=P[i],n=nodes[i],d=clamp((a.z+150)/300,0,1),heat=clamp(n.glow,0,1.6);
        const s=(6.3+4.0*d+heat*8.3)*scale*a.p;
        spriteAt(heat>.26?sprites.heat:sprites.nerve,a.x,a.y,s,.31+.29*d+heat*.39);
      }
      for(const p of pulses){
        const from=P[p.from], to=P[p.to], at=clamp(p.t/p.span,0,1),depth=clamp((from.z+to.z+300)/600,0,1);
        for(let k=4;k>=0;k--){
          const q=clamp(at-k*.050,0,1), x=from.x+(to.x-from.x)*q,y=from.y+(to.y-from.y)*q;
          spriteAt(sprites.nerveDot,x,y,(10-k*.65+depth*4)*scale,(.91-k*.169)*(.50+depth*.39));
        }
      }
      drawRing(false);
      spriteAt(sprites.core,cx,cy,(45*breath+21*impact+28*v+14*startReply+26*listenInput)*scale,.83+intensity);
      paintBolts();
      g.globalAlpha=1;g.globalCompositeOperation='source-over';
    }
    function frameTick(now){
      frame=0;if(destroyed||doc.hidden)return;
      frame=w.requestAnimationFrame(frameTick);
      if(last===0)last=now-16.67;
      const delta=Math.max(0,(now-last)/1000);last=now;clock+=delta;
      demoStep();
      if(phase==='arrival'&&clock-phaseAt>=FULL_ARRIVAL)setPhase('thinking');
      if(reduced()){
        if(fresh){project();paint(0);}
        return;
      }
      if(now-drawAt+1<1000/fps)return;
      const step=clamp((now-(drawAt||now-16.67))/1000,.006,.085);drawAt=now;
      tilt=.40+.10*Math.sin(clock*.39);
      rotation+=step*(phase==='thinking'?.288:.168);
      project();sample(step);stepPulses(step);
      const fade=Math.pow(.94,step*60);
      for(const n of nodes)n.glow*=fade;
      for(let i=bolts.length-1;i>=0;i--){
        const b=bolts[i];b.age+=step;
        if(b.age>=b.life){bolts[i]=bolts[bolts.length-1];bolts.pop();}
      }
      paint(step);
    }
    function visibility(){
      if(doc.hidden){if(frame)w.cancelAnimationFrame(frame);frame=0;last=drawAt=0;}
      else if(!frame&&!destroyed){fresh=true;frame=w.requestAnimationFrame(frameTick);}
    }
    function motionChange(){
      pulses.length=births.length=bolts.length=0;
      for(const n of nodes)n.glow=0;
      fresh=true;
    }
    const observer=typeof w.ResizeObserver==='function'?new w.ResizeObserver(resize):null;
    observer?.observe(canvas);
    w.addEventListener('resize',resize,{passive:true});
    doc.addEventListener('visibilitychange',visibility);
    motion?.addEventListener?.('change',motionChange);
    project();resize();visibility();

    return Object.freeze({
      onUserSpeechStart:()=>manual('listening'),
      onUserSpeechEnd:()=>manual('arrival'),
      onThinkingStart:()=>{
        endDemo();
        // Keep the arrival flourish, but do not delay application work.
        if(phase!=='arrival')setPhase('thinking');
      },
      onResponseStart:(audioElementOuStream)=>manual('response',audioElementOuStream),
      onResponseEnd:()=>manual('idle'),
      unlockAudio,
      simulateExchange:demo,
      cancelDemo:()=>{endDemo();setPhase('idle');},
      get phase(){return phase;},
      getStats:()=>({
        phase,neurons:count,links:edges.length,averageDegree:avgDegree,maxDegree:Math.max(...nodes.map(n=>n.adj.length)),
        longestLink:Math.sqrt(Math.max(0,...edges.map(e=>e.d2))),pulses:pulses.length,bolts:bolts.length,
        pulsesCreated:totalPulses,boltsCreated:totalBolts,peakPulses:maximumPulsesSeen,frames:drawCount,volume,
        rms:measuredRms,audio:audioKind,demo:demoAt!==null,reducedMotion:reduced(),size:[width,height,canvas.width,canvas.height]
      }),
      destroy:()=>{
        if(destroyed)return;destroyed=true;
        if(frame)w.cancelAnimationFrame(frame);frame=0;
        observer?.disconnect();clearAudio();
        w.removeEventListener('resize',resize);doc.removeEventListener('visibilitychange',visibility);
        motion?.removeEventListener?.('change',motionChange);
      }
    });
  }
  if(typeof module==='object'&&module.exports)module.exports={createKittBrain};
  else world.createKittBrain=createKittBrain;
})(typeof window==='object'?window:globalThis);


;
(() => {
  'use strict';
  const canvas=document.querySelector('#orb');
  if(!canvas||document.body.dataset.stage!=='kyronext+'||!window.createKittBrain)return;
  const reply=document.querySelector('#rom-reply-audio');
  const label=document.querySelector('#orb-status'), meter=document.querySelector('#cedric-mic-vu');
  const listenLevel=()=>Math.min(1,Math.max(0,((meter?.value||0)-.033)*2.65));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const modes={idle:'idle',listening:'listen',arrival:'arrive',thinking:'think',response:'speak'};
  const labels={idle:'En veille',listening:'KITT écoute',arrival:'Phrase reçue',thinking:'KITT réfléchit',response:'KITT parle'};
  const brain=window.createKittBrain(canvas,{fps:24,listenLevel,onPhaseChange(phase){
    document.body.dataset.orbMode=modes[phase];
    canvas.dataset.phase=phase;
    if(label&&label.textContent!==labels[phase])label.textContent=labels[phase];
  }});
  canvas.dataset.renderer='cerveau-de-kitt';
  const clips=new Map(),seenReplies=new Set(),win=.024;
  const tag=(d,o)=>String.fromCharCode(d.getUint8(o),d.getUint8(o+1),d.getUint8(o+2),d.getUint8(o+3));
  // Measure the WAV we already have. Never route or alter audio, and never read the microphone.
  const pendingEnvelopes=new Map();
  let envelopeTask=false;
  const idleTask=fn=>typeof requestIdleCallback==='function'
    ?requestIdleCallback(fn,{timeout:90}):setTimeout(fn,16);
  function prepare(source,bytes){
    if(!source||!bytes||bytes.byteLength<44||bytes.byteLength>3000000)return false;
    seenReplies.add(source);
    if(seenReplies.size>36)seenReplies.delete(seenReplies.values().next().value);
    if(document.hidden)return false;
    pendingEnvelopes.set(source,bytes);
    while(pendingEnvelopes.size>4)pendingEnvelopes.delete(pendingEnvelopes.keys().next().value);
    if(!envelopeTask){
      envelopeTask=true;idleTask(scanPending);
    }
    return true;
  }
  function scanPending(){
    envelopeTask=false;
    if(document.hidden){pendingEnvelopes.clear();return;}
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
    clips.set(source,{values,period:block/rate});
    if(clips.size>18)clips.delete(clips.keys().next().value);
    return true;
  }
  let thinking=document.body.classList.contains('kitt-working'), listening=false, finalizing=false, endTimer=0;
  let audioLive=false;
  // Sample the exact WAV under the unchanged player, at its current playback time.
  // Never reroute the player: in particular, its existing mobile unlock and ducking stay intact.
  let raw=0;
  function replyLevel(){
    const src=reply?.currentSrc||reply?.src;
    const clip=src&&clips.get(src);
    const active=Boolean(audioLive&&reply&&!reply.paused&&!reply.ended&&!reply.muted&&reply.volume>0);
    return {active,raw:active&&clip?(clip.values[Math.floor(reply.currentTime/clip.period)]||0)*reply.volume:0};
  }
  const signal={fftSize:32,getFloatTimeDomainData(out){raw=replyLevel().raw;out.fill(raw)}};
  Object.defineProperty(window,'KyronexOrb',{configurable:true,value:{prepare,replyLevel,current:()=>{
    const s=brain.getStats();return {...s,mode:modes[s.phase],raw,energy:s.volume,listenLevel:s.phase==='listening'?listenLevel():0};
  }}});
  function stopReplyLater(){
    audioLive=false;
    raw=0;
    clearTimeout(endTimer);
    endTimer=setTimeout(()=>{
      if(audioLive)return;
      if(listening)brain.onUserSpeechStart();
      else if(finalizing){if(brain.phase==='response')brain.onUserSpeechEnd();}
      else if(thinking)brain.onThinkingStart();
      else brain.onResponseEnd();
    },200);
  }
  reply?.addEventListener('playing',()=>{
    const src=reply.currentSrc||reply.src;
    // Ignore the short silent WAV used for first-touch autoplay unlock.
    if(!seenReplies.has(src))return;
    audioLive=true;
    clearTimeout(endTimer);
    brain.onResponseStart(signal);
  });
  for(const name of ['ended','pause','error','emptied','waiting']){
    reply?.addEventListener(name,()=>{
      if(audioLive||brain.phase==='response')stopReplyLater();
    });
  }
  document.addEventListener('kyronex:chat-start',()=>{
    thinking=true;listening=false;finalizing=false;
    if(!audioLive)brain.onThinkingStart();
  });
  document.addEventListener('kyronex:chat-idle',()=>{
    thinking=false;
    if(!audioLive&&brain.phase!=='response'&&!listening&&!finalizing)brain.onResponseEnd();
  });
  document.addEventListener('kyronex:visual-speech-start',()=>{
    listening=true;finalizing=false;
    if(!audioLive)brain.onUserSpeechStart();
  });
  document.addEventListener('kyronex:visual-speech-end',()=>{
    if(finalizing)return;
    listening=false;finalizing=true;
    if(!audioLive)brain.onUserSpeechEnd();
  });
  document.addEventListener('kyronex:visual-speech-reset',()=>{
    listening=false;finalizing=false;
    if(!thinking&&!audioLive&&brain.phase==='listening')brain.onResponseEnd();
    // An accepted microphone transcript is submitted immediately after reset.
    if(!thinking&&!audioLive&&(brain.phase==='arrival'||brain.phase==='thinking'))
      setTimeout(()=>{if(!thinking&&!listening&&!finalizing&&!audioLive&&brain.phase!=='response')brain.onResponseEnd();},950);
  });
  window.addEventListener('pagehide',e=>{if(!e.persisted){clearTimeout(endTimer);brain.destroy();}});
})();
