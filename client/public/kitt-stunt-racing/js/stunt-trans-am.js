(function(root){
'use strict';
// Atelier 82, carrosserie 0.4 adaptée au châssis de Stunt Racing.
// X transversal, Y vertical, nez vers +Z. Les roues restent pilotées par Cannon.
root.StuntTransAm = function(T, compact, mobile, karr=false){
 const runningGear=[], damage={}, leds=[], tails=[], glows=[];
 const group=(p,name)=>{let g=new T.Group();g.name=name;if(p)p.add(g);return g};
 const G=group(null,karr?'ATELIER_82_KARR':'ATELIER_82_KITT'), parts={};
 for(const k of ['prow','airdam','rear','wing','side','hood'])parts[k]=group(G,k);
 const {prow,airdam,rear,wing,side,hood}=parts;
 const paint=(color,roughness=.33,metalness=.32)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const solid=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false});
 const black=paint(0x0b0e13,.20,.53),trim=paint(0x0d1116,.32,.49),joint=paint(0x070709,.75,.1),rubber=paint(0x060607,.93,.01),chrome=paint(0xb7bdc3,.28,.74),white=paint(0xe0deda,.33,.19),tan=paint(0xb47c49,.83,.03),shade=paint(0x101214,.6),red=solid(0xc60209),darkRed=paint(0x790d12),amber=solid(0xffad39),lens=solid(0xffe6bd);
 black.envMapIntensity=1.28;
 const twoTone={value:karr?1:0};
 if(karr){
  black.onBeforeCompile=shader=>{
   shader.uniforms.karrTwoTone=twoTone;
   shader.vertexShader='varying float vKarrBodyY;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvKarrBodyY=position.y;');
   shader.fragmentShader='varying float vKarrBodyY;\nuniform float karrTwoTone;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(karrTwoTone>.5 && vKarrBodyY<.49) diffuseColor.rgb=vec3(.39,.42,.46);');
  };
  black.customProgramCacheKey=()=> 'atelier82-karr-two-tone';
 }
 const glass=paint(0x101b23,.136,.38);Object.assign(glass,{transparent:true,opacity:.56,depthWrite:false,envMapIntensity:.5});
 const pi=Math.PI, sin=Math.sin,cos=Math.cos,abs=Math.abs, mix=(a,b,t)=>a+(b-a)*t;
 const add=(p,g,m,x=0,y=0,z=0)=>{const q=new T.Mesh(g,m);q.position.set(x,y,z);p.add(q);return q};
 function box(p,m,x,y,z,w,h,d){
  return add(p,new T.BoxGeometry(w,h,d),m,x,y,z)
 }
 function oval(p,m,x,y,z,w,h,d){const q=add(p,new T.SphereGeometry(1,mobile?8:12,mobile?5:7),m,x,y,z);q.scale.set(w,h,d);return q}
 function grid(p,m,n,k,fn){
  // Les grands panneaux sont échantillonnés selon le budget du jeu.
  const steps=count=>count<6?count:Math.max(4,Math.round(count*(mobile ? .235 : .392)));
  if(fn.length<3)n=steps(n);
  if(fn.length<4)k=steps(k);
  const points=[],indices=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
   points.push(...fn(i/n,j/k,i,j));
   if(i<n&&j<k){let a=i*(k+1)+j,b=a+k+1;indices.push(a,b,a+1,a+1,b,b+1)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();return add(p,geo,m)
 }
 rubber.envMapIntensity=.14;tan.envMapIntensity=.32;trim.envMapIntensity=.52;
 const path=(p,m,r,points)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),Math.max(2,Math.round(points.length*(mobile ? .28 : .48))),r,4,false),m);
 const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
 function interp(rows,z,col){
  let i=1;while(i<rows.length-1&&z>rows[i][0])i++;
  const a=rows[i-1],b=rows[i],l=rows[Math.max(i-2,0)],h=rows[Math.min(i+1,rows.length-1)],d=b[0]-a[0],t=Math.max(0,Math.min(1,(z-a[0])/d));
  return mix(a[col],b[col],t*t*(3-2*t))+t*(1-t)*d*((1-t)*(b[col]-l[col])/(b[0]-l[0])-t*(h[col]-a[col])/(h[0]-a[0]))
 }
 // z, half breadth, shoulder, centre. Separate shoulder rolls above the wheel openings.
 const stations=[
  [-2.34,.859,.818,.865],[-2.24,.929,.883,.913],[-1.93,.96,.915,.926],
  [-1.4,.968,.931,.939],[-.9,.951,.918,.926],[-.16,.924,.904,.912],
  [.67,.934,.889,.896],[1.13,.96,.875,.873],[1.39,.969,.852,.839],
  [1.78,.949,.788,.761],[2.05,.921,.693,.674],[2.24,.885,.606,.611],[2.39,.828,.531,.564]
 ];
 const w=z=>interp(stations,z,1),shoulder=z=>interp(stations,z,2),deck=z=>interp(stations,z,3);
 const sidewall=document.createElement('canvas');sidewall.width=sidewall.height=512;
 const lettering=sidewall.getContext('2d');lettering.translate(256,256);lettering.textAlign='center';lettering.font='italic bold 26px sans-serif';lettering.fillStyle='#eadfc8';
 for(const [str,start] of [['RADIAL   T/A',-.9],['TURBO   82',2.25]]){
  [...str].forEach((ch,i)=>{lettering.save();lettering.rotate(start+.094*(i-str.length/2));lettering.fillText(ch,0,-205);lettering.restore()})
 }
 const wallMap=new T.CanvasTexture(sidewall);wallMap.encoding=T.sRGBEncoding;
 const letters=new T.MeshBasicMaterial({map:wallMap,alphaTest:.38,toneMapped:false});
 const wheels=[-1.36,1.36],R=.355,A=.409;
 const cast=paint(0x85888c,.34,.72),lipMetal=paint(0xb9bec1,.22,.78),aeroCap=paint(0x111215,.26,.43);
 cast.envMapIntensity=.57;lipMetal.envMapIntensity=.77;aeroCap.envMapIntensity=.48;
 function wheelRevolve(parent,material,sections){
  // Concentric rings measured from the wheel centre; the physical radius is untouched.
  grid(parent,material,mobile?32:48,sections.length-1,(u,v,i,j)=>{
   const [r,z]=sections[j],a=u*2*pi;return [cos(a)*r,sin(a)*r,z];
  });
 }
 function turboPorts(parent,side){
  const vertices=[];
  const point=(r,a,z)=>[cos(a)*r,sin(a)*r,z];
  // Turbocast vents sit in the outer band, behind the domed black centre cap.
  for(let i=0;i<24;i++){
   const a=i/24*2*pi, sweep=side*.035;
   const p=point(.183,a+sweep-.045,.143),q=point(.183,a+sweep+.045,.143);
   const r=point(.206,a+.028,.131),s=point(.206,a-.028,.131);
   vertices.push(...p,...q,...r,...p,...r,...s);
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.computeVertexNormals();add(parent,geo,joint);
 }
 function arch(z){const d=Math.min(...wheels.map(a=>abs(a-z)));return d<A?R+Math.sqrt(A*A-d*d):mix(R,.274,Math.min(1,(d-A)*45))}
 function sx(y,z){const a=shoulder(z)-y;return w(z)-.028*Math.exp(-Math.max(0,a)*25)-.058*Math.pow(Math.max(0,(.565-y)/.31),1.5)+.008*Math.cos((y-.56)*13)}
 function surface(x,z){const t=abs(x)/w(z);return deck(z)+(shoulder(z)-deck(z))*t*t-.011*t*t+.012*Math.exp(-Math.pow((t-.79)*11,2))-.023*Math.pow(t,18)}
 grid(G,black,155,48,(u,v)=>{const z=mix(-2.34,2.39,u),x=(v*2-1)*sx(shoulder(z),z);return [x,surface(x,z),z]});
 for(const s of [-1,1]){
  // Répartir les sections sur les arcs, avec un sommet à chaque tangence.
  const stationsZ=[-2.34,-2.30,-2.24,-2.12,-1.95];
  for(const z0 of wheels){
   stationsZ.push(z0-A-.023,...seq(mobile?12:22,t=>z0-A*cos(t*pi)),z0+A+.023);
   if(z0<0) stationsZ.push(-.81,-.56,-.27,0,.25,.5,.75,.9);
  }
  stationsZ.push(1.93,2.05,2.17,2.24,2.31,2.39);
  grid(G,black,stationsZ.length-1,5,(u,v,i)=>{const z=stationsZ[i],h=shoulder(z),y=mix(arch(z),surface(sx(h,z),z),v);
return [s*(sx(y,z)+(.001+v**9)*(sx(h,z)-sx(surface(sx(h,z),z),z))),y,z]});
  for(const z0 of wheels){
   const edge=(u,v)=>{const z=z0+(A+.031*v)*cos(pi*u),y=R+(A+.031*v)*sin(pi*u);return [s*(sx(y,z)+.004+.01*sin(pi*v)),y,z]};
   grid(G,trim,58,5,edge);grid(G,joint,58,1,(u,v)=>{let [x,y,z]=edge(u,0);return [mix(x,s*.618,v),y,z]});
   grid(G,joint,48,1,(u,v)=>[s*.62,mix(.25,R+.399*sin(pi*u),v),z0+.402*cos(pi*u)]);
   const wheel=group(null,'Turbocast');
   wheel.userData.side=s;
   runningGear[(s>0?1:0)+(z0>0?0:2)]=wheel;
   const profile=[[.197,.1],[.225,.115],[.257,.122],[.305,.12],[.331,.109],[.348,.084],[R,.061],[R,-.061],[.342,-.1],[.315,-.116],[.196,-.116],[.197,.1]];
   grid(wheel,rubber,mobile?20:32,profile.length-1,(u,v,i,j)=>[cos(u*2*pi)*profile[j][0],sin(u*2*pi)*profile[j][0],profile[j][1]]);
   wheelRevolve(wheel,cast,[[.171,.145],[.184,.142],[.202,.135],[.215,.127],[.221,.121]]);
   wheelRevolve(wheel,lipMetal,[[.210,.131],[.215,.133],[.222,.129],[.225,.123],[.225,.117],[.220,.115]]);
   wheelRevolve(wheel,aeroCap,[[.001,.163],[.041,.163],[.097,.161],[.142,.157],[.165,.151],[.177,.144],[.180,.140]]);
   wheelRevolve(wheel,joint,[[.174,.143],[.179,.143],[.182,.140],[.182,.137]]);
   turboPorts(wheel,s);
   // Subtle sidewall bead instead of a bright ring around the entire tyre.
   wheelRevolve(wheel,shade,[[.307,.121],[.314,.120],[.318,.118]]);
   add(wheel,new T.PlaneGeometry(.663,.663),letters,0,0,.126);
   compact(wheel)
  }
  grid(G,trim,36,3,(u,v)=>{const z=mix(-.955,.937,u),y=mix(.29,.54,v);return [s*(sx(y,z)+.010),y,z]});
  box(G,black,s*.887,.247,0,.087,.074,1.88);
  const mark=(y,z)=>[s*(sx(y,z)+.014),y,z];
  for(let z of [-.827,.666])path(G,joint,.005,[mark(.284,z),mark(.5,z-.028),mark(.72,z),mark(.854,z+.035)]);
  path(G,trim,.006,seq(22,t=>mark(.548,mix(-.96,.94,t))));
  oval(G,joint,s*.952,.767,-.649,.014,.024,.091);
  box(G,trim,s*.969,.775,-.65,.01,.013,.134);
  for(const [z,m] of [[2.077,amber],[-2.064,darkRed]])box(G,m,s*sx(.505,z),.505,z,.017,.029,.134).rotation.y=s*(z>0?-.11:.08);
  for(const [x1,x2,z1,z2] of [[.525,.818,1.86,2.144],[.735,.74,.68,1.84]]){
   const pt=(x,z)=>[s*x,surface(x,z)+.004,z];
   path(G,joint,.004,seq(14,t=>pt(x1,mix(z1,z2,t))));
   if(x2-x1>.1){path(G,joint,.004,seq(10,t=>pt(x2,mix(z1,z2,t))));for(let z of [z1,z2])path(G,joint,.004,seq(10,t=>pt(mix(x1,x2,t),z)))}
  }
 }
 box(G,joint,0,.255,0,1.35,.079,4.42);
 // The ends of the windscreen and rear window share the exact roof rail curves.
 const roof=(u,v)=>{
  const t=u*2-1;
  return [t*(.668+.013*sin(pi*v)),1.318+.014*sin(pi*v)-.033*t**4-.024*(1-v)**5-.024*v**5,mix(-.092,-.935,v)+.066*(1-t*t)*(1-v)-.052*(1-t*t)*v]
 };
 const wind=(u,v)=>{
  const t=u*2-1,a=roof(u,0),base=[.827*t,.876+.019*(1-t*t),.723+.112*(1-t*t)];
  return [mix(base[0],a[0],v)+t*.014*sin(v*pi),mix(base[1],a[1],v)+.008*sin(pi*v)+.024*v**2*(1-v**7),mix(base[2],a[2],v)+.016*sin(v*pi)]
 };
 const hatch=(u,v)=>{
  const t=u*2-1,a=roof(u,1);
  return [mix(a[0],t*.838,v)+.052*t*sin(pi*v),mix(a[1],.899+.026*(1-t*t),v)+(.047-.074*t**4)*sin(pi*v),mix(a[2],-1.985-.112*(1-t*t),v)+.083*t**6*sin(pi*v)]
 };
 for(const fn of [wind,hatch]){
  grid(G,glass,44,24,fn);
  for(const v of [0,1])path(G,black,.018,seq(32,u=>fn(u,v)));
  for(const u of [0,1])path(G,black,fn===wind?.024:.025,seq(22,v=>fn(u,v)));
 }
 grid(G,black,32,20,roof);
 for(const s of [-1,1]){
  const U=(s+1)/2;
  grid(G,glass,15,10,(u,v)=>{let [x,y,z]=roof(.5+s*(.04+.442*u),.077+.71*v);return [x,y+.005,z]});
  path(G,black,.025,seq(18,t=>roof(U,t)));
  path(G,trim,.005,seq(16,t=>roof(.5+s*.04,t)));
  const pillar=t=>[s*mix(.833,.677,t),mix(.902,1.289,t),mix(-.794,-.756,t)];
  grid(G,glass,20,15,(u,v)=>{const a=wind(U,v),b=pillar(v);return a.map((x,i)=>mix(x,b[i],u)+(i===0?s*.018*sin(pi*u):0))});
  path(G,black,.034,seq(8,pillar));
  path(G,black,.019,seq(14,u=>[s*.829,mix(.874,.901,u),mix(.723,-.794,u)]));
  grid(G,black,20,18,(u,v)=>{const a=pillar(v),b=hatch(U,1-v);return a.map((x,i)=>mix(x,b[i],u)+(i===0?s*.039*sin(pi*u):0))});
  path(G,black,.025,seq(12,t=>[s*.834,.91,-.795-t*1.19]));
  // Fillet at the A-pillar and the forward edge of the roof.
  grid(G,black,12,4,(u,v)=>{
   const a=wind(U,.79+.21*u),b=roof(U,.105*u);
   return [s*(.684-.016*u+.003*v),mix(a[1],b[1],v)-.028*(1-u)**2,mix(a[2],b[2],v)]
  });
  const mirror=group(G,'Rétroviseur');
  mirror.position.set(s*.932,.929,.501);
  oval(mirror,black,0,0,0,.117,.056,.102);
  oval(mirror,chrome,0,0,-.061,.093,.042,.027);
  damage[s<0?'mirrorLeft':'mirrorRight']=mirror;
  path(G,black,.026,[[s*.82,.875,.51],[s*.926,.921,.516]]);
  // Seats and inset headrests.
  oval(G,tan,s*.382,.787,-.458,.223,.321,.113).rotation.x=-.17;
  oval(G,tan,s*.382,1.049,-.51,.144,.122,.079);
  oval(G,shade,s*.382,1.05,-.444,.076,.048,.016);
  for(let x of [-.15,.15])oval(G,tan,s*.382+x,.857,-.391,.059,.196,.059);
 }
 // Tableau en deux parties. Le combiné lumineux partage la vitesse du HUD.
 box(G,shade,0,.883,.436,1.51,.102,.302);
 box(G,trim,0,.957,.391,1.31,.153,.183);
 box(G,black,0,1.035,.373,1.345,.024,.225);
 const screen=document.createElement('canvas');screen.width=512;screen.height=64;
 const ctx=screen.getContext('2d'),texture=new T.CanvasTexture(screen);
 texture.encoding=T.sRGBEncoding;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
 const display=add(G,new T.PlaneGeometry(1.27,.138),new T.MeshBasicMaterial({map:texture,toneMapped:false}),0,.959,.296);
 display.rotation.y=pi;
 let lastSpeed=-1,lastSPM=false;
 function instruments(speed,active){
  speed=Math.round(Math.abs(speed));
  if(speed===lastSpeed&&active===lastSPM)return;
  lastSpeed=speed;lastSPM=active;
  ctx.fillStyle='#08070a';ctx.fillRect(0,0,512,64);
  ctx.textAlign='center';ctx.font='bold 34px monospace';ctx.fillStyle='#ff4a26';
  ctx.fillText(String(speed).padStart(3,'0'),120,37);
  for(let i=0;i<22;i++){
   ctx.fillStyle=i*14>speed?'#4c2117':i<15?'#ffb13b':'#ff3431';
   ctx.fillRect(48+7*i,45,5,11);
  }
  for(const x of [6,21,213,228,286,301,486])for(let i=0;i<5;i++){
   ctx.fillStyle=['#e83a27','#fc8518','#fbce40','#63ee91','#48be84'][i];
   ctx.fillRect(x,6+i*11,12,8);
  }
  for(let i=-1;i<=1;i++){
   ctx.fillStyle='#ff2922';ctx.fillRect(258+i*7,15+8*abs(i),5,34-16*abs(i));
  }
  ctx.fillStyle='#163a45';ctx.fillRect(326,5,151,54);
  ctx.fillStyle=active?'#ffbd38':'#9aedff';ctx.font='bold 32px monospace';ctx.fillText(active?'S.P.M.':'K.I.T.T.',401,43);
  texture.needsUpdate=true
 }
 instruments(0,false);
 const yoke=group(G,'Volant');yoke.position.set(.366,.961,.13);yoke.rotation.x=-.26;
 box(yoke,black,0,0,0,.32,.073,.043);
 for(const s of [-1,1])box(yoke,trim,s*.146,.024,0,.036,.158,.046).rotation.z=-s*.12;
 box(yoke,trim,0,.002,-.016,.134,.103,.044);
 box(yoke,red,0,0,-.042,.029,.022,.006);
 box(G,black,0,1.217,.043,.224,.062,.05);
 box(G,shade,0,.91,-1.315,1.34,.056,1.05);
 // Continuous transverse sections. Each row gives half width, centre height,
 // rise at the outer corner, centre depth, sweep and scanner recess.
 function mould(parent,mat,rows,round=.056){
  const rowsAt=rows.map((r,i)=>[i,...r]);
  function sample(u,t){
   const a=u*(rows.length-1),f=k=>interp(rowsAt,a,k);
   const x=t*f(1),q=abs(t),roll=q**18,edge=q**36;
   const sweep=(Math.sqrt(q*q+.005)-.071)*.989+.079*q*q;
   const pad=1-Math.min(1,Math.max(0,(abs(x)-.217-.061*f(6))/.036));
   return [x,f(2)+f(3)*q**1.42-round*(roll*.15+edge*.16)-.013*f(6)*pad,
           f(4)-f(5)*sweep-round*(.37*roll+.63*edge)-f(6)*pad*.044]
  }
  const n=(rows.length-1)*4;
  grid(parent,mat,n,86,(u,v)=>sample(u,2*v-1));
  for(const s of [-1,1]){
   const centre=sample(.48,s);
   const root=[s*(abs(centre[0])-.044),rows.reduce((n,r)=>n+r[1],0)/rows.length,rows.reduce((n,r)=>n+r[3]-r[4],0)/rows.length-round];
   grid(parent,mat,n,4,(u,v)=>sample(u,s).map((x,i)=>mix(x,root[i],v)+(i===0?s*.011*sin(v*pi):0)));
  }
  grid(parent,mat,1,56,(u,v)=>sample(u,v*2-1))
 }
 const front=group(G,'Fascia');
 mould(front,black,[
  [.867,.69,.003,2.005,.009,0],[.902,.654,.003,2.144,.046,0],
  [.921,.608,.011,2.354,.135,0],[.911,.59,.027,2.469,.185,0],
  [.9,.574,.017,2.49,.18,.7],[.894,.51,.012,2.478,.179,.96],
  [.885,.473,.01,2.49,.16,.05],[.86,.453,0,2.456,.159,0],
  [.851,.325,.012,2.394,.147,0],[.856,.293,.006,2.245,.037,0],
  [.862,.299,.001,2.043,.009,0]
 ]);
 // Une seule rampe de huit cellules, partagée entre les deux nez.
 const cells=Array.from({length:8},()=>solid(karr?0xb17000:0x8c0008));
 const halo=document.createElement('canvas');halo.width=128;halo.height=32;
 const h=halo.getContext('2d'),grad=h.createRadialGradient(64,16,1,64,16,58);
 grad.addColorStop(0,karr?'rgba(255,155,20,.82)':'rgba(255,32,28,.76)');grad.addColorStop(1,karr?'rgba(255,110,0,0)':'rgba(200,0,0,0)');
 h.fillStyle=grad;h.fillRect(0,0,128,32);
 const flare=new T.SpriteMaterial({map:new T.CanvasTexture(halo),blending:T.AdditiveBlending,transparent:true,opacity:.66,depthWrite:false});
 function scanner(p,y,z){
  box(p,joint,0,y,z,.606,.074,.037);
  cells.forEach((mat,i)=>leds.push(box(p,mat,(i-3.5)*.068,y,z+.024,.062,.047,.012)));
  const glow=new T.Sprite(flare);glow.position.set(0,y,z+.04);glow.scale.set(.51,.13,1);p.add(glow);glows.push(glow)
 }
 function updateScanner(t,alert=0){
  const center=3.5+3.5*sin(t*(5.4+alert*2.7));
  cells.forEach((m,i)=>{
   const v=Math.max(.095,1-abs(i-center)/2.58);
   m.color.setRGB(v,karr?.47*v**2+.09*v:.047*v**4,karr?.035*v**3:.027*v**3)
  });
  for(const glow of glows)glow.position.x=(center-3.5)*.068
 }
 scanner(front,.536,2.461);
 function lamps(p,z,y){
  for(const s of [-1,1]){
   const tray=group(p,'Fog lamps');tray.position.set(s*.501,y,z-.074);tray.rotation.y=s*.154;
   box(tray,joint,0,0,0,.691,.113,.035);
   for(let x of [.032,.232]){
    box(tray,chrome,x*s,0,.023,.158,.081,.021);box(tray,lens,x*s,0,.036,.135,.064,.01);
    for(let i=-2;i<=2;i++)box(tray,white,x*s+i*.022,0,.043,.003,.059,.003)
   }
  }
 }
 lamps(front,2.448,.39);
 function chin(parent,z,y,width){
  const rows=[
   [width-.045,y+.103,.026,z-.436,.016,0],
   [width-.022,y+.074,.024,z-.069,.173,0],
   [width-.023,y+.039,.019,z-.016,.169,0],
   [width-.029,y+.019,.015,z,.167,0],
   [width-.043,y,.01,z-.03,.16,0],
   [width-.088,y-.001,.009,z-.11,.132,0],
   [width-.098,y+.014,.007,z-.441,.017,0]
  ];
  mould(parent,black,rows,.048)
 }
 const lip=group(G,'Spoiler avant');
 chin(lip,2.501,.247,.912);
 compact(lip);
 const frontBumper=lip.children[0];
 frontBumper.geometry.translate(0,-.28,-2.32);
 frontBumper.position.set(0,.28,2.32);
 damage.frontBumper=frontBumper;

 for(const s of [-1,1]){
  // Return of the normal chin around the corner lamp.
  // Fermer le raccord entre le bouclier et chaque longue portée.
  grid(front,black,4,5,(u,v)=>{
   const z=mix(2.24,2.321,u);
   return [s*(.868-.026*u),mix(.285,.507,v),z+.017*v]
  });
  grid(front,black,15,14,(u,v)=>{
   const z=mix(2.115,2.316,u),y=mix(.277,.575,v);
   return [s*(.879+.025*sin(v*pi)-.04*u**4+.015*(1-u)),y,z-.027*(1-v)]
  });
 }
 // Raised hood lip, dipped scanner pocket and the V-shaped two outer wings.
 mould(prow,black,[
  [.838,.745,.002,1.895,.016,0],[.876,.813,.019,2.119,.098,0],
  [.911,.852,.012,2.314,.122,0],[.938,.848,.008,2.453,.132,0],
  [.946,.834,.014,2.519,.136,.11],[.946,.801,.027,2.585,.154,.95],
  [.941,.74,.048,2.675,.184,.95],[.928,.696,.052,2.733,.197,.61],
  [.922,.679,.052,2.742,.198,.12],[.916,.666,.047,2.724,.19,0],
  [.895,.655,.034,2.533,.129,0],[.879,.602,.021,2.29,.052,0],
  [.873,.606,.008,2.153,.024,0],[.84,.719,.004,1.895,.016,0]
 ],.046);
 box(airdam,joint,0,.487,2.195,1.74,.4,.085);
 const inset=group(prow,'Scanner');inset.position.set(0,.793,2.582);inset.rotation.x=-.65;
 box(inset,joint,0,0,0,.59,.081,.031);scanner(inset,0,.015);
 for(let s of [-1,1]){
  path(prow,trim,.008,[[s*.294,.825,2.568],[s*.258,.756,2.669],[s*.22,.677,2.721]]);
  const brace=box(airdam,black,s*.624,.607,2.491,.022,.248,.071);brace.rotation.x=-.15;
  // Wrap the side of the front extension around the leading edge of the fender.
  const cheek=(u,v)=>{
   const z=mix(2.168,2.403,u)+.069*v,y=mix(.302+.008*u,.629+.015*u,v);
   return [s*(.938+.008*sin(u*pi)-.011*v-.015*u**5),y,z]
  };
  grid(airdam,white,14,9,cheek);
  grid(airdam,black,15,8,(u,v)=>{
   const z=mix(2.024,2.245,u)+.049*v;
   return [s*(.92+.015*u),mix(.553+.076*u,.686+.054*u,v),z]
  });
  grid(airdam,white,12,4,(u,v)=>{const a=cheek(u,1);return [mix(a[0],s*.754,v),a[1]-.017*v,a[2]-.013*v]});
  grid(airdam,white,9,6,(u,v)=>{const a=cheek(1,u);return [mix(a[0],s*.783,v),a[1]-.033*v,a[2]-.043*v]});
  grid(airdam,black,10,8,(u,v)=>{const a=cheek(0,u);return [mix(a[0],s*.89,v),a[1],a[2]-.063*v]});
  grid(airdam,black,8,8,(u,v)=>{
   const a=cheek(u,.9);
   return [mix(a[0]-.024*s,s*.73,v),.575+.101*u-.011*v,2.36-.16*u-.039*v]
  });
  box(airdam,chrome,s*.969,.538,2.035,.209,.024,.068);
  oval(airdam,white,s*1.074,.538,2.035,.012,.055,.088);
  oval(airdam,trim,s*1.083,.531,2.07,.008,.036,.062);
  box(airdam,white,s*1.088,.545,2.048,.012,.021,.119);
 }
 mould(airdam,black,[
  [.845,.537,.04,2.177,.011,0],[.913,.563,.026,2.584,.148,0],
  [.932,.547,.034,2.718,.195,0],[.918,.509,.027,2.712,.192,0],
  [.926,.491,.022,2.681,.161,0],[.921,.386,.015,2.655,.167,0],
  [.89,.323,.012,2.668,.165,0],[.815,.301,.01,2.19,.015,0]
 ],.048);
 lamps(airdam,2.685,.44);
 chin(airdam,2.728,.281,.925);
 // The normal Turbo hood and the raised SPM intake share a swept footprint.
 const scoop=(u,v,lift)=>{
  const span=.104+.435*(v*v*(3-2*v))+.044*v,x=.231+(u-.5)*span,z=2.009-1.162*v;
  const height=.031*v+.003*sin(pi*v)+lift*(.157*v-.008*sin(pi*v));
  return [x,surface(x,z)+.004+height*(.829+.171*(1-(2*u-1)**4)),z]
 };
 function induction(p,lift){
  grid(p,black,30,28,(u,v)=>scoop(u,v,lift));
  for(const u of [0,1]){
   const flank=(v,t)=>{let [x,y,z]=scoop(u,v,lift);return [x+(u-.5)*.055*t*v,mix(y,surface(x,z)-.01,t),z]};
   grid(p,black,24,3,(v,t)=>flank(v,t*.25));
   grid(p,lift?white:black,24,4,(v,t)=>flank(v,.25+.75*t));
  }
  grid(p,joint,20,1,(u,t)=>{const [x,y,z]=scoop(u,1,lift);return [x,mix(y,.85,t),z]});
  path(p,black,.009,seq(20,u=>scoop(u,1,lift)));
 }
 induction(G,0);induction(hood,1);
 const slides=[],flaps=[],posts=[];
 const tail=group(G,'Feux fumés'),roofBrake=group(wing,'Volet de toit');
 box(tail,black,0,.581,-2.328,1.715,.494,.108);
 box(tail,joint,0,.717,-2.39,1.683,.194,.018);
 damage.rearBumper=box(G,black,0,.435,-2.401,1.763,.19,.127);
 box(tail,black,0,.936,-2.201,1.774,.044,.248);
 box(tail,black,0,.883,-2.249,1.47,.083,.074);
 function plate(p,z){
  box(p,joint,0,.436,z,.389,.207,.031);
  const c=document.createElement('canvas');c.width=300;c.height=150;
  const pen=c.getContext('2d');pen.fillStyle='#144ba4';pen.fillRect(0,0,300,150);pen.fillStyle='#fff0a4';pen.font='bold 22px sans-serif';pen.textAlign='center';pen.fillText('CALIFORNIA',150,30);pen.font='bold 86px sans-serif';pen.fillText('KNIGHT',150,119,272);
  const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
  add(p,new T.PlaneGeometry(.36,.18),new T.MeshBasicMaterial({map:tex,toneMapped:false}),0,.436,z-.017).rotation.y=pi
 }
 plate(tail,-2.49);
 box(rear,black,0,.603,-2.342,1.782,.579,.259);
 box(rear,black,0,.46,-2.431,1.82,.238,.216);
 box(rear,joint,0,.733,-2.477,1.757,.231,.03);
 box(rear,black,0,.973,-2.346,1.546,.273,.276);
 box(rear,trim,0,1.102,-2.359,1.582,.028,.293);
 box(rear,black,0,.241,-2.225,1.55,.034,.366);
 plate(rear,-2.534);
 for(let i=0;i<5;i++)box(rear,white,0,.653+.039*i,-2.507,.474,.014,.023);
 const blade=group(wing,'Lame');
 grid(blade,black,36,16,(u,v)=>{
  const t=2*u-1;return [.863*t,.007*t*t+.011*sin(pi*v),-1.943-.545*v-.012*t*t]
 });
 box(blade,black,0,-.007,-2.206,1.728,.019,.543);
 for(const s of [-1,1]){
  const brakeLamp=solid(0x990000);
  tails.push(box(tail,brakeLamp,s*.529,.716,-2.406,.567,.047,.01));
  box(tail,trim,s*.529,.66,-2.404,.575,.012,.008);
  box(tail,trim,s*.529,.776,-2.404,.575,.012,.008);
  for(let i=0;i<5;i++)box(tail,joint,s*(.337+i*.095),.716,-2.413,.009,.054,.005);
  box(tail,chrome,s*.637,.299,-2.349,.175,.064,.175);
  box(tail,joint,s*.637,.299,-2.439,.147,.05,.012);
  box(rear,white,s*.669,.282,-2.273,.127,.131,.246).rotation.x=.26;
  // The swept sail and the deck share the same edge all the way to the hatch.
  const shoulderLine=[[0,.792,1.112,-2.49],[.28,.838,1.078,-2.062],[.56,.867,1.022,-1.614],[.69,.871,1.003,-1.46],[.82,.854,1.018,-1.329],[1,.776,1.19,-1.105]];
  const quarter=(u,v)=>{
   const z=interp(shoulderLine,u,3);
   const rise=Math.max(0,(u-.68)/.32);
   return [s*mix(.904-.041*u-.076*rise**2,interp(shoulderLine,u,1),v),
    mix(.862+.083*u+.225*rise**2,interp(shoulderLine,u,2),v),z]
  };
  grid(rear,white,36,5,quarter);
  grid(rear,black,36,12,(u,v)=>{
   const [x,y,z]=quarter(.81*u,1);
   return [x*v,y+.006*(1-v),z]
  });
  grid(rear,white,24,4,(u,v)=>{
   const z=-.842-.513*u+.026*v;
   return [s*(.875-.022*v),.948+.006*u+.046*v+.009*u**4,z]
  });
  grid(rear,white,12,4,(u,v)=>[s*(.875-.165*u),.954+.289*u,-.842-.059*v+.026*u]);
  path(G,trim,.006,seq(15,t=>[s*.826,.911,-.907-t*.91]));
  const post=box(wing,white,s*.587,1.215,-2.227,.037,.232,.182);posts.push(post);
  box(blade,black,s*.878,-.016,-2.206,.061,.019,.52).rotation.z=-s*.69;
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
   const x=s*(.32+.119*i),y=.688+.09*j;
   add(rear,new T.TorusGeometry(.042,.009,3,mobile?8:12),darkRed,x,y,-2.501);
   add(rear,new T.TorusGeometry(.034,.009,3,mobile?8:12),brakeLamp,x,y,-2.512)
  }
  const brake=group(rear,'Aérofrein');flaps.push([brake,s]);brake.position.set(s*.922,.645,-2.14);
  box(brake,black,s*.172,0,0,.49,.486,.188);
  box(brake,red,s*.157,0,-.103,.395,.457,.021);
  box(brake,white,s*.381,0,-.098,.078,.481,.053);
  box(brake,red,s*.422,0,-.058,.017,.444,.166);
  box(brake,darkRed,s*.421,-.123,.048,.008,.031,.077);
  // Louver pattern wraps the two creases of each flank and the C-pillar.
  const slider=group(side,'Écopes');slides.push([slider,s]);
  for(let k=0;k<3;k++){
   const f=(u,v)=>{
    const bend=Math.sqrt((2*v-1)**2+.023)-.15;
    if(k===2)return [s*(.926-.182*v+.089*u),.97+.286*v,-.865-.025*v-.095*u];
    const y=.331+.508*v,z=k===0?.703-.147*bend:.024*bend-.801;
    return [s*(sx(y,z)-.004+u*(.144+.012*sin(pi*v))),y,z+(k===0?.093:-.05)*u]
   };
   const n=k===2?6:10;
   grid(slider,white,2,n*4,f);
   for(let j=0;j<n;j++)grid(slider,joint,1,4,(u,v)=>{const a=f(.074+.852*u,(j+.068+.864*v)/n);a[0]+=.003*s;a[2]+=.003*(k===0?-1:1);return a});
   const throat=(u,v)=>{
    const a=f(1,v);
    a[0]-=s*(k===2?.158:.175)*u;
    a[2]+=(k===0?.159:k===2?-.181:-.148)*u;
    a[1]+=(.5-v)*.019*u;
    return a
   };
   grid(slider,black,7,n*4,throat);
   for(const v of [0,1])grid(slider,trim,5,1,(u,t)=>{const a=throat(u,v),b=f(1-u,v);return a.map((x,i)=>mix(x,b[i],t))})
  }
 }
 roofBrake.position.set(0,1.34,-.338);
 box(roofBrake,black,0,.169,0,.811,.342,.016);
 box(roofBrake,red,0,.17,-.01,.787,.32,.007);
 // Un lot par matériau et par pièce animée. Garder les pivots de dégâts,
 // les aérofreins, l'aileron et les pièces qui coulissent indépendants.
 const dynamic=new Set([...Object.values(damage),...Object.values(parts),tail,front]);
 for(const [slider] of slides)compact(slider);
 for(const [flap] of flaps)compact(flap);
 compact(blade);compact(roofBrake);compact(wing,new Set([blade,roofBrake,...posts]));
 compact(rear,new Set(flaps.map(([flap])=>flap)));
 for(const piece of [tail,front,prow,airdam,hood])compact(piece);
 compact(G,dynamic);
 G.traverse(m=>{if(m.isMesh){
  m.castShadow=!mobile&&m.material===black;
  m.receiveShadow=!mobile&&!m.material.isMeshBasicMaterial
 }});
 const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
 function animate(t,braking=false){
  const a=ease((t-.12)/.5),b=ease((t-.45)/.55),c=ease((t-.03)/.45),d=ease((t-.26)/.43);
  front.visible=a<.033;prow.visible=airdam.visible=!front.visible;
  prow.position.set(0,-.18*(1-a),-.225*(1-a));airdam.position.z=-.229*(1-a);
  airdam.position.y=-.017*(1-a);
  rear.visible=wing.visible=b>.02;tail.visible=!rear.visible;
  rear.position.z=.101*(1-b);rear.position.y=-.172*(1-b);
  blade.position.y=.939+b*.389;
  for(const post of posts){post.scale.y=b;post.position.y=.925+.28*b}
  for(const [q,s] of flaps){q.rotation.y=s*((1-b)*1.56-.19*b);q.scale.x=Math.max(.01,b)}
  side.visible=c>.01;
  for(const [q,s] of slides)q.position.x=-s*.186*(1-c);
  hood.visible=d>.01;hood.position.y=-.195*(1-d);
  roofBrake.visible=braking&&d>.025;roofBrake.rotation.x=-1.55+d*1.07
 }
 animate(0);
 G.position.y=-.585;G.scale.set(1.128,1,.955);
 G.userData={wheels:runningGear,leds,tails,parts:damage,partsSPM:parts,updateScanner,deploy:animate,instruments,twoTone};
 return G
};
})(globalThis);
