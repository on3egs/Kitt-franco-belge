const logout=document.querySelector('#logout');
if(logout)logout.addEventListener('click',async()=>{
 logout.disabled=true;
 try{
  const r=await fetch('/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'same-origin'});
  if(!r.ok)throw Error();
  location.replace('/');
 }catch{logout.disabled=false;logout.textContent='Déconnexion impossible · réessayer';}
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
