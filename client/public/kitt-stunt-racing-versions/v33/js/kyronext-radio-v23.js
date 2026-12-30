/* KYRONEXT original MOD radio, no autoplay and no external tracks. */
(function(){
'use strict';
const TRACKS=[
 {title:'OVERDRIVE RADIO V26',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Overdrive_Radio_V26_Original.mod'},
 {title:'SUNRISE DRIVE',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Sunrise_Drive_Original.mod'},
 {title:'ROADLIGHT',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Roadlight_Original.mod'},
 {title:'AURORA A',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Aurora_A.mod'},
 {title:'AURORA B',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Aurora_B.mod'},
 {title:'TURBO RALLY',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Turbo_Rally_Original.mod'},
 {title:'NIGHT RUN V3',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Night_Run_V3_Original.mod'},
 {title:'NIGHT RUN ORIGINAL',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Night_Run_Original_ProTracker.mod'},
 {title:'XMAS 2026',artist:'MANIX // KYRONEXT',file:'KYRONEXT_Noel_2026_Amiga_ProTracker.mod'}
];
let idx=0,ctx=null,gain=null,node=null,handle=null,ready=null,running=false,loading=false,generation=0,gainValue=.55,pos=0,duration=0;
const mods=new Map();
try{let i=Number(sessionStorage.getItem('kx26-radio-track'));if(Number.isInteger(i)&&i>=0&&i<TRACKS.length)idx=i;let v=sessionStorage.getItem('kx24-radio-volume');if(v!==null)gainValue=Math.max(0,Math.min(1,Number(v)||0))}catch(e){}
const $all=r=>document.querySelectorAll('.kx-radio [data-radio="'+r+'"]');
const clock=t=>{t=Math.max(0,Math.floor(t||0));return Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toString().padStart(2,'0')};
function ui(){
 $all('title').forEach(x=>x.textContent=TRACKS[idx].title);$all('station').forEach(x=>x.textContent=String(idx+1).padStart(2,'0')+' / '+String(TRACKS.length).padStart(2,'0'));
 $all('artist').forEach(x=>x.textContent=TRACKS[idx].artist);
 $all('play').forEach(x=>{x.textContent=loading?'...':running?'II':'PLAY';x.setAttribute('aria-pressed',String(running));x.disabled=loading});
 $all('position').forEach(x=>x.textContent=clock(pos)+' / '+clock(duration));
 $all('volume').forEach(x=>x.value=Math.round(gainValue*100));
 $all('status').forEach(x=>x.textContent=loading?'CHARGEMENT':running?'PAULA A500 / MOD':'RADIO EN PAUSE');
 if(!document.body.classList.contains('retro-race-mode'))for(const id of ['btn-music','btn-music-pause']){const b=document.getElementById(id);if(b)b.textContent='MUSIQUE : '+(running?'ON':'OFF')}
}
function enableAudio(){
 if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();gain=ctx.createGain();gain.gain.value=gainValue;gain.connect(ctx.destination)}
 if(ctx.state==='suspended')ctx.resume().catch(()=>{});
}
function getEngine(){
 if(!ready){ready=new Promise((resolve,reject)=>{if(window.KyronextPaula){window.KyronextPaula.then(resolve,reject);return}let s=document.createElement('script');s.src='audio/radio/paula-runtime.js?v=20261230-v23';s.async=true;s.onload=()=>window.KyronextPaula.then(resolve,reject);s.onerror=()=>reject(Error('Moteur Paula inaccessible'));document.head.append(s)}).catch(e=>{ready=null;throw e})}return ready
}
async function getMod(i){if(!mods.has(i)){let res=await fetch('audio/radio/'+TRACKS[i].file);if(!res.ok)throw Error('MOD introuvable');mods.set(i,new Uint8Array(await res.arrayBuffer()))}return mods.get(i)}
function detach(){if(node){node.onaudioprocess=null;try{node.disconnect()}catch(e){}node=null}}
function pause(){generation++;loading=false;running=false;detach();ui()}
function reset(){pause();if(handle){handle.close();handle=null}pos=duration=0;ui()}
async function play(){
 if(running||loading)return;enableAudio();let serial=++generation;loading=true;ui();
 try{if(!handle){const [api,b]=await Promise.all([getEngine(),getMod(idx)]);if(serial!==generation)return;handle=api.open(b,'a500',-1);duration=handle.duration()}
 if(serial!==generation)return;node=ctx.createScriptProcessor(2048,0,2);let stamp=0;
 node.onaudioprocess=e=>{let l=e.outputBuffer.getChannelData(0),r=e.outputBuffer.getChannelData(1);if(!running||!handle){l.fill(0);r.fill(0);return}try{handle.read(ctx.sampleRate,l,r);if(++stamp%4===0){pos=handle.position().seconds;ui()}}catch(err){pause();$all('status').forEach(x=>x.textContent='ERREUR AUDIO')}};
 running=true;loading=false;node.connect(gain);ui();
 }catch(e){if(serial!==generation)return;pause();$all('status').forEach(x=>x.textContent='ERREUR : '+e.message)}
}
function choose(next){let was=running||loading;reset();idx=(next+TRACKS.length)%TRACKS.length;try{sessionStorage.setItem('kx26-radio-track',String(idx))}catch(e){}ui();if(was)play()}
function toggle(){if(running||loading)pause();else play()}
function bind(){
 $all('prev').forEach(x=>x.addEventListener('click',()=>choose(idx-1)));$all('next').forEach(x=>x.addEventListener('click',()=>choose(idx+1)));$all('play').forEach(x=>x.addEventListener('click',toggle));$all('volume').forEach(x=>x.addEventListener('input',e=>{gainValue=Number(e.target.value)/100;try{sessionStorage.setItem('kx24-radio-volume',String(gainValue))}catch(e){}if(gain)gain.gain.setTargetAtTime(gainValue,ctx.currentTime,.02);ui()}));ui();
}
window.addEventListener('pagehide',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.KXRadio={toggle,pause,reset,isOn:()=>running,select:choose,tracks:TRACKS,debug:()=>({idx,running,loading,pos,duration,volume:gainValue,cache:mods.size})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
