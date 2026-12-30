(function(root){
'use strict';
// Atelier 82, carrosserie KITT/KARR adaptée au châssis de Stunt Racing.
// X transversal, Y vertical, nez vers +Z. Les roues restent pilotées par Cannon.
const sharedTread=new WeakMap(),sharedSidewall=new WeakMap();
function treadMap(T){
 let texture=sharedTread.get(T);
 if(texture)return texture;
 const c=document.createElement('canvas');c.width=1024;c.height=128;
 const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,128);
 g.addColorStop(0,'#939396');g.addColorStop(.21,'#8e8e91');g.addColorStop(.28,'#b4b4b6');
 g.addColorStop(.72,'#b4b4b6');g.addColorStop(.79,'#8e8e91');g.addColorStop(1,'#939396');
 x.fillStyle=g;x.fillRect(0,0,1024,128);
 for(const [y,w] of [[37,2],[50,3],[64,2],[78,3],[91,2]]){
  x.fillStyle='#414144';x.fillRect(0,y,1024,w);
  x.fillStyle='#bcbcbf';x.fillRect(0,y-1,1024,1);
 }
 function sipes(color,weight,offset){
  x.beginPath();x.strokeStyle=color;x.lineWidth=weight;
  for(let i=-1;i<=48;i++){
   const u=i*1024/48+offset;
   for(const side of [-1,1]){
    x.moveTo(u,64+side*7);
    x.lineTo(u+5,64+side*17);
    x.lineTo(u+3,64+side*26);
    x.lineTo(u+10,64+side*40);
    x.moveTo(u+9,64+side*14);
    x.lineTo(u+14,64+side*25);
    x.moveTo(u-3,64+side*26);
    x.lineTo(u,64+side*31);
   }
  }
  x.stroke();
 }
 sipes('#b7b7ba',2.3,1);sipes('#282b2d',2.4,0);
 for(let i=0;i<48;i++){const u=i*1024/48;x.fillStyle='#414345';x.fillRect(u,11,2,17);x.fillRect(u+8,100,2,17);x.fillStyle='#c2c2c3';x.fillRect(u+2,11,1,17);x.fillRect(u+10,100,1,17);}
 texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding;texture.wrapS=T.RepeatWrapping;texture.userData={...(texture.userData||{}),shared:true};
 sharedTread.set(T,texture);return texture;
}
root.StuntTransAm = function(T, compact, mobile, karr=false){
 const runningGear=[], damage={}, leds=[], tails=[], glows=[];
 const group=(p,name)=>{let g=new T.Group();g.name=name;if(p)p.add(g);return g};
 const G=group(null,karr?'ATELIER_82_KARR':'ATELIER_82_KITT'), parts={};
 for(const k of ['prow','airdam','rear','wing','side','hood'])parts[k]=group(G,k);
 const {prow,airdam,rear,wing,side,hood}=parts;
 const paint=(color,roughness=.33,metalness=.32)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const solid=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false});
 const black=paint(0x090b0e,.17,.48),trim=paint(0x0d1116,.32,.49),joint=paint(0x070709,.75,.1),rubber=paint(0x060607,.93,.01),chrome=paint(0xb7bdc3,.28,.74),white=paint(0xe0deda,.33,.19),tan=paint(0xb47c49,.83,.03),shade=paint(0x101214,.6),red=solid(0xc60209),darkRed=paint(0x790d12),amber=solid(0xffad39),lens=solid(0xffe6bd);
 black.envMapIntensity=1.07;
 // Same chassis, different interiors and finish. Keep matte black inside the cockpit.
 if(karr){black.color.setHex(0x0d1116);tan.color.setHex(0x403844);}
 const alloySPM=karr?paint(0x737886,.24,.68):white;
 const satinLight=karr?amber:red;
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
 let wallMap=sharedSidewall.get(T);
 if(!wallMap){
 const sidewall=document.createElement('canvas');sidewall.width=sidewall.height=512;
 const lettering=sidewall.getContext('2d');lettering.translate(256,256);lettering.textAlign='center';lettering.font='italic bold 26px sans-serif';lettering.fillStyle='#eadfc8';
 for(const [str,start] of [['GOODYEAR',-.72],['EAGLE   GT',2.32]]){
  [...str].forEach((ch,i)=>{lettering.save();lettering.rotate(start+.094*(i-str.length/2));lettering.fillText(ch,0,-205);lettering.restore()})
 }
 wallMap=new T.CanvasTexture(sidewall);wallMap.encoding=T.sRGBEncoding;wallMap.userData={...(wallMap.userData||{}),shared:true};sharedSidewall.set(T,wallMap);
 }
 const letters=new T.MeshBasicMaterial({map:wallMap,alphaTest:.38,toneMapped:false});
 const wheels=[-1.36,1.36],R=.355,A=.409;
 const cast=paint(0x86867f,.60,.46),lipMetal=paint(0xe4e1d7,.23,.62);
 const finMetal=paint(0xe4ded0,.26,.56),cavityMetal=paint(0x191d20,.78,.17);
 const aeroCap=paint(0x07080a,.20,.43),capBevel=paint(0x30363c,.26,.52);
 cast.envMapIntensity=.48;lipMetal.envMapIntensity=.66;finMetal.envMapIntensity=.60;
 aeroCap.envMapIntensity=.42;capBevel.envMapIntensity=.52;
 // Preserve contrast in night circuits even where the environment map is faint.
 lipMetal.emissive.setHex(0x7d776d);lipMetal.emissiveIntensity=.12;
 finMetal.emissive.setHex(0x766e60);finMetal.emissiveIntensity=.10;
 rubber.color.setHex(0x2d3031);rubber.map=treadMap(T);
 function tyre(parent){
  const sections=[
   [.197,.10,0],[.225,.115,.045],[.257,.122,.075],[.305,.118,.10],
   [.331,.106,.151],[.349,.082,.204],[R,.060,.287],[R,-.060,.713],
   [.349,-.082,.796],[.336,-.106,.84],[.306,-.118,.90],[.196,-.116,1]
  ];
  const n=mobile?32:48,k=sections.length-1,uv=[];
  const tyreMesh=grid(parent,rubber,n,k,(u,v,i,j)=>[cos(u*2*pi)*sections[j][0],sin(u*2*pi)*sections[j][0],sections[j][1]]);
  for(let i=0;i<=n;i++)for(const r of sections)uv.push(i/n,r[2]);
  tyreMesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 }
 function wheelRevolve(parent,material,sections){
  // Concentric rings measured from the wheel centre; the physical radius is untouched.
  grid(parent,material,mobile?32:48,sections.length-1,(u,v,i,j)=>{
   const [r,z]=sections[j],a=u*2*pi;return [cos(a)*r,sin(a)*r,z];
  });
 }
 function turboPorts(parent){
  const cavities=[],finSides=[],finFaces=[];
  const point=(r,a,z)=>[cos(a)*r,sin(a)*r,z];
  const face=(arr,a,b,c,d)=>arr.push(...a,...b,...c,...a,...c,...d);
  // From the 15 x 7 rim and installed-cap references: 25 straight radial ribs
  // divide the cast pockets and physically meet the continuous polished outer lip.
  const count=25,step=2*pi/count;
  for(let i=0;i<count;i++){
   const a=i*step;
   const corners=(ri,ro,wi,wo,zi,zo)=>[
    point(ri,a-wi,zi),point(ri,a+wi,zi),point(ro,a+wo,zo),point(ro,a-wo,zo)
   ];
   const inner=.182,outer=.222;
   const base=corners(inner,outer,.026,.023,.131,.129);
   const top=corners(inner,outer,.016,.014,.150,.144);
   face(finFaces,...top);
   face(finSides,base[0],top[0],top[3],base[3]);
   face(finSides,base[1],base[2],top[2],top[1]);
   const a0=a+.030,a1=a+step-.030;
   face(cavities,point(.182,a0,.135),point(.182,a1,.135),point(.201,a1,.125),point(.201,a0,.125));
   face(cavities,point(.201,a0,.125),point(.201,a1,.125),point(.213,a1,.131),point(.213,a0,.131));
  }
  for(const [vertices,material] of [[cavities,cavityMetal],[finSides,cast],[finFaces,finMetal]]){
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   geo.computeVertexNormals();add(parent,geo,material);
  }
 }
 function arch(z){const d=Math.min(...wheels.map(a=>abs(a-z)));return d<A?R+Math.sqrt(A*A-d*d):mix(R,.274,Math.min(1,(d-A)*45))}
 function sx(y,z){const a=shoulder(z)-y;return w(z)-.028*Math.exp(-Math.max(0,a)*25)-.058*Math.pow(Math.max(0,(.565-y)/.31),1.5)+.008*Math.cos((y-.56)*13)}
 function smoothstep(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 function surface(x,z){const t=abs(x)/w(z),hood=smoothstep(.708,.93,z)*(1-smoothstep(2.07,2.29,z));return deck(z)+(shoulder(z)-deck(z))*Math.pow(t,2+5*hood)-.011*t*t-.023*Math.pow(t,18)}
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
   tyre(wheel);
   wheelRevolve(wheel,cast,[[.178,.136],[.191,.125],[.201,.122],[.215,.130],[.222,.141]]);
   wheelRevolve(wheel,lipMetal,[[.220,.143],[.225,.145],[.229,.141],[.229,.126],[.224,.119]]);
   wheelRevolve(wheel,capBevel,[[.229,.141],[.232,.137],[.232,.126]]);
   wheelRevolve(wheel,aeroCap,[[0,.173],[.038,.174],[.077,.173],[.115,.171],[.150,.167],[.174,.157],[.180,.151]]);
   wheelRevolve(wheel,capBevel,[[.174,.157],[.180,.153],[.183,.148],[.183,.140]]);
   // The installed cap covers the spokes, with five recessed steel fasteners.
   for(let i=0;i<5;i++){
    const a=pi*.5+i*pi*.4,x=.068*cos(a),y=.068*sin(a);
    oval(wheel,capBevel,x,y,.172,.017,.017,.004);
    oval(wheel,cast,x,y,.176,.013,.013,.002);
    oval(wheel,joint,x,y,.178,.009,.009,.0015);
    oval(wheel,cast,x,y,.179,.005,.005,.001);
   }
   box(wheel,joint,.210,0,.138,.011,.008,.010);
   turboPorts(wheel);
   // Moulded bead and shoulder ribs read as rubber, not a second polished ring.
   wheelRevolve(wheel,shade,[[.236,.118],[.244,.123],[.249,.121]]);
   wheelRevolve(wheel,shade,[[.307,.121],[.314,.121],[.320,.119]]);
   add(wheel,new T.PlaneGeometry(.663,.663),letters,0,0,.126);
   compact(wheel)
  }
  grid(G,trim,36,3,(u,v)=>{const z=mix(-.955,.937,u),y=mix(.29,.54,v);return [s*(sx(y,z)+.010),y,z]});
  box(G,black,s*.887,.247,0,.087,.074,1.88);
  path(G,trim,.007,seq(20,t=>[s*.934,.276,mix(-.925,.915,t)]));
  const mark=(y,z)=>[s*(sx(y,z)+.014),y,z];
  for(let z of [-.827,.666])path(G,joint,.005,[mark(.284,z),mark(.5,z-.028),mark(.72,z),mark(.854,z+.035)]);
  path(G,trim,.006,seq(22,t=>mark(.548,mix(-.96,.94,t))));
  const handleX=s*(sx(.772,-.65)+.016);
  oval(G,joint,handleX,.769,-.648,.012,.027,.093);
  box(G,trim,handleX+s*.012,.775,-.65,.012,.014,.131);
  oval(G,chrome,handleX+s*.002,.744,-.721,.010,.009,.009);
  for(const [z,m] of [[2.077,amber],[-2.064,darkRed]]){
   const x=s*(sx(.508,z)+.010),angle=s*(z>0?-.11:.08);
   box(G,joint,x,.508,z,.025,.039,.159).rotation.y=angle;
   box(G,m,x+s*.014,.508,z,.013,.023,.129).rotation.y=angle;
   for(let i=-1;i<=1;i++)box(G,trim,x+s*.020,.508,z+i*.028,.003,.021,.002).rotation.y=angle;
  }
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
  const belt=u=>[s*.829,mix(.874,.901,u),mix(.723,-.794,u)];
  path(G,black,.019,seq(14,belt));
  path(G,trim,.006,seq(14,u=>{const [x,y,z]=belt(u);return [x+s*.013,y+.009,z]}));
  grid(G,black,20,18,(u,v)=>{const a=pillar(v),b=hatch(U,1-v);return a.map((x,i)=>mix(x,b[i],u)+(i===0?s*.039*sin(pi*u):0))});
  path(G,black,.025,seq(12,t=>[s*.834,.91,-.795-t*1.19]));
  // Fillet at the A-pillar and the forward edge of the roof.
  grid(G,black,12,4,(u,v)=>{
   const a=wind(U,.79+.21*u),b=roof(U,.105*u);
   return [s*(.684-.016*u+.003*v),mix(a[1],b[1],v)-.028*(1-u)**2,mix(a[2],b[2],v)]
  });
  const mirror=group(G,'Rétroviseur');
  mirror.position.set(s*.932,.929,.501);
  oval(mirror,black,0,0,0,.132,.052,.109);
  oval(mirror,joint,0,0,-.060,.095,.044,.032);
  oval(mirror,chrome,0,.001,-.079,.099,.037,.019);
  path(mirror,trim,.004,[[s*.091,.025,-.091],[s*.094,-.016,-.091],[s*.06,-.035,-.086]]);
  damage[s<0?'mirrorLeft':'mirrorRight']=mirror;
  path(G,black,.026,[[s*.82,.875,.51],[s*.926,.921,.516]]);
  // Seats and inset headrests.
  oval(G,tan,s*.382,.787,-.458,.223,.321,.113).rotation.x=-.17;
  oval(G,tan,s*.382,1.049,-.51,.144,.122,.079);
  oval(G,shade,s*.382,1.05,-.444,.076,.048,.016);
  for(let x of [-.15,.15])oval(G,tan,s*.382+x,.857,-.391,.059,.196,.059);
  oval(G,tan,s*.382,.657,-.247,.21,.062,.205);
  for(const x of [-.052,.052])path(G,shade,.004,[
   [s*.382+x,.712,-.371],[s*.382+x,.824,-.347],[s*.382+x,.932,-.374]
  ]);
 }
 // Distinct S4 instrumentation, center CRT and a true U-shaped yoke.
 box(G,shade,0,.883,.436,1.51,.102,.302);
 box(G,trim,0,.957,.391,1.31,.153,.183);
 box(G,black,0,1.035,.373,1.345,.024,.225);
 box(G,trim,.124,.957,.297,.019,.153,.016);
 box(G,trim,-.216,.957,.297,.019,.153,.016);
 box(G,joint,-.231,.884,.284,.174,.035,.038);
 for(let i=0;i<5;i++)box(G,i%2?satinLight:trim,-.29+i*.029,.89,.26,.014,.013,.008);
 const screen=document.createElement('canvas');screen.width=mobile?512:768;screen.height=mobile?128:192;
 const ctx=screen.getContext('2d'),texture=new T.CanvasTexture(screen);ctx.scale(screen.width/512,screen.height/128);
 const numbers=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,2,3,6],[5,6,1,2],[0,5,6,2,3],[0,5,4,3,2,6],[0,1,2],[0,1,2,3,4,5,6],[0,1,2,3,5,6]];
 const segments=[[5,0,20,4],[25,4,4,17],[25,24,4,17],[5,41,20,4],[1,24,4,17],[1,4,4,17],[5,21,20,4]];
 const crt=ctx.createLinearGradient(0,15,0,107);
 crt.addColorStop(0,karr?'#302517':'#153839');crt.addColorStop(.58,karr?'#15170e':'#112b2a');crt.addColorStop(1,'#0a1111');
 texture.encoding=T.sRGBEncoding;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
 const display=add(G,new T.PlaneGeometry(1.27,.138),new T.MeshBasicMaterial({map:texture,toneMapped:false}),0,.959,.296);
 display.rotation.y=pi;
 let lastSpeed=-1,lastSPM=false,lastPaint=-Infinity;
 function instruments(speed,active){
  speed=Math.round(Math.abs(speed));
  if(speed===lastSpeed&&active===lastSPM)return;
  const now=performance.now();
  // Dashboard texture at up to 15 Hz; mode changes remain immediate.
  if(active===lastSPM&&now-lastPaint<67)return;
  lastSpeed=speed;lastSPM=active;lastPaint=now;
  ctx.fillStyle='#07090c';ctx.fillRect(0,0,512,128);
  const accent=karr?'#ffb34e':'#ff5136',dim=karr?'#6a3613':'#551f18',tag=karr?'K.A.R.R.':'K.I.T.T.';
  const panel=(x,y,w,h)=>{
   ctx.fillStyle='#20272a';ctx.fillRect(x,y,w,h);
   ctx.fillStyle='#0a1118';ctx.fillRect(x+3,y+3,w-6,h-6);
   ctx.strokeStyle='#677677';ctx.strokeRect(x+.5,y+.5,w-1,h-1);
   ctx.strokeStyle='#080b0f';ctx.strokeRect(x+4.5,y+4.5,w-9,h-9);
   ctx.fillStyle='#849395';ctx.fillRect(x+7,y+6,w-14,.75);
  };
  panel(8,10,193,108);panel(212,10,125,108);panel(350,10,154,108);
  ctx.font='bold 11px monospace';ctx.textAlign='left';ctx.fillStyle='#d9c7a6';ctx.fillText('SPEED / KMH',19,31);
  // Seven-segment instrument, single small canvas; no extra mesh.
  String(speed).padStart(3,'0').slice(-3).split('').forEach((digit,i)=>{for(let s=0;s<7;s++){ctx.fillStyle=numbers[+digit].includes(s)?accent:'#3c2422';const [x,y,w,h]=segments[s];ctx.fillRect(20+i*43+x,35+y,w,h)}});
  ctx.fillStyle='#b9bcae';ctx.font='bold 8px monospace';ctx.fillText('KM/H',155,54);
  ctx.fillStyle=accent;ctx.fillRect(158,64,28,2);
  for(let i=0;i<20;i++){
   ctx.fillStyle=i*14>speed?dim:i<12?'#ffc472':i<17?'#ff892e':'#ff5136';
   ctx.fillRect(20+i*8,90,5,12);
  }
  ctx.fillStyle=crt;ctx.fillRect(218,18,112,89);
  ctx.fillStyle=karr?'#a87d482a':'#58ad9034';
  for(let y=21;y<107;y+=4)ctx.fillRect(219,y,110,1);
  for(let x=225;x<330;x+=12)ctx.fillRect(x,20,1,86);
  ctx.strokeStyle=karr?'#e7a35a':'#73e8b3';ctx.lineWidth=1.4;ctx.beginPath();
  ctx.moveTo(234,84);ctx.lineTo(244,84);ctx.lineTo(253,69);ctx.lineTo(265,79);ctx.lineTo(277,55);
  ctx.lineTo(288,75);ctx.lineTo(302,67);ctx.lineTo(318,78);ctx.stroke();ctx.lineWidth=1;
  ctx.fillStyle=karr?'#ffbd66':'#99fdd1';ctx.font='bold 16px monospace';ctx.textAlign='center';
  ctx.fillText(active?'S.P.M.':tag,274,45);
  ctx.font='bold 9px monospace';ctx.fillStyle='#cbb88f';ctx.fillText(active?'PURSUIT':'SYSTEM / OK',274,101);
  ctx.textAlign='left';ctx.fillText('SYSTEM STATUS',363,31);
  for(let row=0;row<3;row++)for(let i=0;i<7;i++){
   ctx.fillStyle=i===6?'#558868':i===5?'#53a777':i===4?'#dca95e':accent;
   ctx.fillRect(363+i*18,41+row*17,12,8);
   ctx.fillStyle='#eddfab62';ctx.fillRect(364+i*18,41+row*17,10,1);
  }
  ctx.fillStyle='#aaa489';ctx.fillText(karr?'K.A.R.R. SYSTEMS':'F.L.A.G. SYSTEMS',363,104);
  texture.needsUpdate=true
 }
 instruments(0,false);
 const yoke=group(G,'Volant');yoke.position.set(.366,.961,.13);yoke.rotation.x=-.26;
 box(yoke,joint,0,0,0,.148,.073,.045);
 for(const s of [-1,1]){
  path(yoke,trim,.022,[[s*.064,-.012,0],[s*.112,-.023,0],[s*.154,-.011,0],[s*.177,.029,0],[s*.184,.079,0],[s*.173,.107,0]]);
  path(yoke,joint,.026,[[s*.182,.044,.002],[s*.182,.065,.001],[s*.175,.087,0],[s*.169,.1,0]]);
  box(yoke,chrome,s*.106,-.009,-.018,.048,.009,.012).rotation.z=-s*.21;
 }
 box(yoke,trim,0,.002,-.016,.137,.076,.044);
 for(const side of [-1,1]){box(yoke,shade,side*.057,-.014,-.040,.038,.021,.005);box(yoke,chrome,side*.057,-.015,-.043,.021,.004,.004);}
 box(yoke,satinLight,0,0,-.042,.025,.014,.006);
 box(G,black,0,1.217,.043,.287,.062,.075);
 box(G,trim,0,1.248,.012,.318,.017,.108);
 box(G,trim,0,1.215,.003,.271,.041,.013);
 for(let i=-3;i<=3;i++)box(G,i===0?satinLight:i%2?amber:joint,i*.031,1.215,-.005,.014,.010,.004);
 box(G,shade,0,.91,-1.315,1.34,.056,1.05);
 // Continuous transverse sections. Each row gives half width, centre height,
 // rise at the outer corner, centre depth, sweep and scanner recess.
 function mould(parent,mat,rows,round=.056,scannerY=null){
  const rowsAt=rows.map((r,i)=>[i,...r]);
  function sample(u,t){
   const a=u*(rows.length-1),f=k=>interp(rowsAt,a,k);
   const x=t*f(1),q=abs(t),roll=q**18,edge=q**36;
   const sweep=(Math.sqrt(q*q+.005)-.071)*.989+.079*q*q;
   const pad=1-Math.min(1,Math.max(0,(abs(x)-.217-.061*f(6))/.036));
   return [x,f(2)+f(3)*q**1.42-round*(roll*.15+edge*.16)-.013*f(6)*pad,
           f(4)-f(5)*sweep-round*(.37*roll+.63*edge)-f(6)*pad*.066]
  }
  const n=(rows.length-1)*4;
  if(scannerY===null)grid(parent,mat,n,86,(u,v)=>sample(u,2*v-1));
  else{
   // Same V8.4 opening with a bounded mesh resolution for mobile racing.
   const rowsN=mobile?Math.max(28,rows.length*3):n,k=mobile?52:72,points=[],indices=[];
   for(let i=0;i<=rowsN;i++)for(let j=0;j<=k;j++)points.push(...sample(i/rowsN,2*j/k-1));
   for(let i=0;i<rowsN;i++)for(let j=0;j<k;j++){
    const u=(i+.5)/rowsN,v=2*(j+.5)/k-1,[x,y]=sample(u,v),recess=interp(rowsAt,u*(rows.length-1),6);
    const opening=recess>.35&&abs(x)<.312&&abs(y-scannerY)<.044;
    if(!opening){let a=i*(k+1)+j,b=a+k+1;indices.push(a,b,a+1,a+1,b,b+1)}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();add(parent,geo,mat)
  }
  for(const s of [-1,1]){
   const centre=sample(.48,s);
   const root=[s*(abs(centre[0])-.044),rows.reduce((n,r)=>n+r[1],0)/rows.length,rows.reduce((n,r)=>n+r[3]-r[4],0)/rows.length-round];
   grid(parent,mat,n,4,(u,v)=>sample(u,s).map((x,i)=>mix(x,root[i],v)+(i===0?s*.011*sin(v*pi):0)));
  }
  grid(parent,mat,1,56,(u,v)=>sample(u,v*2-1))
  return sample;
 }
 const front=group(G,'Fascia');
 const normalFascia=mould(front,black,[
  [.867,.69,.003,2.005,.009,0],[.902,.654,.003,2.144,.046,0],
  [.921,.608,.011,2.354,.135,0],[.911,.59,.027,2.469,.185,0],
  [.9,.574,.017,2.49,.18,.7],[.894,.51,.012,2.478,.179,.96],
  [.885,.473,.01,2.49,.16,.05],[.86,.453,0,2.456,.159,0],
  [.851,.325,.012,2.394,.147,0],[.856,.293,.006,2.245,.037,0],
  [.862,.299,.001,2.043,.009,0]
 ],.056,.536);
 // Une seule rampe de huit cellules, partagée entre les deux nez.
 const cells=Array.from({length:8},()=>solid(karr?0xb17000:0x8c0008));
 const halo=document.createElement('canvas');halo.width=128;halo.height=32;
 const h=halo.getContext('2d'),grad=h.createRadialGradient(64,16,1,64,16,58);
 grad.addColorStop(0,karr?'rgba(255,155,20,.82)':'rgba(255,32,28,.76)');grad.addColorStop(1,karr?'rgba(255,110,0,0)':'rgba(200,0,0,0)');
 h.fillStyle=grad;h.fillRect(0,0,128,32);
 const flare=new T.SpriteMaterial({map:new T.CanvasTexture(halo),blending:T.AdditiveBlending,transparent:true,opacity:.66,depthWrite:false});
 function scanner(p,y,noseZ,halfWidth=.91,curveDepth=.16,recess=.02){
  const sweep=q=>(Math.sqrt(q*q+.005)-.071)*.989+.079*q*q;
  const derivative=q=>q/Math.sqrt(q*q+.005)*.989+.158*q;
  const face=x=>noseZ-curveDepth*sweep(abs(x)/halfWidth)-recess;
  cells.forEach((mat,i)=>{
   const x=(i-3.5)*.067,q=abs(x)/halfWidth,faceZ=face(x),angle=Math.sign(x)*Math.atan(curveDepth*derivative(q)/halfWidth);
   const backing=box(p,joint,x,y,faceZ-.028,.078,.068,.037);backing.rotation.y=angle;
   const cell=box(p,mat,x,y,faceZ+.001,.061,.032,.01);cell.rotation.y=angle;leds.push(cell);
  });
  const glow=new T.Sprite(flare);glow.position.set(0,y,face(0)+.018);glow.scale.set(.20,.034,1);p.add(glow);
  glows.push({mesh:glow,arc:seq(24,f=>{const x=(f-.5)*.469;return [x,y,face(x)+.018]})});
 }
 function updateScanner(t,alert=0){
  const center=3.5+3.5*sin(t*(5.4+alert*2.7));
  cells.forEach((m,i)=>{
   const v=Math.max(.055,1-abs(i-center)/2.35);
   m.color.setRGB(v,karr?.47*v**2+.09*v:.047*v**4,karr?.035*v**3:.027*v**3)
  });
  const f=center*24/7,j=Math.min(23,Math.floor(f)),k=f-j;
  for(const {mesh,arc} of glows){
   const a=arc[j],b=arc[j+1];
   mesh.position.set(mix(a[0],b[0],k),mix(a[1],b[1],k),mix(a[2],b[2],k));
  }
 }
 scanner(front,.536,2.49,.89,.185,.02);
 function lamps(p,z,y){
  for(const s of [-1,1]){
   const tray=group(p,'Fog lamps');tray.position.set(s*.501,y,z-.074);tray.rotation.y=s*.154;
   box(tray,joint,0,0,0,.691,.113,.035);
   for(let x of [.032,.232]){
    box(tray,chrome,x*s,0,.023,.161,.084,.021);
    box(tray,joint,x*s,0,.033,.145,.071,.011);
    box(tray,lens,x*s,0,.039,.132,.058,.008);
    for(let i=-3;i<=3;i++)box(tray,white,x*s+i*.017,0,.044,.002,.052,.003);
    for(const yy of [-.018,.018])box(tray,trim,x*s,yy,.045,.128,.002,.003)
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
 const noseProfile=[[.325,.851,2.394,.147],[.453,.86,2.456,.159],[.473,.885,2.49,.16],[.51,.894,2.478,.179]];
 const noseZ=(y,x)=>{
  const width=interp(noseProfile,y,1),q=Math.abs(x)/width;
  const sweep=(Math.sqrt(q*q+.005)-.071)*.989+.079*q*q;
  const roll=q**18,edge=q**36;
  return interp(noseProfile,y,2)-interp(noseProfile,y,3)*sweep-.056*(.37*roll+.63*edge)
 };
 const centerProw=(u,v,s)=>{
  const y=.473-.151*v,half=.276*Math.pow(Math.max(0,1-v),.92),x=s*half*u;
  const rise=.078*smoothstep(0,.18,v)*Math.pow(1-u,.82);
  return [x,y,noseZ(y,x)+rise]
 };
 for(const s of [-1,1])grid(front,black,20,24,(u,v)=>centerProw(u,v,s));
 path(front,trim,.0025,seq(16,v=>centerProw(0,v,1).map((x,i)=>i===0?0:x)));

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
 // SPM: upper element ends in a cut-back face. The separated lower chin and thin stays remain visible.
 mould(prow,black,[
  [.916,.729,.004,2.402,.13,0],[.927,.784,.006,2.397,.127,0],
  [.931,.820,.008,2.399,.126,0],
  [.938,.825,.008,2.453,.132,0],
  [.947,.819,.015,2.519,.136,.11],[.956,.792,.027,2.585,.154,.95],
  [.951,.733,.044,2.675,.184,.95],[.938,.681,.048,2.733,.197,.61],
  [.932,.664,.046,2.742,.198,.12],[.916,.654,.044,2.724,.19,0],
  [.895,.655,.028,2.533,.129,0],[.907,.686,.015,2.433,.130,0],
  [.911,.713,.008,2.402,.130,0]
 ],.046,.803);
 // Set the interior bulkhead well behind the split, not between the two exposed lips.
 box(airdam,joint,0,.468,2.165,1.70,.30,.06);
 grid(airdam,shade,32,8,(u,v)=>[(2*u-1)*.851,.561+.082*v,2.290-.073*abs(2*u-1)]);
 // Silver filler only on each outer shoulder; open centre and support cut-outs.
 for(const s of [-1,1]){
   grid(airdam,chrome,18,4,(u,v)=>{
     const x=s*mix(.459,.886,u), taper=.019+.011*sin(u*pi);
     return [x,.584+.015*u+taper*v,2.569-.149*u-.014*v]
   });
   grid(airdam,trim,18,2,(u,v)=>[s*mix(.451,.888,u),.589+.018*u,2.574-.149*u-.105*v]);
 }
 const inset=group(prow,'Scanner');inset.position.set(0,.796,2.621);inset.rotation.x=-.19;
 scanner(inset,0,0,.93,.192/Math.cos(.19),.020);
 for(let s of [-1,1]){
  // Faint crease surrounding the recessed scanner; lower trapezoid is actual surface.
 const lips=[[s*.298,.794,2.561],[s*.269,.741,2.647],[s*.225,.680,2.704]];
 path(prow,trim,.005,lips);
 grid(prow,black,16,5,(u,v)=>{
   const x=s*mix(.044,mix(.271,.225,v),u);
   return [x,.767-.090*v+.013*u,2.587+.137*v-.027*u-.015*u*u];
 });
  const brace=box(airdam,black,s*.666,.636,2.451,.075,.173,.041);brace.rotation.x=-.19;
 grid(airdam,trim,6,2,(u,v)=>[s*(.634+.008*v),.565+.142*u,2.475+.026*u-.015*v]);
  // Lower side cheek has its own sharp top and rear edge, not a cape over the fender.
  const cheek=(u,v)=>{
   const z=mix(2.170,2.407,u)+.033*v,y=mix(.292+.008*u,.551+.032*u,v);
   return [s*(.938+.004*sin(u*pi)-.007*v-.012*u**5),y,z]
  };
  grid(airdam,alloySPM,14,9,cheek);
  grid(airdam,trim,12,4,(u,v)=>{const a=cheek(u,1);return [mix(a[0],s*.754,v),a[1]-.017*v,a[2]-.013*v]});
  grid(airdam,alloySPM,9,6,(u,v)=>{const a=cheek(1,u);return [mix(a[0],s*.82,v),a[1]-.033*v,a[2]-.043*v]});
  grid(airdam,black,10,8,(u,v)=>{const a=cheek(0,u);return [mix(a[0],s*.89,v),a[1],a[2]-.063*v]});
  box(airdam,chrome,s*.969,.538,2.035,.209,.024,.068);
  oval(airdam,alloySPM,s*1.074,.538,2.035,.012,.055,.088);
  oval(airdam,trim,s*1.083,.531,2.07,.008,.036,.062);
  box(airdam,alloySPM,s*1.088,.545,2.048,.012,.021,.119);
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
  const span=.068+.479*(v*v*(3-2*v))+.028*v,xPassenger=mix(.259,-.0625,v),xDriver=.225+.5*span+.052*sin(pi*v)*sin(pi*v),x=mix(xPassenger,xDriver,u)-.259*(1-v),z=2.34-1.493*v;
  const height=.031*v+.003*sin(pi*v)+.008*sin(pi*v)*u*u+lift*(.163*v-.043*sin(pi*v));
  return [x,surface(x,z)+.004+height*(.703+.297*(1-(2*u-1)**4)),z]
 };
 function induction(p,lift){
  grid(p,black,30,28,(u,v)=>scoop(u,v,lift));
  for(const u of [0,1]){
   const flank=(v,t)=>{let [x,y,z]=scoop(u,v,lift);return [x+(u-.5)*.055*t*v,mix(y,surface(x,z)-.01,t),z]};
   grid(p,black,24,3,(v,t)=>flank(v,t*.25));
   grid(p,lift?alloySPM:black,24,4,(v,t)=>flank(v,.25+.75*t));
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
 box(tail,black,0,.936,-2.201,1.774,.057,.270);
 box(tail,black,0,.883,-2.249,1.47,.083,.074);
 let plateInk;
 function plate(p,z){
  box(p,joint,0,.436,z,.389,.207,.031);
  if(!plateInk){
   const c=document.createElement('canvas');c.width=256;c.height=128;
   const pen=c.getContext('2d'),glaze=pen.createLinearGradient(0,0,0,128);
   glaze.addColorStop(0,'#1c5f9b');glaze.addColorStop(1,'#0a285b');pen.fillStyle=glaze;pen.fillRect(0,0,256,128);
   pen.strokeStyle='#cbbd8e';pen.lineWidth=2;pen.strokeRect(4,4,248,120);
   pen.fillStyle='#fff0a4';pen.font='bold 19px sans-serif';pen.textAlign='center';pen.fillText('CALIFORNIA',128,30);
   pen.font='bold 64px sans-serif';pen.fillText(karr?'KARR':'KNIGHT',128,99,224);
   for(const x of [18,238]){pen.fillStyle='#0a2444';pen.fillRect(x-2,14,4,4);}
   const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
   plateInk=new T.MeshBasicMaterial({map:tex,toneMapped:false});
  }
  add(p,new T.PlaneGeometry(.36,.18),plateInk,0,.436,z-.017).rotation.y=pi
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
  for(let i=0;i<7;i++)box(tail,joint,s*(.299+i*.072),.716,-2.414,.009,.059,.005);
  box(tail,darkRed,s*.529,.743,-2.413,.564,.005,.006);
  box(tail,darkRed,s*.529,.690,-2.413,.564,.005,.006);
  box(tail,chrome,s*.637,.299,-2.349,.175,.064,.175);
  box(tail,joint,s*.637,.299,-2.439,.147,.05,.012);
  box(rear,alloySPM,s*.669,.282,-2.273,.127,.131,.246).rotation.x=.26;
  // The swept sail and the deck share the same edge all the way to the hatch.
  const shoulderLine=[[0,.792,1.112,-2.49],[.28,.838,1.078,-2.062],[.56,.867,1.022,-1.614],[.69,.871,1.003,-1.46],[.82,.854,1.018,-1.329],[1,.776,1.19,-1.105]];
  const quarter=(u,v)=>{
   const z=interp(shoulderLine,u,3);
   const rise=Math.max(0,(u-.68)/.32);
   return [s*mix(.904-.041*u-.076*rise**2,interp(shoulderLine,u,1),v),
    mix(.862+.083*u+.225*rise**2,interp(shoulderLine,u,2),v),z]
  };
  grid(rear,alloySPM,36,5,quarter);
  grid(rear,black,36,12,(u,v)=>{
   const [x,y,z]=quarter(.81*u,1);
   return [x*v,y+.006*(1-v),z]
  });
  grid(rear,alloySPM,24,4,(u,v)=>{
   const z=-.842-.513*u+.026*v;
   return [s*(.875-.022*v),.948+.006*u+.046*v+.009*u**4,z]
  });
  grid(rear,alloySPM,12,4,(u,v)=>[s*(.875-.165*u),.954+.289*u,-.842-.059*v+.026*u]);
  path(G,trim,.006,seq(15,t=>[s*.826,.911,-.907-t*.91]));
  const post=box(wing,alloySPM,s*.587,1.215,-2.227,.037,.232,.182);posts.push(post);
  box(blade,black,s*.878,-.016,-2.206,.061,.019,.52).rotation.z=-s*.69;
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
   const x=s*(.32+.119*i),y=.688+.09*j;
   add(rear,new T.TorusGeometry(.042,.009,3,mobile?8:12),darkRed,x,y,-2.501);
   add(rear,new T.TorusGeometry(.034,.009,3,mobile?8:12),brakeLamp,x,y,-2.512)
  }
  const brake=group(rear,'Aérofrein');flaps.push([brake,s]);brake.position.set(s*.922,.645,-2.14);
  box(brake,black,s*.172,0,0,.49,.486,.188);
  box(brake,red,s*.157,0,-.103,.395,.457,.021);
  box(brake,alloySPM,s*.381,0,-.098,.078,.481,.053);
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
