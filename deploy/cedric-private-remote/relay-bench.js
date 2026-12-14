(()=>{
 const panel=document.querySelector('#relay-reference');
 if(!panel)return;
 const link=document.createElement('a');
 link.href='/remote';
 link.textContent='Ouvrir la télécommande';
 link.rel='noreferrer';
 panel.replaceChildren(panel.querySelector('summary'),link);
 if(location.hash==='#relais')panel.open=true;
})();
