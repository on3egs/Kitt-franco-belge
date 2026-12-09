/* Cédric: aucune commande physique, réseau ni persistance derrière ce panneau. */
(() => {
 'use strict';
 const d=document,j=d.querySelector('#kxRemote'),launch=d.querySelector('#kxRemoteButton');
 if(!j||!launch)return;
 const q=id=>j.querySelector('#'+id), status=q('kxRemoteStatus'), photo=q('kxRemoteOrbHost'),
 player=q('kxRemoteAudio'), full=q('kxRemoteFull'), a=q('kxRemoteMessages'), b=q('kxRemoteCommands');
 const say=s=>{status.textContent=s}, state=[];
 const groups=[
  ['Essentiels',[
   ['bonjour','Bonjour','Bonjour, ici KITT. Puis-je vous aider ?'],
   ['assis',"Ne pas s'asseoir","Excusez-moi. Merci de ne pas vous asseoir sur la voiture."],
   ['appui',"Ne pas s'appuyer","Merci de ne pas vous appuyer sur la carrosserie."],
   ['recul','Un pas en arrière',"Un petit pas en arrière, s'il vous plaît. Merci !"],
   ['toucher','Merci de ne pas toucher','Vous pouvez regarder. Merci de ne pas toucher.'],
   ['passage','Laisser le passage libre','Merci de laisser le passage libre.'],
   ['derriere','Libérer l’arrière','Merci de ne pas rester derrière la voiture.'],
  ]],
  ['Photo et démo',[
   ['bienvenue','Bienvenue près de KITT','Bienvenue près de KITT. Je vous laisse admirer la voiture.'],
   ['photo','Prendre une photo','Vous pouvez prendre une photo sans toucher la carrosserie.'],
   ['patienter','Un instant pour la photo','Un instant pour la photo, s’il vous plaît.'],
   ['enfants','Près des parents','Les petits pilotes, restez près de vos parents, s’il vous plaît.'],
   ['demonstration','Début de la démonstration','La démonstration va commencer. Merci de libérer l’espace devant la voiture.'],
   ['portieres','Libérer les portières','Merci de laisser un peu de place autour des portes.'],
  ]],
  ['Accueil et détails',[
   ['merci','Merci de votre visite','Merci de votre visite. Bonne journée !'],
   ['capot','Ne rien poser sur le capot','Merci de ne rien poser sur le capot.'],
   ['vitrage','Ne pas taper sur les vitres','Merci de ne pas taper sur les vitres.'],
   ['compliment','Répondre à un compliment','Merci pour le compliment. Michael aurait apprécié.'],
   ['presentation','Présentation de KITT','Je suis KITT, la voiture de Michael Knight.'],
   ['humour','Michael, de la visite','Michael, nous avons de la visite.'],
   ['aurevoir','À bientôt','À bientôt, et bonne route !'],
  ]],
 ];
 const pairs=[
  ['Vitre gauche','Ouvrir','Fermer','Ouverte','Fermée'],['Vitre droite','Ouvrir','Fermer','Ouverte','Fermée'],
  ['Porte gauche','Ouvrir','Fermer','Ouverte','Fermée'],['Porte droite','Ouvrir','Fermer','Ouverte','Fermée'],
  ['Essuie-glaces','Activer','Arrêter','Actifs','Arrêtés'],['Coffre','Ouvrir','Fermer','Ouvert','Fermé'],
  ['Phares','Allumer','Éteindre','Allumés','Éteints'],['Scanner','Allumer','Éteindre','Allumé','Éteint'],
  ['Verrouillage','Verrouiller','Déverrouiller','Verrouillé','Déverrouillé'],
 ];
 function button(s){const x=d.createElement('button');x.type='button';x.textContent=s;return x;}
 let url='', hornTimer=0, anchor, orb, ownFull=false, playing=null;
 function clearPlaying(){if(playing){playing.setAttribute('aria-pressed','false');playing=null;}}
 function stopAudio(){clearPlaying();player.pause();player.removeAttribute('src');player.load();if(url){URL.revokeObjectURL(url);url='';}}
 function play(id,text,trigger){
  if(d.querySelector('#cedric-mic [data-mic][aria-pressed=true]')){say('Coupe le micro avant l’aperçu local.');return;}
  const live=d.querySelector('#rom-reply-audio');
  if(live&&!live.paused&&!live.ended){say('Attends la fin de la réponse de KITT.');return;}
  const encoded=window.KyronexRemoteVoice?.[id];if(!encoded){say('Aperçu indisponible sur cet appareil.');return;}
  stopAudio();const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  playing=trigger;trigger.setAttribute('aria-pressed','true');
  url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));player.src=url;
  q('kxRemoteAnnounce').textContent=text;say('Lecture locale, sur cet appareil uniquement.');
  const activeUrl=url;void player.play().catch(()=>{if(activeUrl===url){stopAudio();say('Le navigateur n’a pas lancé le son. Réessaie.');}});
 }
 const list=q('kxRemoteMessagesList');
 list.classList.remove('kx-remote-grid');
 const toolbar=d.createElement('div'), groupNav=d.createElement('div'), audibleStop=button('Arrêter le son');
 toolbar.className='kx-remote-voicebar';groupNav.className='kx-remote-group-tabs';groupNav.setAttribute('role','tablist');groupNav.setAttribute('aria-label','Catégories des annonces');audibleStop.id='kxRemoteAudioStop';
 audibleStop.addEventListener('click',()=>{stopAudio();say('Lecture locale arrêtée.');});
 toolbar.append(groupNav,audibleStop);list.append(toolbar);
 const groupButtons=[],groupPanels=[];
 function showGroup(i){
  groupButtons.forEach((b,k)=>{b.setAttribute('aria-selected',String(k===i));b.tabIndex=k===i?0:-1;});
  groupPanels.forEach((p,k)=>{p.hidden=i!==k;});
 }
 groups.forEach(([name,lines],i)=>{
  const t=button(name), panel=d.createElement('div');
  t.setAttribute('role','tab');t.id='kxRemoteGroupTab'+i;t.setAttribute('aria-controls','kxRemoteGroup'+i);
  panel.id='kxRemoteGroup'+i;panel.className='kx-remote-grid kx-remote-voice-group';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',t.id);
  for(const [id,label,text] of lines){
   const x=button(label);x.dataset.preview=id;x.setAttribute('aria-pressed','false');x.addEventListener('click',()=>play(id,text,x));panel.append(x);
  }
  t.addEventListener('click',()=>showGroup(i));t.addEventListener('keydown',e=>{
   const k=e.key==='Home'?0:e.key==='End'?groups.length-1:e.key==='ArrowRight'?(i+1)%groups.length:e.key==='ArrowLeft'?(i+groups.length-1)%groups.length:-1;
   if(k<0)return;e.preventDefault();showGroup(k);groupButtons[k].focus();
  });
  groupButtons.push(t);groupPanels.push(panel);groupNav.append(t);list.append(panel);
 });
 showGroup(0);
 player.addEventListener('ended',()=>{clearPlaying();say('Aperçu terminé. Aucun son envoyé au véhicule.');if(url){URL.revokeObjectURL(url);url='';}});
 for(const [i,[name,first,second,on,off]] of pairs.entries()){
  const card=d.createElement('fieldset'), legend=d.createElement('legend'), desc=d.createElement('small'),
    row=d.createElement('div'), up=button(first),down=button(second);
  legend.textContent=name;desc.id='kxRemoteState'+i;row.className='kx-remote-actions';
  const set=value=>{desc.textContent=value?on:off;up.setAttribute('aria-pressed',String(value));down.setAttribute('aria-pressed',String(!value));};
  for(const [x,action,val] of [[up,first,true],[down,second,false]]){
   x.setAttribute('aria-label',action+' : '+name);x.setAttribute('aria-describedby',desc.id);
   x.addEventListener('click',()=>{set(val);say(name+' : '+(val?on:off)+'. Simulation uniquement.');});row.append(x);
  }
  state.push(set);set(false);card.append(legend,desc,row);q('kxRemoteControlsList').append(card);
 }
 const horn=q('kxRemoteHorn');
 horn.addEventListener('click',()=>{clearTimeout(hornTimer);horn.setAttribute('aria-pressed','true');say('Klaxon : impulsion simulée, sans klaxonner.');
  hornTimer=setTimeout(()=>{horn.setAttribute('aria-pressed','false');say('Klaxon : impulsion terminée.');},360);
 });
 function reset(){state.forEach(set=>set(false));clearTimeout(hornTimer);horn.setAttribute('aria-pressed','false');}
 q('kxRemoteReset').addEventListener('click',()=>{reset();say('Simulation remise à zéro.');});
 const tabs=[q('kxRemoteTabMessages'),q('kxRemoteTabCommands')];
 function showTab(i){a.hidden=i!==0;b.hidden=i!==1;tabs.forEach((x,n)=>{x.setAttribute('aria-selected',String(n===i));x.tabIndex=n===i?0:-1;});}
 tabs.forEach((x,i)=>{x.addEventListener('click',()=>showTab(i));x.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();showTab(1-i);tabs[1-i].focus();}});});
 function syncFull(){const active=d.fullscreenElement===j;full.textContent=active?'Quitter le plein écran':'Plein écran';full.setAttribute('aria-pressed',String(active));}
 d.addEventListener('fullscreenchange',syncFull);
 full.addEventListener('click',async()=>{
  if(d.fullscreenElement===j){try{await d.exitFullscreen();}catch{}ownFull=false;return;}
  if(!j.requestFullscreen||!d.fullscreenEnabled){say('La télécommande occupe déjà tout l’écran disponible.');return;}
  try{await j.requestFullscreen();ownFull=true;syncFull();}catch{say('La télécommande reste affichée en pleine page.');}
 });
 launch.addEventListener('click',()=>{
  if(j.open)return;
  reset();showTab(0);showGroup(0);q('kxRemoteAnnounce').textContent='Choisis une annonce à écouter.';
  orb=d.querySelector('canvas#orb');if(orb?.parentNode){anchor=d.createComment('Emplacement de l’orbe');orb.before(anchor);photo.append(orb);}
  j.showModal();launch.setAttribute('aria-expanded','true');d.dispatchEvent(new Event('kyronex:remote-local-enter'));
  say('Simulation. Les annonces sont lues ici, jamais dans la voiture.');syncFull();
 });
 q('kxRemoteBack').addEventListener('click',()=>j.close());
 j.addEventListener('close',()=>{
  stopAudio();reset();launch.setAttribute('aria-expanded','false');
  if(orb&&anchor?.parentNode)anchor.replaceWith(orb);anchor=orb=null;
  if(ownFull&&d.fullscreenElement===j)void d.exitFullscreen().catch(()=>{});ownFull=false;
  if(launch.isConnected)launch.focus();
 });
})();