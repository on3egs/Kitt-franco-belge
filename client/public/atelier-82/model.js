(function(root){
'use strict';
// Atelier 82 · 0.8.4 extérieur. X transverse, Y up, +Z nose. Profile landmarks scaled from view 09.
root.KyronextOrbitModel=function(T){
 const group=(p,name)=>{let g=new T.Group();g.name=name;if(p)p.add(g);return g};
 const G=group(null,'Trans Am / 82'), parts={};
 for(const k of ['prow','airdam','rear','wing','side','hood'])parts[k]=group(G,k);
 const {prow,airdam,rear,wing,side,hood}=parts;
 const paint=(color,roughness=.33,metalness=.32)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
 const solid=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false});
 const black=paint(0x202126,.226,.5),trim=paint(0x272829,.37,.43),joint=paint(0x070709,.75,.1),rubber=paint(0x181819,.84,.04),chrome=paint(0xb7bdc3,.28,.74),white=paint(0xe0deda,.33,.19),tan=paint(0xb67d4c,.76,.02),shade=paint(0x101214,.6),red=solid(0xe41128),darkRed=paint(0x790d12),amber=solid(0xffad39),lens=paint(0xffedd0,.16,.18);
 const glass=paint(0x28383b,.155,.27);Object.assign(glass,{transparent:true,opacity:.31,depthWrite:false,forceSinglePass:true});
 const pi=Math.PI, sin=Math.sin,cos=Math.cos,abs=Math.abs, mix=(a,b,t)=>a+(b-a)*t;
 const add=(p,g,m,x=0,y=0,z=0)=>{const q=new T.Mesh(g,m);q.position.set(x,y,z);p.add(q);return q};
 function box(p,m,x,y,z,w,h,d){
  let r=Math.min(.044,w*.22,h*.26,d*.235);
  if(r<.009)return add(p,new T.BoxGeometry(w,h,d),m,x,y,z);
  const geo=new T.BoxGeometry(w,h,d,7,7,7),pos=geo.attributes.position,norm=geo.attributes.normal;
  const b=new T.Vector3(w/2-r,h/2-r,d/2-r),lo=b.clone().negate(),v=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i);
   for(let key of ['x','y','z'])v[key]=Math.sign(v[key])*(b[key]+r*(Math.abs(v[key])/(b[key]+r)*3.5-1.5)/2);
   c.copy(v).clamp(lo,b);v.sub(c).normalize();norm.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(c);pos.setXYZ(i,v.x,v.y,v.z)
  }
  return add(p,geo,m,x,y,z)
 }
 function oval(p,m,x,y,z,w,h,d){const q=add(p,new T.SphereGeometry(1,24,14),m,x,y,z);q.scale.set(w,h,d);return q}
 function grid(p,m,n,k,fn){
  const points=[],indices=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
   points.push(...fn(i/n,j/k,i,j));
   if(i<n&&j<k){let a=i*(k+1)+j,b=a+k+1;indices.push(a,b,a+1,a+1,b,b+1)}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(indices);geo.computeVertexNormals();return add(p,geo,m)
 }
 const quad=(p,m,a,b,c,d)=>grid(p,m,1,1,(_,__,i,j)=>[[a,d],[b,c]][i][j]);
 const path=(p,m,r,points)=>add(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a))),Math.max(4,points.length*3),r,6,false),m);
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
 const lettering=sidewall.getContext('2d');lettering.translate(256,256);lettering.textAlign='center';lettering.font='italic 900 29px Arial';lettering.fillStyle='#eadfc8';
 for(const [str,start] of [['RADIAL T/A',-.825],['BFGoodrich',2.323]]){
  [...str].forEach((ch,i)=>{lettering.save();lettering.rotate(start+.103*(i-str.length/2));lettering.fillText(ch,0,-201);lettering.restore()})
 }
 const wallMap=new T.CanvasTexture(sidewall);wallMap.colorSpace=T.SRGBColorSpace;
 const letters=new T.MeshBasicMaterial({map:wallMap,alphaTest:.38,toneMapped:false});
 const alloys=paint(0x343338,.30,.68), bright=paint(0xdddcd5,.24,.30), anodised=paint(0xc3bfc0,.235,.73), satin=paint(0x74767a,.36,.38);
 const wheels=[-1.37,1.35],R=.353,A=.397;
 function arch(z){const d=Math.min(...wheels.map(a=>abs(a-z)));return d<A?R+Math.sqrt(A*A-d*d):mix(R,.274,Math.min(1,(d-A)*45))}
 function sx(y,z){const a=shoulder(z)-y;return w(z)-.028*Math.exp(-Math.max(0,a)*25)-.058*Math.pow(Math.max(0,(.565-y)/.31),1.5)+.008*Math.cos((y-.56)*13)}
 function smoothstep(a,b,x){const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
 function surface(x,z){const t=abs(x)/w(z),hood=smoothstep(.708,.93,z)*(1-smoothstep(2.07,2.29,z));return deck(z)+(shoulder(z)-deck(z))*Math.pow(t,2+5*hood)-.011*t*t-.023*Math.pow(t,18)}
 for(const [lo,hi,width] of [[-2.34,-.81,0],[-.81,.708,.81],[.708,2.39,0]]){
  for(const s of [-1,1])grid(G,black,64,24,(u,v)=>{const z=mix(lo,hi,u),x=s*mix(width,sx(shoulder(z),z),v);return [x,surface(x,z),z]});
 }
 for(const s of [-1,1]){
  grid(G,black,360,12,(u,v)=>{const z=mix(-2.34,2.39,u),h=shoulder(z),y=mix(arch(z),surface(sx(h,z),z),v);return [s*(sx(y,z)+(.001+v**9)*(sx(h,z)-sx(surface(sx(h,z),z),z))),y,z]});
  for(const z0 of wheels){
   const edge=(u,v)=>{const z=z0+(A+.031*v)*cos(pi*u),y=R+(A+.031*v)*sin(pi*u);return [s*(sx(y,z)+.004+.01*sin(pi*v)),y,z]};
   grid(G,trim,58,5,edge);grid(G,joint,58,1,(u,v)=>{let [x,y,z]=edge(u,0);return [mix(x,s*.618,v),y,z]});
   grid(G,joint,48,1,(u,v)=>[s*.62,mix(.25,R+.399*sin(pi*u),v),z0+.402*cos(pi*u)]);
   const wheel=group(G,'Turbocast');wheel.position.set(s*.826,R,z0);wheel.rotation.y=s*pi/2;
   const profile=[[.197,.1],[.225,.115],[.257,.122],[.305,.12],[.331,.109],[.348,.084],[R,.061],[R,-.061],[.342,-.1],[.315,-.116],[.196,-.116],[.197,.1]];
   grid(wheel,rubber,64,profile.length-1,(u,v,i,j)=>[cos(u*2*pi)*profile[j][0],sin(u*2*pi)*profile[j][0],profile[j][1]]);
   const disk=(r,z,m,x=0,y=0)=>{add(wheel,new T.CylinderGeometry(r,r,.012,48),m,x,y,z).rotation.x=pi/2};
   function ring(r,t,z,m){add(wheel,new T.TorusGeometry(r,t,6,64),m,0,0,z)}
   disk(.224,.114,anodised);disk(.212,.122,joint);ring(.216,.009,.124,bright);ring(.184,.0025,.128,anodised);
   for(const r of [.247,.314,.321])ring(r,.0015,.12,shade);
   for(let i=0;i<28;i++){let a=i*pi/14;box(wheel,anodised,.201*cos(a),.201*sin(a),.131,.019,.0043,.0035).rotation.z=a+.18}
   oval(wheel,alloys,0,0,.127,.188,.188,.023);
   ring(.181,.002,.138,trim);
   for(const z of [-.059,-.027,0,.027,.059]){
    add(wheel,new T.TorusGeometry(.3525,.0029,5,72),joint,0,0,z)
   }
   for(let i=0;i<5;i++){let a=i*.4*pi+pi/2;disk(.020,.148,joint,.075*cos(a),.075*sin(a))}
   disk(.026,.158,trim);ring(.024,.002,.164,shade);add(wheel,new T.PlaneGeometry(.663,.663),letters,0,0,.125)
  }
  grid(G,trim,36,3,(u,v)=>{const z=mix(-.955,.937,u),y=mix(.29,.54,v);return [s*(sx(y,z)+.0017),y,z]});
  box(G,black,s*.887,.247,0,.087,.074,1.88);
  const mark=(y,z)=>[s*(sx(y,z)+.005),y,z];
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
 // White windscreen strip of the SPM exhibition car.
 const banner=document.createElement('canvas');banner.width=1024;banner.height=128;
 const pen=banner.getContext('2d');pen.fillStyle='#111114';pen.fillRect(0,0,1024,128);
 pen.fillStyle='#f6f4ec';pen.font='italic 900 85px Arial Black, Arial';pen.textAlign='center';
 pen.fillText('KITT  PURSUIT  CAR',512,96,988);
 const texture=new T.CanvasTexture(banner);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
 const stripe=grid(G,new T.MeshBasicMaterial({map:texture,toneMapped:false}),48,4,(u,v)=>{
  const a=wind(.048+.904*u,.831+.152*v);a[1]+=.006;a[2]+=.004;return a
 });
 const uv=[];for(let i=0;i<=48;i++)for(let j=0;j<=4;j++)uv.push(i/48,j/4);
 stripe.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 // A real central T bar, header and rails surround independent tinted glass.
 const roofPanel=paint(0x151f25,.14,.42),roofSeal=paint(0x0d0e10,.62,.06),roofEdge=paint(0x303335,.39,.27);
 Object.assign(roofPanel,{transparent:true,opacity:.66,depthWrite:false,forceSinglePass:true});
 const roofPatch=(m,u0,u1,v0,v1,dy=0,n=14,k=14)=>grid(G,m,n,k,(u,v)=>{
  const a=roof(mix(u0,u1,u),mix(v0,v1,v));a[1]+=dy;return a
 });
 for(const [u0,u1,v0,v1] of [[0,1,0,.082],[0,1,.785,1],[0,.025,.082,.785],[.455,.545,.082,.785],[.975,1,.082,.785]]){
  roofPatch(black,u0,u1,v0,v1)
 }
 for(const s of [-1,1]){
  const U=(s+1)/2, u0=s<0?.025:.545,u1=s<0?.455:.975;
  roofPatch(roofPanel,u0,u1,.082,.785,-.001,18,16);
  path(G,black,.021,seq(18,t=>roof(U,t)));
  // Both glass leaves sit in a rubber extrusion with a narrow flush panel bead.
  for(const u of [u0,u1]){
   path(G,roofSeal,.0048,seq(18,t=>roof(u,mix(.082,.785,t))));
   const inside=u+(u===u0?.007:-.007);
   path(G,roofEdge,.0017,seq(18,t=>{const a=roof(inside,mix(.093,.774,t));a[1]+=.0006;return a}));
  }
  for(const v of [.082,.785])path(G,roofSeal,.005,seq(18,t=>roof(mix(u0,u1,t),v)));
  const rail=t=>roof(U,.78*t),start=rail(0),end=rail(1);
  const pillar=t=>[mix(s*.833,end[0],t),mix(.902,end[1],t),mix(-.794,end[2],t)];
  const sideGlass=(u,v)=>{
   const a=wind(U,v),b=pillar(v),t=rail(u);
   return a.map((x,i)=>mix(x,b[i],u)+(t[i]-mix(start[i],end[i],u))*v**2+(i===0?s*.015*sin(pi*u)*(1-v*v):0));
  };
  grid(G,glass,24,16,sideGlass);
  path(G,black,.027,seq(9,pillar));
  path(G,black,.016,seq(16,u=>sideGlass(u,0)));
  path(G,roofSeal,.006,seq(16,u=>{const a=sideGlass(u,.025);a[0]+=s*.0019;return a}));
  grid(G,black,20,18,(u,v)=>{const a=pillar(v),b=hatch(U,1-v);return a.map((x,i)=>mix(x,b[i],u)+(i===0?s*.039*sin(pi*u):0))});
  path(G,black,.025,seq(12,t=>[s*.834,.91,-.795-t*1.19]));
  // Fillet at the A-pillar and the forward edge of the roof.
  grid(G,black,12,4,(u,v)=>{
   const a=wind(U,.79+.21*u),b=roof(U,.105*u);
   return [s*(.684-.016*u+.003*v),mix(a[1],b[1],v)-.028*(1-u)**2,mix(a[2],b[2],v)]
  });
  // Third-gen aero mirror: triangular door base, tapered shell and recessed rearward glass.
  quad(G,black,[s*.819,.872,.433],[s*.829,.873,.602],[s*.778,.989,.494],[s*.790,.973,.461]);
  const mirror=group(G,'Coque rétro profilée');
  const shell=(u,v)=>{
   const z=mix(.432,.585,v),angle=u*2*pi,r=Math.max(.015,Math.pow(1-v*v,.52));
   return [s*(.925+.099*r*cos(angle)-.015*v),.918+.045*r*sin(angle)+.007*cos(angle),z-.013*r*cos(angle)];
  };
  grid(mirror,black,26,12,shell);
  for(const [mat,scale,offset] of [[roofSeal,.98,-.002],[chrome,.87,-.004]]){
   grid(mirror,mat,26,3,(u,v)=>{const [x,y,z]=shell(u,0);return [mix(s*.925,x,v*scale),mix(.918,y,v*scale),mix(.432,z,v*scale)+offset]});
  }
  path(mirror,black,.020,[[s*.816,.884,.527],[s*.873,.902,.520],[s*.909,.908,.518]]);
  // The park position hides both blades at the base of the windscreen.
  const bladeAt=(u,v)=>{const a=wind(u,v);return [a[0],a[1]+.006,a[2]+.004]};
  const a=s<0?.075:.535,b=s<0?.445:.917;
  path(G,roofSeal,.0028,[bladeAt(a,.014),bladeAt(mix(a,b,.56),.031),bladeAt(b,.051)]);
  path(G,black,.0048,seq(9,t=>bladeAt(mix(a,b,mix(.40,1,t)),mix(.069,.051,t))));
 }
 const bord=root.AtelierConsole(T,{G,group,add,box,oval,grid,path,paint,solid,trim,shade,joint,black,chrome});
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
   const k=86,points=[],indices=[];
   for(let i=0;i<=n;i++)for(let j=0;j<=k;j++)points.push(...sample(i/n,2*j/k-1));
   for(let i=0;i<n;i++)for(let j=0;j<k;j++){
    const u=(i+.5)/n,v=2*(j+.5)/k-1,[x,y]=sample(u,v),recess=interp(rowsAt,u,6);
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
 }
 const front=group(G,'Fascia');
 mould(front,black,[
  [.867,.69,.003,2.005,.009,0],[.902,.654,.003,2.144,.046,0],
  [.921,.608,.011,2.354,.135,0],[.911,.59,.027,2.469,.185,0],
  [.9,.574,.017,2.49,.18,.7],[.894,.51,.012,2.478,.179,.96],
  [.885,.473,.01,2.49,.16,.05],[.86,.453,0,2.456,.159,0],
  [.851,.325,.012,2.394,.147,0],[.856,.293,.006,2.245,.037,0],
  [.862,.299,.001,2.043,.009,0]
 ],.056,.536);
 function scanner(p,y,noseZ,halfWidth=.91,curveDepth=.16,recess=.02){
  const sweep=q=>(Math.sqrt(q*q+.005)-.071)*.989+.079*q*q;
  const derivative=q=>q/Math.sqrt(q*q+.005)*.989+.158*q;
  for(let i=0;i<8;i++){
   const x=(i-3.5)*.067,q=Math.abs(x)/halfWidth,faceZ=noseZ-curveDepth*sweep(q)-recess,angle=Math.sign(x)*Math.atan(curveDepth*derivative(q)/halfWidth);
   const backing=box(p,joint,x,y,faceZ-.028,.078,.068,.037);backing.rotation.y=angle;
   const cell=box(p,solid([0x820009,0xbe0513,0xeb091b,0xf5262e,0xff262d,0xf1111f,0xcb0819,0x89000b][i]),x,y,faceZ+.001,.061,.032,.01);cell.rotation.y=angle;
   const highlight=box(p,solid(0xff5351),x,y+.004,faceZ+.0071,.050,.0037,.0012);highlight.rotation.y=angle;
  }
 }
 scanner(front,.536,2.49,.89,.185,.02);
 function lamps(p,z,y){
  for(const s of [-1,1]){
   const tray=group(p,'Fog lamps');tray.position.set(s*.495,y,z-.074);tray.rotation.y=s*.154;
   box(tray,joint,0,0,0,.691,.113,.035);
   for(let x of [.022,.236]){
    box(tray,chrome,x*s,0,.023,.156,.081,.021);
    box(tray,trim,x*s,0,.036,.141,.069,.009);
    box(tray,chrome,x*s,0,.042,.133,.067,.007);
    oval(tray,lens,x*s,0,.046,.052,.026,.007);
    oval(tray,white,x*s,0,.052,.021,.015,.003);
    for(let i=-3;i<=3;i++)box(tray,chrome,x*s+i*.017,0,.051,.003,.059,.003)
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
 chin(front,2.501,.247,.912); // Low central bumper prow beneath the scanner, kept between the headlamp blocks.
 // A pair of shallow faceted surfaces rises from the fascia and tapers to a low center point.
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
   grid(airdam,anodised,18,4,(u,v)=>{
     const x=s*mix(.459,.886,u), taper=.019+.011*sin(u*pi);
     return [x,.584+.015*u+taper*v,2.569-.149*u-.014*v]
   });
   grid(airdam,satin,18,2,(u,v)=>[s*mix(.451,.888,u),.589+.018*u,2.574-.149*u-.105*v]);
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
 grid(airdam,satin,6,2,(u,v)=>[s*(.634+.008*v),.565+.142*u,2.475+.026*u-.015*v]);
  // Lower side cheek has its own sharp top and rear edge, not a cape over the fender.
  const cheek=(u,v)=>{
   const z=mix(2.170,2.407,u)+.033*v,y=mix(.292+.008*u,.551+.032*u,v);
   return [s*(.938+.004*sin(u*pi)-.007*v-.012*u**5),y,z]
  };
  grid(airdam,white,14,9,cheek);
  grid(airdam,trim,12,4,(u,v)=>{const a=cheek(u,1);return [mix(a[0],s*.754,v),a[1]-.017*v,a[2]-.013*v]});
  grid(airdam,white,9,6,(u,v)=>{const a=cheek(1,u);return [mix(a[0],s*.82,v),a[1]-.033*v,a[2]-.043*v]});
  grid(airdam,black,10,8,(u,v)=>{const a=cheek(0,u);return [mix(a[0],s*.89,v),a[1],a[2]-.063*v]});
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
 lamps(airdam,2.685,.439);
 chin(airdam,2.728,.281,.925);
 // The normal Turbo hood and the raised SPM intake share a swept footprint.
 const scoop=(u,v,lift)=>{
  const span=.068+.479*(v*v*(3-2*v))+.028*v,xPassenger=mix(.259,-.0625,v),xDriver=.225+.5*span,x=mix(xPassenger,xDriver,u)-.259*(1-v),z=2.34-1.493*v;
  const height=.031*v+.003*sin(pi*v)+lift*(.163*v-.043*sin(pi*v));
  return [x,surface(x,z)+.004+height*(.703+.297*(1-(2*u-1)**4)),z]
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
 box(tail,trim,0,.463,-2.401,1.727,.199,.104);
 box(tail,black,0,.894,-2.201,1.774,.047,.248);
 box(tail,black,0,.859,-2.249,1.47,.069,.074);
 function plate(p,z){
  box(p,joint,0,.436,z,.389,.207,.031);
  const c=document.createElement('canvas');c.width=300;c.height=150;
  const pen=c.getContext('2d');pen.fillStyle='#144ba4';pen.fillRect(0,0,300,150);pen.fillStyle='#fff0a4';pen.font='bold 22px sans-serif';pen.textAlign='center';pen.fillText('CALIFORNIA',150,30);pen.font='bold 86px sans-serif';pen.fillText('KNIGHT',150,119,272);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  add(p,new T.PlaneGeometry(.36,.18),new T.MeshBasicMaterial({map:tex,toneMapped:false}),0,.436,z-.017).rotation.y=pi
 }
 plate(tail,-2.464);
 box(rear,black,0,.603,-2.342,1.782,.579,.259);
 box(rear,trim,0,.46,-2.431,1.82,.238,.216);
 box(rear,joint,0,.733,-2.477,1.757,.231,.03);
 box(rear,black,0,.973,-2.346,1.546,.273,.276);
 box(rear,trim,0,1.102,-2.359,1.582,.028,.293);
 box(rear,black,0,.254,-2.171,1.195,.034,.341);
 plate(rear,-2.534);
 for(let i=0;i<5;i++)box(rear,white,0,.653+.039*i,-2.507,.474,.014,.023);
 const blade=group(wing,'Lame');
 grid(blade,black,36,16,(u,v)=>{
  const t=2*u-1;return [.863*t,.007*t*t+.011*sin(pi*v),-1.943-.545*v-.012*t*t]
 });
 box(blade,black,0,-.007,-2.206,1.728,.019,.543);
 for(const s of [-1,1]){
  // Horizontal smoked lamp extends around the rear corner; embossing remains subtle under the tint.
  box(tail,darkRed,s*.532,.726,-2.404,.552,.039,.009);
  for(const y of [.715,.726,.737]){
   path(tail,joint,.0013,[[s*.259,y,-2.411],[s*.518,y,-2.413],[s*.791,y,-2.411]]);
  }
  quad(tail,roofSeal,[s*.806,.702,-2.393],[s*.866,.701,-2.346],[s*.866,.748,-2.344],[s*.806,.749,-2.393]);
  // Cool-edge airbrake fins and dark inner face remain separated from the wing.
  path(rear,satin,.0024,[[s*.89,.531,-2.520],[s*.70,.526,-2.538],[s*.27,.522,-2.546]]);
  box(rear,white,s*.673,.249,-2.217,.139,.148,.237).rotation.x=.26;
  // The swept sail and the deck share the same edge all the way to the hatch.
  const shoulderLine=[[0,.792,1.112,-2.49],[.28,.838,1.078,-2.062],[.56,.867,1.022,-1.614],[.69,.871,1.003,-1.46],[.82,.854,1.018,-1.329],[1,.76,1.188,-1.105]];
  const quarter=(u,v)=>{
   const z=interp(shoulderLine,u,3);
   const rise=Math.max(0,(u-.68)/.32);
   return [s*mix(.919-.055*u-.097*rise**2,interp(shoulderLine,u,1),v),
    mix(.862+.083*u+.225*rise**2,interp(shoulderLine,u,2),v),z]
  };
  grid(rear,white,36,5,quarter);
  grid(rear,black,36,12,(u,v)=>{
   const [x,y,z]=quarter(.81*u,1);
   return [x*v,y+.006*(1-v),z]
  });
  grid(rear,white,24,4,(u,v)=>{
   const z=-.832-.547*u+.026*v;
   return [s*(.87-.022*v),.919+.008*u+.041*v+.026*u**4,z]
  });
  grid(rear,white,12,4,(u,v)=>[s*(.87-.165*u),.927+.29*u,-.842-.059*v+.026*u]);
  path(G,trim,.006,seq(15,t=>[s*.826,.911,-.907-t*.91]));
  grid(rear,black,20,3,(u,v)=>{
   const [x,y,z]=quarter(u,0);
   return [x+s*(.012*v+.006*Math.sin(Math.PI*v)),y-.045*v,z+.17*v]
  });
  const post=box(wing,white,s*.587,1.215,-2.227,.037,.232,.182);posts.push(post);
  box(blade,black,s*.878,-.016,-2.206,.061,.019,.52).rotation.z=-s*.69;
  for(let i=0;i<4;i++)for(let j=0;j<2;j++){
   const x=s*(.32+.119*i),y=.688+.09*j;
   add(rear,new T.TorusGeometry(.042,.009,8,28),darkRed,x,y,-2.501);
   add(rear,new T.TorusGeometry(.035,.005,6,28),red,x,y,-2.512)
  }
  // Straight polished edge around the rear panel.
  path(rear,trim,.006,[[s*.866,.612,-2.498],[s*.866,.844,-2.498],[s*.85,.854,-2.498],[s*.026,.854,-2.498]]);
  const brake=group(rear,'Aérofrein');flaps.push([brake,s]);brake.position.set(s*.876,.647,-2.097);
  box(brake,black,s*.205,0,0,.418,.486,.188);
  box(brake,darkRed,s*.172,0,-.103,.351,.457,.021);
  box(brake,white,s*.381,0,-.098,.078,.481,.053);
  grid(brake,white,16,2,(u,v)=>[
   s*(.416+.007*Math.sin(Math.PI*u)),.241-.482*u,-.102+.045*v
  ]);
  grid(brake,red,16,2,(u,v)=>[
   s*(.418+.013*Math.sin(Math.PI*u)),.231-.462*u,-.073+.165*v-.029*Math.sin(Math.PI*u)
  ]);
  
  box(brake,darkRed,s*.421,-.123,.07,.008,.031,.065);
  // Louver pattern wraps the two creases of each flank and the C-pillar.
  const slider=group(side,'Écopes');slides.push([slider,s]);
  for(let k=0;k<3;k++){
   const f=(u,v)=>{
    const bend=Math.sqrt((2*v-1)**2+.023)-.15;
    if(k===2)return [s*(.88-.152*v+.125*u),.957+.286*v,-.828-.025*v-.111*u];
    const y=.331+.508*v,z=k===0?.703-.147*bend:.024*bend-.801;
    return [s*(sx(y,z)-.004+u*(.144+.012*sin(pi*v))),y,z+(k===0?.093:-.05)*u]
   };
   const n=k===2?6:10;
   grid(slider,white,2,n*4,f);
   // Physically separated satin frame, charcoal slots and exposed ribs.
   const offset=(u,v,e)=>{const a=f(u,v);a[0]+=e*s;a[2]+=e*(k===0?-1:1);return a};
   for(let j=0;j<n;j++)grid(slider,joint,4,4,(u,v)=>offset(.083+.834*u,(j+.076+.848*v)/n,.005));
   for(const u of [.029,.971])path(slider,anodised,.0026,seq(20,t=>offset(u,t,.005)));
   for(let j=0;j<=n;j++)path(slider,anodised,.0023,seq(3,t=>offset(.04+.92*t,j/n,.007)));
   if(k===2){
    grid(slider,black,8,8,(u,v)=>{
     const [x,y,z]=f(0,v);
     return [x+s*(.016-.09*u),y,z-.289*u*(1-.69*v)]
    });
   }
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
 const ease=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
 function animate(t,braking=false){
  const a=ease(t/.32),b=ease((t-.19)/.39),c=ease((t-.4)/.35),d=ease((t-.62)/.38);
  stripe.visible=d>.98;front.visible=a<.033;prow.visible=airdam.visible=!front.visible;
  prow.position.set(0,-.18*(1-a),-.225*(1-a));airdam.position.z=-.229*(1-a);
  airdam.position.y=-.017*(1-a);
  rear.visible=wing.visible=b>.02;tail.visible=!rear.visible;
  rear.position.z=.101*(1-b);rear.position.y=-.172*(1-b);
  blade.position.y=.939+b*.389;
  for(const post of posts){post.scale.y=b;post.position.y=.925+.28*b}
  for(const [q,s] of flaps){q.rotation.y=s*((1-b)*1.56-.268*b);q.scale.x=Math.max(.01,b)}
  side.visible=c>.01;
  for(const [q,s] of slides)q.position.x=-s*.186*(1-c);
  hood.visible=d>.01;hood.position.y=-.195*(1-d);
  roofBrake.visible=braking&&d>.025;roofBrake.rotation.x=-1.55+d*1.07
 }
 animate(0);return {group:G,parts,animate,bord}
};
})(globalThis);

