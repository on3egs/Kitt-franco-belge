(function(root){
'use strict';
root.makeKyronextOrbit=function(T,host,theme,onUpdate,preferReduced){
 let scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,110),renderer;
 renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
 renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.52));
 const canvas=renderer.domElement;canvas.setAttribute('aria-label','Prototype 3D orientable de la Trans Am');canvas.setAttribute('role','img');host.appendChild(canvas);
 let painting=false,stage=0,aim=0,transition,animation=0,cab,dirty=true,last=0;
 let yaw=-.592,pitch=.133,scale=1,drag=null,stopped=false,width=1,height=1;
 let inside=false,look=0,tilt=0,braking=false,comparing=false,stacked=false,highlighted="all";
 const frameCenter=new T.Vector3(0,.66,0), fov=Math.PI*camera.fov/180;
 const hemi=new T.HemisphereLight(0xc9d9ea,0x93908a,2.65);scene.add(hemi);
 for(const [x,y,z,lum,tint]of [[4,7,4,2.3,0xfff5ea],[-5,4,-3,1.65,0xdbe9ff],[2,5,-5,1.55,0xf3dbb7]]){const l=new T.DirectionalLight(tint,lum);l.position.set(x,y,z);scene.add(l);}
 function environment(){
  const m=document.createElement('canvas');m.width=512;m.height=256;const p=m.getContext('2d');
  p.fillStyle='#192334';p.fillRect(0,0,512,256);
  const a=p.createLinearGradient(0,0,0,256);a.addColorStop(0,'#1d3344');a.addColorStop(.51,'#4c5560');a.addColorStop(.62,'#131923');a.addColorStop(1,'#090d13');p.fillStyle=a;p.fillRect(0,0,512,256);
  for(const [x,y,w,h,c] of [[43,62,107,17,'rgba(219,232,248,.92)'],[201,93,26,84,'rgba(196,218,250,.72)'],[310,31,122,16,'rgba(233,244,255,.92)'],[436,91,47,44,'rgba(238,209,176,.51)'],[0,118,512,8,'rgba(233,229,218,.68)']]){
   p.shadowColor=c;p.shadowBlur=14;p.fillStyle=c;p.fillRect(x,y,w,h);p.shadowBlur=0;
  }
  p.fillStyle='#737577';p.fillRect(0,145,512,51);const sky=new T.CanvasTexture(m);sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping;
  const bake=new T.PMREMGenerator(renderer);const to=bake.fromEquirectangular(sky);sky.dispose();bake.dispose();return to;
 }
 const world=environment();scene.environment=world.texture;
 const m=document.createElement('canvas');m.width=256;m.height=128;const p=m.getContext('2d');const grad=p.createRadialGradient(64,64,5,64,64,59);grad.addColorStop(0,'#000');grad.addColorStop(.55,'rgba(0,0,0,.49)');grad.addColorStop(1,'rgba(0,0,0,0)');p.save();p.scale(2,1);p.fillStyle=grad;p.fillRect(0,0,128,128);p.restore();
 const shadowTex=new T.CanvasTexture(m);const shadow=new T.Mesh(new T.PlaneGeometry(5.89,2.90),new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.81,depthWrite:false,side:T.DoubleSide}));shadow.rotation.x=-Math.PI/2;shadow.rotation.z=Math.PI/2;shadow.position.y=.006;scene.add(shadow);
 function destroyModel(model){
  const mats=new Set();model?.group.traverse(q=>{if(q.isMesh){q.geometry.dispose();mats.add(q.material);}});for(const mat of mats){mat.map?.dispose();mat.dispose();}
 }
 function themeChange(k){
  if(cab){scene.remove(cab.group);destroyModel(cab);}
  cab=root.KyronextOrbitModel(T,k);scene.add(cab.group);cab.animate(stage,braking);dirty=true;request();
 }
 function size(){
  const r=host.getBoundingClientRect();width=Math.max(1,Math.round(r.width));height=Math.max(1,Math.round(r.height));
  stacked=comparing&&width<565;host.classList.toggle("comparaison-empilee",stacked);
  if(height<2||width<2)return;renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();dirty=true;request();
 }
 const regions={nose:['prow','airdam'],rear:['rear','wing'],sides:['side'],hood:['hood']};
 const markers=Object.fromEntries(Object.keys(regions).map(key=>{
  const box=new T.Box3(),mark=new T.Box3Helper(box,0xffa442);
  mark.material.transparent=true;mark.material.opacity=.83;mark.visible=false;mark.renderOrder=10;scene.add(mark);
  return [key,{box,mark}];
 }));
 function markParts(enabled){
  for(const [key,{box,mark}] of Object.entries(markers)){
   mark.visible=false;
   if(!enabled||(highlighted!=='all'&&highlighted!==key))continue;
   box.makeEmpty();
   for(const name of regions[key]){
    const piece=cab.parts?.[name];
    if(piece?.visible)box.union(new T.Box3().setFromObject(piece));
   }
   if(!box.isEmpty()){box.expandByScalar(.035);mark.visible=true;}
  }
 }
 function renderAngle(w,h){
  camera.aspect=w/h;
  if(inside){
   shadow.visible=false;
   const tight=camera.aspect<1.17;
   camera.position.set(.366-(tight?.001:.157),1.166,-.324);
   camera.lookAt(.366-(tight?.001:.185)-look,.797+tilt,.282);
   camera.fov=360/Math.PI*Math.atan(Math.max(.514,(tight?.614:.855)/camera.aspect)/scale);
   camera.updateProjectionMatrix();return
  }
  const a=Math.abs(Math.sin(yaw)),q=Math.cos(pitch);
  const rad=7.19+16*Math.pow(a,10),target=new T.Vector3(0,.68,.065);
  camera.position.set(rad*q*Math.sin(yaw),target.y+rad*Math.sin(pitch),target.z+rad*q*Math.cos(yaw));
  camera.lookAt(target);camera.updateMatrixWorld();
  let tan=0;
  for(const [x,y,z] of [[.902,.24,2.72],[.93,.87,2.55],[.97,.23,-2.56],[1.33,.86,-2.24],[1.33,.32,-2.24],[.92,1.39,-2.48],[.91,0,1.69],[.91,0,-1.72],[.68,1.36,.01],[.42,1.67,-.55],[1.11,.61,2.1]]){
   for(const sign of [-1,1]){
    const v=new T.Vector3(x*sign,y,z).applyMatrix4(camera.matrixWorldInverse);
    tan=Math.max(tan,Math.abs(v.x)/(camera.aspect*-.91*v.z),Math.abs(v.y)/(-.85*v.z))
   }
  }
  camera.fov=360/Math.PI*Math.atan(tan/scale);camera.updateProjectionMatrix();shadow.visible=pitch>-.03;
 }

 function renderComparison(){
  const w=stacked?width:Math.floor(width/2),h=stacked?Math.floor(height/2):height;
  renderAngle(w,h);
  renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);renderer.clear();
  renderer.setScissorTest(true);
  for(const pose of [0,1]){
   const x=stacked?0:pose*w,y=stacked?(1-pose)*h:0;
   renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);
   cab.animate(pose,braking);markParts(pose===1&&highlighted!=='none');renderer.render(scene,camera);
  }
  markParts(false);cab.animate(stage,braking);renderer.setScissorTest(false);
 }
 function request(){if(!animation&&!stopped)animation=requestAnimationFrame(draw);}
 function draw(now){
  animation=0;if(stopped||!width||!height)return;
  if(transition){
   transition.t0??=now;const t=Math.max(0,Math.min(1,(now-transition.t0)/transition.duration));
   stage=transition.from+(transition.to-transition.from)*t;cab.animate(stage,braking);dirty=true;
   const n=stage===0?'Configuration d’origine':stage===1?'SPM · carrosserie déployée':stage<.27?'SPM · double nez':stage<.52?'SPM · arrière et anneaux':stage<.78?'SPM · écopes d’ailes':'SPM · bossage du capot';
   if(n!==last){last=n;onUpdate(n,!!(t===1),aim);}
   if(t===1){transition=null;onUpdate(n,true,aim);}
  }
  if(!inside&&cab&&dirty&&!transition)cab.bord.update(stage,braking,0);
  if(inside&&cab&&(dirty||!preferReduced())){
   if(cab.bord.update(stage,braking,now,dirty))dirty=true;
  }
  if(dirty&&cab&&width>1&&height>1){
   if(comparing)renderComparison();
   else{
    markParts(false);renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);
    renderAngle(width,height);renderer.render(scene,camera);
   }
   dirty=false;
  }
  if(transition||(inside&&!preferReduced()))request();
 }
 const angles={threeQuarter:[-.592,.133],aft:[-2.368,.124],front:[0,.049],side:[Math.PI/2,.037],rear:[Math.PI,.033],top:[.22,1.31],under:[.56,-.88]};
 function direction(k){
  inside=k==='bord'&&!comparing;
  host.classList.toggle('au-volant',inside);
  canvas.setAttribute('aria-label',inside?'Ordinateur de bord 3D de KITT, instruments simulés':'Vue extérieure orientable de KITT');
  look=tilt=0;
  if(!inside)[yaw,pitch]=angles[k]||angles.threeQuarter;scale=1;dirty=true;request();}
 function zoom(m){scale=Math.max(.68,Math.min(1.40,scale*m));dirty=true;request();}
 function compare(on){
  comparing=Boolean(on);
  if(comparing&&transition){transition=null;stage=aim;cab.animate(stage,braking);onUpdate('',true,aim);}
  host.classList.toggle('en-comparaison',comparing);
  size();
 }
 function highlight(key){if(key==='all'||key==='none'||Object.hasOwn(regions,key)){highlighted=key;dirty=true;request();}}
 function toggle(){
  aim=aim===1?0:1;
  if(preferReduced()){
   stage=aim;cab.animate(stage,braking);transition=null;dirty=true;
   onUpdate(stage?'SPM · carrosserie déployée':'Configuration d’origine',true,aim);request();return;
  }
  transition={from:stage,to:aim,duration:Math.max(290,Math.abs(aim-stage)*(aim?4980:2780)),t0:null};dirty=true;
  onUpdate(aim?'Déploiement SPM · ordre visuel':'Repli des éléments SPM',false,aim);request();
 }
 function down(e){if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture?.(e.pointerId);}
 function move(e){if(drag?.id!==e.pointerId)return;const x=e.clientX,y=e.clientY;if(inside){
   look=Math.min(.57,Math.max(-.34,look+(drag.x-x)*.0015));
   tilt=Math.min(.43,Math.max(-.14,tilt+(y-drag.y)*.001));
   drag.x=x;drag.y=y;dirty=true;request();return
  }yaw-=(x-drag.x)*.012;pitch=Math.max(-1.32,Math.min(1.43,pitch+(y-drag.y)*.009));drag.x=x;drag.y=y;dirty=true;request();}
 function up(e){if(drag?.id===e.pointerId)drag=null;}
 canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(e.deltaY<0?1.09:.918);},{passive:false});
 const ro=new ResizeObserver(size);ro.observe(host);
 themeChange(theme);size();onUpdate('Configuration d’origine',true,aim);
 return {brake(on){braking=on;cab.animate(stage,braking);dirty=true;request()},direction,zoom,toggle,compare,highlight,theme:themeChange,dispose(){for(const {mark} of Object.values(markers)){mark.geometry.dispose();mark.material.dispose();}stopped=true;if(animation)cancelAnimationFrame(animation);ro.disconnect();destroyModel(cab);shadow.geometry.dispose();shadow.material.dispose();shadowTex.dispose();world.dispose();renderer.dispose();canvas.remove();}};
};
})(globalThis);
