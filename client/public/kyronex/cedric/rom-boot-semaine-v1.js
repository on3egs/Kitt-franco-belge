'use strict';
const bootRomProfiles=Object.freeze([
  ['8080',40,['ROM 01 / 1982','MATRICE ASCII : ACTIVE','SCAN MÉMOIRE BASSE ........ OK','REGISTRES A / B / C / D .... OK','BUS ADRESSES : 16 BITS','BALAYAGE DU TAMPON CRT ..... OK','SYNCHRO LIGNE / TRAME ....... OK','CHARGEMENT DU MODULE VOCAL 8080','VOIX PROVISOIRE : MISE AU POINT','INITIALISATION DU CANAL CÉDRIC','KITT / PRÊT · VÉRIFICATION DE LA LIAISON']],
  ['8086',30,['ROM 02 / 8086','AUTOTEST : OK','La console accélère.','KITT / SYNC']],
  ['80186',23,['ROM 03 / 80186','BUS MÉMOIRE : PRÊT','Le texte et la voix gagnent en clarté.','KITT / SYNC']],
  ['286',16,['ROM 04 / 286','MATRICE ANIMÉE : PRÊTE','Initialisation de l’affichage.','KITT / SYNC']],
  ['386',12,['ROM 05 / 386','MOTEUR GRAPHIQUE : PRÊT','Vérification de la liaison.','KITT / SYNC']],
  ['486',8,['ROM 06 / 486','INTERFACE : PRÊTE','Réponse sans délai ajouté.','KITT / SYNC']],
  ['KYRONEXT',5,['ROM 07 / KYRONEXT','CONSOLE : PRÊTE','Fin de la séquence de démarrage.']],
  ['KYRONEXT+',5,['ROM 08 / KYRONEXT+','POSTE DE PILOTAGE : PRÊT','LIAISON JETSON : VÉRIFICATION']]
].map(Object.freeze));
if(typeof module!=='undefined')module.exports={bootRomProfiles};

if(typeof document!=='undefined')(() => {
  const box=document.querySelector('#rom-boot'), log=document.querySelector('#rom-boot-log');
  if(!box||!log)return;
  const i=typeof romVoiceDay==='function'?romVoiceDay():0;
  const [cpu,step,lines]=bootRomProfiles[i];
  const script=lines.map((l,n)=>n?'> '+l:l).join('\n');
  box.dataset.cycle=cpu;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let ctx, samples, lastBeat=-1, cursor=0, done=false, audibleBoot=false, replayed=false, chatStarted=false, audioUnlocked=false;
  function buildSample(strike) {
    const rate=ctx.sampleRate;
    const buffer=ctx.createBuffer(1,Math.ceil(rate*.047),rate), data=buffer.getChannelData(0);
    let seed=strike?9277:7817, previous=0;
    for(let n=0;n<data.length;n++){
      const t=n/rate;
      seed=(Math.imul(seed,1664525)+1013904223)|0;
      const white=seed/2147483648, high=white-previous*.64;
      previous=white;
      const attack=Math.min(1,t/.0007);
      const shell=Math.sin(2*Math.PI*(strike?690:910)*t)*Math.exp(-t*112);
      const metal=Math.sin(2*Math.PI*1430*t)*Math.exp(-t*156);
      const tail=t>.010?Math.sin(2*Math.PI*260*t)*Math.exp(-(t-.010)*160):0;
      data[n]=attack*(high*Math.exp(-t*100)*.53+shell*.32+metal*.18+tail*.09);
    }
    return buffer;
  }
  function tick(kind='key') {
    if(!ctx||ctx.state!=='running'||document.hidden)return false;
    const t=ctx.currentTime;
    if(t-lastBeat<.021)return false;
    lastBeat=t;
    try{
      samples??=[buildSample(false),buildSample(true)];
      const line=kind==='return', source=ctx.createBufferSource(), gain=ctx.createGain();
      source.buffer=samples[line?1:0];
      source.playbackRate.value=line ? .82 : .90+Math.random()*.22;
      gain.gain.value=(i===0?1:i<3 ? .84 : .68)*(line ? .59 : .49);
      source.connect(gain);gain.connect(ctx.destination);
      source.onended=()=>{source.disconnect();gain.disconnect();};
      source.start();return true;
    }catch{return false;}
  }
  function context(){
    try{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
      ctx??=new AC();
      return ctx;
    }catch{return null;}
  }
  function finish(){
    done=true;box.classList.remove('boot-running');
    if(audibleBoot)tick('return');
    document.dispatchEvent(new Event('kyronex:boot-ready'));
  }
  function animate() {
    cursor=0;done=false;log.textContent='';box.classList.add('boot-running');
    function put(){
      cursor=Math.min(script.length,cursor+(i>=5?2:1));
      const ch=script[cursor-1];
      log.textContent=script.slice(0,cursor);log.scrollTop=log.scrollHeight;
      if(ch==='\n'||/\S/.test(ch||'')) audibleBoot=tick(ch==='\n'?'return':'key')||audibleBoot;
      if(cursor<script.length)setTimeout(put,step+(ch==='\n'?145:0));
      else finish();
    }
    setTimeout(put,i===0?180:60);
  }
  if(reduce.matches){log.textContent=script;queueMicrotask(finish);}
  else animate();
  function gesture(){
    const c=context();if(!c)return;
    const after=()=>{
      if(c.state!=='running'||audioUnlocked)return;
      audioUnlocked=true;
      if(reduce.matches){
        tick('key');
        setTimeout(()=>tick('return'),85);
      }else if(done&&!audibleBoot&&!replayed&&!chatStarted){
        replayed=true;animate();
      }else{
        tick('key');
      }
    };
    if(c.state==='running'){after();return;}
    // Do not wait on a resume from pointerdown: on touch platforms it
    // can remain pending until the later, trusted pointerup or click.
    try{Promise.resolve(c.resume()).then(after,()=>{});}catch{}
  }
  for(const name of ['pointerdown','pointerup','touchend','click'])document.addEventListener(name,gesture,{capture:true,passive:true});
  document.addEventListener('keydown',gesture,true);
  document.addEventListener('kyronex:chat-start',()=>{chatStarted=true;});
  document.addEventListener('kyronex:type-beat',()=>tick());
  document.addEventListener('kyronex:stage',e=>{
    if(!done)return;
    const [label,,entries]=bootRomProfiles[e.detail.index];
    box.dataset.cycle=label;
    log.textContent=entries.map((l,n)=>n?'> '+l:l).join('\n');
  });

  // If the site already has autoplay permission, no gesture is needed.
  context();
})();
