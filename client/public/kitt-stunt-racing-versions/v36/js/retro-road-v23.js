/* KYRONEXT V23 / NIGHT DRIVE: original low-resolution pseudo-3D renderer.
   Paint only: the existing 2D race simulation, input, collisions and scoring are unchanged. */
(function(){
'use strict';
const themes=[
['#1b3853','#edc08a','#6b7b63','#304d44','#63926c','#3e6452','#cbcdc0',0,'ARDENNES'],
['#0b2148','#dd775e','#3f6075','#1e384f','#385d62','#294248','#d2b579',1,'RIVIERA'],
['#160c39','#be416b','#564071','#30243e','#65405f','#36223b','#b8a1be',1,'LOOPING'],
['#1b5068','#f4c985','#849a6a','#475d49','#8b9b66','#617747','#e8d9ab',0,'GAUME'],
['#0e203c','#7794b4','#585e79','#303c55','#586c6c','#37494e','#c1ccdc',1,'ORAGE'],
['#0b0c2d','#712a83','#3c3862','#191f42','#3e385b','#221d43','#b49acb',1,'NEON'],
['#123548','#e6a970','#406a82','#244252','#3a6772','#284d56','#d5d9c4',0,'PONT'],
['#30192b','#f38544','#9d5940','#533335','#754c38','#4d3025','#ffbd6b',1,'VOLCAN'],
['#080e2d','#5f57a0','#3d406e','#242745','#676581','#373956','#b1c8ea',1,'ORBITE'],
['#1c3558','#f3a172','#9b6c71','#443b61','#82728d','#3a4358','#e3cda9',0,'FINALE']];
const surf=document.createElement('canvas'),g=surf.getContext('2d',{alpha:false});
let view='chase',quality='classic',prevLane=0,prevDistance=0,lean=0,camGrade=0,camYaw=0,camLevel=0;
let fx={last:0,lane:0,dist:0,level:0,spin:0,slip:0,bob:0,markClock:0,puffClock:0,marks:[],puffs:[],grounded:true};
try{let q=localStorage.getItem('kx24-quality');if(['classic','modern','detail'].includes(q))quality=q}catch(e){}
const sourceSprite=new Image(),spriteFrames=new Map(),angles=[[49,610,676,350],[955,119,479,336],[814,610,673,350]];
sourceSprite.src='assets/KYRONEXT_KITT_V24_SpriteSheet.png';
function makeSprite(which,color=''){
 if(!sourceSprite.complete||!sourceSprite.naturalWidth)return null;
 let key=which+':'+color;if(spriteFrames.has(key))return spriteFrames.get(key);
 let src=angles[which],canvas=document.createElement('canvas'),h=80,w=Math.round(h*src[2]/src[3]);canvas.width=w;canvas.height=h;let c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(sourceSprite,...src,0,0,w,h);
 if(color){let pixels=c.getImageData(0,0,w,h),a=pixels.data,R=parseInt(color.slice(1,3),16),G=parseInt(color.slice(3,5),16),B=parseInt(color.slice(5,7),16);if(Number.isFinite(R+G+B)){for(let i=0;i<a.length;i+=4){let r=a[i],gg=a[i+1],b=a[i+2],hi=Math.max(r,gg,b),lo=Math.min(r,gg,b),v=(r+gg+b)/3;if(a[i+3]>100&&hi-lo<32&&v>22&&v<170){let k=.63*(1-v/210);a[i]=Math.round(r*(1-k)+R*k);a[i+1]=Math.round(gg*(1-k)+G*k);a[i+2]=Math.round(b*(1-k)+B*k)}}c.putImageData(pixels,0,0)}}
 spriteFrames.set(key,canvas);return canvas
}
function spriteRear(x,y,height,which,color){
 let im=makeSprite(which,color);if(!im)return false;let width=height*im.width/im.height;g.drawImage(im,Math.round(x-width/2),Math.round(y-height*.985),Math.round(width),Math.round(height));return true
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const hash=n=>{let v=(Math.imul(n,1664525)+1013904223)|0;v=Math.imul(v^(v>>>15),2246822519);return((v^(v>>>13))>>>0)/4294967295};
const poly=(c,pts)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(Math.round(x),Math.round(y)):g.moveTo(Math.round(x),Math.round(y)));g.closePath();g.fill()};
const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))};
const txt=(s,x,y,c='#f7e6be',size=8,align='left')=>{g.fillStyle=c;g.font='bold '+size+'px monospace';g.textAlign=align;g.fillText(s,Math.round(x),Math.round(y));g.textAlign='left'};
function mountain(w,hor,dist,level,c,amplitude,offset){
 const points=[[0,hor]];const step=Math.max(4,Math.round(w/72));
 for(let i=-1;i<=w/step+1;i++){let x=i*step,z=x+offset;let a=.47+.24*Math.sin(z*.023+level*.9)+.13*Math.sin(z*.049+level*1.6)+.08*Math.sin(z*.107+level*.75)+.075*(hash(Math.floor(z/6)+level*11)-.5);let height=amplitude*clamp(a,.14,.95);points.push([x,hor-height])}
 points.push([w,hor]);poly(c,points);
 // Small tonal ridges reinforce a genuine 16-bit pixel landscape.
 for(let i=1;i<points.length-2;i+=3){let [x,y]=points[i],next=points[i+1];if(y<next[1]){g.globalAlpha=.20;poly('#c6d3cf',[[x,y],[next[0],next[1]],[x-3,hor-1]]);g.globalAlpha=1}else{g.globalAlpha=.16;poly('#101f34',[[x,y],[next[0],next[1]],[x+5,hor-1]]);g.globalAlpha=1}}
}
function tree(x,y,s,c,night){
 const h=7+s*1.7,w=5+s*.72;rect(x-1,y-h*.28,Math.max(1,s*.14),h*.28,'#24262a');poly(c,[[x,y-h],[x-w*.52,y-h*.36],[x-w*.22,y-h*.36],[x-w*.7,y-1],[x+w*.7,y-1],[x+w*.22,y-h*.36],[x+w*.52,y-h*.36]]);poly(night?'#183a43':'#567e65',[[x,y-h],[x-w*.48,y-1],[x,y-2]]);
 for(let k=1;k<4;k++){let yy=y-h+k*h*.21;poly(night?'#2b5058':'#77967a',[[x,yy],[x-w*.39,yy+h*.21],[x,yy+h*.17]]);poly(night?'#142d39':'#325d4a',[[x,yy],[x+w*.48,yy+h*.23],[x,yy+h*.16]])}
 if(s>8){for(let j=0;j<14;j++){let v=hash(j*17+Math.floor(s)),yy=y-h*.83+v*h*.69,ww=(yy-(y-h))/h*w*.58,xx=x+(hash(j+144)-.5)*ww*2;rect(xx,yy,1+(s>22),1,night?(j%2?'#203c45':'#48615f'):(j%2?'#9aa67c':'#41664e'))}}

}
function building(x,y,s,id,night){
 let bw=Math.max(2,s*(.42+hash(id+2)*.5)),bh=s*(.8+hash(id+5)*1.9);rect(x-bw/2,y-bh,bw,bh,night?'#26364d':'#7e7770');rect(x+bw*.24,y-bh,bw*.26,bh,night?'#17233b':'#535d61');
 for(let row=1;row<Math.min(7,bh/5);row++)for(let col=0;col<Math.min(4,bw/5);col++)if(hash(row*19+col*11+id)>.29)rect(x-bw*.4+col*4,y-bh+row*5,Math.min(2,bw/4),2,night?'#edb75d':'#b4d2d7');
}
function lamp(x,y,s,night){let h=s*1.9;rect(x,y-h,Math.max(1,s*.08),h,'#a6b0bd');rect(x-s*.32,y-h,s*.45,Math.max(1,s*.1),'#a6b0bd');rect(x-s*.34,y-h+1,s*.23,Math.max(1,s*.1),night?'#ffcd6d':'#e0e9ef')}
function panorama(level,w,hor,distance,night){
 // Layered horizon silhouettes: low-cost vector art, independent of other games.
 if(level===9){
  for(let k=0;k<3;k++){
   let points=[],bottom=[],amplitude=hor*.10+k*1.1;
   for(let x=-8;x<=w+8;x+=4){let y=hor*(.22+k*.065)+Math.sin(x*.025+distance*.002+k*.7)*amplitude+Math.sin(x*.047+k)*hor*.035;points.push([x,y]);bottom.unshift([x,y+3+k*2]);}
   g.globalAlpha=.24-k*.035;poly(['#59d9af','#88a9f5','#ce94df'][k],[...points,...bottom]);g.globalAlpha=1;
  }
 }else if(level===10){
  for(let i=0;i<6;i++){let x=i*w/5-w*.07-(distance*.004)%12,peak=hor*(.21+hash(i+92)*.26),width=w*.15;poly('#8c9aad',[[x-width,hor],[x,peak],[x+width,hor]]);poly('#d5e0e0',[[x-width*.44,peak+(hor-peak)*.44],[x,peak],[x+width*.47,peak+(hor-peak)*.47],[x+width*.07,peak+(hor-peak)*.34],[x-width*.14,peak+(hor-peak)*.43]])}
 }else if(level===3||level===8){
  for(let i=0;i<7;i++){let x=i*w/6-w*.08-(distance*.005)%10,bw=w*.105,top=hor*(.39+hash(i+level*3)*.26);poly(level===3?'#8f5a53':'#403a4b',[[x-bw,hor],[x-bw*.6,top],[x+bw*.64,top],[x+bw,hor]]);poly(level===3?'#c88064':'#615467',[[x-bw*.6,top],[x+bw*.64,top],[x+bw*.70,top+2],[x-bw*.64,top+2]])}
 }else if(level===2||level===6){
  for(let i=0;i<19;i++){let x=i*w/18-w*.06-(distance*.006)%16,bw=w*.065,bh=hor*(.13+hash(i+13)*.37);rect(x,hor-bh,bw,bh,night?'#26364d':'#777e83');for(let j=1;j<bh/4;j++){rect(x+2,hor-bh+j*4,1,1,i%3?'#edb75d':'#a9d8e4');rect(x+bw-3,hor-bh+j*4,1,1,'#a9d8e4')}}
 }else if(level===7){
  for(let i=0;i<5;i++){let x=i*w/4-w*.09,bw=w*.13;rect(x,hor-18,2,18,'#bac8cf');rect(x+bw,hor-18,2,18,'#bac8cf');g.strokeStyle='#9fb7bd';g.lineWidth=1;g.beginPath();g.moveTo(x,hor-18);g.lineTo(x+bw,hor-18);g.lineTo(x+bw/2,hor);g.closePath();g.stroke()}
 }
}
const maps=new Map();
function raceMap(route,distance,w,h,portrait){
 if(w<240)return;
 const mw=portrait?50:58,mh=portrait?40:43,x=w-mw-4,y=portrait?Math.min(116,h*.23):Math.min(82,h*.38);
 let key=route.level+":"+mw;let map=maps.get(key);if(!map){let ps=route.points,xx=ps.map(p=>p.x),zz=ps.map(p=>p.z),mx=Math.min(...xx),mz=Math.min(...zz),dx=Math.max(...xx)-mx,dz=Math.max(...zz)-mz,sc=Math.min((mw-9)/Math.max(1,dx),(mh-11)/Math.max(1,dz)),c=document.createElement('canvas');c.width=mw;c.height=mh;let z=c.getContext('2d');const xy=p=>[(mw-dx*sc)/2+(p.x-mx)*sc,(mh-dz*sc)/2+(p.z-mz)*sc];z.fillStyle='#132533';z.fillRect(0,0,mw,mh);z.strokeStyle='#5e7d8b';z.strokeRect(.5,.5,mw-1,mh-1);z.strokeStyle='#8caaad';z.lineWidth=1.5;z.beginPath();ps.forEach((v,i)=>{let [a,b]=xy(v);i?z.lineTo(a,b):z.moveTo(a,b)});z.stroke();for(let cp of route.checkpoints){let [a,b]=xy(route.at(cp));z.fillStyle='#e7b973';z.fillRect(a-1,b-1,2,2)}map={c,xy};maps.set(key,map)}
 g.globalAlpha=.92;g.drawImage(map.c,x,y,mw,mh);g.globalAlpha=1;let [a,b]=map.xy(route.at(distance));rect(x+a-1,y+b-1,3,3,'#ff6957');
}
function landmark(level,x,y,size,side,seed,night){
 const s=size,base=y,xx=x;
 if(s<6)return;
 if(level===5){
  rect(xx-s*.18,base-s*1.25,s*.36,s*1.25,'#a9a092');poly('#6a4542',[[xx-s*.23,base-s*1.25],[xx,base-s*1.57],[xx+s*.23,base-s*1.25]]);
  const a=seed*.4;g.strokeStyle='#e7d8b9';g.lineWidth=Math.max(1,s*.09);g.beginPath();for(let i=0;i<4;i++){let q=a+i*Math.PI/2;g.moveTo(xx,base-s*1.13);g.lineTo(xx+Math.cos(q)*s*.68,base-s*1.13+Math.sin(q)*s*.68)}g.stroke();
 }else if(level===3||level===8){
  let color=level===3?'#995844':'#685657';poly(color,[[xx-s*.46,base],[xx-s*.32,base-s*.8],[xx-s*.14,base-s*1.5],[xx+s*.17,base-s*1.35],[xx+s*.55,base]]);poly(level===3?'#c88058':'#92716a',[[xx-s*.14,base-s*1.5],[xx+s*.17,base-s*1.35],[xx+s*.24,base],[xx-s*.08,base]]);
  if(level===8){rect(xx-s*.18,base-s*2,s*.32,s*2,'#625f61');rect(xx-s*.22,base-s*2,s*.4,s*.15,'#beb1a0')}
 }else if(level===6){
  rect(xx-s*.43,base-s*1.05,s*.12,s*1.05,'#b76762');rect(xx+s*.31,base-s*1.05,s*.12,s*1.05,'#b76762');
  rect(xx-s*.55,base-s*1.11,s*1.1,s*.13,'#ed796e');rect(xx-s*.48,base-s*.81,s*.96,s*.08,'#db6862');rect(xx-s*.59,base-s*1.16,s*1.18,2,'#f8bd88');
 }else if(level===7){
  rect(xx-s*.42,base-s*1.6,s*.11,s*1.6,'#aabac7');rect(xx+s*.31,base-s*1.6,s*.11,s*1.6,'#aabac7');rect(xx-s*.46,base-s*1.6,s*.95,s*.13,'#afcbd0');
  g.strokeStyle='#9fb7bd';g.lineWidth=1;g.beginPath();g.moveTo(xx,base-s*1.6);g.lineTo(xx-side*s*.7,base);g.stroke();
 }else if(level===10){
  rect(xx-s*.04,base-s*2,s*.08,s*2,'#899fa9');g.strokeStyle='#c1cbd2';g.lineWidth=1;g.beginPath();g.moveTo(xx-s*.95,base-s*1.8);g.lineTo(xx+s*.95,base-s*2);g.stroke();rect(xx-s*.27,base-s*1.66,s*.42,s*.28,'#b85c52');rect(xx-s*.22,base-s*1.62,s*.31,s*.13,'#a8cbd1');
 }else if(level===9){
  poly('#dbe3e7',[[xx-s*.65,base],[xx,base-s*.25],[xx+s*.68,base]]);tree(xx,base-1,s*.9,'#28515d',1);
 }else if(level===2){building(xx,base,s*1.1,seed+7,night);rect(xx-s*.33,base-s*.45,s*.66,s*.10,'#eeaa79')}
 else{tree(xx,base,s*1.1,'#365b4c',night)}
}
function rear(x,y,w,h,color,player,spm){
 // Original rear-view artwork: wedge body, broad smoked taillight panel,
 // hatch glass, low deck spoiler, black tires and central license recess.
 const X=p=>x+p*w,Y=p=>y+p*h,shape=(c,pts)=>poly(c,pts.map(([a,b])=>[X(a),Y(b)])),r=(a,b,c,d,co)=>rect(X(a),Y(b),c*w,d*h,co);
 r(-.45,.07,.15,.25,'#070c13');r(.30,.07,.15,.25,'#070c13');r(-.43,.10,.045,.18,'#52616a');r(.385,.10,.045,.18,'#52616a');
 shape('#060b14',[[-.49,.18],[-.43,-.19],[-.31,-.42],[.31,-.42],[.43,-.19],[.49,.18],[.40,.33],[-.40,.33]]);
 shape(color,[[-.46,.06],[-.42,-.19],[-.30,-.40],[.30,-.40],[.42,-.19],[.46,.06],[.42,.25],[-.42,.25]]);
 shape('#264251',[[-.29,-.38],[.29,-.38],[.37,-.13],[-.37,-.13]]);
 shape('#5d8394',[[-.27,-.37],[.28,-.37],[.24,-.33],[-.28,-.33]]);
 shape('#121f2b',[[-.26,-.32],[.27,-.32],[.31,-.15],[-.33,-.15]]);
 r(-.23,-.27,.46,.012,'#3f5e70');r(-.25,-.22,.50,.012,'#3a5262');r(-.29,-.16,.58,.012,'#526e7f');
 r(-.46,-.105,.92,.032,'#111a22');r(-.46,-.11,.92,.009,'#71818b');
 shape('#12242d',[[-.37,-.12],[.37,-.12],[.43,.02],[-.43,.02]]);
 r(-.44,-.055,.88,.045,'#52616b');r(-.43,.02,.86,.12,'#080e18');
 for(let i=0;i<4;i++){r(-.39+i*.079,.05,.058,.06,player?'#c32939':'#e66455');r(.095+i*.079,.05,.058,.06,player?'#c32939':'#e66455')}
 r(-.075,.055,.15,.057,'#bcc6b9');r(-.066,.066,.132,.024,'#425461');
 r(-.43,.16,.86,.04,'#555f69');r(-.37,.22,.74,.035,'#0c111b');
 if(spm){shape('#405468',[[-.49,.13],[-.64,.08],[-.56,-.1],[-.43,-.12]]);shape('#405468',[[.49,.13],[.64,.08],[.56,-.1],[.43,-.12]]);r(-.48,-.08,.96,.04,'#8ba4b7')}
}
function cockpit(w,h,f){
 const fullH=h,portrait=h>w;if(portrait)h-=Math.min(104,h*.15);
 const dh=Math.min(67,h*.2),top=h-dh,mid=w/2;
 if(portrait)rect(0,h,w,fullH-h,'#0a1422');
 poly('#080d15',[[0,h],[0,top+21],[w*.12,top+6],[w*.37,top],[w*.63,top],[w*.88,top+6],[w,top+21],[w,h]]);
 poly('#20303b',[[0,top+23],[w*.14,top+6],[w*.36,top+1],[w*.64,top+1],[w*.86,top+6],[w,top+23],[w,top+28],[0,top+28]]);
 rect(mid-30,top+7,60,24,'#0b161d');rect(mid-29,top+7,58,1,'#47636e');txt(String(Math.round(f.speed*3.6)).padStart(3,'0'),mid,top+24,'#f34d42',19,'center');txt('KM/H',mid,top+32,'#d7c6a7',6,'center');
 for(let s of [-1,1]){let x=mid+s*Math.min(83,w*.22);rect(x-25,top+10,50,24,'#0b1922');rect(x-23,top+12,46,20,'#142630');const value=s<0?clamp(f.speed/64,0,1):clamp(f.turbo/100,0,1);for(let i=0;i<9;i++)rect(x-20+i*4,top+15+(i%3)*3,3,12-(i%3)*3,i<Math.ceil(value*9)?'#f2b756':'#344454');txt(s<0?'POWER':'TURBO',x,top+40,'#d9b96a',7,'center')}
 if(w>350){for(let side of [-1,1]){let x=mid+side*141;rect(x-22,top+13,44,21,'#101e27');for(let row=0;row<2;row++)for(let col=0;col<6;col++)rect(x-18+col*6,top+16+row*7,4,3,(row+col)%3===0?'#b9d985':'#667b65');}}
 txt('KNIGHT SYSTEMS // KYRONEXT',mid,h-7,'#8bb2be',7,'center');
}
function updateFx(f,now,state,reduced){
 const reset=fx.level!==f.level||f.distance<fx.dist||state==='menu';
 if(reset){fx.last=now;fx.level=f.level;fx.lane=f.lane;fx.dist=f.distance;fx.slip=fx.bob=0;fx.spin=0;fx.marks.length=fx.puffs.length=0;fx.markClock=fx.puffClock=0}
 const dt=clamp((now-fx.last)/1000,0,.05),moving=state==='racing'&&f.distance>fx.dist+.001,ground=f.jumpTime<=0;
 fx.last=now;
 if(!moving)return;
 const lateral=(f.lane-fx.lane)/Math.max(dt,.001),speed=f.speed;
 fx.spin=(fx.spin+speed*dt/.355)%(Math.PI*2);
 let target=ground?clamp(Math.abs(lateral)*.33*clamp((speed-8)/17,0,1),0,1):0;
 fx.slip+=(target-fx.slip)*Math.min(1,dt*11);
 let roadBump=ground?Math.sin(f.distance*.18)*Math.min(.8,speed*.018):0;
 if(ground&&!fx.grounded)fx.bob=-3.2;
 fx.bob+=(roadBump-fx.bob)*Math.min(1,dt*9);fx.grounded=ground;
 fx.markClock-=dt;fx.puffClock-=dt;
 if(ground&&fx.slip>.22&&fx.markClock<=0){fx.markClock=.055;fx.marks.push({d:f.distance,lane:f.lane,slip:fx.slip});if(fx.marks.length>38)fx.marks.shift()}
 if(!reduced&&ground&&fx.slip>.29&&fx.puffClock<=0){fx.puffClock=quality==='classic'?.10:.075;for(let side of [-1,1])fx.puffs.push({age:0,lane:f.lane,side,drift:lateral*.11,seed:hash(fx.puffs.length+Math.floor(f.distance)),power:fx.slip,d:f.distance});if(fx.puffs.length>30)fx.puffs.splice(0,fx.puffs.length-30)}
 fx.marks=fx.marks.filter(m=>f.distance-m.d<54);
 for(let m of fx.puffs)m.age+=dt;
 fx.puffs=fx.puffs.filter(m=>m.age<.95);
 fx.lane=f.lane;fx.dist=f.distance;
}
function drawContact(f,w,h,center,rw,roadY,carH,reduced){
 // Previous wheel positions advance towards the camera as the car moves.
 const pos=m=>{let t=.88+(f.distance-m.d)*.0042;return {t,x:center(t)+m.lane*rw(t)*.26,y:roadY(t),s:carH*(.75+.28*t)}};
 let prev=null;
 for(let m of fx.marks){let p=pos(m);if(p.t>1.10){prev=null;continue}if(prev&&Math.abs(prev.t-p.t)<.13&&Math.abs(prev.x-p.x)<w*.19){
  for(let side of [-1,1]){g.globalAlpha=.38+m.slip*.33;g.strokeStyle='#10171b';g.lineWidth=Math.max(1,p.s*.105);g.beginPath();g.moveTo(prev.x+side*prev.s*.55,prev.y);g.lineTo(p.x+side*p.s*.55,p.y);g.stroke()}
 }prev=p}
 g.globalAlpha=1;
}
function drawPuffs(f,w,h,center,rw,roadY,carH,reduced){
 if(reduced)return;
 for(let m of fx.puffs){let t=.88+(f.distance-m.d)*.005;if(t>1.08)continue;let x=center(t)+m.lane*rw(t)*.26+m.side*carH*(.47+m.age*.19)+m.drift*m.age*carH,y=roadY(t)-m.age*carH*.34,r=carH*(.12+m.age*.38)*(.7+m.power*.5);
  g.globalAlpha=(1-m.age/.95)*.62;for(let j=0;j<4;j++){let rx=x+Math.sin(j*2.7+m.seed*5)*r*.58,ry=y+Math.cos(j*2.7+m.seed*5)*r*.36;rect(rx-r*.55,ry-r*.35,r*1.1,r*.7,j%2?'#b8c2c3':'#d1d6d2')}}
 g.globalAlpha=1;
}
function drawWheelSpin(x,y,height,angle,spin,ground){
 // These normalized intervals are measured from the original sprite's opaque
 // rear tyres, at 90-95% of the crop height. Do not mask the hubcaps or body.
 const aspect=angles[angle][2]/angles[angle][3],width=height*aspect,intervals=[[[.245,.36],[.79,.9]],[[.04,.175],[.81,.96]],[[.105,.205],[.64,.765]]][angle];
 for(let range of intervals){
  const tx=x-width/2+width*range[0],ty=y-height*.066,tw=width*(range[1]-range[0]),th=height*.053;
  for(let j=0;j<2;j++){let phase=((spin/(Math.PI*2)*4+j/2)%1+1)%1,yy=ty+phase*th;rect(tx+.5,yy,tw*.8,1,ground?'#46515b':'#35424c')}
 }
}

function render(target,f,now,reduced,state){
 const ww=target.canvas.clientWidth||window.innerWidth,hh=target.canvas.clientHeight||window.innerHeight;if(!ww||!hh)return;
 const portrait=hh>ww,base=quality==='detail'?640:quality==='modern'?480:320,w=portrait?Math.min(base,400):base,h=Math.max(portrait?256:200,Math.round(w*hh/ww));
 if(surf.width!==w||surf.height!==h){surf.width=w;surf.height=h}
 updateFx(f,now,state,reduced);
 const theme=themes[(Math.max(1,f.level)-1)%10],distance=f.distance,night=theme[7],route=RacerTracks.arcadeRoute(f.level),origin=route.at(distance);
 const targetGrade=clamp((route.at(distance+32).y-route.at(distance-18).y)/50,-.23,.23);
 const resetCamera=camLevel!==f.level||distance<prevDistance;camLevel=f.level;
 camGrade=resetCamera?targetGrade:camGrade+(targetGrade-camGrade)*.16;
 const grade=camGrade,hor=h*(.31-grade*.63),hill=grade;
 const look=t=>(.88-t)*180;
 // Sample the original circuit ahead in the camera tangent frame. The visual
 // road is curved by signed lateral displacement rather than repeated sine waves.
 const ahead=route.at(distance+13),behind=route.at(distance-10),headingYaw=Math.atan2(ahead.x-behind.x,ahead.z-behind.z),turnDelta=Math.atan2(Math.sin(headingYaw-camYaw),Math.cos(headingYaw-camYaw));camYaw=resetCamera?headingYaw:camYaw+turnDelta*.18;const co=Math.cos(camYaw),si=Math.sin(camYaw),count=64,project=[];
 for(let i=0;i<=count;i++){let t=i/count,d=look(t),v=route.at(distance+d),lat=(v.x-origin.x)*co-(v.z-origin.z)*si,scale=w*.58/Math.max(29,Math.abs(d)+18),x=w*.5+clamp(lat*scale,-w*.37,w*.37)*(1-t*.82);
   let y=hor+t*t*(h-hor)-clamp((v.y-origin.y)*h*.007,-h*.075,h*.075)*t*(1-t)*3.2;
   if(i)y=Math.max(project[i-1].y+.02,y);project.push({x,y});
 }
 const interp=t=>{let v=clamp(t,0,1.08)*count,i=Math.min(count-1,Math.floor(v)),u=v-i,a=project[i],b=project[i+1];return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}};
 const roadY=t=>interp(t).y,rw=t=>w*(.043+.96*t),center=t=>interp(t).x;
 if(distance<prevDistance||f.level<1){lean=0;prevLane=f.lane}lean=lean*.76+(f.lane-prevLane)*12;prevLane=f.lane;prevDistance=distance;
 const heading=lean+(center(.45)-center(.88))/w*.38,angle=heading<-.16?0:heading>.16?2:1,carH=Math.min(w*.105,68);
 let sky=g.createLinearGradient(0,0,0,hor);sky.addColorStop(0,theme[0]);sky.addColorStop(1,theme[1]);g.fillStyle=sky;g.fillRect(0,0,w,h);
 // Pixel sun/moon and original parallax mist/ridge silhouettes.
 let sunX=w*.74-(distance*.006)%Math.max(20,w*.25),sunY=hor*.43,r=Math.max(8,Math.min(25,hor*.18));
 g.beginPath();g.arc(sunX,sunY,r,0,Math.PI*2);g.fillStyle=night?'#d4d7ed':'#ffe3b2';g.fill();
 if(night)for(let i=0;i<48;i++){let x=hash(i+34)*w,y=hash(i+74)*hor*.78;rect(x,y,1+(i%8===0),1,'#c7dded')}
 for(let i=0;i<5;i++){let x=(hash(i+12)*w+distance*.018)%w,y=hor*(.14+i*.11),cw=w*(.12+hash(i+18)*.14),ch=Math.max(3,hor*.043);for(let p=0;p<7;p++){let xx=x+p*cw/9,yy=y-hash(p+20+i)*ch*1.5;rect(xx,yy,cw*.24,ch*1.7,night?'#526078':'#c3c4c6');rect(xx,yy-1,cw*.18,ch*.72,night?'#65738b':'#e3dbd1')}rect(x,y+ch,cw*.8,ch*.55,night?'#444d69':'#b0a5ae')}
 mountain(w,hor,distance,f.level,theme[2],hor*.4,distance*.007);
 mountain(w,hor,distance,f.level+13,theme[3],hor*.25,distance*.016);
 panorama(f.level,w,hor,distance,night);
 // Local weather/atmosphere: depth-separated fog, snow and golden light.
 if(f.level===5){g.globalAlpha=.26;let haze=g.createLinearGradient(0,0,0,hor);haze.addColorStop(0,'#1b3856');haze.addColorStop(1,'#92a7bb');g.fillStyle=haze;g.fillRect(0,0,w,hor);g.globalAlpha=1}
 if(f.level===9&&!reduced){for(let i=0;i<22;i++){let px=(hash(i+400)*w+now*.009)%w,py=(hash(i+480)*h+now*.018*(1+i%3))%h;g.globalAlpha=.38;rect(px,py,i%6===0?2:1,1,'#dbeaf3')}g.globalAlpha=1}
 if(f.level===1||f.level===4||f.level===10){let haze=g.createLinearGradient(0,hor*.55,0,hor);haze.addColorStop(0,'rgba(249,202,135,0)');haze.addColorStop(1,'rgba(247,195,128,.15)');g.fillStyle=haze;g.fillRect(0,hor*.55,w,hor*.45)}

 rect(0,hor,w,h-hor,f.level===9?'#b3c5d0':f.level===7?'#41677d':theme[4]);
 const n=quality==='detail'?66:48;for(let i=0;i<n;i++){let t=i/n,u=(i+1)/n,y=roadY(t),yy=roadY(u),x=center(t),xx=center(u),a=rw(t),b=rw(u),phase=(Math.floor((distance+look(t))/10)&1)===0,edge=phase?'#f4dbc3':night?'#d47667':'#b9524f';poly(f.level===9?(phase?'#aabecb':'#c6d3db'):f.level===7?(phase?'#46798a':'#3e677d'):phase?theme[4]:theme[5],[[0,y],[w,y],[w,yy],[0,yy]]);poly(edge,[[x-a*.53,y],[x+a*.53,y],[xx+b*.53,yy],[xx-b*.53,yy]]);poly(phase?'#444b53':'#3e464e',[[x-a*.50,y],[x+a*.50,y],[xx+b*.50,yy],[xx-b*.50,yy]]);if(phase&&i>4)for(let lane of [-1/6,1/6])poly(theme[6],[[x+a*lane-a*.009,y],[x+a*lane+a*.009,y],[xx+b*lane+b*.009,yy],[xx+b*lane-b*.009,yy]]);}
 // Layered asphalt: solid shoulder, rumble bands and faint longitudinal
 // aggregate, all projected with the same route depth.
 for(let i=12;i<48;i+=2){let t=i/48,u=(i+1)/48,y=roadY(t),yy=roadY(u),x=center(t),xx=center(u),a=rw(t),b=rw(u);g.globalAlpha=.22;
  for(let side of [-1,1]){poly('#151e26',[[x+side*a*.462,y],[x+side*a*.477,y],[xx+side*b*.477,yy],[xx+side*b*.462,yy]]);
   if(i%4===0)poly('#f0d1a0',[[x+side*a*.50,y],[x+side*a*.52,y],[xx+side*b*.52,yy],[xx+side*b*.50,yy]])}
  g.globalAlpha=1;
  let grain=hash(i+Math.floor(distance/9));if(i>21){let xx=x+(grain-.5)*a*.9;rect(xx,y,Math.max(1,t*1.5),1,i%4?'#51585e':'#252d33')}
 }
 drawContact(f,w,h,center,rw,roadY,carH,reduced);
 // Roadside objects draw from distant to near, scaled by the same perspective.
 let roadside=[];for(let i=0;i<25;i++){let t=((i/25+(distance/150)%1)%1);if(t<.04)continue;roadside.push({t,i})}roadside.sort((a,b)=>a.t-b.t);
 for(let {t,i} of roadside){let y=roadY(t),x=center(t),a=rw(t),s=3+t*t*31;for(let side of [-1,1]){let ox=x+side*a*(.6+hash(i+side*7)*.15);let id=i+Math.floor(distance/150);if(f.level===2||f.level===6||f.level===10)building(ox,y,s,id+side,night);else if(f.level===7||f.level===9)lamp(ox,y,s,night);else tree(ox,y,s,theme[3],night);if((i+side)%5===0)lamp(x+side*a*.54,y,s*.7,night);
 if(t>.18&&(i+side)%8===0)landmark(f.level,ox+side*s*.85,y,s,side,id,night);
 if(t>.18&&((i+side)%6===0)){let bx=x+side*a*.56,bh=Math.max(4,s*.5),bw=Math.max(4,s*.85);rect(bx-1,y-bh,1,bh,'#a5a8ad');rect(bx-bw/2,y-bh*1.7,bw,bh*.78,'#f1dcc0');rect(bx-bw*.4,y-bh*1.61,bw*.8,bh*.6,'#7f413f');let sign=route.curveAt(distance+look(t))>0?1:-1;poly('#ecd9ae',[[bx-sign*bw*.19,y-bh*1.58],[bx+sign*bw*.27,y-bh*1.3],[bx-sign*bw*.19,y-bh*1.04],[bx-sign*bw*.03,y-bh*1.3]])}
}}
 // A real upcoming sector sign accompanies the route, not a random billboard.
 const next=route.nextSector(distance),remaining=next.d-(distance%route.length);
 if(remaining>=0&&remaining<133){let t=clamp(.88-remaining/180,.11,.86),yy=roadY(t),xx=center(t)+rw(t)*.55,sz=Math.max(7,15+t*16);
  rect(xx,yy-sz,1,sz,'#b7c3ca');rect(xx-sz*.7,yy-sz-8,sz*1.4,8,'#e4d7ae');rect(xx-sz*.64,yy-sz-7,sz*1.28,6,'#1b4755');txt(remaining<35?'!':'SECT.',xx,yy-sz-2,'#f6dda0',5,'center');
 }
 // Original arcade road items: visible hazard/bonus silhouettes and letters.
 for(let item of f.obstacles){if(item.hit)continue;let t=clamp(item.z,0,1.1),y=roadY(t),x=center(t)+item.lane*rw(t)*.28,s=3+carH*Math.pow(t,1.3);
  if(item.kind==='barrier'){
   let bw=s*1.35,bh=s*.40;rect(x-bw/2,y-bh*.76,Math.max(1,s*.08),bh*.78,'#b3c0c3');rect(x+bw/2-s*.08,y-bh*.76,Math.max(1,s*.08),bh*.78,'#b3c0c3');
   rect(x-bw/2,y-bh,bw,bh*.57,'#f1e1b4');for(let j=0;j<5;j++)if(j%2===0)rect(x-bw/2+j*bw/5,y-bh,bw/5,bh*.57,'#d33e36');
   rect(x-bw/2,y-bh-1,bw,1,'#ffb95d');if(t>.30)txt('J ↑',x,y-bh-3,'#ffdc81',Math.min(10,4+t*6),'center');
  }else if(item.kind==='spm'){
   let bw=s*.91,bh=s*.56;rect(x-bw/2,y-bh,bw,bh,'#132b43');rect(x-bw/2,y-bh,bw,1,'#70e1e8');rect(x-bw/2,y-bh,1,bh,'#70e1e8');rect(x+bw/2-1,y-bh,1,bh,'#f9d27b');rect(x-bw/2,y-1,bw,1,'#f9d27b');if(t>.13)txt('SPM',x,y-bh*.30,'#f4da83',Math.min(11,4+t*8),'center');
  }else if(item.kind==='pickup'){poly('#57e4f2',[[x,y-s*.32],[x+s*.2,y],[x,y+s*.32],[x-s*.2,y]]);rect(x-1,y-2,2,4,'#e1faff')}
  else{let turn=route.curveAt(distance+look(t)),which=turn<-.012?0:turn>.012?2:1;g.globalAlpha=.38;g.fillStyle='#11191f';g.beginPath();g.ellipse(x,y+1,s*.60,Math.max(1,s*.08),0,0,Math.PI*2);g.fill();g.globalAlpha=1;
   if(!spriteRear(x,y,s,which,item.color))rear(x,y,s*1.5,s,item.color,false,false);
   if(night&&t>.24){let span=s*angles[which][2]/angles[which][3],pair=[[.45,.76],[.25,.75],[.24,.55]][which];for(let q of pair){g.globalAlpha=.45;rect(x+(q-.5)*span,y-s*.29,Math.max(1,s*.10),Math.max(1,s*.025),'#ff6650');g.globalAlpha=1}}
  }}

 if(night){let t=.87,x=center(t)+f.lane*rw(t)*.26,y=roadY(t),beam=g.createLinearGradient(0,hor,0,y);beam.addColorStop(0,'rgba(255,235,174,0)');beam.addColorStop(.8,'rgba(255,235,174,.11)');beam.addColorStop(1,'rgba(255,235,174,.19)');g.fillStyle=beam;g.beginPath();g.moveTo(x-w*.055,y);g.lineTo(center(.27)-w*.10,roadY(.27));g.lineTo(center(.27)+w*.10,roadY(.27));g.lineTo(x+w*.055,y);g.closePath();g.fill()}
 if(view==='chase'){let t=.88,x=center(t)+f.lane*rw(t)*.26,y=roadY(t),lift=f.jumpTime>0?KXArcadePursuit.altitude(f.pursuit)*Math.min(40,h*.13):0,bodyY=y-lift+fx.bob,bodyH=carH*(1+(f.pursuit?.deploy||0)*.06),deploy=f.pursuit?.deploy||0;
  // Contact shadow is anchored to road and fades as suspension extends on jump.
  g.globalAlpha=.47-lift/Math.max(1,h)*1.5;g.fillStyle='#11191e';g.beginPath();g.ellipse(x,y+1,bodyH*.72,bodyH*(.095+lift*.003),0,0,Math.PI*2);g.fill();g.globalAlpha=1;
  drawPuffs(f,w,h,center,rw,roadY,carH,reduced);
  // One coordinate frame for the complete vehicle: jump, roll, perspective,
  // body, wing, flaps, wheels and exhaust. Every attachment overlaps its
  // parent body rather than floating in a separate screen-space layer.
  g.save();g.translate(Math.round(x),Math.round(bodyY));g.rotate(reduced?0:clamp(lean*.105,-.095,.095));
  const bw=bodyH*angles[angle][2]/angles[angle][3],X=u=>(u-.5)*bw,Y=v=>(v-.985)*bodyH;
  const rearSpan=[[.34,.93],[.08,.92],[.07,.66]][angle],ports=[[.55,.76],[.32,.68],[.24,.46]][angle];
  if(deploy>.02){
   const fenders=[[[.22,.77],[.09,.92]],[[.12,.88],[.12,.88]],[[.23,.78],[.08,.91]]][angle];
   for(let band=0;band<2;band++)for(let side of [-1,1]){
    let u=fenders[band][side<0?0:1],v=band?.76:.51,base=X(u),tip=base+side*bw*(band?.085:.055)*deploy;
    poly('#182b38',[[base,Y(v-.13)],[tip,Y(v-.18)],[tip,Y(v+.08)],[base,Y(v+.11)]]);
    poly('#647e8c',[[base,Y(v-.13)],[tip,Y(v-.18)],[tip,Y(v-.14)],[base,Y(v-.09)]])
   }
  }
  if(!spriteRear(0,0,bodyH,angle,''))rear(0,0,carH*1.6,carH,'#172531',true,f.spm);
  drawWheelSpin(0,0,bodyH,angle,fx.spin,fx.grounded);
  if(deploy>.02){
   let l=X(rearSpan[0]),r=X(rearSpan[1]),deck=Y(.56),wy=deck-bodyH*.13*deploy,ww=r-l;
   // Stanchions planted in the visible rear deck, with wing slanted by angle.
   const tilt=(angle-1)*bodyH*.045;
   for(let inset of [.16,.84]){let bx=l+ww*inset,top=wy+tilt*(inset-.5);poly('#607987',[[bx-1,top],[bx+1,top],[bx+1,deck+bodyH*.035],[bx-1,deck+bodyH*.035]])}
   poly('#142431',[[l,wy-tilt*.5],[r,wy+tilt*.5],[r,wy+tilt*.5+bodyH*.065],[l,wy-tilt*.5+bodyH*.065]]);
   poly('#96acb5',[[l,wy-tilt*.5],[r,wy+tilt*.5],[r,wy+tilt*.5+1],[l,wy-tilt*.5+1]])
  }
  const flames=f.jumpTime>0||f.spm||f.turboRequested||(f.throttle&&f.speed>28);
  for(let i=0;i<2;i++){
   let x0=X(ports[i]),y0=Y(.895+(angle===1?0:(i-.5)*.032)),pw=Math.max(2,bodyH*.072);
   rect(x0-pw/2,y0,pw,Math.max(1,bodyH*.043),'#84939b');rect(x0-pw*.28,y0+1,pw*.56,1,'#0b121a');
   if(flames){let len=bodyH*(.07+.10*hash(Math.floor(now/60)+i)),dx=(angle-1)*len*.32;
    poly('#dc6638',[[x0-pw*.42,y0+1],[x0+pw*.42,y0+1],[x0+dx,y0+len]]);
    poly('#ffc76a',[[x0-pw*.21,y0+1],[x0+pw*.21,y0+1],[x0+dx*.6,y0+len*.61]]);rect(x0,y0+1,1,1,'#fff5b4')
   }
  }
  g.restore();


 }
 else cockpit(w,h,f);
 if(f.level===5&&!reduced){g.globalAlpha=.36;g.strokeStyle='#c2d6e2';g.lineWidth=1;g.beginPath();for(let i=0;i<40;i++){let xx=(hash(i+611)*w+now*.026)%w,yy=(hash(i+691)*h+now*.13)%h;g.moveTo(xx,yy);g.lineTo(xx-3,yy+7)}g.stroke();g.globalAlpha=1}
 if(f.level===3){g.globalAlpha=.17;let fog=g.createLinearGradient(0,hor-12,0,hor+26);fog.addColorStop(0,'rgba(211,219,218,0)');fog.addColorStop(.4,'rgba(211,219,218,1)');fog.addColorStop(1,'rgba(211,219,218,0)');g.fillStyle=fog;g.fillRect(0,hor-12,w,38);g.globalAlpha=1}
 if(f.hitFlash>0&&!reduced){g.globalAlpha=Math.min(.35,f.hitFlash*.35);rect(0,0,w,h,'#fa634f');g.globalAlpha=1}
 if(state==='racing'||state==='paused')raceMap(route,distance,w,h,portrait);
 // Compact presentation tag; HTML HUD remains authoritative.
 if(state==='menu'){rect(4,4,Math.min(w*.43,164),12,'#10222d');txt('V26 GRAND CIRCUIT / '+theme[8],8,13,'#c8dce2',7);}
 if(state==='menu'){g.globalAlpha=.12;rect(0,0,w,h,'#14283e');g.globalAlpha=1;txt('KYRONEXT // BY MANIX',w/2,h*.67,'#fff1c4',10,'center')}
 target.save();target.imageSmoothingEnabled=false;target.drawImage(surf,0,0,ww,hh);target.restore();
}
window.KXRetroRoad={render,toggle(){view=view==='chase'?'cockpit':'chase';return view},get view(){return view},setQuality(q){if(['classic','modern','detail'].includes(q))quality=q;return quality},get quality(){return quality},get route(){return {level:fx.level,distance:fx.dist,length:RacerTracks.arcadeRoute(fx.level||1).length}},get effects(){return {spin:fx.spin,slip:fx.slip,marks:fx.marks.length,puffs:fx.puffs.length,bob:fx.bob,grounded:fx.grounded}},get spriteLoaded(){return sourceSprite.complete&&sourceSprite.naturalWidth>0}};
})();
