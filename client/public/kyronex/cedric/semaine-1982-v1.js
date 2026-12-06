'use strict';
(function(root){
  const z = 'Europe/Brussels';
  const date = new Intl.DateTimeFormat('fr-BE',{timeZone:z,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const stages = Object.freeze([
    ['8080','1982','Matrice ASCII',950,38,'ascii','01-fr'],
    ['8086','Autotest','Console verte plus vive',500,22,'ascii','02-fr'],
    ['80186','Moniteur ambre','Matrice enrichie',350,15,'amber','03-fr'],
    ['286','Mode graphique','Matrice animée',220,9,'matrix','04-fr'],
    ['386','Rendu filaire','Orbe graphique',100,4,'wire','05-fr'],
    ['486','Interface moderne','Retour de la boule',0,0,'orb','06-fr'],
    ['KYRONEXT','Révélation','La boule réagit en direct',0,0,'orb','07-fr'],
    ['KYRONEXT+','Poste de pilotage','Orbe en direct · liaison locale · micro et conversation',0,0,'orb','07-fr']
  ].map(([id,title,caption,wait,tick,orb,voice])=>Object.freeze({id,title,caption,wait,tick,orb,voice})));
  function select(now=new Date()){
    const p=Object.fromEntries(date.formatToParts(now).filter(x=>x.type!=='literal').map(x=>[x.type,+x.value]));
    const day=(Date.UTC(p.year,p.month-1,p.day)-Date.UTC(2026,11,4))/86400000;
    const cutoff=day===2?0:day<2?630:360; // Étape 03 anticipée le 6 décembre, puis 06:00 à Bruxelles.
    const i=day>=2?7:day-(p.hour*60+p.minute<cutoff?1:0); // Poste de pilotage à la demande.
    return stages[Math.max(0,Math.min(7,i))];
  }
  function bind(doc, now=()=>new Date()){
    let current, loaded=false;
    const q=s=>doc.querySelector(s);
    function refresh(){
      const next=select(now());
      if(next===current||doc.body.classList.contains('kitt-working'))return;
      current=next;
      const i=stages.indexOf(current);
      doc.body.dataset.stage=current.id.toLowerCase();
      doc.body.dataset.orb=current.orb;
      q('#stage-badge').textContent='ROM '+current.id+' · ÉTAPE '+String(i+1).padStart(2,'0');
      q('#stage-caption').textContent=current.caption;
      if(i>=5&&!loaded){
        loaded=true;
        const s=doc.createElement('script');s.src='./orbe.js?revision=rom08-panorama1';doc.head.append(s);
      }
      doc.dispatchEvent(new CustomEvent('kyronex:stage',{detail:{stage:current,index:i}}));
    }
    refresh();
    const timer=setInterval(refresh,1000);
    for(const ev of ['visibilitychange','kyronex:chat-idle'])doc.addEventListener(ev,refresh);
    root.addEventListener?.('pagehide',e=>{if(!e.persisted)clearInterval(timer);});
    return {get current(){return current;},refresh,stop:()=>clearInterval(timer)};
  }
  const api={select,stages,bind};
  if(typeof module!=='undefined')module.exports=api;
  else {
    root.KyronexStage=api;
    if(document.querySelector('#stage-badge'))root.KyronexTimeline=bind(document);
  }
})(typeof window!=='undefined'?window:globalThis);
