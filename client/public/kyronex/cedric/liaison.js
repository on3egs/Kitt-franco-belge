'use strict';
(async()=>{
 const params=new URLSearchParams(location.search),auto=params.get('direct')==='1';
 const status=document.getElementById('liaison-status'), link=document.getElementById('liaison-lien'),away="https://understand-super-signatures-laugh.trycloudflare.com";
 if(Date.now()>=Date.parse('2026-12-04T02:03:00Z'))return;
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),2500);
 try {
   const r=await fetch(away+'/disponible',{signal:ctl.signal,mode:'cors',credentials:'omit',cache:'no-store',redirect:'error'});
   if(!r.ok||!(await r.json()).direct)return;
   link.href=away;
   link.hidden=false;
   status.textContent='Jetson en direct : essai temporaire disponible.';
   if(auto)location.replace(away);
 }catch{}finally{clearTimeout(timeout);}
})();