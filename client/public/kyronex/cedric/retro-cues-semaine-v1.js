'use strict';
const ETAPES=Object.freeze((typeof module!=='undefined'?require('./semaine-1982-v1.js'):window.KyronexStage).stages.map(x=>Object.freeze({nom:x.title,attente:x.wait,lettre:x.tick,orbe:x.orb})));
function formatReponse(texte,i,{afficher,terminer,immediat=false,delai=setTimeout,annuler=clearTimeout}={}){
 const p=ETAPES[i]??ETAPES[0],parts=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter('fr',{granularity:'grapheme'}).segment(texte)].map(x=>x.segment):Array.from(texte);let id,fin=false,n=0;
 const stop=()=>{if(fin)return;fin=true;if(id!==undefined)annuler(id);afficher(texte);terminer?.(texte);};
 const step=()=>{if(fin)return;if(++n>=parts.length){stop();return;}afficher(parts.slice(0,n).join(''));id=delai(step,p.lettre);};
 if(immediat||!p.lettre||!parts.length)stop();else{afficher('');id=delai(step,p.attente);}
 return stop;
}
if(typeof module!=='undefined')module.exports={ETAPES,formatReponse};else window.KyronexIntro={ETAPES,formatReponse};