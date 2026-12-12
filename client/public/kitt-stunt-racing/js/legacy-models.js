/* Modèles originaux : Pontiac Trans Am inspirées de Knight Rider, Atomium et lettrage voxel. */
window.LegacyModels=(()=>{
 if(!window.THREE)return {};
 const T=THREE;
 function box(group,w,h,d,x,y,z,mat){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m}
 function quad(group,points,mat){const p=[];for(const i of [0,1,2,0,2,3])p.push(...points[i]);const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));geometry.computeVertexNormals();const m=new T.Mesh(geometry,mat);m.castShadow=true;m.receiveShadow=true;group.add(m);return m}
 function rod(group,a,b,r,mat,sides=10){const start=new T.Vector3(...a),end=new T.Vector3(...b),direction=end.clone().sub(start);const m=new T.Mesh(new T.CylinderGeometry(r,r,direction.length(),sides),mat);m.position.copy(start.add(end).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());m.castShadow=true;group.add(m);return m}
 function environment(){const images=[];for(let side=0;side<6;side++){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d'),grad=x.createLinearGradient(0,0,0,128);grad.addColorStop(0,'#202544');grad.addColorStop(.38,'#8293af');grad.addColorStop(.48,'#d9e4f2');grad.addColorStop(.53,'#16101e');grad.addColorStop(.76,'#4a2340');grad.addColorStop(1,'#0c0912');x.fillStyle=grad;x.fillRect(0,0,128,128);x.fillStyle='#f5e8d9';x.fillRect(15+side*5,16,9,60);x.fillStyle='#9be5dd';x.fillRect(75-side*2,42,4,37);images.push(c)}const map=new T.CubeTexture(images);map.needsUpdate=true;map.encoding=T.sRGBEncoding;return map}
 function car(karr,env){const group=new T.Group();
 const paint=new T.MeshPhysicalMaterial({color:0x0b0f15,metalness:.56,roughness:.235,clearcoat:1,clearcoatRoughness:.12,envMap:env,envMapIntensity:1.04});
 const silver=new T.MeshStandardMaterial({color:0xa1a5ae,metalness:.7,roughness:.31,envMap:env,envMapIntensity:.5});
 const rubber=new T.MeshStandardMaterial({color:0x06070a,roughness:.92});const trim=new T.MeshStandardMaterial({color:0x151821,roughness:.47,metalness:.45});
 const glass=new T.MeshPhysicalMaterial({color:0x293d53,metalness:.30,roughness:.21,transparent:true,opacity:.72,envMap:env,envMapIntensity:.38,side:T.DoubleSide,depthWrite:false});
 const chrome=new T.MeshStandardMaterial({color:0x9ca7b4,metalness:.88,roughness:.24,envMap:env});const tan=new T.MeshStandardMaterial({color:0xad8b60,roughness:.85});
 function bodyShape(lower=false){const s=new T.Shape();s.moveTo(-2.48,.27);s.lineTo(-2.48,lower?.55:.63);s.lineTo(-2.16,lower?.57:.73);s.lineTo(-1.62,lower?.58:.82);s.lineTo(-.65,lower?.58:.88);s.lineTo(1.53,lower?.58:.89);s.lineTo(2.35,lower?.55:.72);s.lineTo(2.43,.29);s.lineTo(1.84,.29);s.lineTo(1.84,.36);s.absarc(1.42,.36,.42,0,Math.PI,false);s.lineTo(.99,.29);s.lineTo(-1.04,.29);s.lineTo(-1.04,.36);s.absarc(-1.46,.36,.42,0,Math.PI,false);s.lineTo(-1.89,.27);s.lineTo(-2.48,.27);return s}
 function body(shape,depth,material){const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,bevelSize:.012,bevelThickness:.012,steps:1,curveSegments:12});const a=geo.getAttribute('position');for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);const noseTaper=1-.12*T.MathUtils.smoothstep(-x,1.58,2.50);a.setXYZ(i,(depth/2-z)*noseTaper,a.getY(i),x)}geo.computeVertexNormals();const mesh=new T.Mesh(geo,material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh)}
 let bodyPaint=paint;
 if(karr){bodyPaint=paint.clone();bodyPaint.color.set(0xffffff);bodyPaint.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float bodyHeight;').replace('#include <begin_vertex>','#include <begin_vertex>\nbodyHeight=position.y;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float bodyHeight;').replace('vec4 diffuseColor = vec4( diffuse, opacity );','vec4 diffuseColor = vec4(bodyHeight<0.58 ? vec3(0.48,0.51,0.55) : vec3(0.009,0.013,0.021), opacity);')};}
 body(bodyShape(),1.86,bodyPaint);
 // Le scanner est encastré dans le nez en pointe, avec six feux bas séparés.
 const grille=new T.MeshStandardMaterial({color:0x050608,roughness:.36,metalness:.42});
 const lens=new T.MeshStandardMaterial({color:0x2a2830,roughness:.25,metalness:.22});
 box(group,.93,.091,.022,0,.60,-2.496,grille);
 box(group,.87,.012,.018,0,.647,-2.507,paint);
 const frontBumper=box(group,1.65,.048,.155,0,.285,-2.43,karr?silver:paint);
 const leds=[];
 for(let i=0;i<8;i++){
   const material=new T.MeshBasicMaterial({color:karr?0xff9a08:0xff182b});
   leds.push(box(group,.090,.042,.011,(i-3.5)*.101,.600,-2.512,material));
 }
 const glowCanvas=document.createElement('canvas');glowCanvas.width=128;glowCanvas.height=32;const gx=glowCanvas.getContext('2d'),gg=gx.createRadialGradient(64,16,1,64,16,60);gg.addColorStop(0,karr?'rgba(255,168,35,.8)':'rgba(255,28,50,.8)');gg.addColorStop(1,'rgba(0,0,0,0)');gx.fillStyle=gg;gx.fillRect(0,0,128,32);const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glowCanvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.43}));glow.position.set(0,.600,-2.521);glow.scale.set(.73,.18,1);group.add(glow);
 const fog=new T.MeshStandardMaterial({color:0xb7bfc5,emissive:0x172027,roughness:.31});
 const marker=new T.MeshBasicMaterial({color:0x9d541d});
 for(const side of [-1,1]){
   const recess=box(group,.38,.102,.022,side*.544,.392,-2.49,grille);
   recess.rotation.y=side*.09;
   for(let i=0;i<3;i++)box(group,.094,.073,.018,side*.544+(i-1)*.112,.392,-2.506,fog);
   box(group,.019,.044,.154,side*.887,.543,-2.05,marker);
 }
 // Les phares escamotables suivent le plan du capot, avec un joint fin sur les quatre côtés.
 for(const side of [-1,1]){
   const x=side*.55;
   const hoodY=z=>.740+(z+2.17)*.161;
   const lid=(w,z0,z1,h,mat)=>quad(group,[[x-w,hoodY(z0)+h,z0],[x-w,hoodY(z1)+h,z1],[x+w,hoodY(z1)+h,z1],[x+w,hoodY(z0)+h,z0]],mat);
   lid(.231,-2.17,-1.68,.012,grille);
   lid(.217,-2.157,-1.694,.016,paint);
   const detail=box(group,.021,.012,.86,side*.76,.836,-1.20,lens);
   detail.rotation.x=-.056;
 }
 quad(group,[[-.38,.816,-1.64],[.08,.816,-1.64],[.08,.926,-.73],[-.38,.926,-.73]],paint);
 box(group,.45,.043,.018,-.15,.894,-.73,grille);
 // Habitacle bas, pare-brise incliné, T-top et hayon de troisième génération.
 const a=[-.79,.88,-.65],b=[.79,.88,-.65],c=[.65,1.34,.08],d=[-.65,1.34,.08],e=[-.65,1.34,.91],f=[.65,1.34,.91],h=[-.78,.89,1.72],j=[.78,.89,1.72];
 quad(group,[a,b,c,d],glass);quad(group,[e,f,j,h],glass);quad(group,[a,d,e,h],glass);quad(group,[b,c,f,j],glass);
 for(const pair of [[a,d],[b,c],[d,e],[c,f],[e,h],[f,j],[a,b],[d,c],[e,f],[h,j]])rod(group,pair[0],pair[1],.026,paint,6);
 box(group,1.33,.035,.10,0,1.35,.08,paint);box(group,1.33,.035,.10,0,1.35,.90,paint);box(group,.10,.035,.83,0,1.35,.49,paint);
 const mirrors=[];
 for(const side of [-1,1]){box(group,.56,.025,.68,side*.36,1.343,.49,glass);rod(group,[side*.82,.885,.15],[side*.665,1.335,.15],.022,paint,6);box(group,.45,.19,.46,side*.36,.91,.48,tan);const seat=box(group,.40,.38,.12,side*.36,1.045,.78,tan);seat.rotation.x=-.12;box(group,.25,.12,.13,side*.36,1.25,.80,tan);box(group,.20,.04,.07,side*.956,.82,.39,trim);for(let k=0;k<3;k++)box(group,.012,.115,.045,side*.949,.58,-.88+k*.067,trim);const mirror=box(group,.17,.09,.19,side*.88,.94,-.39,paint);mirror.rotation.y=side*.18;mirrors.push(mirror);
   rod(group,[side*.935,.745,-.60],[side*.935,.746,.94],.0065,trim,5);
   box(group,.041,.067,1.86,side*.930,.338,.011,paint);
 }
 box(group,1.37,.15,.32,0,.95,-.36,trim);box(group,.53,.085,.015,-.28,1.035,-.18,new T.MeshBasicMaterial({color:0x6d171d}));
 for(let i=0;i<8;i++)box(group,.026,.024,.019,-.50+i*.055,1.058,-.19,new T.MeshBasicMaterial({color:i%2?0xff3a31:0xf6b43b}));
 const wheel=new T.Group();const yokeMat=trim;box(wheel,.26,.035,.035,0,0,0,yokeMat);box(wheel,.035,.12,.035,-.12,.045,0,yokeMat);box(wheel,.035,.12,.035,.12,.045,0,yokeMat);wheel.position.set(-.36,1.1,-.05);wheel.rotation.x=-.3;group.add(wheel);
 // Aileron arrière, bandeau fumé, échappements et plaque KNIGHT.
 const rearBumper=box(group,1.80,.065,.13,0,.288,2.39,karr?silver:paint);
 const spoiler=box(group,1.75,.056,.29,0,.957,2.02,paint);
 spoiler.rotation.x=-.08;
 for(const side of [-1,1])box(group,.075,.123,.14,side*.67,.866,2.04,paint);
 box(group,1.80,.181,.045,0,.580,2.431,grille);
 box(group,1.80,.020,.042,0,.680,2.434,trim);
 const tails=[];
 const segment=new T.BoxGeometry(.091,.059,.012), matrix=new T.Matrix4();
 for(const side of [-1,1]){
   const lights=new T.InstancedMesh(segment,new T.MeshBasicMaterial({color:0x651427}),6);
   for(let i=0;i<6;i++)lights.setMatrixAt(i,matrix.makeTranslation(side*(.284+i*.096),.599,2.464));
   lights.instanceMatrix.needsUpdate=true;
   // Three r128 calcule les bornes de la géométrie seule, pas celles des instances.
   lights.frustumCulled=false;
   group.add(lights);tails.push(lights);
   box(group,.128,.037,.018,side*.839,.541,2.460,lens);
 }

 const plate=document.createElement('canvas');plate.width=128;plate.height=48;const px=plate.getContext('2d');px.fillStyle='#132e60';px.fillRect(0,0,128,48);px.fillStyle='#f7ce4b';px.textAlign='center';px.font='10px monospace';px.fillText('CALIFORNIA',64,12);px.font='bold 24px monospace';px.fillText(karr?'KARR':'KNIGHT',64,38);const pm=new T.MeshBasicMaterial({map:new T.CanvasTexture(plate),side:T.DoubleSide});const pl=new T.Mesh(new T.PlaneGeometry(.38,.145),pm);pl.position.set(0,.53,2.47);group.add(pl);
 const wheels=[];for(const side of [-1,1])for(const z of [-1.46,1.42]){const w=new T.Group(),tire=new T.Mesh(new T.CylinderGeometry(.355,.355,.225,32),rubber);tire.rotation.z=Math.PI/2;w.add(tire);const hub=new T.Mesh(new T.CylinderGeometry(.255,.255,.236,24),trim);hub.rotation.z=Math.PI/2;w.add(hub);const lip=new T.Mesh(new T.TorusGeometry(.255,.012,5,32),chrome);lip.rotation.y=Math.PI/2;lip.position.x=side*.124;w.add(lip);for(let i=0;i<20;i++){let v=i*Math.PI*2/20;const fin=new T.Mesh(new T.BoxGeometry(.012,.054,.032),silver);fin.position.set(side*.127,Math.sin(v)*.205,Math.cos(v)*.205);fin.rotation.x=-v+side*.37;w.add(fin)}for(let i=0;i<5;i++){let v=i*Math.PI*2/5;const bolt=new T.Mesh(new T.SphereGeometry(.011,4,4),chrome);bolt.position.set(side*.133,Math.sin(v)*.062,Math.cos(v)*.062);w.add(bolt)}w.position.set(side*.91,.36,z);w.traverse(m=>{if(m.isMesh)m.castShadow=true});group.add(w);wheels.push(w)}
 function updateScanner(t) {
   const last=leds.length-1, center=(Math.sin(t*5.4)*.5+.5)*last;
   leds.forEach((led,i)=>{const v=Math.max(.05,1-Math.abs(i-center)/2.5);led.material.color.setRGB(v,karr?v*.58:v*.025,karr?v*.025:v*.045)});
   glow.position.x=(center-last/2)*.101;
 }
 group.userData={leds,glow,wheels,karr,tails,parts:{mirrorLeft:mirrors[1],mirrorRight:mirrors[0],frontBumper,rearBumper},updateScanner,animate(t,speed=0){updateScanner(t);for(const w of wheels)w.rotation.x=t*speed;}};
 return group;
 }
 function atomium(env){const group=new T.Group(),structure=new T.Group();const mat=new T.MeshStandardMaterial({color:0xaab7c8,metalness:1,roughness:.13,envMap:env,envMapIntensity:1.1});const dark=new T.MeshStandardMaterial({color:0x273347,metalness:.85,roughness:.3,envMap:env});const points=[];for(let x of [-1.5,1.5])for(let y of [-1.5,1.5])for(let z of [-1.5,1.5])points.push(new T.Vector3(x,y,z));points.push(new T.Vector3());const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(1,1,1).normalize(),new T.Vector3(0,1,0));points.forEach(p=>p.applyQuaternion(q));
 const sphereGeo=new T.SphereGeometry(.56,24,14);for(const p of points){const m=new T.Mesh(sphereGeo,mat);m.position.copy(p);m.castShadow=true;structure.add(m);const ring=new T.Mesh(new T.TorusGeometry(.557,.008,4,32),dark);ring.rotation.x=Math.PI/2;ring.position.copy(p);structure.add(ring)}
 let count=0;for(let i=0;i<8;i++){rod(structure,points[i].toArray(),[0,0,0],.10,mat,12);count++;for(let j=i+1;j<8;j++)if(Math.abs(points[i].distanceTo(points[j])-3)<.01){rod(structure,points[i].toArray(),points[j].toArray(),.10,mat,12);count++}}
 structure.position.y=3.2;group.add(structure);const base=new T.Mesh(new T.CylinderGeometry(.85,1,.14,32),dark);base.position.y=.07;group.add(base);for(const p of points){if(p.y> -2&&p.y<-.5)rod(group,[p.x,3.2+p.y-.3,p.z],[p.x*1.28,.1,p.z*1.28],.09,dark,10)}group.userData={spheres:9,tubes:count};return group;
 }
 function voxelWord(word,font,env,size=.11){let cells=[];for(let i=0;i<word.length;i++){const glyph=font[word[i]]||font[' '];for(let y=0;y<7;y++)for(let x=0;x<5;x++)if(glyph[y][x]==='1')cells.push([i*6+x,y])}const mat=new T.MeshStandardMaterial({color:0xffffff,metalness:.85,roughness:.18,envMap:env,envMapIntensity:.8});const mesh=new T.InstancedMesh(new T.BoxGeometry(size*.94,size*.94,size*2.2),mat,cells.length),dummy=new T.Object3D();for(let i=0;i<cells.length;i++){const [x,y]=cells[i];dummy.position.set(((word.length*6-2)/2-x)*size,(3-y)*size,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);const c=new T.Color();c.setHSL(y<3?.58:.07,y<3?.18:.56,y===3?.20:y<3?.88-y*.12:.75-(y-4)*.10);mesh.setColorAt(i,c)}return mesh}
 return {car,atomium,environment,voxelWord,box,rod};
})();
