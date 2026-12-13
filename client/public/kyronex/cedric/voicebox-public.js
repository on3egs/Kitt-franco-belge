/* Voice Box AGX: visual port, using a passive tap of existing audio. */
(() => {
  'use strict';
  const base=document.currentScript.src, dialog=document.querySelector('#kxVoiceBox'), box=document.querySelector('#kittVoicebox'), launch=document.querySelector('#kxVoiceBoxButton');
  if(!dialog||!box||!launch)return;
  const badge=dialog.querySelector('.kx-vb-state'), cols=[...box.querySelectorAll('.kitt-vb-col')], svg=box.querySelector('.kitt-vb-svg');
  const mic=document.querySelector('[data-mic="special"]'), control=dialog.querySelector('.kx-vb-mic'), status=dialog.querySelector('.kx-vb-mic-state'), readout=document.querySelector('.cedric-mic-readout p'), meter=document.querySelector('#cedric-mic-vu');
  let startedHere=false;
  let amplitude=0,timer=0;
  function rect(attrs){const n=document.createElementNS('http://www.w3.org/2000/svg','rect');Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));return n}
  svg.setAttribute('preserveAspectRatio','none');
  svg.querySelector('.kitt-vb-leds').prepend(rect({class:'kitt-vb-led-mask',x:133,y:103,width:96,height:220,rx:7}));
  for(const [i,col] of cols.entries())for(let j=0;j<16;j++)col.append(rect({class:'kitt-vb-led',x:[140,171,202][i],y:(125+j*11.7).toFixed(2),width:18,height:9.7,rx:1.5}));
  const leds=cols.map(col=>Array.from(col.children));
  let previousPairs=-1;
  function paint(){
    const pairs=Math.round(amplitude*8);
    if(pairs===previousPairs)return;
    previousPairs=pairs;
    cols.forEach((col,i)=>{const count=Math.max(0,pairs-(i===1?0:2));leds[i].forEach((led,j)=>{
      const distance=Math.min(Math.abs(7-j),Math.abs(8-j)), lit=distance<count;
      led.classList.toggle('on',lit);led.classList.toggle('hot',i===1&&lit&&distance<Math.max(1,Math.ceil(count*.25)));
    })});
  }
  function setState(next){if(box.dataset.state!==next){box.dataset.state=next;badge.textContent={speaking:'TRANSMISSION',listening:'ÉCOUTE',idle:'SYSTÈME PRÊT'}[next]}}
  function quiet(){clearTimeout(timer);timer=0;amplitude=0;paint();setState('idle')}
  function schedule(){if(!timer&&dialog.open&&!document.hidden)timer=setTimeout(frame,40)}
  function frame(){
    timer=0;if(!dialog.open||document.hidden){quiet();return}
    const out=window.KyronexOrb?.replyLevel();
    const rms=out?.raw||0, active=Boolean(out?.active);
    const micLevel=mic?.getAttribute('aria-pressed')==='true'?Math.max(0,Math.min(1,((meter?.value||0)-.025)*2.85)):0;
    const target=active?Math.pow(Math.max(0,Math.min(1,(rms-.014)/.186)),1.10):micLevel;
    amplitude+=(target-amplitude)*(target>amplitude?.59:.31);
    if(!active&&!micLevel&&amplitude<.01)amplitude=0;
    setState(active?'speaking':micLevel>0?'listening':'idle');paint();if(active||amplitude>0)schedule();
  }
  function updateMic(){
    const active=mic?.getAttribute('aria-pressed')==='true';
    control.setAttribute('aria-pressed',String(active));
    const message=readout?.textContent?.trim()||'';
    const value=message.replace(/Tu peux toujours écrire\.?\s*$/i,'').trim();
    status.textContent=value|| (active?'Micro Spécial actif · Parle à KITT.':'Active le micro Spécial pour parler.');
  }
  function toggleMic(){ if(!mic)return;startedHere=mic.getAttribute('aria-pressed')!=='true';mic.click();updateMic(); }
  new MutationObserver(updateMic).observe(mic,{attributes:true,attributeFilter:['aria-pressed']});
  if(readout)new MutationObserver(updateMic).observe(readout,{childList:true,subtree:true,characterData:true});
  if(meter)new MutationObserver(schedule).observe(meter,{attributes:true,attributeFilter:['value']});
  function open(event){
    if(dialog.open)return;
    const skin=box.querySelector('img');
    if(!skin.getAttribute('src'))skin.src=new URL('voicebox-console-cb7c2ac3.webp',base).href;
    startedHere=false;
    dialog.showModal();launch.setAttribute('aria-expanded','true');
    if(event?.isTrusted&&mic?.getAttribute('aria-pressed')!=='true')toggleMic();
    updateMic();schedule();
  }
  function voiceCommand(message){
    const clean=String(message||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const heardVariants = new Set(["a fish level is box","active level is box","active level is books","a fiche la voice box","affiche la voleuse box","active la box","votre box"]);
    if(heardVariants.has(clean)){open();return true;}
    if(!/^(?:(?:kitt|kit|quitte)\s+)?(?:(?:affiche|a fiche|afficher|active|activer|ouvre|ouvrir|montre(?: moi)?|montrer|lance|lancer)\s+)?(?:(?:la|le)\s+)?(?:voice|vois|voix|voyce|voise|voleuse|us|votre)\s*boxe?(?:\s+s il (?:te|vous) plait)?$/.test(clean))return false;
    open();return true;
  }
  launch.addEventListener('click',open);
  dialog.querySelector('.kx-vb-close').addEventListener('click',()=>dialog.close());
  control.addEventListener('click',toggleMic);
  document.addEventListener('playing',event=>{if(event.target instanceof HTMLAudioElement)schedule()},true);
  dialog.addEventListener('close',()=>{
    launch.setAttribute('aria-expanded','false');
    if(startedHere&&mic?.getAttribute('aria-pressed')==='true')mic.click();
    startedHere=false;quiet();launch.focus();
  });
  document.addEventListener('visibilitychange',()=>{if(!dialog.open)return;if(document.hidden)quiet();else schedule()});
  for(const b of box.querySelectorAll('.kitt-vb-side span,.kitt-vb-modes span')){
    const modes=b.closest('.kitt-vb-modes');b.tabIndex=0;b.setAttribute('role','button');b.title='Retour visuel uniquement. Aucun contrôle du véhicule.';
    if(modes)b.setAttribute('aria-pressed',String(b.classList.contains('active')));
    b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();b.click()}});
    b.addEventListener('click',()=>{if(modes)for(const m of modes.querySelectorAll('span')){m.classList.toggle('active',m===b);m.setAttribute('aria-pressed',String(m===b))}
      else{b.classList.add('tap');setTimeout(()=>b.classList.remove('tap'),420)}});
  }
  window.KxVoiceBox=Object.freeze({voiceCommand});
})();
