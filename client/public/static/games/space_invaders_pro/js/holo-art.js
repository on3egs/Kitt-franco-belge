/* Space Invaders Pro: a cached, beveled holographic ship atlas. Rendering only. */
'use strict';
const KX_HOLO = (() => {
  const tau=Math.PI*2;
  const shapes={
    scout:[[-.98,-.38],[-.65,-.7],[-.3,-.47],[0,-.8],[.27,-.47],[.65,-.7],[.98,-.38],[.73,.34],[.39,.7],[.2,.46],[0,.91],[-.3,.52],[-.58,.69],[-.81,.42]],
    fighter:[[-.98,-.58],[-.68,-.72],[-.45,-.34],[0,-.59],[.45,-.34],[.68,-.72],[.98,-.58],[.87,.09],[.58,.37],[.38,.26],[0,1],[-.38,.26],[-.58,.37],[-.87,.09]],
    bomber:[[-.94,-.47],[-.56,-.66],[-.31,-.5],[-.2,-.77],[.2,-.77],[.31,-.5],[.56,-.66],[.94,-.47],[.91,.54],[.56,.82],[.36,.63],[.21,.88],[-.21,.88],[-.36,.63],[-.56,.82],[-.91,.54]],
    drone:[[-.82,-.67],[-.41,-.86],[-.15,-.54],[.15,-.54],[.41,-.86],[.82,-.67],[.98,-.17],[.63,.18],[.81,.66],[.44,.88],[.12,.62],[-.12,.62],[-.44,.88],[-.81,.66],[-.63,.18],[-.98,-.17]],
    kamikaze:[[-.77,-.88],[-.37,-.59],[0,-.77],[.37,-.59],[.77,-.88],[.65,-.16],[.27,.39],[.13,.91],[0,1],[-.13,.91],[-.27,.39],[-.65,-.16]],
    elite:[[-.99,-.67],[-.65,-.95],[-.38,-.4],[0,-.65],[.38,-.4],[.65,-.95],[.99,-.67],[.89,.43],[.55,.91],[.36,.46],[0,.96],[-.36,.46],[-.55,.91],[-.89,.43]],
    boss:[[-.98,-.37],[-.8,-.81],[-.51,-.87],[-.28,-.43],[0,-.71],[.28,-.43],[.51,-.87],[.8,-.81],[.98,-.37],[.98,.12],[.72,.59],[.57,.82],[.4,.51],[0,.96],[-.4,.51],[-.57,.82],[-.72,.59],[-.98,.12]],
    vector:[[0,-.98],[.25,-.56],[.46,-.27],[.86,.13],[.93,.62],[.62,.45],[.43,.67],[.28,.56],[0,.89],[-.28,.56],[-.43,.67],[-.62,.45],[-.93,.62],[-.86,.13],[-.46,-.27],[-.25,-.56]],
    bastion:[[0,-.85],[.38,-.65],[.39,-.31],[.82,-.18],[.98,.46],[.68,.7],[.32,.62],[0,.89],[-.32,.62],[-.68,.7],[-.98,.46],[-.82,-.18],[-.39,-.31],[-.38,-.65]],
    phantom:[[0,-.99],[.23,-.52],[.38,-.26],[.98,.38],[.69,.67],[.39,.42],[.25,.62],[0,.8],[-.25,.62],[-.39,.42],[-.69,.67],[-.98,.38],[-.38,-.26],[-.23,-.52]],
    nova:[[0,-.78],[.4,-.54],[.47,-.18],[.78,-.31],[.98,-.05],[.91,.72],[.55,.67],[.36,.78],[0,.88],[-.36,.78],[-.55,.67],[-.91,.72],[-.98,-.05],[-.78,-.31],[-.47,-.18],[-.4,-.54]]
  };
  function color(hex,a){const t=parseInt(hex.slice(1),16);return 'rgba('+(t>>16&255)+','+(t>>8&255)+','+(t&255)+','+a+')'}
  function poly(x,p,sx=1,sy=1,dx=0,dy=0){x.beginPath();for(let j=0;j<p.length;j++)x[j?'lineTo':'moveTo'](p[j][0]*sx+dx,p[j][1]*sy+dy);x.closePath()}
  function paint(x,p,f,sx=1,sy=1,dx=0,dy=0){poly(x,p,sx,sy,dx,dy);x.fillStyle=f;x.fill()}
  function trace(x,p,c,w=.025){x.beginPath();for(let j=0;j<p.length;j++)x[j?'lineTo':'moveTo'](...p[j]);x.strokeStyle=c;x.lineWidth=w;x.stroke()}
  function linear(x,a,b,c,d,stops){const g=x.createLinearGradient(a,b,c,d);stops.forEach(([at,v])=>g.addColorStop(at,v));return g}
  function sprite(type,size,base,accent,isPlayer=false){
    const c=document.createElement('canvas'),o=size+16;
    c.width=c.height=o*2;const x=c.getContext('2d');x.translate(o,o);x.scale(size,size);
    const p=shapes[type]||shapes.scout,light=isPlayer?'#d9faff':accent;
    x.lineJoin='round';x.lineCap='round';
    const aura=x.createRadialGradient(0,.12,.32,0,.12,1.23);
    aura.addColorStop(0,color(base,.17));aura.addColorStop(.72,color(base,.10));aura.addColorStop(1,color(base,0));x.fillStyle=aura;x.fillRect(-1.28,-1.2,2.56,2.5);
    // Offset silhouette and a luminous thin rim sit below a darker metal deck.
    paint(x,p,'#010611',1.015,1.008,.03,.095);
    poly(x,p,1,1,.02,.055);x.fillStyle='#061127';x.fill();x.strokeStyle=color(base,.68);x.lineWidth=.043;x.stroke();
    poly(x,p);x.fillStyle=linear(x,-.86,-.78,.76,.83,[[0,'#a2b9c9'],[.16,'#385976'],[.42,'#102941'],[.68,'#071323'],[1,'#314361']]);x.fill();x.strokeStyle=color(light,.85);x.lineWidth=.029;x.stroke();
    // Inset mosaic panels, recessed seams, and cold light on bevel edges.
    for(const side of [-1,1]){
      const wing=isPlayer?[[.18,-.46],[.46,-.18],[.74,.19],[.80,.44],[.60,.32],[.41,.47],[.25,.39]]:[[.18,-.39],[.31,-.42],[.64,-.56],[.82,-.26],[.70,.22],[.52,.42],[.39,.22],[.24,.39]];
      const facet=wing.map(([a,b])=>[a*side,b]);x.save();poly(x,p);x.clip();
      paint(x,facet,linear(x,.16*side,-.51,.79*side,.62,[[0,'#4e6d87'],[.37,color(base,.73)],[.39,'#14283d'],[1,'#061322']]));
      trace(x,facet.slice(0,5),color(light,.7),.026);
      trace(x,[[.28*side,.23],[.48*side,.12],[.66*side,.17]],color(base,.86),.045);
      trace(x,[[.34*side,-.06],[.55*side,-.15],[.66*side,-.11]],'#03101d',.070);
      trace(x,[[.36*side,-.07],[.53*side,-.14]],color(light,.75),.021);
      for(let j=0;j<3;j++){const v=.41+j*.085;trace(x,[[v*side,.34],[v*side,.45]],color(light,.6),.02)}
      const end=isPlayer?.66:-.45;x.save();x.translate(side*.60,end);
      x.fillStyle='#020717';x.fillRect(-.105,-.095,.21,.19);
      x.strokeStyle=color(base,.91);x.lineWidth=.022;x.strokeRect(-.105,-.095,.21,.19);
      x.fillStyle=color(light,.9);x.fillRect(-.052,-.030,.10,.060);x.restore();x.restore();
    }
    const dome=isPlayer?[[0,-.77],[.19,-.37],[.21,.12],[.12,.43],[-.1,.43],[-.22,.12],[-.17,-.37]]:[[0,-.43],[.27,-.17],[.2,.29],[0,.51],[-.23,.25],[-.25,-.16]];
    poly(x,dome,1.13,1.04,0,.055);x.strokeStyle='#020817';x.lineWidth=.077;x.stroke();
    poly(x,dome);x.fillStyle=linear(x,-.19,-.54,.18,.39,[[0,'#d7f0f9'],[.23,'#4d7889'],[.26,color(base,.95)],[.57,'#102938'],[1,'#040a18']]);x.fill();x.strokeStyle=color(light,.83);x.lineWidth=.027;x.stroke();
    if(isPlayer){
      paint(x,[[-.09,-.46],[.047,-.51],[.12,-.22],[.08,.12],[-.105,.18],[-.14,-.12]],linear(x,-.13,-.45,.1,.18,[[0,'#e5fbff'],[.3,color(accent,.91)],[.52,'#28466c'],[1,'#06192b']]));
      trace(x,[[-.094,-.39],[-.12,-.13],[-.08,.07]],color(light,.88),.034);
      trace(x,[[.02,-.25],[.04,-.05],[.025,.11]],color(base,.75),.028);
    }else{
      // Split alien visor and a recessed lower vent; drones have a circular lens.
      if(type==='drone'){x.beginPath();x.arc(0,.055,.16,0,tau);x.fillStyle='#040d1d';x.fill();x.lineWidth=.031;x.strokeStyle=base;x.stroke();x.beginPath();x.arc(0,.055,.079,0,tau);x.fillStyle=light;x.fill();}
      else {paint(x,[[-.205,-.13],[-.045,-.06],[-.065,.055],[-.173,.017]],light);paint(x,[[.205,-.13],[.045,-.06],[.065,.055],[.173,.017]],light)}
      trace(x,[[-.092,.23],[.088,.23]],color(base,.93),.032);
      if(type==='boss'){trace(x,[[-.66,-.28],[-.43,-.12],[-.29,-.06]],'#ffa84e',.034);trace(x,[[.66,-.28],[.43,-.12],[.29,-.06]],'#ffa84e',.034);}
    }
    // A few restrained holographic marks, confined to the silhouette.
    x.save();poly(x,p);x.clip();
    for(let n=0;n<9;n++){x.fillStyle=color('#b4eaff',n%3===0?.12:.044);x.fillRect(-1,-.77+n*.185,2,.014)}
    trace(x,[[-.83,-.25],[-.67,-.42],[-.45,-.33]],color(light,.76),.027);
    x.restore();
    return c;
  }
  function projectile(colorValue,r,isEnemy=false){
    const c=document.createElement('canvas'),orb=r>=7;
    c.width=orb?38:29;c.height=orb?49:56;
    const x=c.getContext('2d'),mid=c.width/2,y=13;
    const aura=x.createRadialGradient(mid,y,0,mid,y,orb?17:12);
    aura.addColorStop(0,color(colorValue,.63));aura.addColorStop(.5,color(colorValue,.22));aura.addColorStop(1,color(colorValue,0));x.fillStyle=aura;x.fillRect(0,0,c.width,c.height);
    const tail=linear(x,0,y,0,c.height-2,[[0,color(colorValue,.85)],[.32,color(colorValue,.6)],[1,color(colorValue,0)]]);
    paint(x,[[mid,y-6],[mid+(orb?7:4),y+9],[mid+2,c.height-12],[mid,c.height-2],[mid-2,c.height-12],[mid-(orb?7:4),y+9]],tail);
    if(orb){x.beginPath();x.arc(mid,y,7,0,tau);x.fillStyle=color(colorValue,.46);x.fill();x.strokeStyle=color(colorValue,.88);x.lineWidth=1.6;x.stroke();x.beginPath();x.ellipse(mid,y,4.1,7,.6,0,tau);x.strokeStyle='rgba(245,252,255,.84)';x.stroke();}
    else if(isEnemy){paint(x,[[mid,y-5],[mid+4,y],[mid,y+6],[mid-4,y]],colorValue);paint(x,[[mid,y-2],[mid+1.5,y],[mid,y+3],[mid-1.5,y]],'#fff4dc');}
    else {trace(x,[[mid,y-6],[mid,y+11]],color(colorValue,.92),4);trace(x,[[mid,y-4],[mid,y+8]],'#f6ffff',1.65);}
    return c;
  }
  function impact(x,e,a,glow,reduced){
    const R=e.r,age=1-a;
    x.save();x.translate(e.x,e.y);x.globalAlpha=a*(reduced?.57:.83);
    x.strokeStyle=e.color;x.lineWidth=e.primary?2.3+2*a:1+.8*a;
    x.beginPath();x.ellipse(0,0,R,R*.71,.23,0,tau);x.stroke();
    x.globalAlpha=a*.52;x.lineWidth=1.1;x.strokeStyle='#ffc777';
    x.beginPath();x.ellipse(0,0,R*.77,R*.55,-.25,0,tau);x.stroke();
    if(glow&&!reduced){
      x.globalAlpha=a*.46;x.strokeStyle=e.color;x.lineWidth=1.2;
      for(let n=0;n<6;n++){const q=n*tau/6+.19,v=R*(.83+(n%2)*.19);x.beginPath();x.moveTo(Math.cos(q)*v*.72,Math.sin(q)*v*.72);x.lineTo(Math.cos(q)*v,Math.sin(q)*v);x.stroke()}
    }
    x.globalAlpha=a*(reduced?.40:.70);x.fillStyle=e.primary?'#ff9b55':e.color;
    const s=Math.max(2,Math.min(e.primary?12:5,R*(.22-.10*age)));
    paint(x,[[0,-s],[s,0],[0,s],[-s,0]],x.fillStyle);x.restore();
  }
  return Object.freeze({sprite,projectile,impact});
})();