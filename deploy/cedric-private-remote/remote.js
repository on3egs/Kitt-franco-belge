(()=>{
 'use strict';
 const buttons=[...document.querySelectorAll('[data-test]')];
 const status=document.querySelector('#status');
 async function post(path,data){
  const response=await fetch(path,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});
  let payload={};try{payload=await response.json()}catch{}
  if(!response.ok)throw new Error(payload.error||`Requête refusée (${response.status})`);
  return payload;
 }
 for(const button of buttons)button.addEventListener('click',async()=>{
  if(buttons.some(b=>b.disabled))return;
  buttons.forEach(b=>b.disabled=true);
  status.textContent=`Impulsion demandée pour ${button.dataset.label||button.textContent}.`;
  try{
   const test=button.dataset.test;
   const ticket=await post('/relay-bench/ticket',{test});
   const result=await post('/relay-bench/check',{test,ticket:ticket.ticket});
   status.textContent=`Commande envoyée à R${result.relay} · ${result.durationMs} ms. Contact physique non vérifié.`;
  }catch(error){status.textContent=error.message||'La commande a échoué.';}
  finally{buttons.forEach(b=>b.disabled=false);}
 });
})();
