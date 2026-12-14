(() => {
 'use strict';
 function destination(value) {
   const m=/^([a-z0-9][a-z0-9-]{2,62}):([A-Za-z0-9_-]{32})$/.exec(value.trim());
   return m ? 'https://'+m[1]+'.trycloudflare.com/#'+m[2] : null;
 }
 const mounts=document.querySelectorAll('[data-kx-atelier-invite]');
 for(const mount of mounts){
   const el=(tag,text='')=>{const x=document.createElement(tag);x.textContent=text;return x;};
   const local=el('a','Ouvrir les relais de Cédric');
   local.href='https://192.168.129.236:3001/#relais';
   local.rel='noreferrer';
   local.className='bench-access';
   mount.append(local,el('p','Sur le PC autorisé du réseau local. Le banc permet une impulsion de 150 ms sur R3 à R8. Seul un contrôle sur place confirme le contact.'));
   const detail=el('details'), summary=el('summary','Ouvrir avec une invitation'), desc=el('p','Saisis le code temporaire donné par Manix.');
   const label=el('label','Code de séance '), field=el('input'), button=el('button','Ouvrir la séance'), status=el('p');
   field.type='password'; field.autocomplete='off'; field.spellcheck=false; field.autocapitalize='none'; field.maxLength=100;
   button.type='button'; status.setAttribute('role','status');
   const go=()=>{const url=destination(field.value);if(!url){status.textContent='Code absent ou incomplet.';return;}field.value='';location.assign(url);};
   button.addEventListener('click',go); field.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go();}});
   label.append(field);detail.append(summary,desc,label,button,status);mount.append(detail);
 }
})();
