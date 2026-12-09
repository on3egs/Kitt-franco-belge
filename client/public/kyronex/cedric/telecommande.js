/* Cédric: aucune commande physique, réseau ni persistance derrière ce panneau. */
(() => {
 'use strict';
 const d=document,j=d.querySelector('#kxRemote'),launch=d.querySelector('#kxRemoteButton');
 if(!j||!launch)return;
 const q=id=>j.querySelector('#'+id), status=q('kxRemoteStatus'), photo=q('kxRemoteOrbHost'),
 player=q('kxRemoteAudio'), full=q('kxRemoteFull'), a=q('kxRemoteMessages'), b=q('kxRemoteCommands');
 const say=s=>{status.textContent=s}, state=[];
 const lines=[
  ['bonjour','Bonjour','Bonjour, ici KITT. Puis-je vous aider ?'],
  ['assis','Ne pas s’asseoir','Excusez-moi. Merci de ne pas vous asseoir sur la voiture.'],
  ['appui','Ne pas s’appuyer','Merci de ne pas vous appuyer sur la carrosserie.'],
  ['recul','Un pas en arrière','Un petit pas en arrière, s’il vous plaît. Merci !'],
  ['toucher','Merci de ne pas toucher','Vous pouvez regarder. Merci de ne pas toucher.'],
  ['passage','Laisser le passage libre','Merci de laisser le passage libre.'],
  ['patienter','Merci de patienter','Merci de patienter à côté de la voiture.'],
  ['merci','Remercier','Merci de votre visite. Bonne journée !'],
 ];
 const pairs=[
  ['Vitre gauche','Ouvrir','Fermer','Ouverte','Fermée'],['Vitre droite','Ouvrir','Fermer','Ouverte','Fermée'],
  ['Porte gauche','Ouvrir','Fermer','Ouverte','Fermée'],['Porte droite','Ouvrir','Fermer','Ouverte','Fermée'],
  ['Essuie-glaces','Activer','Arrêter','Actifs','Arrêtés'],['Coffre','Ouvrir','Fermer','Ouvert','Fermé'],
  ['Phares','Allumer','Éteindre','Allumés','Éteints'],['Scanner','Allumer','Éteindre','Allumé','Éteint'],
  ['Verrouillage','Verrouiller','Déverrouiller','Verrouillé','Déverrouillé'],
 ];
 function button(s){const x=d.createElement('button');x.type='button';x.textContent=s;return x;}
 let url='', hornTimer=0, anchor, orb, ownFull=false;
 function stopAudio(){player.pause();player.removeAttribute('src');player.load();if(url){URL.revokeObjectURL(url);url='';}}
 function play(id,text){
  if(d.querySelector('#cedric-mic [data-mic][aria-pressed=true]')){say('Coupe le micro avant l’aperçu local.');return;}
  const live=d.querySelector('#rom-reply-audio');
  if(live&&!live.paused&&!live.ended){say('Attends la fin de la réponse de KITT.');return;}
  const encoded=window.KyronexRemoteVoice?.[id];if(!encoded){say('Aperçu indisponible sur cet appareil.');return;}
  stopAudio();const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}));player.src=url;
  q('kxRemoteAnnounce').textContent=text;say('Lecture locale, sur cet appareil uniquement.');
  const activeUrl=url;void player.play().catch(()=>{if(activeUrl===url)say('Le navigateur n’a pas lancé le son. Réessaie.');});
 }
 for(const [id,label,text] of lines){const x=button(label);x.dataset.preview=id;x.addEventListener('click',()=>play(id,text));q('kxRemoteMessagesList').append(x);}
 player.addEventListener('ended',()=>{say('Aperçu terminé. Aucun son envoyé au véhicule.');if(url){URL.revokeObjectURL(url);url='';}});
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
  reset();showTab(0);q('kxRemoteAnnounce').textContent='Choisis une annonce à écouter.';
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