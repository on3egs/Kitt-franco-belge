'use strict';
const calendar1982=typeof module!=='undefined'?require('./semaine-1982-v1.js'):window.KyronexStage;
function romVoiceDay(now=new Date()){
  return calendar1982.stages.indexOf(calendar1982.select(now));
}
const voiceLabels=calendar1982.stages.map(p=>p.id);
if(typeof module!=='undefined') module.exports={romVoiceDay,voiceLabels};
if(typeof document!=='undefined') (() => {
  const box=document.querySelector('#rom-voice'), intro=document.querySelector('#rom-voice-audio'),
    reply=document.querySelector('#rom-reply-audio'), listen=document.querySelector('#rom-voice-play'),
    toggle=document.querySelector('#rom-voice-toggle'), again=document.querySelector('#rom-voice-repeat'), status=document.querySelector('#rom-voice-status');
  if(!box||!intro||!reply||!listen||!toggle||!again||!status) return;
  function applyVoice(){
    const stage=window.KyronexTimeline.current;
    intro.pause();
    listen.textContent='Écouter la voix du terminal';
    box.querySelector('[data-voice-profile]').textContent='MODULE VOCAL · '+stage.id;
    intro.src='./rom-voice-'+stage.voice+'.wav';
  }
  applyVoice();
  document.addEventListener('kyronex:stage',applyVoice);
  let clip='';
  function stopIntro(){
    intro.pause();intro.currentTime=0;listen.textContent='\u00c9couter la voix du terminal';
  }
  listen.onclick=()=>{
    if(!intro.paused){stopIntro();return;}
    reply.pause();intro.currentTime=0;
    intro.play().then(()=>{listen.textContent='Arr\u00eater l\u2019extrait';status.textContent='Extrait de la voix provisoire.';})
      .catch(()=>{status.textContent='Le son ne d\u00e9marre pas. R\u00e9essaie avec le volume activ\u00e9.';});
  };
  intro.addEventListener('ended',stopIntro);
  function say(){
    if(!clip)return;
    stopIntro();reply.currentTime=0;
    reply.play().then(()=>{status.textContent='Lecture de la v\u00e9ritable voix 8080.';})
      .catch(()=>{status.textContent='Lecture automatique bloqu\u00e9e : appuie sur \u25b6 ou R\u00e9\u00e9couter.';});
  }
  again.onclick=say;
  toggle.addEventListener('change',()=>{if(!toggle.checked)reply.pause();});
  document.addEventListener('kyronex:answer',e=>{
    reply.pause();reply.removeAttribute('src');reply.load();reply.hidden=true;again.hidden=true;
    if(clip){URL.revokeObjectURL(clip);clip='';}
    const b64=e.detail?.audio;
    if(typeof b64!=='string'||b64.length>1800000||b64.length<64||!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)){
      status.textContent=toggle.checked?'Le module 8080 n\u2019a pas fourni de son pour cette r\u00e9ponse.':'';
      return;
    }
    try{
      const data=Uint8Array.from(atob(b64),x=>x.charCodeAt(0));
      if(String.fromCharCode(...data.slice(0,4))!=='RIFF'||String.fromCharCode(...data.slice(8,12))!=='WAVE')throw Error();
      clip=URL.createObjectURL(new Blob([data],{type:'audio/wav'}));
      reply.src=clip;reply.hidden=false;again.hidden=false;status.textContent='';
      if(toggle.checked)say();
    }catch{status.textContent='Fichier audio 8080 indisponible.';}
  });

  let wantsIntro=false,introDone=false,hadQuestion=false;
  function automaticIntro(){
    if(!wantsIntro||introDone||hadQuestion||!toggle.checked||document.hidden)return;
    intro.play().then(()=>{introDone=true;listen.textContent='Arr\u00eater l\u2019extrait';}).catch(()=>{});
  }
  document.addEventListener('kyronex:boot-ready',()=>{wantsIntro=true;automaticIntro();});
  const firstSound=e=>{
    if(e.target===listen||e.target===toggle||e.target?.closest?.('form,[data-question]'))return;
    automaticIntro();
  };
  document.addEventListener('pointerdown',firstSound,{passive:true});
  document.addEventListener('keydown',firstSound);
  document.addEventListener('kyronex:chat-start',()=>{hadQuestion=true;stopIntro();});
  window.addEventListener('pagehide',e=>{if(!e.persisted&&clip)URL.revokeObjectURL(clip);});
})();
