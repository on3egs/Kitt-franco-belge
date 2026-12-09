
'use strict';
(()=>{

const th={busy:false, direction:null, side:null, phase:"veille", active:[false,false,false,false,false,false], generation:0,timers:[]};
const thCfg=Object.freeze({gap:150,min:1,up:5000,down:4000,max:8000,sel:{driver:[5,6],passenger:[3,4],both:[3,4,5,6]}});
function thDraw(){
 const deck=document.getElementById('thAtlas');if(!deck)return;
 deck.dataset.phase=th.phase; deck.dataset.dir=th.direction||'none';
 deck.querySelectorAll('[data-th-pin]').forEach(x=>{const on=th.active[Number(x.dataset.thPin)-1];x.classList.toggle('is-on',on);x.setAttribute('aria-label',x.dataset.label+': '+(on?'actif':'inactif'));});
 const phase={veille:'Circuit au neutre',garde:'Neutre de sécurité · 150 ms',mouvement:'Vitre virtuelle en mouvement',retour:'Sélecteurs coupés · retour neutre',arret:'Arrêt immédiat · circuit au neutre'}[th.phase];
 deck.querySelector('[data-th-phase]').textContent=phase;
 deck.querySelector('[data-th-motion]').textContent=th.direction==='up'?'↑ MONTÉE':th.direction==='down'?'↓ DESCENTE':'— NEUTRE';
 deck.querySelectorAll('[data-th-side]').forEach(b=>b.setAttribute('aria-disabled',String(th.busy)));
 const draw=document.getElementById('atlas-drawing'); if(draw)draw.dataset.thMoving=String(th.phase==='mouvement');
 profileSync();
 if(armed) {
   state.left=th.phase==='mouvement'&&(th.side==='driver'||th.side==='both')?(th.direction==='up'?'montée':'descente'):'arrêt';
   state.right=th.phase==='mouvement'&&(th.side==='passenger'||th.side==='both')?(th.direction==='up'?'montée':'descente'):'arrêt';
   display(phase);
 }
}
function thClear(){th.generation++;th.timers.forEach(clearTimeout);th.timers=[];}
function thAfter(ms,fn){const g=th.generation;th.timers.push(setTimeout(()=>{if(g===th.generation)fn();},ms));}
function thHalt(){thClear();th.active.fill(false);th.busy=false;th.direction=null;th.side=null;th.phase='arret';thDraw();}
function thFinish(){
 if(!th.busy||th.phase==='retour')return;
 thClear();th.active.fill(false,2);th.phase='retour';thDraw();
 thAfter(thCfg.gap,()=>{th.active.fill(false);th.busy=false;th.direction=null;th.side=null;th.phase='veille';thDraw();});
}
function thMove(side,direction,requested){
 if(!Object.hasOwn(thCfg.sel,side)||!['up','down'].includes(direction))throw new Error('Sélection de vitre virtuelle invalide');
 if(th.busy)throw new Error('Une commande de vitre est déjà active ou en retour au neutre');
 const duration=requested===undefined?thCfg[direction]:Number(requested);
 if(!Number.isFinite(duration)||duration<thCfg.min)throw new Error('Durée virtuelle invalide');
 thClear();th.active.fill(false);th.busy=true;th.side=side;th.direction=direction;th.phase='garde';thDraw();
 thAfter(thCfg.gap,()=>{
   th.active[direction==='down'?0:1]=true;
   thCfg.sel[side].forEach(r=>th.active[r-1]=true);
   th.phase='mouvement';thDraw();
   thAfter(Math.min(duration,thCfg.max),thFinish);
 });
}
function thInit(){
 const d=document.getElementById('thAtlas');
 if(!d)return;
 d.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.hasAttribute('data-th-stop'))sendCommand('stop-all',{},b);
   else if(b.hasAttribute('data-th-window-stop'))sendCommand('windows/stop',{},b);
   else if(b.dataset.thSide)sendCommand('windows',{side:b.dataset.thSide,direction:b.dataset.thDir},b);
 });
 thDraw();
 window.addEventListener('pagehide',thHalt);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&th.busy)thHalt();});
}

const groups=[
 ['Éclairage',[['headOn','Allumer les phares','head',true],['headOff','Éteindre les phares','head',false],['scanOn','Allumer le scanner','scan',true],['scanOff','Éteindre le scanner','scan',false],['fogOn','Allumer les antibrouillards','fog',true],['fogOff','Éteindre les antibrouillards','fog',false]]],
 ['Vitres',[['leftUp','Monter vitre conducteur','left','montée'],['leftDown','Descendre vitre conducteur','left','descente'],['rightUp','Monter vitre passager','right','montée'],['rightDown','Descendre vitre passager','right','descente'],['bothUp','Monter les deux vitres','both','montée'],['bothDown','Descendre les deux vitres','both','descente'],['windowsStop','Arrêter les vitres','both','arrêt']]],
 ['Contact et habitacle',[['contactOn','Mettre le contact','contact',true],['start','Démarrage simulé','engine',true],['contactOff','Couper le moteur et le contact','contact',false],['trunk','Ouvrir le coffre','event','Coffre ouvert'],['lock','Verrouiller les portes','doors','verrouillées'],['unlock','Déverrouiller les portes','doors','déverrouillées'],['horn','Klaxonner','event','Klaxon simulé'],['accessOn','Activer l’accessoire','access',true],['accessOff','Désactiver l’accessoire','access',false]]]
];
const $=id=>document.getElementById(id);
let armed=false;
const initial=()=>({head:false,scan:false,fog:false,left:'arrêt',right:'arrêt',contact:false,engine:false,doors:'indéterminées',access:false});
let state=initial();const buttons=[];
function sendCommand(endpoint,body) {
 if(endpoint==='stop-all'){$('reset').onclick();return;}
 if(!armed){display('Démarre la simulation avant toute commande.');return;}
 try {
  if(endpoint==='windows/stop')thFinish();
  else if(endpoint==='windows')thMove(body.side,body.direction,undefined);
 } catch(e) {display(e.message);}
}
function display(msg){
 $('atlas-feedback').textContent=msg;
 $('activate').ariaPressed=String(armed);$('activate').textContent=armed?'Arrêter':'Démarrer';
 for(const [b,key,value] of buttons){b.disabled=!armed;if(typeof value==='boolean')b.ariaPressed=String(state[key]===value&&armed);}
 const on=v=>v?'allumé':'éteint';
 $('etat').textContent=msg+' | Phares : '+on(state.head)+' · Scanner : '+on(state.scan)+' · Antibrouillards : '+on(state.fog)+' · Vitres : '+state.left+' / '+state.right+' · Contact : '+on(state.contact)+' · Moteur : '+on(state.engine)+' · Portes : '+state.doors+' · Accessoire : '+on(state.access);
}
for (const [label,items] of groups){
 const heading=document.createElement('h2');heading.textContent=label;$('actions').append(heading);
 const grid=document.createElement('div');grid.className='grid';$('actions').append(grid);
 for (const [id,label,key,value] of items){
  const b=document.createElement('button');b.type='button';b.id=id;b.textContent=label;grid.append(b);buttons.push([b,key,value]);
  b.onclick=()=>{
   if(!armed)return;
   if(key==='event'){display(value+' (simulation)');return;}
   if(key==='engine'&&!state.contact){display('Simulation : mettre le contact d’abord');return;}
   if(id==='windowsStop'){sendCommand('windows/stop',{});return;}
   if(['left','right','both'].includes(key)){
    const side={left:'driver',right:'passenger',both:'both'}[key];
    sendCommand('windows',{side,direction:value==='montée'?'up':'down'});return;
   }
   state[key]=value;
   if(key==='contact'&&!value)state.engine=false;
   display(label+' (simulation)');
  };
 }
}
$('activate').onclick=()=>{armed=!armed;if(!armed){thHalt();state=initial();}else{th.phase='veille';thDraw();}display(armed?'Simulation démarrée':'Simulation arrêtée');};
$('reset').onclick=()=>{armed=false;thHalt();profileReset();state=initial();display('Simulation arrêtée et remise à zéro');};

const documented=[["Phares allumés", "headOn", "allume les phares|allume les feux|allume les lumières|mets les phares|active les lumières|phares on"], ["Phares éteints", "headOff", "éteins les phares|éteins les feux|éteins les lumières|coupe les feux|phares off"], ["Contact", "contactOn", "mets le contact"], ["Démarrage simulé", "start", "démarre la voiture|démarre le véhicule|démarre le moteur|lance le moteur|start la voiture"], ["Arrêt du moteur", "contactOff", "arrête le moteur|arrête la voiture|stoppe le moteur|coupe le moteur"], ["Vitre conducteur vers le bas", "leftDown", "baisse la vitre conducteur|ouvre la vitre conducteur|descends la vitre conducteur|vitre conducteur en bas|baisse la vitre gauche"], ["Vitre conducteur vers le haut", "leftUp", "remonte la vitre conducteur|ferme la vitre conducteur|monte la vitre conducteur|vitre conducteur en haut|remonte la vitre gauche"], ["Vitre passager vers le bas", "rightDown", "baisse la vitre passager|ouvre la vitre passager|descends la vitre passager|vitre passager en bas|baisse la vitre droite"], ["Vitre passager vers le haut", "rightUp", "remonte la vitre passager|ferme la vitre passager|monte la vitre passager|vitre passager en haut|remonte la vitre droite"], ["Deux vitres vers le bas", "bothDown", "baisse les deux vitres|ouvre les deux vitres|vitres en bas"], ["Deux vitres vers le haut", "bothUp", "remonte les deux vitres|ferme les deux vitres|vitres en haut"], ["Coffre ouvert", "trunk", "ouvre le coffre|ouvre le hayon|déverrouille le coffre"], ["Verrouillage", "lock", "ferme les portes|verrouille les portes|verrouille la voiture|verrouille le véhicule|ferme la voiture|lock la voiture"], ["Déverrouillage", "unlock", "ouvre les portes|déverrouille les portes|déverrouille la voiture|déverrouille le véhicule|ouvre la voiture|unlock le véhicule"], ["Klaxon", "horn", "klaxonne|klaxon|fais le klaxon"], ["Scanner", "scanOn", "allume le scanner"], ["Autres fonctions documentées (affichage seul)", null, "KITT, ouvre la porte|ferme la porte|stop la porte|ouvre la vitre|descends la vitre|ferme la vitre|monte la vitre|ouvre la fenêtre|ferme la fenêtre|ferme le coffre|ferme le hayon|verrouille le coffre|SOS|au secours|signal de détresse|arrête le SOS|klaxon des supporters|active le mode commande véhicule|désactive le mode commande véhicule"]];
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[.!?]+$/g,'').trim().replace(/\s+/gu,' ').replace(/^kitt(?:,\s*|\s+)/u,'');
const aliases=new Map();
for(const [label,id,raw] of documented){
 const items=raw.split('|'),li=document.createElement('li');
 li.textContent=label+' : « '+items.join(' » · « ')+' »';
 $('voice-list').append(li);
 for(const phrase of items)aliases.set(norm(phrase),[label,id]);
}
function tryPhrase(){
 const cmd=aliases.get(norm($('voice-cmd').value)),out=$('voice-out');
 if(!cmd){out.textContent='Phrase non reconnue. Aucune action simulée.';return;}
 const [label,id]=cmd;
 if(!id){out.textContent='Phrase reconnue dans les documents. Aucune action dans ce simulateur.';return;}
 if(!armed){out.textContent='Phrase reconnue : '+label+'. Démarre d’abord la simulation.';return;}
 $(id).onclick();
 out.textContent='Phrase reconnue : '+label+'. Voir l’état simulé ci-dessous.';
}
$('voice-test').onclick=tryPhrase;
$('voice-cmd').onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();tryPhrase();}};
const views=[
 ['Avant','front',[['Phare droit (côté passager) · phares groupés',33,44,'headOn','headOff'],['Scanner',50,59,'scanOn','scanOff'],['Phare gauche (côté conducteur) · phares groupés',67,44,'headOn','headOff']]],
 ['Arrière','rear',[['Coffre',50,44,'trunk']]],
 ['Dessus','top',[['Scanner avant',16,49,'scanOn','scanOff'],['Vitre conducteur',44,70,'leftDown','leftUp'],['Vitre passager',44,30,'rightDown','rightUp'],['Coffre arrière',77,50,'trunk']]],
 ['Dessous','bottom',[]],
 ['Côté gauche','left',[['Vitre conducteur',43,22,'leftDown','leftUp'],['Verr. des portes',54,59,'lock','unlock']]],
 ['Côté droit','right',[['Vitre passager',57,22,'rightDown','rightUp'],['Verr. des portes',46,59,'lock','unlock']]]
];
// 1. Fit the moving door glass to the exact original profile, retaining the fixed quarter glass.
const frame='M211 110L281 73H352V111Z';
const profileFrame='M211 110L281 73H392L461 111Z';
const side='<path d="M66 159L83 131 186 113 267 65 400 64 490 109 574 121 603 148 605 177 66 177Z"/>'+
 '<path fill="#160d14" stroke="none" d="'+profileFrame+'"/>'+
 '<path fill="#49313a" stroke="none" d="M357 73H392L461 111H357Z"/>'+
 '<path fill="none" d="'+profileFrame+'"/><path d="M357 72v110m-77-68-15 62m-72-47h314"/>'+
 '<circle cx="163" cy="176" r="36"/><circle cx="502" cy="176" r="36"/><circle cx="163" cy="176" r="20" fill="#53303a"/><circle cx="502" cy="176" r="20" fill="#53303a"/>';
function sideArt(uid,mirror){
 // 2. Lower the pane into the door behind a stationary mask; mirror the whole assembly on the right.
 const uidClip=uid+'-sash', uidGlass=uid+'-tint';
 return '<g'+(mirror?' transform="translate(660 0) scale(-1 1)"':'')+'><defs>'+
 '<clipPath id="'+uidClip+'" clipPathUnits="userSpaceOnUse"><path d="'+frame+'"/></clipPath>'+
 '<linearGradient id="'+uidGlass+'" x1="0%" y1="0%" x2="86%" y2="100%"><stop stop-color="#6e5967"/><stop offset=".46" stop-color="#3d3442"/><stop offset="1" stop-color="#272734"/></linearGradient></defs>'+side+
 '<g clip-path="url(#'+uidClip+')" stroke-linejoin="round"><path fill="#271622" stroke="none" d="'+frame+'"/>'+
 '<path fill="none" stroke="#573345" stroke-width="1.25" opacity=".8" d="M263 94l22-12h43l13 11m-37 18v-9q0-9 10-9h9q8 0 8 9v9"/>'+
 // 3. Reflections and the thin leading edge descend with the glass rather than pulsing across the body.
 '<g class="profile-glass"><path d="M207 111L281 73H352V115H207Z" fill="url(#'+uidGlass+')" stroke="none"/>'+
 '<path fill="#d4c2cf" opacity=".19" stroke="none" d="M276 74h18l-37 39h-20Zm53 0h8l-33 38h-8Z"/>'+
 '<path fill="none" stroke="#d4b8c5" stroke-width="2" d="M207 111L281 73H352"/></g></g>'+
 '<path fill="none" stroke="#bd626f" stroke-width="1.25" d="'+frame+'"/></g>';
}
const upper='<path d="M109 73Q76 73 70 122v54q6 51 39 51h435q38 0 41-42v-62Q583 73 544 73Z"/>';
const nose='<path d="M100 178 112 112 207 89l47-47h151l54 47 100 23 14 66-25 34H126Z"/><path d="M216 89l43-37h145l44 37Z" fill="#482b34"/>';
const illustrations={
 front:nose+'<path d="M150 132h95v20h-95zm178 28h55v11h-109v-11zm90-28h95v20h-95z" fill="#6e3742"/><path d="M280 165h102" stroke="#ff3d45" stroke-width="6"/>',
 rear:nose+'<path d="M151 112h360v52H151Z" fill="#462027"/><path d="M161 145h96m145 0h98" stroke="#ff5360" stroke-width="5"/><path d="M290 176h80v24h-80Z"/>',
 top:upper+'<path d="M193 91h253v119H193Z" fill="#3b232b"/><path d="M261 112h130v78H261Z"/><path d="M95 117v66m393-103v142"/><path d="M103 125v47" stroke="#ff3d45" stroke-width="5"/>',
 bottom:upper+'<path d="M119 110h425v80H119Zm60-28v137m306-137v137M148 150h345"/><path d="M229 134h126v32H229Z" fill="#502a36"/><path d="M376 113v63l104 25h75" fill="none"/>',

};
const tabs=$('atlas-tabs'),gallery=$('atlas-gallery'),drawing=$('atlas-drawing'),labels=$('atlas-labels');
const profile={left:0,right:0};
let frameId=0, motionAt=0, motionDirection=null, motionFrom={...profile}, currentSpot=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const sel=()=>th.side==='both'?['left','right']:th.side==='driver'?['left']:th.side==='passenger'?['right']:[];
const svg=(title,key,uid)=>'<svg viewBox="0 0 660 300" role="img" aria-label="K2000, vue '+title.toLowerCase()+'"><g fill="#140d11" stroke="#b8606c" stroke-width="3" stroke-linejoin="round">'+(key==='left'||key==='right'?sideArt(uid,key==='right'):illustrations[key])+'</g></svg>';
function profilePaint(){
 for(const area of [drawing,...gallery.children]){
  const k=area.dataset.profile;
  const g=area.querySelector('.profile-glass');
  if(g&&k)g.setAttribute('transform','translate(0 '+(profile[k]*40).toFixed(2)+')');
 }
 if(currentSpot){
  const k=drawing.dataset.profile, n=Math.round(profile[k]*100);
  if(currentSpot.level.textContent!==String(n)+' % ouvert')currentSpot.level.textContent=n+' % ouvert';
 }
}
function profileSample(now){
 const elapsed=Math.max(0,now-motionAt);
 const duration=motionDirection==='down'?thCfg.down:thCfg.up;
 const step=elapsed/duration;
 for(const side of sel())profile[side]=Math.max(0,Math.min(1,motionFrom[side]+(motionDirection==='down'?step:-step)));
}
// 4. Visual state follows the existing virtual movement only; stop keeps the actual on-screen level.
function profileSync(){
 const now=performance.now();
 if(th.phase==='mouvement'){
  if(motionDirection)return;
  motionAt=now;motionFrom={...profile};motionDirection=th.direction;
  if(reduced.matches){for(const k of sel())profile[k]=motionDirection==='down'?1:0;profilePaint();return;}
  const tick=()=>{if(!motionDirection)return;profileSample(performance.now());profilePaint();const end=motionDirection==="down"?1:0;frameId=sel().some(k=>profile[k]!==end)?requestAnimationFrame(tick):0;};
  frameId=requestAnimationFrame(tick);
 }else if(motionDirection){
  // The virtual selector is still present in stop/normal-return; otherwise preserve the last painted frame.
  if(!reduced.matches&&th.side)profileSample(now);
  motionDirection=null;cancelAnimationFrame(frameId);frameId=0;profilePaint();
 }
}
function profileReset(){profile.left=profile.right=0;profilePaint();}
function atlasAction(on,off){
 if(!armed){display('Simulation arrêtée : démarre la simulation avant de choisir une commande');return;}
 const isSet={headOn:state.head,scanOn:state.scan,leftDown:profile.left>=.5,rightDown:profile.right>=.5,lock:state.doors==='verrouillées'};
 const button=off&&isSet[on]?$(off):$(on);
 button.onclick();
}
function renderView(index){
 const [title,key,spots]=views[index];
 for(const nav of [tabs,gallery])for(let i=0;i<nav.children.length;i++)nav.children[i].ariaPressed=String(i===index);
 // 5. Keep the hotspot outside the glass, and give the profile discrete up/down/stop controls.
 if(key==='left'||key==='right')drawing.dataset.profile=key;else delete drawing.dataset.profile;
 currentSpot=null;
 drawing.innerHTML=svg(title,key,'profile-main-'+key);
 labels.textContent='';
 if(!spots.length){labels.textContent='Aucun point de commande documenté pour cette vue.';return;}
 for(const [i,[name,x,y,on,off]] of spots.entries()){
  const pin=document.createElement('button');pin.type='button';pin.className='hotspot';pin.textContent=String(i+1);pin.ariaLabel=name;pin.style.left=x+'%';pin.style.top=y+'%';pin.onclick=()=>atlasAction(on,off);drawing.append(pin);
  if(i===0&&drawing.dataset.profile)pin.classList.add("profile-hotspot");
  const label=document.createElement('button');label.type='button';label.textContent=(i+1)+' · '+name;label.onclick=pin.onclick;labels.append(label);
 }
 if(drawing.dataset.profile){
  const side=key==='left'?'driver':'passenger', panel=document.createElement('div'), level=document.createElement('span');
  panel.className='profile-status';level.className='profile-level';
  level.setAttribute('aria-label','Ouverture de la vitre');panel.append(level);
  for(const [text,dir] of [['Descendre','down'],['Monter','up'],['Stop','stop']]){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.profileDir=dir;
    b.onclick=()=>dir==='stop'?sendCommand('windows/stop',{}):sendCommand('windows',{side,direction:dir});panel.append(b);
  }
  labels.append(panel);currentSpot={level};
 }
 profilePaint();
}
for(const [i,[title,key]] of views.entries()){
 const b=document.createElement('button');b.type='button';b.textContent=title;b.onclick=()=>renderView(i);tabs.append(b);
 const t=document.createElement('button');t.type='button';if(key==='left'||key==='right')t.dataset.profile=key;t.innerHTML=svg(title,key,'profile-mini-'+key)+'<span>'+title+'</span>';t.ariaLabel='Agrandir : '+title;t.onclick=b.onclick;gallery.append(t);
}
$('atlas-toggle').onclick=()=>{const show=$('atlas').hidden;$('atlas').hidden=!show;$('atlas-toggle').ariaExpanded=String(show);$('atlas-toggle').textContent=show?'Fermer l’atlas K2000':'Ouvrir l’atlas K2000';if(show){renderView(0);$('atlas-title').focus();}};
renderView(0);
thInit();
display('Simulation arrêtée');
})();
