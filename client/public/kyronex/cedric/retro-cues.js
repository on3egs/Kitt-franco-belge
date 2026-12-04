'use strict';
const ETAPES=Object.freeze([{nom:'Terminal 1982',attente:950,lettre:38,orbe:'ascii'},{nom:'Terminal plus vif',attente:500,lettre:20,orbe:'ascii'},{nom:'Transition',attente:180,lettre:8,orbe:'ascii-plus'},{nom:'Orbe moderne',attente:0,lettre:0,orbe:'actuelle'},{nom:'Chat en direct',attente:0,lettre:0,orbe:'actuelle'}].map(Object.freeze));
function formatReponse(texte,i,{afficher,terminer,immediat=false,delai=setTimeout,annuler=clearTimeout}={}){
 const p=ETAPES[i]??ETAPES[0],parts=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('fr',{granularity:'grapheme'}).segment(texte)].map(x=>x.segment):Array.from(texte);let id,fin=false,n=0;
 const stop=()=>{if(fin)return;fin=true;if(id!==undefined)annuler(id);afficher(texte);terminer?.(texte);};
 const step=()=>{if(fin)return;if(++n>=parts.length){stop();return;}afficher(parts.slice(0,n).join(''));id=delai(step,p.lettre);};
 if(immediat||!p.lettre||!parts.length)stop();else{afficher('');id=delai(step,p.attente);}
 return stop;
}
if(typeof module!=='undefined')module.exports={ETAPES,formatReponse};else window.KyronexIntro={ETAPES,formatReponse};