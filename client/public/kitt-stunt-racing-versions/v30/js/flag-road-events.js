/* Fictional optional missions. Visual vehicles never join the physics world. */
(function(host){
  'use strict';
  const carNames = {truck:'Camion F.L.A.G.',k4000:'K‑4000',goliath:'Goliath'};
  const rad = Math.PI;
  const lerp=(a,b,t)=>a+(b-a)*t;
  function pointSegment(p,a,b){
    const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
    const w=dx*dx+dz*dz;
    const t=w?Math.min(1,Math.max(0,((p.x-a.x)*dx+(p.z-a.z)*dz)/w)):0;
    return {horizontal:Math.hypot(p.x-lerp(a.x,b.x,t),p.z-lerp(a.z,b.z,t)), vertical:lerp(a.y,b.y,t)-p.y};
  }
  function clearance(p,line,distance,height){
    for(let i=1;i<line.length;i++){
      const gap=pointSegment(p,line[i-1],line[i]);
      if(gap.horizontal<distance&&Math.abs(gap.vertical)<height) return false;
    }
    return true;
  }
  function placeEvents(line, width=11.5){
    if(!Array.isArray(line)||line.length<10) return {};
    const maybe=[];
    // Use all road segments for clearance, including the other deck of a crossing.
    const clearSpan=(m,x,z,span,dist,height)=>{
      for(let at=-span;at<=span;at+=1.5)if(!clearance({x:m.x+x*at,y:m.y,z:m.z+z*at},line,dist+1,height))return false;
      return clearance({x:m.x+x*span,y:m.y,z:m.z+z*span},line,dist+1,height);
    };
    for(let i=2;i+2<line.length;i++){
      const b=line[i],a=line[i-2],c=line[i+2];
      if([a,b,c].some(p=>![p.x,p.y,p.z].every(Number.isFinite)))continue;
      const len=Math.hypot(c.x-a.x,c.z-a.z);if(len<14||len>85)continue;
      const fx=(c.x-a.x)/len,fz=(c.z-a.z)/len;
      for(const side of [1,-1]){
        const mid={x:b.x+fz*side*(width/2+13),z:b.z-fx*side*(width/2+13),y:Math.max(.03,b.y-.25)};
        if(Math.max(Math.abs(a.y-b.y),Math.abs(c.y-b.y))<1.6&&clearSpan(mid,fx,fz,21,width/2+7,5)){
          maybe.push({mid,fx,fz,anchor:b,index:i});
          break;
        }
      }
    }
    const truck=maybe[Math.floor(maybe.length*.38)];
    const k4000=truck&&maybe.find(q=>Math.hypot(q.mid.x-truck.mid.x,q.mid.z-truck.mid.z)>75);
    let goliath;
    for(let i=2;truck&&i+2<line.length&&!goliath;i++){
      const b=line[i], a=line[i-2], c=line[i+2], len=Math.hypot(c.x-a.x,c.z-a.z);
      if(b.y<9||b.y>25||len<14||len>85||Math.abs(c.y-a.y)>5) continue;
      const fx=(c.x-a.x)/len,fz=(c.z-a.z)/len;
      const mid={x:b.x+fz*3,z:b.z-fx*3,y:.1};
      if(Math.hypot(mid.x-truck.mid.x,mid.z-truck.mid.z)<52)continue;
      if(k4000&&Math.hypot(mid.x-k4000.mid.x,mid.z-k4000.mid.z)<52)continue;
      if(clearSpan(mid,fx,fz,13,width/2+6,5))goliath={mid,fx,fz,anchor:b,index:i};
    }
    return {truck,k4000,goliath};
  }
  const motion=(time,period)=>{
    const phase=Math.PI*2*time/period;
    return {delta:Math.sin(phase),dir:Math.cos(phase)>=0?1:-1};
  };
  if(typeof module!=='undefined'&&module.exports){module.exports={clearance,placeEvents,motion};return;}
  let menu, offer, dialog, launch, status, caption, lane, current, previous, chosen=false, openedAt=0, worldGroup, plan={}, vehicles={}, offered=false, run, marker;
  function make(tag,opts={},children=[]){
    const el=document.createElement(tag);for(const [k,v] of Object.entries(opts)) if(k==='textContent')el.textContent=v;else el.setAttribute(k,v);
    el.append(...children);return el;
  }
  function announce(message){
    status.textContent=message;
    clearTimeout(status._timer);status._timer=setTimeout(()=>{if(status.textContent===message)status.textContent='';},3600);
  }
  function mount(){
    if(menu)return;
    const root=document.getElementById('main-menu');if(!root)return;
    menu=make('button',{id:'flag-road-toggle',type:'button','aria-pressed':'false',textContent:'ÉVÉNEMENTS F.L.A.G. · NON'});
    menu.title='Ajoute du trafic de décor et un rendez-vous bonus, sans changer les records.';
    (root.querySelector('#menu-best')?.parentElement||root).append(menu);
    menu.addEventListener('click',()=>{chosen=!chosen;menu.setAttribute('aria-pressed',String(chosen));menu.textContent='ÉVÉNEMENTS F.L.A.G. · '+(chosen?'OUI':'NON');});
    status=make('span',{id:'flag-road-status','aria-live':'polite'});
    offer=make('button',{id:'flag-road-offer',type:'button',hidden:'',textContent:'CAMION F.L.A.G. · RALENTIR'});
    offer.addEventListener('click',()=>{if(offered&&run)start(run);});
    document.body.append(offer,status);
    caption=make('p',{id:'flag-road-phase','aria-live':'polite'});
    const truck=make('span',{id:'flag-road-cut-truck','aria-hidden':'true'});
    const kitt=make('span',{id:'flag-road-cut-kitt','aria-hidden':'true'});
    lane=make('div',{id:'flag-road-cut-lane','aria-hidden':'true'},[truck,kitt]);
    launch=make('button',{type:'button',id:'flag-road-return',textContent:'Reprendre la course'});
    launch.addEventListener('click',()=>finish(false));
    dialog=make('dialog',{id:'flag-road-cut','aria-labelledby':'flag-road-title'},[
      make('h2',{id:'flag-road-title',textContent:'Rendez-vous F.L.A.G.'}),lane,caption,launch
    ]);
    dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});
    host.addEventListener('keydown',e=>{
      if(!current)return;
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish(false);}
      else if(e.key!=='Tab'&&e.key!=='Enter'&&e.key!==' '){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    document.body.append(dialog);
  }
  function start(next){
    if(current||!dialog||typeof dialog.showModal!=='function')return;
    if(!next.pause())return;
    current=next; previous=document.activeElement;openedAt=performance.now();
    lane.dataset.phase='board';
    caption.textContent='KITT embarque pendant que le camion roule.';
    launch.textContent='Annuler et reprendre la course';
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    launch.focus({preventScroll:true});
  }
  function finish(ok){
    const data=current;if(!data)return;
    current=null; dialog.close();
    if(ok){ data.complete(); announce('Bonus F.L.A.G. obtenu · Insigne de convoi'); }
    else announce('Rendez-vous annulé. Reprise au même endroit.');
    data.resume();
    if(previous?.isConnected&&!previous.hidden)previous.focus({preventScroll:true});
  }
  function advance(){
    if(!current||document.hidden)return;
    const elapsed=(performance.now()-openedAt)/1000;
    if(elapsed>=3.2){finish(true);return;}
    const phase=elapsed>=2.15?'release':elapsed>=.80?'rolling':'board';
    if(lane.dataset.phase!==phase){
      lane.dataset.phase=phase;
      caption.textContent=phase==='rolling'?'À bord : insigne du convoi préparé.':'KITT ressort. Tu reprends le volant au point de rendez-vous.';
    }
  }
  function clear(){
    offered=false; run=null; plan={};vehicles={};marker=null;
    if(offer)offer.hidden=true;
    if(worldGroup){
      worldGroup.parent?.remove(worldGroup);
      const geometry=new Set(), material=new Set();
      worldGroup.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)material.add(o.material);});
      geometry.forEach(g=>g.dispose());material.forEach(m=>m.dispose());
      worldGroup=null;
    }
  }
  function makeVehicle(T,type){
    const g=new T.Group();g.name='FLAG_EVENT_'+type;g.userData.label=carNames[type];
    const black=0x141721, silver=0x717e8b, navy=0x14203d, red=0x9b2b30, pale=0xffd987;
    const mats=new Map();
    function part(w,h,l,x,y,z,paint,lit=false){
      const k=paint+':'+lit;
      if(!mats.has(k)) mats.set(k,lit?new T.MeshBasicMaterial({color:paint}):new T.MeshLambertMaterial({color:paint}));
      const mesh=new T.Mesh(new T.BoxGeometry(w,h,l),mats.get(k));mesh.position.set(x,y,z);g.add(mesh);return mesh;
    }
    function wheels(w,l,sz){
      for(const x of [-w,w]) for(const z of l) part(.45,sz,sz,x,sz*.5,z,black);
    }
    if(type==='k4000'){
      part(2.2,.55,4.7,0,.51,0,silver);part(1.82,.50,1.9,0,1.02,-.25,navy);
      part(1.70,.15,.07,0,.77,2.38,0xffa933,true);wheels(.96,[-1.42,1.42],.75);
    } else{
      const big=type==='goliath'; const body=big?red:navy;
      part(2.9,.45,9.3,0,.6,-1.15,silver);
      part(2.75,2.45,7.1,0,1.96,-2.16,body);
      part(2.65,2.15,2.35,0,1.62,2.95,big?red:silver);
      part(2.28,.6,.07,0,2.16,4.16,0x293d53);
      part(2.7,.16,.08,0,1.23,4.18,pale,true);
      for(const x of [-1.4,1.4])part(.09,.23,5.3,x,2.02,-2.15,big?0x23252f:0xd9ce8c,true);
      part(2.3,.10,.06,0,.88,-5.75,big?0xff653f:0xf12a3b,true);
      wheels(1.26,[-4.5,-3.04,2.63],.97);
    }
    return g;
  }
  function select(scene,line,width,level,practice){
    mount();clear();marker={level,hit:false,practice};
    if(status) status.textContent='';
    if(!chosen||practice||level<5||!host.THREE||!scene)return;
    plan=placeEvents(line,width);
    if(!plan.truck){if(status)announce('F.L.A.G. : pas de zone sûre sur ce circuit.');return;}
    const T=host.THREE;worldGroup=new T.Group();worldGroup.name='FLAG_ROAD_EVENTS';scene.add(worldGroup);
    for(const [name,q] of Object.entries(plan)){
      if(!q)continue;
      const g=makeVehicle(T,name);worldGroup.add(g);vehicles[name]=g;
      const strip=new T.Mesh(new T.BoxGeometry(4.5,.15,name==='goliath'?23:41),new T.MeshLambertMaterial({color:0x30363c}));
      strip.position.set(q.mid.x,Math.max(-.1,q.mid.y-.13),q.mid.z);strip.rotation.y=Math.atan2(q.fx,q.fz);worldGroup.add(strip);
    }
  }
  function tick(opts){
    if(!menu)mount();
    advance();
    if(worldGroup)worldGroup.visible=opts.state==='racing'||opts.state==='countdown'||(opts.state==='paused'&&!!current);
    if(!marker||!chosen||!plan.truck||!opts.body||opts.state!=='racing'){
      if(offer)offer.hidden=true;
      return;
    }
    const time=opts.time;
    for(const [name,mesh] of Object.entries(vehicles)){
      const q=plan[name], k=motion(time+(name==='k4000'?2.4:0),name==='k4000'?6:11);
      const d=k.delta*(name==='goliath'?7:13);
      mesh.position.set(q.mid.x+q.fx*d,q.mid.y,q.mid.z+q.fz*d);
      mesh.rotation.y=Math.atan2(q.fx,q.fz)+(k.dir<0?rad:0);
    }
    const {x,y,z}=opts.body.position, a=plan.truck.anchor, m=vehicles.truck.position;
    const v=opts.body.velocity, slow=Math.hypot(v.x,v.z)<4.2&&Math.abs(v.y)<.8;
    const meetup=Math.hypot(x-a.x,z-a.z)<14&&Math.abs(y-a.y-.85)<1.9&&Math.hypot(m.x-x,m.z-z)<30;
    offer.hidden=!meetup||marker.hit;
    offer.textContent=slow?'EMBARQUER · F.L.A.G.':'CAMION F.L.A.G. · RALENTIR';
    offer.disabled=!slow;
    offered=slow&&meetup&&!marker.hit;
    run={pause:opts.pause,resume:opts.resume,complete:()=>{marker.hit=true;offer.hidden=true;}};
  }
  function fallbackReset(level){
    mount();clear();marker={level,hit:false};
    if(status)status.textContent='';
  }
  function fallbackTick(opts){
    advance();
    if(!marker||!chosen||opts.state!=='racing'||marker.level<5||!offer){if(offer)offer.hidden=true;return;}
    const meetup=(opts.elapsed>=8&&opts.elapsed<=22)|| (opts.elapsed>=36&&opts.elapsed<=50);
    const slow=opts.speed<4.2;
    offer.hidden=!meetup||marker.hit;
    offer.disabled=!slow;
    offer.textContent=slow?'EMBARQUER · F.L.A.G.':'CAMION F.L.A.G. · RALENTIR';
    offered=slow&&meetup&&!marker.hit;
    run={pause:opts.pause,resume:opts.resume,complete:()=>{marker.hit=true;offer.hidden=true;}};
  }
  function fallbackDraw(ctx,w,h,time,state){
    if(!marker||!chosen||state!=='racing'||marker.level<5)return;
    const guide=w*.065, tk=motion(time,9).delta;
    const inGoliath=marker.level===7;const half=Math.min(9,w*.022);
    ctx.save();ctx.globalAlpha=.83;ctx.fillStyle='#26323d';ctx.fillRect(guide-half-3,h*.31,half*2+6,h*.40);
    ctx.strokeStyle='#e2b968';ctx.setLineDash([6,7]);ctx.beginPath();ctx.moveTo(guide-half-5,h*.31);ctx.lineTo(guide-half-5,h*.73);ctx.stroke();ctx.setLineDash([]);
    for(const [k,x,y,hue] of [['K‑4000',guide,h*.43+tk*21,'#78929c'],[inGoliath?'GOLIATH':'F.L.A.G.',guide,h*.63-tk*24,inGoliath?'#a8443e':'#334c91']]){
      ctx.fillStyle=hue;ctx.fillRect(x-half,y,half*2,24);ctx.fillStyle='#ffd481';ctx.fillRect(x-half+2,y+3,half*2-4,2);
      ctx.font='9px system-ui';ctx.fillStyle='#e0edfa';ctx.textAlign='center';ctx.fillText(k,x,y-4);
    }
    if(inGoliath){ctx.fillStyle='#4b555d';ctx.fillRect(guide-half-5,h*.55,half*2+10,5);}
    ctx.restore();
  }
  host.FlagRoadEvents=Object.freeze({mount,select,tick,fallbackReset,fallbackTick,fallbackDraw,placeEvents});
})(typeof window==='undefined'?globalThis:window);
