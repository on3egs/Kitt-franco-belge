(() => {
 'use strict';
 const nav=document.querySelector('.cedric-header-tools'),toggle=document.getElementById('cedric-tools-toggle'),panel=document.getElementById('cedric-tools-panel');
 if(!nav||!toggle||!panel)return;
 const small=matchMedia('(max-width:720px),(max-width:950px) and (hover:none)');
 function close(restore=false){nav.removeAttribute('data-tools-open');toggle.setAttribute('aria-expanded','false');if(restore&&!toggle.hidden)toggle.focus();}
 function sync(){close();toggle.hidden=!small.matches;}
 toggle.addEventListener('click',()=>{if(nav.hasAttribute('data-tools-open'))close();else{nav.setAttribute('data-tools-open','');toggle.setAttribute('aria-expanded','true');}});
 nav.addEventListener('click',e=>{if(e.target instanceof Element && e.target!==toggle && e.target.closest('button'))close();});
 document.addEventListener('click',e=>{if(!nav.contains(e.target))close();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.hasAttribute('data-tools-open')){close(true);e.stopPropagation();}});
 if(small.addEventListener)small.addEventListener('change',sync);else small.addListener(sync);
 sync();
})();
