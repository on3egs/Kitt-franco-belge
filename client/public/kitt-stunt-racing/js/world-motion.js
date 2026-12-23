/* Repères de pays et animations : moulins, eau, drapeaux, aurore, télécabine. */
window.WorldMotion=(()=>{
    function flag(code){const c=document.createElement('canvas');c.width=192;c.height=128;const q=c.getContext('2d');
        const bars=(colors,vertical)=>colors.forEach((v,i)=>{q.fillStyle=v;q.fillRect(vertical?i*64:0,vertical?0:i*128/3,vertical?64:192,vertical?128:128/3)});
        if(code==='BE')bars(['#151515','#fbd33b','#e2444d'],true);
        else if(code==='FR')bars(['#315ac7','#f5f3e9','#e34755'],true);
        else if(code==='MC')bars(['#ce3d46','#fbf7f0'],false);
        else if(code==='IT')bars(['#2e9e73','#faf8ef','#dc4e54'],true);
        else if(code==='NL')bars(['#c74450','#f8f7ed','#365ba9'],false);
        else if(code==='DE')bars(['#17191e','#c6454d','#f2c34b'],false);
        else if(code==='JP'){q.fillStyle='#f4f2e8';q.fillRect(0,0,192,128);q.fillStyle='#cd3d54';q.beginPath();q.arc(96,64,33,0,Math.PI*2);q.fill()}
        else if(code==='FI'){q.fillStyle='#f4f4eb';q.fillRect(0,0,192,128);q.fillStyle='#34568f';q.fillRect(53,0,28,128);q.fillRect(0,48,192,28)}
        else if(code==='CH'){q.fillStyle='#da3b45';q.fillRect(0,0,192,128);q.fillStyle='#fff7ed';q.fillRect(82,24,28,80);q.fillRect(56,50,80,28)}
        else if(code==='US'){for(let i=0;i<13;i++){q.fillStyle=i%2?'#f7f1e5':'#bb3d4a';q.fillRect(0,i*128/13,192,128/13+1)}q.fillStyle='#283d70';q.fillRect(0,0,80,69);q.fillStyle='#fff8ef';for(let row=0;row<9;row++)for(let col=0;col<(row%2?5:6);col++){q.beginPath();q.arc(7+col*12+(row%2?6:0),5+row*7,1.8,0,Math.PI*2);q.fill()}}
        else{q.fillStyle='#142233';q.fillRect(0,0,192,128);q.fillStyle='#ffe0a6';q.font='bold 28px monospace';q.textAlign='center';q.fillText('MANIX',96,77)}
        const tex=new THREE.CanvasTexture(c);tex.encoding=THREE.sRGBEncoding;return tex;
    }
    function add(level,parent,context){
        const T=THREE,{theme,line,instance}=context,code=theme.country||'BE',start=line[0],motions=[];
        const {minX,maxX,minZ,maxZ}=context.bounds;
        const mat=(color,metalness=.1)=>new T.MeshStandardMaterial({color,roughness:.65,metalness});
        const wall=mat(0xd9c5a4),dark=mat(0x3c3542),white=mat(0xede3cb),roof=mat(0x815953),glass=new T.MeshBasicMaterial({color:0x7cc9e0});
        function box(group,w,h,d,x,y,z,material){const m=new T.Mesh(new T.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;group.add(m);return m}
        function rod(group,a,b,r,material){const d=b.clone().sub(a),m=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),6),material);m.position.copy(a.clone().add(b).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());group.add(m)}
        function compact(group,exclude=[]){RacerCars.compact(group,new Set(exclude));}
        // Les drapeaux suivent le pays du circuit et ondulent autour de leur hampe.
        const wind={value:0},flagMaterial=new T.MeshBasicMaterial({map:flag(code),side:T.DoubleSide});
        flagMaterial.onBeforeCompile=shader=>{shader.uniforms.grandWindTime=wind;shader.vertexShader='uniform float grandWindTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z+=sin(position.x*2.5+grandWindTime*2.2)*.19*max(0.0,position.x/3.0);')};
        const flagGeometry=new T.PlaneGeometry(3.2,2.1,12,5);flagGeometry.translate(1.6,0,0);
        for(const side of [-1,1])for(let i=0;i<3;i++){const x=start.x+side*32,z=start.z+14+i*22;instance('cylinder',x,5,z,.09,14,.09,0x7e8fa1);const f=new T.Mesh(flagGeometry,flagMaterial);f.position.set(x,10.4,z);f.rotation.y=side*.25;parent.add(f)}
        motions.push(t=>wind.value=t);
        if(code==='NL'){
            for(let i=0;i<3;i++){
                const group=new T.Group(),tower=new T.Mesh(new T.CylinderGeometry(2.2,3.8,13,12),wall);tower.position.y=4.5;group.add(tower);
                const cap=new T.Mesh(new T.ConeGeometry(3.7,4,12),roof);cap.position.y=13;group.add(cap);
                box(group,1.4,2.5,.1,0,.1,3.5,dark);for(const side of [-1,1])box(group,.7,1.2,.1,side*1.6,6,2.65,glass);
                const rotor=new T.Group();rotor.name='WINDMILL_ROTOR';rotor.position.set(0,10,3);group.add(rotor);
                for(let blade=0;blade<4;blade++){const arm=new T.Group();arm.rotation.z=blade*Math.PI/2;box(arm,.22,8,.25,0,3.6,0,dark);box(arm,1.3,4.9,.08,.65,4.8,.1,white);for(let slat=0;slat<8;slat++)box(arm,1.5,.045,.09,.65,2.8+slat*.56,.2,dark);rotor.add(arm)}
                compact(rotor);compact(group,[rotor]);
                let mx=start.x+(i%2?-48:38+i*12),mz=start.z+80+i*65;
                for(let attempt=0;attempt<8&&line.some(p=>Math.hypot(p.x-mx,p.z-mz)<24);attempt++)mx+=(i%2?-18:18);
                group.position.set(mx,-2,mz);group.rotation.y=.25;parent.add(group);motions.push(t=>rotor.rotation.z=-t*(.47+i*.07)+i);
            }
            const waterTime={value:0};const water=new T.Mesh(new T.PlaneGeometry(34,maxZ-minZ+150,12,90),new T.ShaderMaterial({uniforms:{time:waterTime},vertexShader:'uniform float time;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.z+=sin(p.y*.13+time)*.1;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'uniform float time;varying vec2 vUv;void main(){float w=pow(max(0.,sin(vUv.y*180.+vUv.x*17.+time*1.3)),12.);vec3 c=mix(vec3(.055,.16,.24),vec3(.18,.36,.42),vUv.x)+w*.12;gl_FragColor=vec4(c,1.);}'}));water.rotation.x=-Math.PI/2;water.position.set(start.x-37,-1.9,(minZ+maxZ)/2);parent.add(water);motions.push(t=>waterTime.value=t);
            for(let row=0;row<8;row++)for(let i=0;i<60;i++){const x=start.x-100-row*2.1,z=start.z+i*3.1;instance('box',x,-1.3,z,.10,1.3,.10,0x407a56);instance('sphere',x,-.58,z,.8,.6,.8,[0xec5365,0xffd05c,0xc889dc][row%3],0,true)}
        }
        if(code==='FR'){
            const tower=new T.Group(),metal=mat(0x927762,.75),corners=[[-9,-9],[9,-9],[-9,9],[9,9]];
            for(const [x,z]of corners){rod(tower,new T.Vector3(x,0,z),new T.Vector3(x*.24,32,z*.24),.55,metal);for(let h=3;h<30;h+=5){const f=1-h/42;rod(tower,new T.Vector3(x*f,h,z*f),new T.Vector3(-x*(f-.12),h+5,z*(f-.12)),.14,metal)}}
            box(tower,14,.8,14,0,12,0,metal);box(tower,8,.7,8,0,25,0,metal);rod(tower,new T.Vector3(0,30,0),new T.Vector3(0,45,0),.38,metal);compact(tower);tower.position.set(start.x-70,-2,start.z+130);parent.add(tower);
        }
        if(code==='JP'){
            const red=mat(0xa94a50),wood=mat(0x282c3d);for(let i=0;i<4;i++){const gate=new T.Group();box(gate,.5,7,.5,-4,3,0,red);box(gate,.5,7,.5,4,3,0,red);box(gate,10,.45,.65,0,6.5,0,red);box(gate,9,.25,.5,0,5.4,0,wood);compact(gate);gate.position.set(start.x-22-i*6,-2,start.z+35+i*22);parent.add(gate)}
        }
        if(code==='IT')for(let i=0;i<12;i++){const x=start.x-42-i%4*15,z=level===7?minZ-32-Math.floor(i/4)*24:start.z+80+Math.floor(i/4)*24;instance('box',x,3,z,10,10,9,[0x9e7778,0xc29880,0xb5a18c][i%3]);instance('cone',x,9,z,14,4,13,0x9f5e54,Math.PI/4);for(const side of [-1,1])instance('box',x+side*2.6,4,z+4.55,1.4,2,.1,0x334e59)}
        if(code==='US'){
            const bird=new T.Group();const bmat=new T.MeshBasicMaterial({color:0x171d2e});box(bird,4,.08,.45,-1.6,0,0,bmat);box(bird,4,.08,.45,1.6,0,0,bmat);compact(bird);parent.add(bird);motions.push(t=>{bird.position.set(start.x+Math.cos(t*.13)*110,55+Math.sin(t*.4)*3,start.z+100+Math.sin(t*.13)*95);bird.rotation.y=-t*.13})
        }
        if(code==='FI'){
            const time={value:0},aurora=new T.Mesh(new T.PlaneGeometry(560,120,55,12),new T.ShaderMaterial({uniforms:{time},transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'uniform float time;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;p.y+=sin(p.x*.025+time*.4)*18.;p.z+=cos(p.x*.02+time*.3)*20.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',fragmentShader:'uniform float time;varying vec2 vUv;void main(){float a=sin(vUv.y*3.14159)*(.12+.15*sin(vUv.x*17.+time*.4));vec3 c=mix(vec3(.2,.65,.75),vec3(.4,.9,.55),vUv.x);gl_FragColor=vec4(c,max(0.,a));}'}));aurora.position.set((minX+maxX)/2,125,minZ-170);parent.add(aurora);motions.push(t=>time.value=t);
            const geo=new T.BufferGeometry(),snow=[];for(let i=0;i<550;i++)snow.push(minX-60+(i*83.31)%Math.max(1,maxX-minX+120),3+(i*7.3)%70,minZ-60+(i*43.17)%Math.max(1,maxZ-minZ+120));geo.setAttribute('position',new T.Float32BufferAttribute(snow,3));const flakes=new T.Points(geo,new T.PointsMaterial({color:0xd8e5f8,size:.2,transparent:true,opacity:.5}));parent.add(flakes);motions.push(t=>flakes.position.y=-(t*.8)%5);
        }
        if(code==='CH'){
            for(let i=0;i<8;i++){const height=65+i%3*28,x=minX-160-i*35,z=minZ-80+i*65;instance('cone',x,-2+height/2,z,height*.95,height,height*.9,0x58687d,i*.8);instance('cone',x,-2+height*.81,z,height*.37,height*.38,height*.35,0xd0dae4,i*.8)}
            const a=new T.Vector3(start.x-56,25,start.z+65),b=new T.Vector3(start.x-150,65,start.z+225),lineGeo=new T.BufferGeometry().setFromPoints([a,b]);parent.add(new T.Line(lineGeo,new T.LineBasicMaterial({color:0x768494})));
            const cabin=new T.Group();box(cabin,4,3,3,0,0,0,mat(0xb34753));box(cabin,3.7,1.3,3.1,0,.4,0,glass);box(cabin,.12,3,.12,0,2.5,0,dark);compact(cabin);parent.add(cabin);motions.push(t=>{const u=(Math.sin(t*.12)+1)/2;cabin.position.copy(a).lerp(b,u);cabin.position.y-=3.2});
        }

        // V19: country-specific scenic pockets kept beyond the playable road.
        // Bounded instancing reuses existing meshes, with one shader only in waterfall scenes.
        const {safe,atRoad}=context;
        const placed=[];
        function site(fraction, radius, side=1){
            const index=Math.max(2,Math.min(line.length-3,Math.floor(line.length*fraction)));
            for(const step of [0,4,-4,9,-9,16,-16]){
                const i=Math.max(2,Math.min(line.length-3,index+step));
                for(const offset of [26+radius,38+radius,55+radius,80+radius]){
                    const p=atRoad(i,side,offset);
                    if(safe(p.x,p.z,radius)&&placed.every(v=>Math.hypot(v.x-p.x,v.z-p.z)>v.radius+radius+7)){
                        placed.push({...p,radius});return p;
                    }
                }
            }
            return null;
        }
        function prop(p,kind,a,b,y,w,h,d,col,turn=0,glow=false){
            const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
            instance(kind,p.x+a*c+b*s,y,p.z-a*s+b*c,w,h,d,col,p.yaw+turn,glow);
        }
        if(code==='BE'||code==='CH'){
            const p=site(.26,24,-1);
            if(p){
                for(let i=0;i<7;i++){
                    const x=(i-3)*4,h=17+4*Math.cos(i*.9);
                    prop(p,'rock',x,3,h*.43-2,9,h,11,[0x566268,0x69716c,0x414d55][i%3],i*.31);
                    prop(p,'rock',x,8,h*.46-2,8,h*.84,9,0x39464d,i*.22);
                }
                prop(p,'cylinder',0,-3,-1.7,30,.3,18,0x284d65);
                prop(p,'cylinder',0,-3,-1.52,17,.06,9,0x5591a5);
                const flow={value:0},falls=new T.Mesh(new T.PlaneGeometry(6.7,18,1,1),new T.ShaderMaterial({
                    transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{flow},
                    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
                    fragmentShader:'varying vec2 v;uniform float flow;void main(){float edge=smoothstep(0.,.12,v.x)*(1.-smoothstep(.88,1.,v.x));float rip=pow(.5+.5*sin(v.x*85.+sin(v.y*7.+flow*2.)*2.),3.);float spray=pow(.5+.5*sin(v.y*52.+flow*7.+v.x*19.),6.);vec3 c=mix(vec3(.23,.48,.61),vec3(.89,.97,1.),.38+rip*.48+spray*.13);gl_FragColor=vec4(c,edge*(.75+.16*spray));}'
                }));
                falls.position.set(p.x,7,p.z);falls.rotation.y=p.yaw;falls.name='SCENIC_WATERFALL';parent.add(falls);
                motions.push(t=>flow.value=t);
                for(let i=0;i<9;i++){
                    const a=(i-4)*2;
                    prop(p,'sphere',a,-4,-1.1,.9,.2,1.35,0xc3e6ee,i*.7,true);
                }
            }
        }else if(code==='MC'||code==='IT'){
            const p=site(.31,29,1);
            if(p){
                prop(p,'box',0,0,-1.78,44,.22,31,0x386d86);
                prop(p,'box',0,13,-1.51,44,.55,2.4,0xb6b8ad);
                for(let i=0;i<4;i++){
                    const a=(i-1.5)*9,b=-3+(i%2)*2;
                    prop(p,'box',a,b,-1.32,3.8,.85,10,0xeee7d9);
                    prop(p,'box',a,b+1,-.28,3.1,1.3,4.1,0xc9d2d3);
                    prop(p,'box',a,b+1.25,.04,3.18,.52,1.2,0x33596d);
                    prop(p,'cylinder',a,b-2,1.8,.13,6.7,.13,0xcbd6d8);
                    prop(p,'box',a,b-2,4.9,.2,.3,.2,theme.accent,0,true);
                }
                for(let i=0;i<11;i++)prop(p,'box',(i-5)*3.9,12.5,-.4,.15,1.7,.15,0x8c949d);
            }
        }else if(code==='DE'){
            const p=site(.64,28,1);
            if(p){for(let i=0;i<3;i++){const a=(i-1)*11;
                prop(p,'box',a,0,2.9,10,9.8,12,0x555d64);
                prop(p,'box',a,0,8.1,11,1.1,13,0x8b7b6e);
                for(let j=0;j<3;j++)prop(p,'box',a+(j-1)*2.6,-6.1,5.1,1.9,3.2,.12,0xa6c6d1);
                prop(p,'cylinder',a,3,12,1,9,1,0x8f604c);
            }}
        }else if(code==='JP'){
            const p=site(.47,22,-1);
            if(p){
                for(let i=0;i<5;i++){
                    const a=(i-2)*6,b=-5+(i%2)*7;
                    prop(p,'box',a,b,.1,.48,4.2,.48,0x674944);
                    prop(p,'sphere',a,b,3.4,5.8,3.8,5.2,[0xe498b3,0xe6b1c2,0xcc8eae][i%3]);
                    prop(p,'sphere',a+1.7,b-.3,4.2,3.1,2.3,3.1,0xe9bccf);
                }
                for(let i=0;i<7;i++){const a=(i-3)*4;prop(p,'box',a,7,-.3,.25,3.5,.25,0x4c3b4e);prop(p,'box',a,7,1.48,1.2,.8,1.2,0xffbb7a,0,true);}
            }
        }else if(code==='FI'||code==='NL'||code==='US'){
            const p=site(.55,23,-1);
            if(p)for(let i=0;i<5;i++){
                const a=(i-2)*7,b=(i%2)*5;
                const col=code==='FI'?0x655e5b:code==='NL'?0xa17462:0xa26b50;
                prop(p,'box',a,b,.2,6,4.4,6,col);
                prop(p,'cone',a,b,3.5,8,2.7,8,code==='FI'?0xdce9ee:0x684e4b,Math.PI/4);
                prop(p,'box',a,b-3.04,1.15,1.6,1.45,.12,0xf5c78b,0,true);
            }
        }
        parent.userData.scenicPockets=placed.length;
        return motions;
    }
    return {add};
})();
