(function(K){
'use strict';
const clamp=x=>Math.max(0,Math.min(1,x));
const phase=(t,a,b)=>clamp((t-a)/(b-a));
const ease=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;
const line='Super, KR95… Je le déteste. Il a encore réussi.';
const captions=[
 [0,'Michael est sonné. KR95 intervient.'],
 [1.7,'Franck · KR95 ouvre le hayon de son K‑4000.'],
 [3.2,'Franck met Michael à l’abri.'],
 [5.55,'Le hayon se referme. Le K‑4000 repart.'],
 [6.8,'KARR : « '+line+' »']
];
let image, voice, voiceTried=false;
function enabled(){
 return K.storage.settings.voiceMode!=='visual' && !K.audio.muted && K.storage.settings.volume>0;
}
function resetVoice(){
 if(voice){voice.pause();voice=null;}
 voiceTried=false;
}
function tickVoice(t,reduced){
 if(!enabled()){
  if(voice&&!voice.paused)voice.pause();
  return;
 }
 if(!voiceTried && t>=(reduced?.65:6.8)){
  voiceTried=true;
  voice=new Audio('audio/karr/rescue-fr.wav');
  voice.volume=Math.min(1,K.storage.settings.volume*.08);
  const started=voice.play();if(started?.catch)started.catch(()=>{});
 }
 if(voice&&!voice.paused)voice.volume=Math.min(1,K.storage.settings.volume*.08);
}
function voiceState(){
 return voice?{playing:!voice.paused && !voice.ended,duration:voice.duration}:null;
}
function load(){
 if(!image){image=new Image();image.src='assets/kr95-cameo.jpg';}
}
function key(t){return captions.reduce((i,step,n)=>t>=step[0]?n:i,0);}
function caption(t){return captions[key(t)][1];}
function shape(ctx,points,color){
 ctx.fillStyle=color;ctx.beginPath();
 points.forEach(([x,y],i)=>{if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
 ctx.closePath();ctx.fill();
}
function wheel(ctx,x,y){
 ctx.fillStyle='#080b12';ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#657385';ctx.lineWidth=2;ctx.stroke();
 ctx.fillStyle='#91a5b5';ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
}
function car(ctx,x,y,red,hatch){
 ctx.save();ctx.translate(x,y);
 ctx.fillStyle='#050910a8';ctx.beginPath();ctx.ellipse(0,5,106,13,0,0,Math.PI*2);ctx.fill();
 const body=ctx.createLinearGradient(0,-36,0,0);
 body.addColorStop(0,red?'#ff8b76':'#596477');
 body.addColorStop(.39,red?'#d82a43':'#222c3c');
 body.addColorStop(1,red?'#690f28':'#111722');
 ctx.fillStyle=body;ctx.beginPath();
 ctx.moveTo(-92,0);ctx.quadraticCurveTo(-108,-7,-96,-19);
 ctx.lineTo(-64,-27);ctx.lineTo(-40,-52);ctx.quadraticCurveTo(-32,-58,-19,-58);
 ctx.lineTo(32,-55);ctx.quadraticCurveTo(49,-51,72,-31);
 ctx.quadraticCurveTo(109,-26,112,-13);ctx.quadraticCurveTo(116,-2,96,2);
 ctx.lineTo(-94,2);ctx.closePath();ctx.fill();
 shape(ctx,[[-59,-29],[-36,-50],[-11,-51],[-11,-30]],'#172e49');
 shape(ctx,[[-6,-51],[32,-49],[63,-31],[-6,-30]],'#335571');
 ctx.fillStyle=red?'#ffcdb4':'#e54849';ctx.fillRect(88,-20,17,3);
 ctx.fillStyle=red?'#ff746d':'#fa754f';ctx.fillRect(-96,-14,11,4);
 wheel(ctx,-61,0);wheel(ctx,69,0);
 if(hatch>0){
  shape(ctx,[[-95,-19],[-52,-23],[-53,-35],[-78,-42]],'#160f23');
  ctx.save();ctx.translate(-48,-34);ctx.rotate(.91*hatch);
  shape(ctx,[[0,0],[-50,10],[-52,15],[0,6]],red?'#fa6371':'#4c667d');
  ctx.restore();
 }
 ctx.restore();
}
function figure(ctx,x,y,who,tilt,step){
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
 ctx.strokeStyle=who==='franck'?'#ffba67':'#96b1d1';ctx.lineWidth=8;ctx.lineCap='round';
 ctx.beginPath();
 const k=Math.sin(step)*5;
 ctx.moveTo(-7,-16);ctx.lineTo(-10+k,0);
 ctx.moveTo(7,-16);ctx.lineTo(9-k,0);
 ctx.moveTo(-9,-32);ctx.lineTo(-17,-18+k);
 ctx.moveTo(9,-32);ctx.lineTo(17,-19-k);
 ctx.stroke();
 shape(ctx,[[-12,-38],[12,-38],[10,-15],[-10,-15]],who==='franck'?'#4c7893':'#172534');
 ctx.fillStyle='#f0bd93';ctx.beginPath();ctx.arc(0,-46,10,0,Math.PI*2);ctx.fill();
 if(who==='franck'&&image?.complete&&image.naturalWidth){
  ctx.save();ctx.beginPath();ctx.arc(0,-46,10,0,Math.PI*2);ctx.clip();
  const sz=Math.min(image.naturalWidth,image.naturalHeight);
  ctx.drawImage(image,(image.naturalWidth-sz)/2,(image.naturalHeight-sz)*.27,sz,sz,-10,-56,20,20);
  ctx.restore();
 }else if(who==='michael'){
  ctx.fillStyle='#64452d';ctx.beginPath();ctx.arc(0,-50,10,Math.PI,0);ctx.fill();
 }
 ctx.restore();
}
function draw(ctx,L,time,reduced){
 const t=reduced?(time<.6?4.65:7.35):time;
 const S=Math.min(L.w/520,L.windBottom/305);
 const W=L.w/S,H=L.windBottom/S;
 ctx.save();ctx.scale(S,S);ctx.translate(W/2-260,Math.max(6,H*.50-90));
 const fog=ctx.createLinearGradient(0,-117,0,180);
 fog.addColorStop(0,'#061322');fog.addColorStop(.7,'#162a3e');fog.addColorStop(1,'#291729');
 ctx.fillStyle=fog;ctx.fillRect(-W,-H,W*3,H*3);
 ctx.fillStyle='#c9ddec';for(let i=0;i<32;i++)ctx.fillRect((i*97%1000)-190,(i*39%170)-144,i%7?1:2,1);
 shape(ctx,[[-W,102],[-20,41],[54,59],[94,31],[147,54],[231,36],[291,59],[374,22],[462,70],[548,47],[W+520,86],[W+520,158],[-W,158]],'#223449');
 ctx.fillStyle='#101724';ctx.fillRect(-W,139,W*3,98);
 ctx.fillStyle='#c8ad7b';for(let i=-6;i<15;i++)ctx.fillRect(i*58,180,28,2);
 ctx.fillStyle='#644851';ctx.fillRect(-W,137,W*3,2);
 // A fixed two-car composition; the red coupé arrives from and exits to the right.
 const arrive=ease(phase(t,0.12,1.58)), depart=ease(phase(t,6.08,7.6));
 const redX=mix(700,385,arrive)+515*depart, rear=redX-88;
 const hatch=ease(phase(t,1.8,2.4))*(1-ease(phase(t,5.25,5.7)));
 car(ctx,109,149,false,.43*(1-ease(phase(t,2.5,2.85))));
 car(ctx,redX,154,true,hatch);
 const out=ease(phase(t,.68,1.55));
 if(t>=.62&&t<5.13){
  const carry=ease(phase(t,3.12,4.84)), insert=ease(phase(t,4.84,5.13));
  figure(ctx,mix(mix(85,168,out),rear-4,carry)+insert*25,mix(mix(141,150,out),128,carry)+insert*19,
   'michael',mix(.18,.93,out)-carry*.26,0);
 }
 if(t>=1.55&&t<5.92){
  const walk=ease(phase(t,1.7,3.12)),back=ease(phase(t,3.15,4.83)),stow=ease(phase(t,5.14,5.85));
  figure(ctx,mix(mix(redX+26,152,walk),rear-18,back)+stow*94,154,'franck',back*.15,t*8);
 }
 K.util.text(ctx,'SAUVETAGE  /  KR95',260,4,{size:24,weight:800,align:'center',color:'#ffe5a7',shadow:true});
 ctx.restore();
}
K.rescue={draw,caption,load,duration:12.25,line,resetVoice,tickVoice,voiceState};
})(window.KADIJA);
