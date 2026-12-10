/* Confirmed speech only; the caller owns panel state and privacy controls. */
(function(root){
  'use strict';
  const OPEN=/^(?:(?:affiche|ouvre|active|lance|donne|execute|mets|met|montre|demarre|enclenche|allume|sors|charge|bascule|passe|accede|appelle|presente|visualise|selectionne|afficher|ouvrir|activer|lancer|donner|executer|mettre|montrer|demarrer|enclencher|charger|acceder|passer|basculer|je veux voir|je veux ouvrir|je voudrais voir|je voudrais ouvrir)(?: moi)?(?: en| au| a| vers| sur)? )?(?:(?:l |la |le |du |en )?(?:(?:mode|page|ecran|interface|panneau|menu|console)(?: de la| de| d)? )?)?vigil(?:a|e)nce$/;
  const CLOSE=/^(?:back|go back|revenir en arriere|retourner en arriere|retour|retourne|reviens|arrête|arrete|arret|stop|quitte|ferme|annule|termine|ca arrete|ca s arrete|quand ca arrete|quand ca s arrete|page precedente|menu precedent|ecran precedent|accueil|menu principal|page d accueil|(?:retour|retourne|reviens|ramene moi|revenir|revenir en arriere|retourner|retourner en arriere|repasse|repasser|va|aller) (?:en arriere|a l accueil|a la page d accueil|au menu principal|a la page precedente|sur l index|sur index html|sur l index html|au chat|a la conversation|au debut|au menu|a l ecran principal)|(?:arrete|stoppe|desactive|quitte|ferme|coupe|annule|termine)(?: le| la| l)?(?: mode| page| ecran| interface| panneau| console)? vigilance)$/;
  const polite=/^(?:(?:kitt|kit|jo|joe|dis|ok|hey|bonjour|salut|s il te plait|s il vous plait|peux tu me|peux tu|pourrais tu me|pourrais tu|pourriez vous me|pourriez vous|tu peux me|tu peux|tu pourrais me|tu pourrais|peut on|on peut|est ce que tu peux me|est ce que tu peux) )+/;
  function normalize(value){
    if(typeof value!=='string'||value.length>240)return '';
    return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
      .replace(/[^a-z0-9]+/g,' ').trim()
      .replace(polite,'')
      .replace(/(?: s il te plait| s il vous plait| stp| svp| merci)+$/,'')
      .trim();
  }
  function vigilanceCommand(value,{panelOpen=false,final=true}={}){
    if(final!==true)return null;
    const phrase=normalize(value);
    if(!phrase)return null;
    if(panelOpen&&CLOSE.test(phrase))return 'home';
    if(OPEN.test(phrase))return 'open';
    return null;
  }
  if(typeof module==='object'&&module.exports)module.exports=vigilanceCommand;
  else root.kyronextVigilanceCommand=vigilanceCommand;
})(typeof globalThis==='object'?globalThis:this);


/* Public navigation only: the actual media endpoints stay on the private network. */
(() => {
 'use strict';
 const options=document.currentScript?.dataset;
 const config=(/^192\.168\.129\.(?:[0-9]{1,3})$/.test(options?.privateHost||'')&&/^(?:38742|38743)$/.test(options?.vigilancePort||''))?{host:options.privateHost,localPort:Number(options.vigilancePort)}:null;
 const anchor=document.getElementById('kxVoiceBoxButton');
 if(!config||!anchor||document.getElementById('kx-public-media')||!('HTMLDialogElement' in window))return;
 const create=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a;};
 const actions=create('span',null,'kx-media-actions');actions.setAttribute('role','group');actions.setAttribute('aria-label','Outils privés');
 const dlg=create('dialog',null,'kx-media-dialog');dlg.id='kx-public-media';dlg.setAttribute('aria-labelledby','kx-public-media-title');
 const h=create('h2');h.id='kx-public-media-title';const desc=create('p'),help=create('p',null,'kx-media-help');
 const nav=create('div',null,'kx-media-footer');
 const target=create('a','Ouvrir la console');target.target='_blank';target.rel='noopener noreferrer';
 const close=create('button','Fermer');close.type='button';
 let invoker=null;
 const services={
  satellite:{title:'Satellite',body:'Liaison audio et vidéo privée. Ouvrir la console ne lance aucun appel.',help:'Accès privé : connecte Tailscale avec le compte propriétaire sur cet appareil.',url:'https://cedric-desktop.tail7daf46.ts.net:10000/'},
  vigilance:{title:'Vigilance',body:'Les caméras restent arrêtées. La console est réservée à l’opérateur.',help:'Accès privé : connecte Tailscale avec le compte propriétaire sur cet appareil.',url:'https://cedric-desktop.tail7daf46.ts.net/vigilance/'}
 };
 function open(key,b){
  const info=services[key];if(!info)return false;
  invoker=b||document.activeElement;h.textContent=info.title;desc.textContent=info.body;help.textContent=info.help;
  target.href=info.url;if(!dlg.open)dlg.showModal();close.focus();return true;
 }
function kxSatelliteVoice(text,{final=true}={}){
 if(!final||typeof text!=='string'||text.length>180)return false;
 const s=text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
 .replace(/^(?:(?:kitt|kit|karr|jo|joe|dis|ok|salut|bonjour|peux tu|pourrais tu|tu peux) )+/,'')
 .replace(/(?: s il te plait| s il vous plait| stp| merci)+$/,'').trim();
 if(/^(?:kironex|kyronex|kironext|kyronext) links?$/.test(s)||/^(?:actif tyrannique links?|non qui renait links?)$/.test(s))return true;
 return /^(?:active|activer|ouvre|ouvrir|lance|lancer|affiche|afficher|montre|montrer|demarre|demarrer|va sur) (?:moi )?(?:(?:le|la|l) )?(?:(?:mode |page |carte |interface |menu |systeme |liaison |communication |console )?satellit(?:e|aire)|(?:kironex|kyronex|kironext|kyronext) links?)$/.test(s);
}
 window.kyronextHandleSatelliteTranscript=(text)=>{
   if(!kxSatelliteVoice(text))return false;
   return open('satellite',actions.querySelector('[data-satellite-launcher]'));
 };
 function handleVigilanceTranscript(text) {
  const panelOpen=dlg.open&&h.textContent===services.vigilance.title;
  const action=window.kyronextVigilanceCommand?.(text,{panelOpen,final:true});
  if(action==='home'&&panelOpen){dlg.close();return true;}
  if(action==='open'){
   // An access sheet only. Do not fetch a console or open/arm any camera.
   if(!dlg.open)open('vigilance',actions.querySelector('[data-vigilance-launcher]'));
   return !dlg.open ? false : h.textContent===services.vigilance.title;
  }
  return false;
 }
 window.kyronextHandleVigilanceTranscript=handleVigilanceTranscript;
 for(const key of Object.keys(services)){
  if(key==='satellite'){
   const a=create('a',services.satellite.title,'kx-media-button');
   a.href=services.satellite.url;
   a.rel='noreferrer';
   a.title='Accès privé : connecte Tailscale avec le compte propriétaire sur cet appareil.';
   a.setAttribute('aria-label','Satellite : ouvrir Kyronex Link privé via Tailscale');
   a.setAttribute('data-satellite-launcher','');
   actions.append(a);continue;
  }
  const b=create('button',services[key].title,'kx-media-button');b.type='button';
  if(key==='vigilance'){
   b.setAttribute('data-vigilance-launcher','');
   b.setAttribute('aria-label','Vigilance : démarrer l’aperçu privé via Tailscale');
   b.addEventListener('click',(event)=>{
    if(!event.isTrusted)return;
    const launch=create('form');launch.hidden=true;launch.method='post';launch.target='_self';
    launch.action=new URL('launch',services.vigilance.url).href;
    document.body.append(launch);launch.submit();
   });
  }
  actions.append(b);
 }
 const messages=create('button','🔔 Messages','kx-media-button');
 messages.type='button';
 messages.setAttribute('aria-label','Messages vocaux privés via Tailscale');
 messages.addEventListener('click',()=>window.location.assign('https://cedric-desktop.tail7daf46.ts.net:10000/#messages'));
 actions.append(messages);
 close.addEventListener('click',()=>dlg.close());dlg.addEventListener('close',()=>{if(invoker?.getClientRects().length)invoker.focus();else{const toggle=document.getElementById('cedric-tools-toggle');if(toggle&&!toggle.hidden)toggle.focus();}});
 nav.append(target,close);dlg.append(h,desc,help,nav);document.body.append(dlg);const slot=document.getElementById('cedric-media-slot');if(slot)slot.append(actions);else anchor.after(actions);
})();

