'use strict';
const voiceProfiles=Object.freeze([
  ['8080','en',0.79,0.68],['8086','en',0.88,0.75],['80186','fr',0.89,0.82],
  ['286','fr',0.94,0.88],['386','fr',0.98,0.93],['486','fr',1,0.98],['KYRONEXT','fr',1,1]
].map(Object.freeze));
function romVoiceDay(now=new Date()){
  const p=new Intl.DateTimeFormat('fr-BE',{timeZone:'Europe/Brussels',year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now);
  const x=k=>Number(p.find(i=>i.type===k).value);
  return Math.max(0, Math.min(6,(Date.UTC(x('year'),x('month')-1,x('day'))-Date.UTC(2026,11,4))/86400000));
}
if(typeof module!=='undefined') module.exports={romVoiceDay,voiceProfiles};
if(typeof document!=='undefined') (() => {
  const box=document.querySelector('#rom-voice'), audio=document.querySelector('#rom-voice-audio'),
    listen=document.querySelector('#rom-voice-play'), toggle=document.querySelector('#rom-voice-toggle'),
    again=document.querySelector('#rom-voice-repeat'), status=document.querySelector('#rom-voice-status');
  if(!box||!audio||!listen||!toggle||!again||!status) return;
  const i=romVoiceDay(), [label,language,rate,pitch]=voiceProfiles[i];
  const synth=window.speechSynthesis;
  let latest='';
  box.querySelector('[data-voice-profile]').textContent='MODULE VOCAL · '+label;
  audio.src='./rom-voice-'+String(i+1).padStart(2,'0')+'.wav';
  listen.onclick=()=>{
    if(!audio.paused){audio.pause();audio.currentTime=0;listen.textContent='Écouter la voix du terminal';return;}
    synth?.cancel();
    audio.currentTime=0;
    audio.play().then(()=>{listen.textContent='Arrêter l’extrait';status.textContent='Extrait de la voix provisoire.';})
      .catch(()=>{status.textContent='Le son ne démarre pas. Réessaie avec le volume activé.';});
  };
  audio.addEventListener('ended',()=>{listen.textContent='Écouter la voix du terminal';});
  function say(){
    if(!latest||!synth||typeof SpeechSynthesisUtterance!=='function') {
      status.textContent='Lecture des réponses indisponible sur ce navigateur. L’extrait du terminal reste accessible.';return;
    }
    const local=synth.getVoices().filter(v=>v.localService);
    const voice=local.find(v=>v.lang.toLowerCase().startsWith(language)) || local.find(v=>v.lang.toLowerCase().startsWith('fr'));
    if(!voice){status.textContent='Ce navigateur ne propose pas de voix locale compatible.';return;}
    audio.pause();audio.currentTime=0;listen.textContent='Écouter la voix du terminal';
    const u=new SpeechSynthesisUtterance(latest);u.voice=voice;u.lang=voice.lang;u.rate=rate;u.pitch=pitch;
    u.onerror=e=>{if(e.error!=='interrupted'&&e.error!=='canceled')status.textContent='Lecture bloquée. Clique sur Réécouter la réponse.';};
    u.onstart=()=>{status.textContent='Lecture de la réponse du Jetson.';};
    u.onend=()=>{status.textContent='';};
    synth.cancel();synth.speak(u);
  }
  again.onclick=say;
  toggle.addEventListener('change',()=>{if(!toggle.checked)synth?.cancel();});
  document.addEventListener('kyronex:answer',e=>{
    if(typeof e.detail!=='string'||!e.detail.trim())return;
    latest=e.detail.slice(0,2500);again.hidden=false;if(toggle.checked)say();
  });
})();
