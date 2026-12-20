// Atelier 82 | Instrumentation virtuelle. Repère local du conducteur, +Z vers le siège.
(function(root) {
'use strict';
root.AtelierConsole = function(T, {G,group,add,box,oval,grid,path,paint,solid,trim,shade,joint,black,chrome}) {
 const cockpit=group(G,'Habitacle');
 const desk=group(cockpit,'Ordinateur de bord');
 desk.position.set(.366,.909,.338);desk.rotation.y=Math.PI;
 const graphite=paint(0x28282a,.49,.25),onyx=paint(0x111113,.58,.15),satin=paint(0x424044,.43,.39),
       leather=paint(0xc38d5c,.89,.02),sand=paint(0xd8a874,.85,.01),piping=paint(0x97633e,.83,.03);
 const red='#ff3842', orange='#ffac44', green='#59ff99', gold='#ffe963', ice='#97eeff', dim='#315061';
 const lerp=(a,b,t)=>a+(b-a)*t;
 // Trim, carpet and centre console. No full-width body skin through the cabin.
 const carpet=paint(0x865330,.96,0);
 const felt=document.createElement('canvas');felt.width=felt.height=256;
 const mat=felt.getContext('2d');
 for(let y=0;y<256;y++){
  const k=.48+.45*y/256;mat.fillStyle='rgb('+[255,226,223].map(x=>Math.floor(x*k))+')';mat.fillRect(0,y,256,1)
 }
 for(let i=0;i<8000;i++){
  mat.fillStyle=i%2?'#36261634':'#ffc9a530';mat.fillRect(i*107.87%256,(i*i)*.013%256,1.72,1.35)
 }
 carpet.map=new T.CanvasTexture(felt);carpet.map.colorSpace=T.SRGBColorSpace;
 box(cockpit,carpet,0,.316,.003,1.618,.051,1.69);
 box(cockpit,carpet,0,.598,.791,1.66,.541,.058);
 box(cockpit,onyx,0,.496,.042,.261,.29,1.38);
 box(cockpit,graphite,0,.657,-.234,.252,.077,.45);
 for (const s of [-1,1]) {
  box(cockpit,leather,s*.825,.599,-.026,.057,.541,1.6);
  box(cockpit,sand,s*.81,.656,-.042,.016,.363,1.44);
  box(cockpit,onyx,s*.812,.864,-.05,.076,.044,1.535);
  box(cockpit,trim,s*.799,.726,.098,.035,.092,.267);
  box(cockpit,chrome,s*.776,.738,.14,.012,.017,.127);
  box(cockpit,onyx,s*.783,.603,-.062,.081,.044,.683);
  box(cockpit,leather,s*.382,.478,-.166,.484,.133,.529);
  box(cockpit,sand,s*.382,.536,-.149,.33,.041,.44);
  for(let i=-3;i<=3;i++)box(cockpit,leather,s*.382+i*.04,.557,-.16,.002,.003,.411);
  const seat=group(cockpit,'Siège');seat.position.set(s*.382,.52,-.367);seat.rotation.x=-.19;
  box(seat,leather,0,.244,0,.437,.53,.112);
  box(seat,sand,0,.245,.044,.319,.446,.049);
  for(let i=-3;i<=3;i++)box(seat,leather,i*.037,.239,.069,.003,.385,.003);
  for(const a of [-1,1]) {
   oval(seat,leather,.184*a,.224,.056,.064,.277,.071);
   oval(seat,leather,.11*a,.521,0,.052,.095,.051);
   oval(seat,sand,.092*a,.462,.03,.067,.039,.037);
  }
  path(seat,leather,.053,[[-.108,.509,0],[-.079,.586,0],[0,.598,0],[.079,.586,0],[.108,.509,0]]);
 }
 // Raised edging and side panels along the transmission tunnel.
 for(const s of [-1,1]) {
  path(cockpit,satin,.004,[[s*.116,.632,.039],[s*.121,.645,.23],[s*.131,.785,.354]]);
  box(cockpit,onyx,s*.13,.596,.22,.022,.103,.341);
 }
 box(cockpit,graphite,0,.648,.162,.204,.039,.249);
 for(let i=0;i<8;i++)box(cockpit,onyx,0,.668,.086+i*.021,.173,.006,.014);
 for(let i=0;i<2;i++){
  const pedal=group(cockpit,'Pédalier');
  pedal.position.set(.298+.168*i,.417,.641);pedal.rotation.x=.279;
  box(pedal,trim,0,0,0,i?.119:.071,.095,.026);
  for(let j=0;j<5;j++)box(pedal,onyx,0,.032-.016*j,-.015,i?.108:.062,.007,.007);
 }
 // One-piece instrument shroud. x, brow/underlip height and depth along the driver-facing opening.
 const dashtop=paint(0x1b1b1d,.36,.19),moulding=paint(0x252326,.32,.27),liner=paint(0x141418,.51,.08);
 const opening=[
  [-.447,-.028,-.097,.087,.057],[-.424,.011,-.165,.101,.079],[-.364,.062,-.170,.109,.106],
  [-.266,.098,-.163,.095,.098],[-.090,.112,-.129,.065,.057],[-.062,.116,-.113,.059,.047],
  [-.020,.114,-.106,.054,.052],[.023,.113,-.108,.056,.055],[.049,.111,-.131,.060,.062],
  [.122,.110,-.128,.074,.084],[.244,.108,-.123,.133,.137],[.364,.103,-.136,.178,.182],
  [.409,.104,-.185,.202,.217],[.482,.107,-.187,.244,.254],[.596,.102,-.191,.298,.301],
  [.671,.086,-.207,.320,.317],[.721,.051,-.219,.307,.308],[.744,.007,-.186,.279,.283]
 ];
 const samples=opening.length-1,coord=(i,col)=>opening[i][col];
 // Distinct upper and lower surfaces: no primitive blocks exposed around the instrument door.
 grid(desk,dashtop,samples,9,(u,t,i)=>[coord(i,0),coord(i,1)+.027*Math.sin(t*Math.PI*.85)-.025*t,lerp(coord(i,3),-.236,t)]);
 grid(desk,liner,samples,5,(u,t,i)=>[coord(i,0),coord(i,2)-.024*Math.sin(t*Math.PI),lerp(coord(i,4),-.170,t)]);
 grid(desk,moulding,samples,4,(u,t,i)=>[coord(i,0),coord(i,1)-.023*t,coord(i,3)-.033*t]);
 grid(desk,moulding,samples,4,(u,t,i)=>[coord(i,0),coord(i,2)+.023*t,coord(i,4)-.034*t]);
 path(desk,moulding,.007,opening.map(([x,yt,yb,zt,zb])=>[x,yt,zt]));
 path(desk,moulding,.007,opening.map(([x,yt,yb,zt,zb])=>[x,yb,zb]));
 for(const i of [0,samples]){
  const [x,t,b,a,z]=opening[i];
  grid(desk,dashtop,6,6,(u,v)=>[x+(i?1:-1)*.027*Math.sin(Math.PI*u),lerp(t,b,u),lerp(lerp(a,z,u),-.194,v)]);
 }
 // Lower driver knee bolster and the high-sided, sloping transmission tunnel.
 box(desk,liner,-.234,-.201,-.072,.426,.129,.19);
 box(desk,dashtop,.535,-.217,.019,.456,.082,.175);
 const tunnel=group(cockpit,'Tunnel et bas de console');
 for(const k of [-1,1]){
  grid(tunnel,liner,7,5,(u,v)=>[k*(.131+.030*v),lerp(.485,.602,v)+.111*u,lerp(-.36,.41,u)]);
  box(tunnel,moulding,k*.119,.675,-.096,.020,.034,.545)
 }
 // Each face is an in-world display, independent of the browser UI.
 const displays=[];
 function display(parent,w,h,X,Y,Z,pixels,painter){
  const canvas=document.createElement('canvas');canvas.width=pixels;canvas.height=Math.round(pixels*h/w);
  const ctx=canvas.getContext('2d',{alpha:false}),map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.minFilter=T.LinearMipmapLinearFilter;
  const panel=new T.MeshBasicMaterial({map,toneMapped:false});
  add(parent,new T.PlaneGeometry(w,h),panel,X,Y,Z);
  function rect(x,y,r,b,color){ctx.fillStyle=color;ctx.fillRect(x,y,r,b)}
  function label(msg,x,y,n,color='#dededf',align='center'){
   ctx.textAlign=align;ctx.fillStyle=color;ctx.font='bold '+n+'px Arial';ctx.fillText(msg,x,y)
  }
  function line(points,color,th=2){
   ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
   ctx.strokeStyle=color;ctx.lineWidth=th;ctx.stroke()
  }
  function digit(num,x,y,w,h,color) {
   for(let i=0;i<3;i++){
    const code=[63,6,91,79,102,109,125,7,127,111][String(num).padStart(3,'0')[i]];
    const half=h/2,t=w*.164,X=x+i*w*1.24;
    const bar=[[0,0,w,t],[w-t,0,t,half],[w-t,half,t,half],[0,h-t,w,t],[0,half,t,half],[0,0,t,half],[0,half-t/2,w,t]];
    bar.forEach(([a,b,c,d],j)=>rect(X+a+1,y+b+1,c-2,d-2,code&(1<<j)?color:'#331b21'));
   }
  }
  function leds(x,y,w,h,N,p,color,inactive='#232028'){
   for(let i=0;i<N;i++)rect(x+w*i/N,y,w/N*.79,h,i/N<p?color:inactive)
  }
  const api={ctx,W:canvas.width,H:canvas.height,rect,label,line,digit,leds};
  function redraw(stage,braking,t){
   ctx.save();rect(0,0,canvas.width,canvas.height,'#080d13');painter(api,stage,braking,t);ctx.restore();map.needsUpdate=true
  }
  displays.push(redraw);
 }
 const smooth=(v,start,d)=>{let n=Math.max(0,Math.min(1,(v-start)/d));return n*n*(3-2*n)};
 function progress(stage){return [smooth(stage,0,.32),smooth(stage,.19,.39),smooth(stage,.4,.35),smooth(stage,.62,.38)]}
 const sub=([r,a,b,c])=>r+a+b+c;
 const percent=stage=>Math.round(25*sub(progress(stage)));
 // Flush lenses set into the one-piece instrument opening. One deep passenger CRT.
 const modules=[[-.237,-.025,.058,.355,.141,.231,.145],[0,-.004,.047,.094,.164,.015,0],[.222,.008,.088,.354,.145,-.223,0],[.566,-.041,.228,.319,.228,-.435,-.055]];
 function moduleAt(i) {
  const [x,y,z,w,h,ang,roll]=modules[i];
  const p=group(desk,['Compteurs','Modulateur','SPM','Moniteur'][i]);
  p.position.set(x,y,z);p.rotation.y=ang;p.rotation.z=roll;
  box(p,liner,0,0,-.058,w+.020,h+.038,.121);
  box(p,i===3?moulding:onyx,0,0,.002,w+.014,h+.017,.018);
  if(i<3){
   path(p,moulding,.003,[[-w*.508,-h*.52,.012],[-w*.506,h*.52,.012],[w*.505,h*.52,.012],[w*.505,-h*.52,.012]]);
   for(const a of [-1,1]) oval(p,moulding,a*w*.512,-h*.455,.012,.0033,.0033,.0013);
  }
  return p
 }
 const left=moduleAt(0),voice=moduleAt(1),right=moduleAt(2),crt=moduleAt(3);
 // Solid blackout dividers behind the meter and CRT openings so the tan firewall never shows through.
 box(desk,liner,.405,-.010,.149,.055,.194,.072).rotation.y=-.43;
 box(desk,liner,.061,.001,.010,.082,.189,.064).rotation.y=-.06;
 box(desk,liner,-.061,-.013,.019,.069,.170,.061).rotation.y=.11;
 box(desk,liner,.023,-.181,.044,.420,.125,.075);
 // Inner upper valance: close the open strip above the raked pods. Keep it
 // behind the displays so the instruments remain recessed rather than covered.
 grid(desk,liner,samples,4,(u,t,i)=>[coord(i,0),coord(i,1)-.087*t,coord(i,3)-.045-.043*t]);
 path(desk,moulding,.004,opening.map(([x,yt,yb,zt,zb])=>[x,yt-.014,zt-.006]));
 const contour=[[-.143,-.078],[-.121,-.100],[.124,-.100],[.145,-.078],[.145,.080],[.123,.099],[-.121,.099],[-.143,.080],[-.143,-.078]];
 const inner=contour.map(([x,y])=>[x*.948,y*.924,.014]);
 path(crt,moulding,.010,contour.map(([x,y])=>[x,y,.030]));
 path(crt,onyx,.005,inner);
 for(let i=1;i<contour.length;i++){
  const a=contour[i-1],b=contour[i],c=inner[i-1],d=inner[i];
  grid(crt,liner,1,1,(u,v)=>[lerp(lerp(a[0],b[0],u),lerp(c[0],d[0],u),v),lerp(lerp(a[1],b[1],u),lerp(c[1],d[1],u),v),lerp(.030,.014,v)])
 }
 display(left,.351,.138,0,0,.013,864,({ctx,rect,label,line,digit,leds},stage)=>{
  ctx.fillStyle='#212020';ctx.fillRect(0,0,864,340);
  const pts=[[83,104,0],[116,136,Math.PI/2],[83,168,Math.PI],[50,136,-Math.PI/2]];
  for(let i=0;i<pts.length;i++){
   const [x,y,t]=pts[i];rect(x-13,y-13,26,26,'#302c2c');ctx.save();ctx.translate(x,y);ctx.rotate(t);
   ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(9,8);ctx.lineTo(0,5);ctx.lineTo(-9,8);ctx.closePath();ctx.fillStyle=i===0?'#eadfc9':'#7c7770';ctx.fill();ctx.restore()
  }
  label('N',82,74,16,'#a9a39c');label('COMPASS',84,204,16,'#c7c0ad');
  for(let i=0;i<3;i++){rect(162,122+i*44,91,16,'#55444a');rect(163,123+i*44,60+13*i,14,red)}
  line([[285,42],[285,299]],'#514846',2);
  label('MAIN DRIVE',313,48,20,'#cfbca4','left');label('VITESSE',526,63,24,'#cab6a0');
  digit(Math.round(482*stage),467,89,80,115,red);label('KM/H',783,180,22,'#eccaba');
  leds(309,96,129,20,7,.46,red);leds(467,221,336,16,14,.32+stage*.64,green);
  label('SIGNAL',350,248,14,'#eccaba');leds(316,258,110,15,7,.71,red);
  label('TUNING',350,289,14,'#eccaba');leds(316,299,110,15,7,.66,red);
  label('9  7  3  2  2  7  9  5  7',630,299,29,'#fd463d');
 });
 display(voice,.095,.172,0,0,.012,228,({rect,label,line,leds},s,brake,t)=>{
  label('K I T T',114,39,26,orange);line([[36,55],[192,55]],red,3);
  rect(52,68,124,251,'#2d161a');rect(61,74,106,237,'#0e1114');
  for(let i=-1;i<=1;i++)for(let j=-9;j<=9;j++){
   const lit=Math.abs(j)<(i?2:5)+s*2+2*Math.cos(t*6+i*1.1);
   rect(103+32*i,200+j*11,24,7,lit?'#ff3039':'#361a22')
  }
  for(const x of [9,187])for(let i=0;i<6;i++){
   rect(x,89+i*36,30,23,'#494648');rect(x+3,92+i*36,24,17,i<2?'#ce7e29':'#c22432');
  }
  rect(19,323,190,49,'#151616');rect(22,326,184,43,s>0?'#721c21':'#284133');
  label(s>0?'S P M':'N O R M',114,358,25,'#eee0cc')
 });
 display(right,.349,.141,0,0,.013,868,({ctx,rect,label,line,digit,leds},s,brake)=>{
  rect(0,0,868,351,'#222023');
  const pct=percent(s);
  for(let i=0;i<44;i++){
   const x=42+i*10.4,y=138-77*Math.sin(i/43*1.77);
   rect(x,y,10.2,5.5,i<24?'#7db7a1':i<35?'#d8ae68':'#a63844');
  }
  digit(pct,205,108,58,81,red);label('%',452,181,20,orange);
  for(let i=0;i<5;i++){
   const x=i%2?272:49,y=212+Math.floor(i/2)*50;label(['THRUST','AIR','OIL','AUX','TEMP'][i],x+44,y,14,'#d7c8b3');
   leds(x+3,y+8,177,13,16,.22+s*.64,i%2?red:green);
  }
  rect(526,23,3,308,'#564e51');label('SYSTEM PROGRAM',697,47,18,'#d7c6ba');
  digit(397,676,58,24,38,red);
  for(let j=0;j<3;j++){label(['VOLT','AMP','AUX PWR'][j],602,143+j*29,12,'#d7c8b3');leds(641,129+j*29,180,13,18,.49+s*.43,[green,gold,red][j])}
  ['POWER','NORMAL','AUTO','PURSUIT'].forEach((name,i)=>{
   const x=570+80*i;label(name,x,255,13,'#cfc4b7');rect(x-14,266,28,50,'#413e43');
   rect(x-12,268,24,45,i===0?'#d82c39':i===1&&!s?'#b8d5a5':i===3&&s?'#bb2737':'#4a4645');
  });
 });
 display(crt,.262,.173,0,0,.015,750,({ctx,W,H,rect,label,line,leds},s,brake,t)=>{
  const pct=percent(s);
  const sky=ctx.createRadialGradient(W/2,H/2,15,W/2,H/2,405);
  sky.addColorStop(0,'#0e404c');sky.addColorStop(1,'#03151f');rect(0,0,W,H,sky);
  for(let i=0;i<20;i++){rect(0,i*35,W,1,'#1b434d');rect(i*39,0,1,H,'#1b434d')}
  label('K.I.T.T.  //  DIAGNOSTIC',39,57,34,ice,'left');label(pct+' %',706,57,39,gold,'right');
  line([[39,79],[711,79]],ice);
  const [n,a,b,c]=progress(s);
  const wire=(points,col=ice,k=4)=>line(points.map(([x,y])=>[x,y+20]),col,k);
  wire([[106,256],[93,233],[99,207],[167,176],[266,161],[340,116],[385,107],[461,107],[572,150],[652,165],[654,252],[597,266]]);
  wire([[108,256],[147,263],[157,227],[179,210],[210,207],[239,223],[251,263],[500,263],[514,220],[538,208],[565,209],[588,226],[598,264]]);
  wire([[281,161],[352,121],[437,120],[443,164],[281,161],[282,244],[450,244],[443,164],[600,171]],'#61bec1',3);
  wire([[99,207],[653,190]],'#427c92',2);
  for(let x of [199,550])for(let r of [43,27]){
   ctx.beginPath();ctx.arc(x,273,r,0,6.284);ctx.lineWidth=4;ctx.strokeStyle=ice;ctx.stroke()
  }
  wire([[120,199],[79-n*31,203-n*28],[74-n*29,212-n*26],[109,213-n*16]],n?gold:ice);
  wire([[95,217],[76-n*30,217],[76-n*22,249],[111,250]],n?gold:ice);
  wire([[554,150-a*50],[657,152-a*50],[640,152-a*50],[640,168]],a?gold:ice);
  wire([[164,177],[265,163-c*25],[262,163]],c?gold:ice);
  if(b)for(let x of [278,456])wire([[x,179],[x-b*17,211],[x,247]],gold,7);
  if(brake&&c)wire([[417,105],[434,70]],red,7);
  label(s===0?'NORMAL':s===1?'SPM  /  ACTIF':'SPM  /  TRANSITION',375,388,37,gold);
  leds(40,413,678,12,55,pct/100,ice);
  for(let i=0;i<H;i+=4)rect(0,i,W,1,'#03091358')
 });

 // Screen-used yoke geometry: full lower rail, upswept oval-ended grips, rising central saddle,
 // diagonal right wing with its red bird roundel. No steering rim or rectangular stalk in front.
 const yoke=group(desk,'Volant KITT saison 4');
 yoke.position.set(0,-.154,.255);yoke.rotation.x=-.26;
 const wheelGloss=paint(0x1a191b,.24,.25),wheelGrip=paint(0x1a191b,.31,.23),rib=paint(0x262529,.35,.20);
 function shapePart(parent,mat,points,depth,z,bevel=.004){
  const shape=new T.Shape();
  points.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  return add(parent,new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:2}),mat,0,0,z)
 }
 add(desk,new T.CylinderGeometry(.040,.034,.198,18),liner,0,-.171,.119).rotation.x=Math.PI/2+.17;
 shapePart(yoke,wheelGloss,[[-.230,-.063],[-.222,-.028],[-.197,-.020],[-.143,.010],[-.085,.045],[-.057,.077],[-.028,.084],[.028,.084],[.055,.073],[.079,.045],[.132,.014],[.193,-.014],[.226,-.025],[.232,-.069],[.211,-.094],[-.206,-.094]],.049,-.031,.006);
 shapePart(yoke,wheelGloss,[[-.069,-.064],[-.058,.064],[-.039,.078],[.039,.078],[.057,.066],[.069,-.064]],.018,.021,.005);
 shapePart(yoke,rib,[[-.037,-.053],[-.033,.048],[.033,.048],[.037,-.053]],.002,.045,.002);
 path(yoke,wheelGloss,.006,[[-.035,-.054],[-.037,.018],[-.033,.052],[0,.057],[.033,.052],[.036,.018],[.038,-.054]]);
 path(yoke,wheelGloss,.006,[[-.215,-.089],[-.102,-.090],[0,-.091],[.104,-.090],[.216,-.089]]);
 path(yoke,rib,.002,[[-.192,-.027],[-.139,.004],[-.079,.042],[-.057,.074]]);
 path(yoke,rib,.002,[[.057,.074],[.078,.041],[.139,.004],[.194,-.026]]);
 path(yoke,moulding,.003,[[-.193,-.074],[-.097,-.075],[0,-.076],[.097,-.075],[.192,-.074]]);
 for(const x of [-.045,.045])for(const y of [-.036,.022])oval(yoke,graphite,x,y,.048,.0036,.0036,.0015);
 const cap=[solid(0xec3421),solid(0xffbd30),solid(0x24d983)];
 for(const s of [-1,1]){
  const bank=group(desk,'Satellite de commandes');
  bank.position.set(s*.289,-.152,.125);bank.rotation.x=-.29;bank.rotation.z=s*.07;
  box(bank,onyx,0,0,-.023,.098,.17,.072);
  for(let i=0;i<6;i++)for(let j of [-1,1]){
   const x=j*.021,y=.063-i*.024;
   box(bank,trim,x,y,.015,.037,.021,.008);
   box(bank,cap[[0,2,2,1,0,0][i]],x,y,.021,.031,.016,.006);
   box(bank,shade,x,y,.0245,.018,.002,.001)
  }
  const handleSections=[[-.082,.208,-.008,.020,.022],[-.079,.224,.004,.022,.024],[-.063,.237,.011,.022,.024],[-.027,.247,.016,.018,.021],[.015,.255,.016,.017,.020],[.053,.260,.010,.017,.020],[.086,.263,.004,.020,.022],[.096,.263,.003,.018,.020]];
  grid(yoke,wheelGrip,handleSections.length-1,18,(u,v,i)=>{
   const [y,x,z,rx,rz]=handleSections[i],r=2*Math.PI*v;
   return [s*(x+rx*Math.cos(r)),y+.004*Math.cos(r),z+rz*Math.sin(r)]
  });
  const end=oval(yoke,wheelGloss,s*.263,.095,.003,.019,.007,.021);end.rotation.z=-s*.14;
  oval(yoke,wheelGloss,s*.207,-.082,-.004,.026,.014,.026);
 }
 const crest=group(yoke,'Médaillon rouge');crest.position.set(.140,-.028,.025);
 const ruby=paint(0xa32a25,.35,.08);
 oval(crest,ruby,0,0,0,.020,.020,.003);
 add(crest,new T.TorusGeometry(.019,.0013,6,26),ruby,0,0,.004);
 shapePart(crest,onyx,[[-.014,-.001],[-.012,.011],[-.003,.014],[.008,.010],[.015,.007],[.005,.004],[.000,.002],[.012,-.011],[.003,-.015],[-.003,-.005],[-.007,.001]],.001,.0035,.0002);
 // The central hanger forms a real connection to the underside of the T-bar.
 // The complete assembly is aft of the front glass seam, never above the roof.
 // The casing is a bevelled asymmetric T as on the screen-used series-4 insert.
 const roof=group(cockpit,'Console pavillon');
 roof.position.set(0,1.256,-.149);roof.rotation.x=Math.PI/2+.088;
 const headliner=paint(0x393336,.79,.07),trimInside=paint(0x252326,.65,.14);
 const outline=[[-.267,-.055],[-.250,-.086],[-.088,-.086],[-.066,-.139],[-.021,-.159],[.064,-.157],[.088,-.138],[.096,-.080],[.200,-.079],[.258,-.054],[.261,.028],[.236,.066],[-.240,.066],[-.266,.036]];
 shapePart(roof,headliner,outline,.031,-.018,.006);
 shapePart(roof,trimInside,[[-.221,-.018],[-.206,-.037],[.213,-.037],[.228,-.020],[.228,.038],[-.225,.038]],.012,.011,.004);
 // Two short black pedestals meet the central opaque roof spine, not the glass.
 const mounts=group(cockpit,'Montage pavillon');
 box(mounts,headliner,0,1.282,-.099,.098,.038,.045);
 box(mounts,headliner,0,1.291,-.246,.073,.040,.026);
 const roofKeys=group(roof,'Touches du pavillon');roofKeys.position.set(0,.002,.025);
 box(roofKeys,onyx,-.012,0,0,.382,.057,.006);
 for(let i=0;i<9;i++){
  const x=(i-4)*.038;
  box(roofKeys,moulding,x,.003,.006,.029,.028,.009);
  box(roofKeys,cap[[1,1,1,0,0,1,2,2,1][i]],x,.003,.011,.023,.020,.004);
 }
 for(const x of [-.205,.204])oval(roofKeys,chrome,x,0,.003,.0036,.0036,.0018);
 const pocket=group(roof,'Module de pavillon');pocket.position.set(.012,-.099,.016);
 box(pocket,onyx,0,0,0,.112,.053,.009);
 box(pocket,graphite,0,0,.007,.094,.035,.005);
 for(let i=0;i<5;i++) box(pocket,trim,-.032+.016*i,0,.011,.006,.022,.002);
 const mirror=group(cockpit,'Rétroviseur intérieur');mirror.position.set(0,1.201,-.047);
 path(mounts,headliner,.010,[[0,1.277,-.083],[0,1.254,-.060],[0,1.223,-.060]]);
 const mirrorShell=[[-.105,-.017],[-.096,-.026],[.093,-.025],[.106,-.015],[.102,.015],[.092,.022],[-.091,.022],[-.105,.013]];
 mirror.rotation.x=-.14;mirror.rotation.y=.084;
 shapePart(mirror,liner,mirrorShell,.020,-.006,.0025);
 shapePart(mirror,paint(0x59575c,.22,.71),mirrorShell.map(([x,y])=>[x*.92,y*.77]),.002,-.010,.0008);
 const consoleKeys=group(cockpit,'Console centrale');consoleKeys.position.set(0,.691,-.119);consoleKeys.rotation.x=-Math.PI/2+.11;
 box(consoleKeys,graphite,0,-.043,-.004,.204,.147,.027);
 for(let i=0;i<5;i++)for(let j=0;j<3;j++){
  const x=(j-1)*.047,y=.001-i*.022;
  box(consoleKeys,onyx,x,y,.013,.043,.019,.006);
  box(consoleKeys,cap[j===0?1:j===1?0:2],x,y,.017,.031,.010,.005);
 }
 const selector=group(cockpit,'Sélecteur');selector.position.set(0,.687,.155);
 box(selector,onyx,0,0,0,.133,.029,.152);
 box(selector,moulding,0,.017,0,.124,.006,.129);
 box(selector,liner,0,.022,.015,.033,.004,.089);
 for(let i=0;i<6;i++)box(selector,trim,.036,.023,-.043+i*.016,.010,.0018,.0045);
 path(selector,graphite,.012,[[0,.013,0],[0,.06,.021],[0,.098,.028]]);
 oval(selector,onyx,0,.101,.029,.025,.023,.027);
 const spmPlate=group(desk,'Commandes SPM et EBS');spmPlate.position.set(.225,-.139,.093);spmPlate.rotation.x=-.235;
 box(spmPlate,onyx,0,0,0,.131,.038,.023);
 display(spmPlate,.12,.028,0,0,.014,360,({rect,label},s,brake)=>{
  rect(4,4,172,78,s===1?'#116734':'#232725');rect(184,4,172,78,brake?'#6b1621':'#282224');
  label('SPM',90,62,47,'#d7f0da');label('EBS',270,62,47,'#ffbfc2')
 });
 let last=0,pose=-1,lastBrake=false;
 function refresh(stage,braking,clock=0){
  last=clock;pose=stage;lastBrake=braking;
  for(const paint of displays)paint(stage,braking,clock/1000)
 }
 // Texture updates are throttled and requested only for the driver's view.
 function update(stage,braking,clock,force=false){
  if(!force && (clock===0||clock-last<90) && stage===pose && braking===lastBrake)return false;
  refresh(stage,braking,clock);return true
 }
 refresh(0,false);
 return {update}
}
})(globalThis);

