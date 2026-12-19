'use strict';
const byId=id=>document.getElementById(id);
const charge=byId('charge'),state=byId('etat'),spm=byId('spm');
const comparer=byId('comparer'),compareBands=byId('comparaison-badges'),compareLegend=byId('comparaison');
const pieceButtons=[...document.querySelectorAll('[data-piece]')];
const frein=byId('frein');
frein.addEventListener('click',()=>{
 const on=frein.getAttribute('aria-pressed')!=='true';
 frein.setAttribute('aria-pressed',String(on));player.brake(on)
});
let comparing=false;
const viewButtons=[...document.querySelectorAll('[data-vue], [data-zoom]')];
const scripts=['three-r159.min.js','bord.js','model.js','viewer.js'].map(file=>file+'?v=atelier081-release');
const loaded=new Set();
let player,loading=false,gone=false;
// A deep link may start only this local Three.js demonstration, never hardware.
const autoSpmUrl=new URL(location.href);
const autoSpmValues=autoSpmUrl.searchParams.getAll('demo');
let autoSpmPending=autoSpmValues.length===1&&autoSpmValues[0]==='spm';
function playLinkedSpmOnce(){
  if(!autoSpmPending||!player||gone)return;
  autoSpmPending=false;
  player.toggle();
  autoSpmUrl.searchParams.delete('demo');
  try{history.replaceState(history.state,'',autoSpmUrl.pathname+autoSpmUrl.search+autoSpmUrl.hash);}catch{}
}

const script=path=>new Promise((yes,no)=>{
  if(loaded.has(path)){yes();return;}
  const tag=document.createElement('script');tag.src=path;
  tag.onload=()=>{loaded.add(path);yes();};tag.onerror=()=>{tag.remove();no(new Error(path));};
  document.head.append(tag);
});
async function openAtelier(){
  if(loading||player||gone)return;
  loading=true;charge.hidden=true;state.textContent='Chargement de KITT…';
  try{
    for(const src of scripts){await script(src);if(gone)return;}
    player=window.makeKyronextOrbit(window.THREE,byId('vue'),'kitt',(_message,settled,target)=>{
      state.textContent=settled?(target?'SPM déployé.':'KITT · Vue normale.'):(target?'Déploiement du SPM…':'Repli du SPM…');
      frein.disabled=!comparing&&!target;spm.textContent=target?'Replier le SPM':'Déployer le SPM';
      spm.setAttribute('aria-pressed',String(!!target));
    },()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
    spm.disabled=false;comparer.disabled=false;viewButtons.forEach(b=>b.disabled=false);
    playLinkedSpmOnce();
  }catch{
    state.textContent='Impossible d’afficher la 3D. Vérifie que le navigateur accepte WebGL.';
    charge.hidden=false;
  }finally{loading=false;}
}
charge.addEventListener('click',openAtelier);
spm.addEventListener('click',()=>player?.toggle());
const bordButton=byId('bord');
const aide=document.querySelector('.aide'),exteriorHint=aide.textContent;
let exterior='threeQuarter';
function view(key){
 if(key==='bord'&&bordButton.getAttribute('aria-pressed')==='true')key=exterior;
 const inside=key==='bord';
 bordButton.setAttribute('aria-pressed',String(inside));
 if(!inside)exterior=key;
 for(const b of viewButtons)if(b.dataset.vue)b.setAttribute('aria-pressed',String(b.dataset.vue===key));
 aide.textContent=inside?'Fais glisser la vue pour regarder autour du volant. Les valeurs sont simulées.':exteriorHint;
 player?.direction(key)
}
viewButtons.forEach(b=>b.addEventListener('click',()=>b.dataset.vue?view(b.dataset.vue):player?.zoom(Number(b.dataset.zoom))));
comparer.addEventListener('click',()=>{
  if (!player) return;
  comparing=!comparing;
  if(comparing&&bordButton.getAttribute('aria-pressed')==='true')view(exterior);
  bordButton.disabled=comparing;
  player.compare(comparing);
  comparer.setAttribute('aria-pressed',String(comparing));
  comparer.textContent=comparing?'Quitter la comparaison':'Comparer normal / SPM';
  compareBands.hidden=compareLegend.hidden=!comparing;
  spm.disabled=comparing;
  frein.disabled=!comparing&&spm.getAttribute('aria-pressed')!=='true';
  state.textContent=comparing?'Normal et SPM, avec le même angle.':(spm.getAttribute('aria-pressed')==='true'?'SPM déployé.':'KITT · Vue normale.');
});
pieceButtons.forEach(b=>b.addEventListener('click',()=>{
  if(!player||!comparing)return;
  player.highlight(b.dataset.piece);
  pieceButtons.forEach(other=>other.setAttribute('aria-pressed',String(other===b)));
}));
window.addEventListener('pagehide',event=>{if(!event.persisted){gone=true;player?.dispose();player=undefined;}});
openAtelier();

// A filesystem preview has no cockpit route. HTTP deployments retain the root route.
if(location.protocol==='file:'){const retour=byId('retour');retour.removeAttribute('href');retour.textContent='Retour au cockpit disponible depuis le serveur du cockpit';}
