'use strict';
const bootRomProfiles=Object.freeze([
  ['8080',40,['ROM 01 / 1982','MATRICE ASCII : ACTIVE','SCAN MÉMOIRE BASSE ........ OK','REGISTRES A / B / C / D .... OK','BUS ADRESSES : 16 BITS','BALAYAGE DU TAMPON CRT ..... OK','SYNCHRO LIGNE / TRAME ....... OK','CHARGEMENT DU MODULE VOCAL 8080','VOIX PROVISOIRE : MISE AU POINT','INITIALISATION DU CANAL CÉDRIC','KITT / PRÊT · VÉRIFICATION DE LA LIAISON']],
  ['8086',30,['ROM 02 / 8086','AUTOTEST : OK','La console accélère.','KITT / SYNC']],
  ['80186',23,['ROM 03 / 80186','BUS MÉMOIRE : PRÊT','Le texte et la voix gagnent en clarté.','KITT / SYNC']],
  ['286',16,['ROM 04 / 286','MATRICE ANIMÉE : PRÊTE','Initialisation de l’affichage.','KITT / SYNC']],
  ['386',12,['ROM 05 / 386','MOTEUR GRAPHIQUE : PRÊT','Vérification de la liaison.','KITT / SYNC']],
  ['486',8,['ROM 06 / 486','INTERFACE : PRÊTE','Réponse sans délai ajouté.','KITT / SYNC']],
  ['KYRONEXT',5,['ROM 07 / KYRONEXT','CONSOLE : PRÊTE','Fin de la séquence de démarrage.']]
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
  let ctx,lastBeat=-1,cursor=0,done=false,attempted=false;
  function tick(bright=false) {
    if(!ctx||ctx.state!=='running'||document.hidden)return;
    if(ctx.currentTime-lastBeat<.032)return;lastBeat=ctx.currentTime;
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=i<3?'square':'triangle';o.frequency.setValueAtTime(bright?510:170+(Math.random()*490),t);
    o.frequency.exponentialRampToValueAtTime(bright?320:130,t+.027);
    g.gain.setValueAtTime(bright ? .024 : .012,t);g.gain.exponentialRampToValueAtTime(.0001,t+.032);
    o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.035);
  }
  function enable(){
    try{
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      ctx??=new AC();
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
    }catch{}
  }
  function finish(){
    done=true;box.classList.remove('boot-running');tick(true);
    document.dispatchEvent(new Event('kyronex:boot-ready'));
  }
  if(reduce.matches){log.textContent=script;queueMicrotask(finish);}
  else{
    log.textContent='';box.classList.add('boot-running');
    function put(){
      cursor=Math.min(script.length,cursor+(i>=5?2:1));
      log.textContent=script.slice(0,cursor);
      if(/[^\s]/.test(script[cursor-1]||''))tick();
      if(cursor<script.length)setTimeout(put,step+(script[cursor-1]==='\n'?145:0));
      else finish();
    }
    setTimeout(put,i===0?180:60);
  }
  function gesture(){
    enable();
    if(done&&!attempted){attempted=true;tick(true);}
  }
  document.addEventListener('pointerdown',gesture,{passive:true});
  document.addEventListener('keydown',gesture);
  document.addEventListener('kyronex:type-beat',()=>tick());
  enable();
})();
