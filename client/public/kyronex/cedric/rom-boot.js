'use strict';
const bootRomProfiles=Object.freeze([
  ['8080',43,'ROM 01 / 1982','MATRICE ASCII : ACTIVE','Chargement du module de voix provisoire...'],
  ['8086',30,'ROM 02 / 8086','AUTOTEST : OK','La console accélère.'],
  ['80186',23,'ROM 03 / 80186','BUS MÉMOIRE : PRÊT','Le texte et la voix gagnent en clarté.'],
  ['286',16,'ROM 04 / 286','MATRICE ANIMÉE : PRÊTE','Initialisation de l’affichage.'],
  ['386',12,'ROM 05 / 386','MOTEUR GRAPHIQUE : PRÊT','Vérification de la liaison.'],
  ['486',8,'ROM 06 / 486','INTERFACE : PRÊTE','Réponse sans délai ajouté.'],
  ['KYRONEXT',5,'ROM 07 / KYRONEXT','CONSOLE : PRÊTE','Fin de la séquence de démarrage.']
].map(Object.freeze));
if(typeof module!=='undefined')module.exports={bootRomProfiles};
if(typeof document!=='undefined')(() => {
  const box=document.querySelector('#rom-boot'), log=document.querySelector('#rom-boot-log');
  const replay=document.querySelector('#rom-boot-replay'), mute=document.querySelector('#rom-boot-sound'), hint=document.querySelector('#rom-boot-hint');
  if(!box||!log||!replay||!mute||!hint)return;
  const i=typeof romVoiceDay==='function'?romVoiceDay():0;
  const [cpu,step,model,line,last]=bootRomProfiles[i];
  const script=[model,'> '+line,'> '+last,'> KITT / SYNC'].join('\n');
  box.dataset.cycle=cpu;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let timer=0, ctx, armed=false, lastBeat=0;
  function tick(bright=false) {
    if(!armed||!ctx||ctx.state!=='running')return;
    if(ctx.currentTime-lastBeat<.032)return;lastBeat=ctx.currentTime;
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=i<3?'square':'triangle';o.frequency.setValueAtTime(bright?510:170+(Math.random()*490),t);
    o.frequency.exponentialRampToValueAtTime(bright?320:130,t+.027);
    g.gain.setValueAtTime(bright?.027:.016,t);g.gain.exponentialRampToValueAtTime(.0001,t+.032);
    o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.035);
  }
  async function enable() {
    try{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error();
      ctx??=new AC();
      await ctx.resume();armed=ctx.state==='running';
    }catch{armed=false;}
    mute.setAttribute('aria-pressed',String(armed));mute.textContent=armed?'Couper le cliquetis':'Activer le cliquetis';
    hint.textContent=armed?'Cliquetis activé.':'Le navigateur n’a pas activé le son.';
  }
  function run(withAudio=false) {
    clearTimeout(timer);
    if(reduce.matches&&!withAudio){log.textContent=script;box.classList.remove('boot-running');return;}
    log.textContent='';box.classList.add('boot-running');let cursor=0;
    function put(){
      cursor=Math.min(script.length,cursor+(i>=5?2:1));
      log.textContent=script.slice(0,cursor);
      if(withAudio&&/[^\s]/.test(script[cursor-1]||''))tick();
      if(cursor<script.length)timer=setTimeout(put,step+(script[cursor-1]==='\n'?125:0));
      else {box.classList.remove('boot-running');if(withAudio)tick(true);}
    }
    timer=setTimeout(put,i===0?180:60);
  }
  replay.onclick=async()=>{await enable();run(armed);};
  mute.onclick=async()=>{if(!armed){await enable();tick(true);return;}armed=false;mute.setAttribute('aria-pressed','false');mute.textContent='Activer le cliquetis';hint.textContent='Cliquetis coupé.';};
  document.addEventListener('kyronex:type-beat',()=>tick());
  run();
})();
