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
 box(desk,graphite,.366,-.069,-.143,1.605,.163,.311);
 box(desk,onyx,.366,.001,-.127,1.582,.144,.211);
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
 // Faceted padded hood with a continuous brow across the two instruments.
 const modules=[[-.225,.046,.342,.143,.225],[0,.024,.099,.176,0],[.225,.046,.342,.143,-.225],[.538,.148,.329,.218,-.633]];
 function moduleAt(i) {
  const [x,z,w,h,ang]=modules[i];
  const p=group(desk,['Compteurs','Modulateur','SPM','Moniteur'][i]);
  p.position.set(x,i===3?-.054:0,z);p.rotation.y=ang;
  box(p,graphite,0,0,-.077,w+.018,h+.051,.157);
  box(p,onyx,0,0,0,w+.006,h+.012,.02);
  box(p,satin,0,-h/2-.012,.007,w+.015,.014,.028);
  box(p,onyx,0,h/2+.011,-.004,w+.013,.018,.082);
  for(const s of [-1,1])box(p,trim,s*(w/2+.003),0,.014,.009,h+.012,.013);
  return p
 }
 const left=moduleAt(0),voice=moduleAt(1),right=moduleAt(2),crt=moduleAt(3);
 display(left,.34,.141,0,0,.011,840,({ctx,rect,label,line,digit,leds},stage,brake,t)=>{
  label('TURBINE',132,46,29,orange);
  for(let i=0;i<13;i++) {
   let lit=i<3+stage*10;
   rect(34+i*17,214-i*8,12,43+8*i,lit?(i<7?green:i<10?gold:red):'#41262a')
  }
  rect(263,24,3,300,dim);
  label('VITESSE',443,49,32,orange);label('KM/H',711,188,30,orange);
  digit(Math.round(482*stage),317,76,89,121,red);
  leds(314,225,475,19,24,.04+.96*stage,green);leds(314,253,475,11,24,.05+.95*stage,red);
  label('SIMULATION',540,320,31,'#dee3db');
  line([[36,279],[238,279]],orange,5);label('AUTO',136,317,31,gold)
 });
 display(voice,.095,.172,0,0,.012,228,({rect,label,line,leds},s,brake,t)=>{
  label('K I T T',114,49,32,orange);line([[24,68],[204,68]],red,4);
  for(let i=-1;i<=1;i++)for(let j=-9;j<=9;j++){
   const lit=Math.abs(j)<(i?2:5)+s*2+2*Math.cos(t*6+i*1.1);
   rect(98+40*i,202+j*12,32,9,lit?'#ff3039':'#411520')
  }
  for(const x of [11,198])for(let i=0;i<7;i++)rect(x,91+i*35,19,23,i<3?gold:red);
  rect(19,323,190,49,s>0?'#d62035':'#26704a');label(s>0?'S P M':'NORM',114,360,34,'#fff')
 });
 display(right,.34,.141,0,0,.011,840,({ctx,rect,label,line,digit,leds},s,brake,t)=>{
  const pct=percent(s);
  for(let i=0;i<39;i++){
   const a=(i/38-.5)*1.78;
   function pt(r){return [264+Math.sin(a)*r,343-Math.cos(a)*r]}
   const c=i<21?green:i<31?gold:red;
   line([pt(274),pt(296)],i<=.38*pct?c:'#33323c',9);
   if(i%3===0)line([pt(303),pt(316)],c,3)
  }
  digit(pct,157,110,60,85,red);label('%',407,191,42,orange);
  label('SUPER PURSUIT',266,258,37,orange);leds(34,286,462,23,26,pct/100,red);
  rect(520,25,3,290,dim);
  progress(s).forEach((value,i)=>{
   const x=568+i*70;
   label(['N','A','E','C'][i],x,62,32,'#d7e5df');
   for(let j=0;j<12;j++)rect(x-19,284-j*18,38,12,value*12>j?[red,green,gold,red][i]:'#35272b')
  })
 });
 display(crt,.299,.184,0,0,.012,750,({ctx,W,H,rect,label,line,leds},s,brake,t)=>{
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

 // Steering column, yoke, inset pads and status key banks.
 const yoke=group(desk,'Volant en U');
 yoke.position.set(0,-.157,.227);yoke.rotation.x=-.35;
 box(desk,graphite,0,-.158,.094,.116,.066,.261).rotation.x=.155;
 box(yoke,onyx,0,-.012,-.011,.411,.059,.074);
 box(yoke,graphite,0,.011,0,.152,.096,.059);
 const cap=[solid(0xec3421),solid(0xffbd30),solid(0x24d983)];
 for(const s of [-1,1]){
  const bank=group(s<0?left:right,'Témoins');
  bank.position.set(.103*s,-.144,.026);bank.rotation.x=-.24;
  box(bank,onyx,0,0,-.023,.102,.127,.072);
  for(let i=0;i<5;i++)for(let j of [-1,1]){
   const x=j*.02,y=.04-i*.02;
   box(bank,trim,x,y,.015,.037,.019,.008);
   box(bank,cap[[0,2,2,1,0][i]],x,y,.021,.029,.014,.006);
   box(bank,shade,x,y,.0245,.018,.002,.001)
  }
  grid(yoke,graphite,4,4,(u,v)=>[s*(.037+u*.161),-.038+v*(.135-.103*u),.039-.011*u]);
  grid(yoke,onyx,4,4,(u,v)=>[s*(.037+u*.161),.097-.103*u,-.03+.069*v-.011*u*v]);
  path(yoke,satin,.002,[[s*.042,.088,.041],[s*.101,.05,.037],[s*.194,-.007,.03]]);
  path(yoke,onyx,.023,[[s*.176,-.018,.001],[s*.204,-.013,.003],[s*.211,.028,.002],[s*.205,.089,-.018]]);
  oval(yoke,graphite,s*.204,.089,-.018,.027,.014,.032);
  box(yoke,trim,s*.204,.102,-.019,.025,.005,.028);
 }
 box(yoke,graphite,0,.033,.009,.088,.12,.071);
 box(yoke,onyx,0,.033,.041,.077,.11,.012);
 for(let i=0;i<7;i++)box(yoke,graphite,0,.074-i*.014,.047,.067,.007,.002);
 oval(yoke,trim,.128,-.012,.035,.021,.021,.004);
 const crest=group(yoke,'Emblème');crest.position.set(.128,-.011,.039);
 const ruby=solid(0xc42832);
 path(crest,ruby,.0018,[[-.011,.01,0],[0,-.011,0],[.011,.01,0]]);
 path(crest,ruby,.0016,[[-.006,.009,0],[0,0,0],[.006,.009,0]]);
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

