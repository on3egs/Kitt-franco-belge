'use strict';
const jetson='https://tries-were-extraordinary-expired.trycloudflare.com', q=s=>document.querySelector(s), form=q('form'), field=q('textarea'), send=q('button[type="submit"]'), log=q('#messages'), status=q('#liaison-status'), reconnect=q('#reconnect');
const history=[]; let online=false,busy=false;
function line(who,message){const p=document.createElement('p'), b=document.createElement('strong');b.textContent=who+' : ';p.append(b,document.createTextNode(message));log.append(p);while(log.children.length>24)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;}
function show(ok,msg){online=ok;send.disabled=!ok||busy;status.textContent=msg;reconnect.hidden=ok;}
async function connect(){try{const r=await fetch(jetson+'/disponible',{signal:AbortSignal.timeout(3500),cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok||!(await r.json()).direct)throw Error();show(true,'En direct avec le Jetson · essai texte');}catch{show(false,'Jetson indisponible pour le moment.');}}
connect(); reconnect.addEventListener('click',connect);
form.addEventListener('submit',async e=>{e.preventDefault();const msg=field.value.trim();if(!msg||!online||busy)return;busy=true;send.disabled=true;document.body.classList.add('kitt-working');status.textContent='KITT réfléchit…';try{const r=await fetch(jetson+'/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:msg,history}),signal:AbortSignal.timeout(17000),credentials:'omit'});if(!r.ok)throw Error();const answer=(await r.json()).reply;line('Vous',msg);await afficher1982(answer);document.dispatchEvent(new CustomEvent('kyronex:answer',{detail:answer}));history.push({role:'user',content:msg},{role:'assistant',content:answer});if(history.length>4)history.splice(0,2);field.value='';show(true,'En direct avec le Jetson · essai texte');}catch{show(false,'La liaison avec le Jetson a été interrompue.');}finally{busy=false;document.body.classList.remove('kitt-working');send.disabled=!online;field.focus();}});
for(const b of document.querySelectorAll('[data-question]'))b.addEventListener('click',()=>{field.value=b.dataset.question;if(online&&!busy)form.requestSubmit();});
;(()=>{const box=document.querySelector('form textarea');if(!box)return;box.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.keyCode===229)return;e.preventDefault();if(!e.repeat&&box.value.trim()&&!box.form.querySelector('button').disabled)box.form.requestSubmit();});})();
async function afficher1982(texte){
 const p=document.createElement('p'), b=document.createElement('strong'), t=document.createTextNode(''); b.textContent='KITT : '; p.setAttribute('aria-busy','true'); p.append(b,t); log.append(p);
 const skip=document.querySelector('#skip-intro'); skip.hidden=false;
 await new Promise(resolve=>{skip.onclick=window.KyronexIntro.formatReponse(texte,0,{immediat:matchMedia('(prefers-reduced-motion: reduce)').matches,afficher:s=>{t.textContent=s;log.scrollTop=log.scrollHeight;},terminer:()=>{p.setAttribute('aria-busy','false');skip.hidden=true;resolve();}});});
 while(log.children.length>24)log.firstElementChild.remove();
}
