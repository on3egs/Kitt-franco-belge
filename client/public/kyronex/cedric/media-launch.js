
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
  satellite:{title:'Satellite',body:'Liaison audio et vidéo privée. Ouvrir la console ne lance aucun appel.',help:'Connecte-toi au réseau local du Jetson. Si le navigateur ne reconnaît pas le certificat, n’ignore pas l’avertissement.',url:'https://'+config.host+':9447/'},
  vigilance:{title:'Vigilance',body:'Les caméras restent arrêtées. La console est réservée à l’opérateur.',help:'Sur le PC maître, ouvre d’abord le tunnel SSH privé. Sans ce tunnel, la console n’est pas accessible depuis cette page.',url:'http://127.0.0.1:'+config.localPort+'/'}
 };
 function open(key,b){
  const info=services[key];if(!info)return false;
  invoker=b||document.activeElement;h.textContent=info.title;desc.textContent=info.body;help.textContent=info.help;
  target.href=info.url;if(!dlg.open)dlg.showModal();close.focus();return true;
 }
 for(const key of Object.keys(services)){
  const b=create('button',services[key].title,'kx-media-button');b.type='button';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-controls',dlg.id);b.addEventListener('click',()=>open(key,b));actions.append(b);
 }
 close.addEventListener('click',()=>dlg.close());dlg.addEventListener('close',()=>{if(invoker?.getClientRects().length)invoker.focus();else{const toggle=document.getElementById('cedric-tools-toggle');if(toggle&&!toggle.hidden)toggle.focus();}});
 nav.append(target,close);dlg.append(h,desc,help,nav);document.body.append(dlg);const slot=document.getElementById('cedric-media-slot');if(slot)slot.append(actions);else anchor.after(actions);
})();

