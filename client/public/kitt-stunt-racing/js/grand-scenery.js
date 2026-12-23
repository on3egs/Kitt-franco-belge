/* Décors procéduraux déterministes, regroupés en instances pour PC et Jetson. */
window.RacerWorld=(()=>{
    const worlds=new Map();let backdrop=null;
    const color=n=>'#'+n.toString(16).padStart(6,'0');
    function random(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
    let furnitureMaterial;
    function roadFurniture(group,width,height,length,accent){
        group.userData.roadside={width,height,length,accent};
    }
    function roadsidePart(data,turn,steep,level){
        // Spa: dull galvanized steel and ochre aggregate. Monaco: bright Armco on pale concrete.
        const finish=level===1?[0x757165,0x7d858b,0xb4bbb9,0x49515a,0xffd186]:
            level===2?[0xb6aea1,0x9daeb7,0xe6e9e7,0x5c6e7c,0xffd184]:
            [0x6a767f,0x85969d,0xcbd6d6,0x485c68,0xffce84];
        const {width,height,length,accent}=data, T=THREE;
        const p=[],colors=[],idx=[],spans={},tint=new T.Color(),deck=height*.5,edge=width*.5;
        const shades=[.96,.68,1,.57,.88,.77];
        function prism(x,y,z,w,h,d,c){
            const l=x-w*.5,r=x+w*.5,b=y-h*.5,t=y+h*.5,f=z+d*.5,k=z-d*.5;
            const face=[
                [r,b,k,r,b,f,r,t,f,r,t,k],[l,b,f,l,b,k,l,t,k,l,t,f],
                [l,t,f,l,t,k,r,t,k,r,t,f],[l,b,k,l,b,f,r,b,f,r,b,k],
                [r,b,f,l,b,f,l,t,f,r,t,f],[l,b,k,r,b,k,r,t,k,l,t,k]
            ];
            tint.setHex(c);
            face.forEach((v,j)=>{const u=p.length/3,m=shades[j];p.push(...v);for(let i=0;i<4;i++) colors.push(tint.r*m,tint.g*m,tint.b*m);idx.push(u,u+2,u+1,u,u+3,u+2);});
        }
        for(const side of [-1,1]){
            // Outer bends and steep approaches get amber reflectors and a visible shoulder stripe.
            // These are cues, not collision changes. A short gap never gets a decorative bridge.
            const hazard=steep || side===-Math.sign(turn) && Math.abs(turn)>.13;
            prism(side*(edge+.24),deck-.17,0,.75,.27,length,finish[0]);
            prism(side*(edge+.29),deck-.05,0,.15,.025,length,0x283039);
            if(hazard)prism(side*(edge-.23),deck+.023,0,.14,.012,length*.94,finish[4]);
            const railStart=idx.length;
            // Flat front of the double rib matches the existing containment face, at edge+.10.
            prism(side*(edge+.23),deck+.63,0,.26,.26,length,finish[1]);
            prism(side*(edge+.22),deck+.772,0,.24,.055,length,finish[2]);
            prism(side*(edge+.24),deck+.518,0,.27,.055,length,finish[3]);
            prism(side*(edge+.197),deck+.596,0,.049,.024,length,finish[2]);
            const n=Math.max(1,Math.min(12,Math.ceil(length/(hazard?5.5:8))));
            for(let i=0;i<n;i++){
                const z=-length*.5+(i+.5)*length/n;
                prism(side*(edge+.43),deck+.36,z,.18,.84,.19,0x46525f);
                prism(side*(edge+.081),deck+.688,z,.047,.142,.47,hazard?0x292f33:0x505c63);
                prism(side*(edge+.052),deck+.692,z,.024,.108,.39,hazard?0xffc64a:(side<0?0xf9eed2:accent));
                if(hazard)prism(side*(edge+.036),deck+.692,z,.017,.108,.063,0x5d502b);
            }
            spans[side]=[railStart,idx.length];
        }
        return {p,colors,idx,spans};
    }
    function batchRoadFurniture(level){
        const T=THREE,p=[],colors=[],idx=[],sections=[],v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
        const roads=level.children.filter(road=>road.userData.roadside);
        const adjacent=(left,right)=>left.position.distanceTo(right.position)<=(left.userData.roadside.length+right.userData.roadside.length)*.5+1;
        let hazards=0;
        for(let i=0;i<roads.length;i++){
            const road=roads[i],prev=roads[i-1],next=roads[i+1];
            a.set(0,0,1).applyQuaternion(road.quaternion);
            const steep=Math.abs(a.y)>.15;
            let turn=0;
            if(next&&adjacent(road,next)){
                b.set(0,0,1).applyQuaternion(next.quaternion);
                // Yaw delta is robust across the -pi/+pi seam; don't infer turns through vertical loops.
                if(Math.hypot(a.x,a.z)>.55&&Math.hypot(b.x,b.z)>.55)turn=Math.atan2(a.z*b.x-a.x*b.z,a.x*b.x+a.z*b.z);
            }
            if(prev&&adjacent(prev,road)){
                b.set(0,0,1).applyQuaternion(prev.quaternion);
                if(Math.hypot(a.x,a.z)>.55&&Math.hypot(b.x,b.z)>.55){
                    const d=Math.atan2(b.z*a.x-b.x*a.z,b.x*a.x+b.z*a.z);
                    if(Math.abs(d)>Math.abs(turn))turn=d;
                }
            }
            if(steep||Math.abs(turn)>.13)hazards++;
            const data=roadsidePart(road.userData.roadside,turn,steep,road.userData.crashRails?.[1]?.level);
            const start=p.length/3;
            for(let j=0;j<data.p.length;j+=3){
                v.fromArray(data.p,j).applyQuaternion(road.quaternion).add(road.position);
                p.push(v.x,v.y,v.z);
            }
            for(const rgb of data.colors)colors.push(rgb);
            const offset=idx.length;
            for(const j of data.idx)idx.push(start+j);
            if(road.userData.crashRails)for(const side of [-1,1]){
                const rail=road.userData.crashRails[side],span=data.spans[side];
                if(rail&&span)sections.push([rail,offset+span[0],offset+span[1]]);
            }
        }
        for(const road of roads)delete road.userData.roadside;
        if(!p.length)return;
        furnitureMaterial ||= new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.18});
        furnitureMaterial.userData.shared=true;
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
        g.index.setUsage(T.DynamicDrawUsage);
        for(const [rail,start,end] of sections){rail.index=g.index;rail.start=start;rail.end=end;}
        const mesh=new T.Mesh(g,furnitureMaterial);mesh.name='ROAD_SHOULDER_RAILS';
        mesh.userData.hazardSegments=hazards;
        level.add(mesh);
    }
    function railVisible(rail,visible){
        if(!rail?.index)return;
        const {index,start,end}=rail;
        if(!visible&&!rail.original){
            rail.original=index.array.slice(start,end);
            index.array.fill(rail.original[0],start,end);
        }else if(visible&&rail.original){
            index.array.set(rail.original,start);rail.original=null;
        }else return;
        // Several neighbouring rails can break or be restored before one frame is rendered.
        // Keep the entire dirty interval instead of dropping the first edits.
        const range=index.updateRange, dirtyStart=range.count<0?start:Math.min(start,range.offset);
        const dirtyEnd=range.count<0?end:Math.max(end,range.offset+range.count);
        range.offset=dirtyStart;range.count=dirtyEnd-dirtyStart;index.needsUpdate=true;
    }
    // A compact facade tile does the work of individually modelled window boxes.
    const facadeMaps=[];
    function facadeTile(kind){
        if(facadeMaps[kind]) return facadeMaps[kind];
        const c=document.createElement('canvas');c.width=256;c.height=512;
        const x=c.getContext('2d'),rng=random(792+kind*55);
        x.scale(2,2);
        const base=['#46566d','#503b44','#786c62'][kind],lit=['#ddb985','#d1ab85','#ffd5a1'][kind];
        x.fillStyle=base;x.fillRect(0,0,128,256);
        const glaze=x.createLinearGradient(0,0,128,0);
        [[0,'#0000004a'],[.27,'#f3dbb51a'],[.64,'#94bfce08'],[1,'#0000005d']].forEach(([n,c])=>glaze.addColorStop(n,c));
        x.fillStyle=glaze;x.fillRect(0,0,128,256);
        if(kind===1){
            // Warehouses: corrugated siding, clerestory and a loading bay, not skyscraper windows.
            for(let u=0;u<128;u+=8){
                x.fillStyle='#25222a55';x.fillRect(u,0,2,256);
                x.fillStyle='#b9a2a12b';x.fillRect(u+2,0,1,256);
            }
            x.fillStyle='#171d25';x.fillRect(10,36,108,32);
            for(let u=14;u<112;u+=17){x.fillStyle=rng()>.3?'#928777':'#4a626b';x.fillRect(u,41,12,22);}
            x.fillStyle='#151b25';x.fillRect(29,109,70,139);
            x.fillStyle='#54606d';x.fillRect(34,116,60,122);
            for(let y=119;y<240;y+=8){
                x.fillStyle='#303c4b';x.fillRect(34,y,60,2);
                x.fillStyle='#8794a2';x.fillRect(34,y+2,60,.75);
            }
            x.fillStyle='#b19a65';x.fillRect(28,108,72,3);x.fillRect(27,113,3,118);x.fillRect(98,113,3,118);
            x.fillStyle='#303940';x.fillRect(9,201,14,39);x.fillStyle='#5e6970';x.fillRect(11,203,10,35);
            x.fillStyle='#99aba8';x.fillRect(13,207,6,8);x.fillStyle='#c9ab73';x.fillRect(18,221,2,1.3);
            // Loading-bay bollards and concrete kick plate, baked instead of more draw calls.
            x.fillStyle='#222933';x.fillRect(0,240,128,8);
            for(const a of [23,103]){
                x.fillStyle='#bc8b45';x.fillRect(a,223,3,17);
                x.fillStyle='#2c2d35';x.fillRect(a,230,3,2);x.fillRect(a,236,3,2);
            }
        }else if(kind===2){
            // Monaco's pale plaster and dark iron balconies; all details are pixels in the shared tile.
            for(let a=1;a<128;a+=17){x.fillStyle='#bba78737';x.fillRect(a,0,3,256);}
            for(let y=12;y<242;y+=26){
                x.fillStyle='#d5bc8d88';x.fillRect(0,y-3,128,2);
                for(const a of [10,38,66,94]){
                    x.fillStyle='#cbb190';x.fillRect(a-3,y-1,21,16);
                    x.fillStyle='#292b31';x.fillRect(a,y,15,12);
                    x.fillStyle=rng()>.57?lit:'#445160';x.fillRect(a+2,y+2,11,8);
                    x.fillStyle='#4b5957';x.fillRect(a-3,y,2,12);x.fillRect(a+16,y,2,12);
                    x.fillStyle='#313038';x.fillRect(a-4,y+11,23,5);x.fillRect(a+7,y,2,10);
                    for(let r=0;r<23;r+=3){x.fillStyle='#adb0a7';x.fillRect(a-4+r,y+11,1,4);}
                    x.fillStyle='#cfb38b';x.fillRect(a-5,y+16,25,1.5);x.fillStyle='#63595060';x.fillRect(a-5,y+17.5,25,.75);
                }
            }
        }else{
            for(let y=10;y<246;y+=27){
                x.fillStyle='#131c2a';x.fillRect(0,y-3,128,3);
                x.fillStyle='#8291a044';x.fillRect(0,y-5,128,2);
                for(let a=15;a<114;a+=30){
                    x.fillStyle='#192532';x.fillRect(a-3,y+1,19,17);x.fillStyle='#9aa9ad38';x.fillRect(a-4,y+1,1,16);
                    const warm=rng()>.57;
                    x.fillStyle=warm?lit:'#426076';x.fillRect(a,y+3,12,12);
                    const pane=x.createLinearGradient(a,y+3,a+12,y+15);
                    pane.addColorStop(0,warm?'#ffffce6b':'#d6ecfc5a');pane.addColorStop(.52,'#d9f7fe16');pane.addColorStop(1,'#11182293');
                    x.fillStyle=pane;x.fillRect(a,y+3,12,12);
                    x.fillStyle='#101925b0';x.fillRect(a+5,y+3,1.6,12);x.fillRect(a,y+10,12,.8);
                    x.fillStyle='#b9ccdf96';x.fillRect(a,y+3,12,.75);
                    x.fillStyle='#9daab456';x.fillRect(a-3,y+17,19,1);
                    if(warm && rng()>.48){
                        x.fillStyle='#503e3855';x.fillRect(a+1,y+12,4,3);
                        x.fillStyle='#fffbda8a';x.fillRect(a+7,y+6,3,1.2);
                    }
                }
            }
        }
        // Fine mineral/masonry variation and weather streaks don't cost scene geometry.
        for(let i=0;i<740;i++){
            const light=rng()>.54;x.fillStyle=light?'#d3d8d022':'#151d2428';
            x.fillRect(rng()*128,rng()*256,.5+rng()*1.8,.45+rng()*.8);
        }
        for(const a of [7,21,34,65,92,118]){
            const y=rng()*236,g=x.createLinearGradient(a,y,a,y+17);
            g.addColorStop(0,'#1d202531');g.addColorStop(1,'#0000');x.fillStyle=g;x.fillRect(a,y,1.5,17);
        }
        for(let y=31;y<245;y+=27){x.fillStyle='#080d141d';x.fillRect(0,y,128,.75);x.fillStyle='#d3c4b127';x.fillRect(0,y+1,128,.65);}
        // Recessed facade joints and lintel weather lines baked in the existing tile.
        for(let a=12;a<127;a+=29){x.fillStyle='#727e7e22';x.fillRect(a,8,1,235);x.fillStyle='#17222d26';x.fillRect(a+1,8,.7,235);}
        x.fillStyle='#141b29';x.fillRect(0,245,128,11);x.fillRect(0,0,128,7);
        x.fillStyle='#acb4b73d';x.fillRect(4,0,3,256);x.fillRect(122,0,2,256);
        const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=2;
        return facadeMaps[kind]=t;
    }
    const skyProfiles={
        belgium:['#14243a','#526e85','#bba193','#20332d','#405450',.68],
        city:['#0a1a33','#3b5474','#ba8f7e','#1f2c42','#41526a',.72],
        canyon:['#2d213b','#9c5860','#e7aa7b','#33263b','#65505b',.64],
        studio:['#071322','#32455f','#596d86','#152735','#335261',.68],
        storm:['#090e1f','#293853','#697d89','#18232e','#304652',.70],
        neon:['#100a26','#432750','#9a4e71','#23152c','#432645',.70],
        coast:['#0d2940','#466e91','#edac79','#192d3d','#36556b',.66],
        industry:['#1b1825','#73535c','#bb856f','#322532','#5a3f46',.70],
        orbit:['#020613','#162447','#41537b','#101725','#22324f',.68],
        snow:['#182a44','#59748f','#c4b4ac','#293a53','#536480',.64],
        finale:['#070c20','#492e5f','#b16878','#251a36','#432b50',.72]
    };
    function paintSky(kind){
        if(!backdrop||backdrop.kind===kind)return;
        backdrop.kind=kind;
        const {canvas:c,texture}=backdrop,x=c.getContext('2d'),w=c.width,h=c.height;
        const profile=skyProfiles[kind]||skyProfiles.city,rng=random(4107),g=x.createLinearGradient(0,0,0,h);
        [[0,profile[0]],[.44,profile[1]],[profile[5]-.09,profile[2]],[.87,profile[1]],[1,profile[0]]].forEach(([n,s])=>g.addColorStop(n,s));
        x.fillStyle=g;x.fillRect(0,0,w,h);
        // Texture-space silhouettes and stars: one existing sky draw, identical on low and desktop.
        const night=['orbit','neon','city','finale','studio'].includes(kind);
        if(night)for(let i=0;i<137;i++){
            const px=rng()*w,py=rng()*h*.56,brightness=.18+rng()*.49;
            x.fillStyle='rgba(200,218,248,'+brightness.toFixed(2)+')';
            x.fillRect(px,py,i%17?1:1.75,i%17?1:1.75);
        }
        const py=h*(profile[5]-.24),px=w*(kind==='coast'?.69:.29),r=night?22:47;
        const glow=x.createRadialGradient(px,py,0,px,py,r);
        glow.addColorStop(0,night?'#dce4f7af':'#ffcda99b');glow.addColorStop(.28,night?'#bbcbe658':'#e7aa7e74');glow.addColorStop(1,'#0000');
        x.fillStyle=glow;x.fillRect(px-r,py-r,r*2,r*2);
        if(!['storm','industry'].includes(kind)){
            x.fillStyle=night?'#ebd4c581':'#ffe1a7de';x.beginPath();x.arc(px,py,night?4:7,0,Math.PI*2);x.fill();
        }
        // Long, diffused cloud streaks stay in the shared 512 x 256 sky texture.
        // Repeat across the equirectangular seam; no planes, alpha-sorting, or per-frame updates.
        if(kind!=='orbit'){
            const cloud=random(6102+kind.length*101), tint=night?'164,184,219':'232,221,210';
            for(let i=0;i<15;i++){
                const px=cloud()*w,py=h*(.28+cloud()*.23),rx=30+cloud()*68,ry=2+cloud()*4;
                const opacity=(night?.036:.07)+cloud()*(i%3===0?.12:.07);
                for(const x0 of [px-w,px,px+w]){
                    if(x0+rx<0||x0-rx>w)continue;
                    x.save();x.translate(x0,py);x.scale(1,ry/rx);
                    const veil=x.createRadialGradient(0,0,0,0,0,rx);
                    veil.addColorStop(0,'rgba('+tint+','+opacity.toFixed(3)+')');
                    veil.addColorStop(.52,'rgba('+tint+','+(opacity*.62).toFixed(3)+')');
                    veil.addColorStop(1,'rgba('+tint+',0)');
                    x.fillStyle=veil;x.fillRect(-rx,-rx,2*rx,2*rx);x.restore();
                }
            }
        }
        // V18: static aurora ribbons deepen the night sky without adding meshes or per-frame work.
        if(['city','neon','finale','studio'].includes(kind)){
            const palette=kind==='city'
                ? ['rgba(66,232,206,.16)','rgba(80,145,255,.13)','rgba(173,101,255,.10)']
                : ['rgba(69,242,211,.19)','rgba(88,156,255,.15)','rgba(213,103,255,.12)'];
            for(let band=0;band<palette.length;band++){
                x.save();x.globalCompositeOperation='screen';x.lineCap='round';
                x.shadowColor=palette[band];x.shadowBlur=14-band*2;
                for(const wrap of [-w,0,w]){
                    x.beginPath();
                    for(let px=-w;px<=w*2;px+=12){
                        const wave=Math.sin((px+wrap)*.010+band*1.7)*15+Math.sin((px+wrap)*.021-band*.9)*7;
                        const py=39+band*15+wave;
                        if(px===-w)x.moveTo(px+wrap,py);else x.lineTo(px+wrap,py);
                    }
                    x.strokeStyle=palette[band];x.lineWidth=17-band*3;x.stroke();
                    x.shadowBlur=0;x.strokeStyle=band===0?'rgba(181,255,239,.18)':'rgba(172,198,255,.12)';
                    x.lineWidth=1.5;x.stroke();
                }
                x.restore();
            }
        }
        const roofPattern=[.06,.06,.36,.15,.15,.43,.27,.17,.55,.20,.20,.04,.32,.32,.15,.08];
        for(const [layer,clr] of [[0,profile[4]],[1,profile[3]]]){
            const rows=['canyon','orbit','snow'].includes(kind)?31:19,y0=h*(profile[5]-.14+layer*.036);
            x.fillStyle=clr;x.beginPath();x.moveTo(0,h);
            for(let i=0;i<=w;i+=4){
                const a=i/w*Math.PI*2,k=1.6+layer*.8;
                const wave=Math.sin(a*3+layer)*.32+Math.cos(a*7+.9)*.26+Math.sin(a*19+k)*.10;
                const ledge=['city','neon','industry','finale'].includes(kind)&&layer?roofPattern[Math.floor(i/8)%roofPattern.length]:0;
                x.lineTo(i,y0-rows*(wave+.25+ledge));
            }
            x.lineTo(w,h);x.closePath();x.fill();
        }
        // Fine horizon haze and a dusk afterglow, baked into the existing map.
        if(kind!=='orbit'){
            const afterglow=x.createLinearGradient(0,h*.42,0,h*.70);
            afterglow.addColorStop(0,'#0000');afterglow.addColorStop(.48,night?'#9bb2d51e':'#f6c4a02e');afterglow.addColorStop(1,'#0000');
            x.fillStyle=afterglow;x.fillRect(0,h*.42,w,h*.28);
        }
        const mist=x.createLinearGradient(0,h*.44,0,h*.68);
        mist.addColorStop(0,'#0000');mist.addColorStop(.45,'#d7c6ba28');mist.addColorStop(1,'#0000');
        x.fillStyle=mist;x.fillRect(0,h*.44,w,h*.24);
        texture.needsUpdate=true;
    }
    function environment(scene){
        const T=THREE,c=document.createElement('canvas');c.width=512;c.height=256;
        const texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding;
        // Keep the dome inside main.js's 8 km camera far plane so the painted sky is rendered.
        const sky=new T.Mesh(new T.SphereGeometry(6200,20,12),new T.MeshBasicMaterial({map:texture,side:T.BackSide,fog:false,toneMapped:false}));
        sky.position.x=1900;scene.add(sky);backdrop={canvas:c,texture,kind:null};paintSky('city');
        const floor=new T.Mesh(new T.PlaneGeometry(16000,16000),new T.MeshBasicMaterial({color:0x101827}));floor.rotation.x=-Math.PI/2;floor.position.set(1900,-12,0);scene.add(floor);
        return {sky};
    }
    function addBirds(group,line,theme,seed){
        if(line.length<3||theme.kind==='orbit'||theme.kind==='storm')return null;
        const T=THREE,rng=random(seed),obj=new T.Object3D(),bird=new T.Quaternion(),hinge=new T.Quaternion();
        const qx=new T.Vector3(0,0,1),qy=new T.Vector3(0,1,0),point=new T.Vector3();
        // One instanced draw call, both wing halves; opaque, no dynamic shadows.
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute([
            0,0,.24,.35,.035,.15,.65,0,-.045,
            0,0,.24,.65,0,-.045,.39,-.02,-.16,
            0,0,.24,.39,-.02,-.16,0,0,-.25
        ],3));
        const count=3,flock=[];
        for(let band=0;band<count;band++){
            const p=line[Math.floor((line.length-1)*(.08+band*.34))],size=4+band%2;
            for(let j=0;j<size;j++)flock.push({
                x:p.x,y:p.y+12+band*2+rng()*2,z:p.z,r:24+j*2.7,
                phase:rng()*.065+j*.095+band*1.3,speed:.15+band*.012,
                scale:1.35+rng()*.35,beat:rng()*Math.PI,drift:(j-1.6)*2
            });
        }
        const wings=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:theme.kind==='snow'?0x394550:0x30313e,side:T.DoubleSide}),flock.length*2);
        wings.name='WORLD_BIRDS';wings.frustumCulled=false;wings.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(wings);
        const update=(t)=>{
            for(let i=0;i<flock.length;i++){
                const v=flock[i],a=t*v.speed+v.phase,pace=Math.sin(a*2);
                point.set(v.x+Math.sin(a)*v.r,v.y+Math.cos(a*2)*2.1,v.z+Math.cos(a)*v.r+v.drift);
                bird.setFromAxisAngle(qy,Math.atan2(Math.cos(a),-Math.sin(a)));
                obj.position.copy(point);
                for(const side of [-1,1]){
                    const flap=Math.sin(t*7.8+v.beat)*.42+.2+pace*.035;
                    hinge.setFromAxisAngle(qx,side===1?flap:Math.PI-flap);
                    obj.quaternion.copy(bird).multiply(hinge);obj.scale.setScalar(v.scale);obj.updateMatrix();
                    wings.setMatrixAt(i*2+(side+1)/2,obj.matrix);
                }
            }
            wings.instanceMatrix.needsUpdate=true;
        };
        update(0);return update;
    }
    const billboardCopy={
        cedric:['CÉDRIC MOMO RIDER','LOCATION DE VOITURES DE FILM','ÉCURIE CINÉMA'],
        kr95:['KR95','TRANS AM / CONCEPT','RÉPLIQUES & CASCADES'],
        'pascal-ki':['PASCAL K-INDUSTRIES','VENEZ CHOISIR VOS PIÈCES','RÉPLIQUES K2000'],
        dadoo:['DADOO','DESIGN DU COCKPIT','ÉCURIE KARR'],
        manix:['MANIX','KYRONEXT ATELIER 82','ÉCURIE KITT']
    };
    const boardColors=['#ed715d','#ffbf62','#67cbeb','#bb9cf5','#8ed8ac','#dce9ff'];
    let paddockAtlas;
    function pilotBoards(T,profiles){
        if(paddockAtlas?.profiles===profiles)return paddockAtlas;
        const canvas=document.createElement('canvas'), cols=4, cw=512, ch=192, rows=Math.ceil(profiles.length/cols);
        canvas.width=cw*cols;canvas.height=2**Math.ceil(Math.log2(ch*rows));
        const g=canvas.getContext('2d'),slots=profiles.map((p,i)=>{
            const x=(i%cols)*cw,y=Math.floor(i/cols)*ch,t=boardColors[i%boardColors.length],v=billboardCopy[p.id]||[p.name.toUpperCase(),p.car.toUpperCase(),'PILOTE DU GRAND TOUR'];
            g.save();g.translate(x,y);
            g.fillStyle='#0a111d';g.fillRect(0,0,cw,ch);
            g.strokeStyle=t;g.lineWidth=4;g.strokeRect(12,12,cw-24,ch-24);
            g.fillStyle=t;g.fillRect(16,16,cw-32,29);g.fillRect(16,ch-30,cw-32,14);
            g.fillStyle='#101522';g.font='800 16px system-ui';g.textAlign='left';g.fillText('KYRONEXT // '+v[2],28,36,cw-103);
            g.textAlign='right';g.fillText(String(i+1).padStart(2,'0'),cw-27,36);
            g.textAlign='center';g.fillStyle='#fff4e8';g.font='900 48px system-ui';g.fillText(v[0],cw/2,104,cw-48);
            g.fillStyle=t;g.font='800 25px system-ui';g.fillText(v[1],cw/2,142,cw-45);
            g.restore();
            return {id:p.id,u0:(x+8)/canvas.width,u1:(x+cw-8)/canvas.width,v0:1-(y+ch-8)/canvas.height,v1:1-(y+8)/canvas.height};
        });
        const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;texture.userData={shared:true};
        paddockAtlas={profiles,slots,texture};
        return paddockAtlas;
    }
    function addPilotBoards(T,group,line,atRoad,safe,instance,level,profiles){
        if(!profiles?.length||line.length<18)return [];
        const {slots,texture}=pilotBoards(T,profiles);
        const vertices=[],uv=[],ids=[],points=[],count=Math.min(6,Math.floor(line.length/12)),total=line.length;
        const taken=new Set();
        for(let i=0;i<count;i++){
            const mid=Math.round(total*(.075+.84*i/Math.max(1,count-1))), side=(i+level)%2?1:-1;
            let chosen=null;
            for(const step of [0,2,-2,4,-4,7,-7,11,-11]){
                const j=Math.min(total-4,Math.max(3,mid+step));
                if(taken.has(j))continue;
                const a=line[j-3],b=line[j+3];
                if(Math.abs(b.y-a.y)>.23*Math.hypot(a.x-b.x,a.z-b.z))continue;
                for(const offset of [26,35,43]){
                    const p=atRoad(j,side,offset);
                    if(safe(p.x,p.z,9)&&points.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>28)){chosen=p;taken.add(j);break;}
                }
                if(chosen)break;
            }
            if(!chosen)continue;
            points.push(chosen);
            const first=['cedric','kr95','pascal-ki'], key=i===0?first[(level-1)%first.length]:null;
            const tile=slots.find(s=>s.id===key)||slots[((level-1)*5+i-1)%slots.length];
            const yaw=chosen.yaw+Math.PI+side*.20, ux=Math.cos(yaw),uz=-Math.sin(yaw);
            const {x,y,z}=chosen,w=16,h=5.1,cy=y+5.1;
            for(const [sx,sy,tu,tv] of [[-1,-1,tile.u0,tile.v0],[1,-1,tile.u1,tile.v0],[1,1,tile.u1,tile.v1],[-1,-1,tile.u0,tile.v0],[1,1,tile.u1,tile.v1],[-1,1,tile.u0,tile.v1]]){
                vertices.push(x+sx*w*.5*ux,cy+sy*h*.5,z+sx*w*.5*uz);
                uv.push(tu,tv);
            }
            for(const sidePost of [-1,1])instance('box',x+sidePost*5.2*ux,y-.1,z+sidePost*5.2*uz,.48,6.0,.48,0x596777,yaw);
            ids.push(tile.id);
        }
        if(!ids.length)return ids;
        const geom=new T.BufferGeometry();
        geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        geom.computeBoundingSphere();
        const boards=new T.Mesh(geom,new T.MeshBasicMaterial({map:texture,side:T.FrontSide}));
        boards.name='PILOT_PADDOCK_BOARDS';
        boards.userData.pilots=ids.slice();
        group.add(boards);
        return ids;
    }
    function decorate(level,parent,line,env,pilots){
        const T=THREE,theme=level===4?{...RacerTracks.themes[Number(localStorage.getItem('kx-builder-world'))||5],name:'MON CIRCUIT'}:RacerTracks.themes[level],rng=random(level*821+601),group=new T.Group();group.name='WORLD_'+theme.kind;parent.add(group);
        const xs=line.map(p=>p.x),zs=line.map(p=>p.z),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
        const batches=new Map(),dummy=new T.Object3D();
        const unitBox=new T.BoxGeometry(1,1,1);
        const geometries={box:unitBox,facade0:unitBox,facade1:unitBox,facade2:unitBox,cylinder:new T.CylinderGeometry(.5,.5,1,8),cone:new T.ConeGeometry(.5,1,7),rock:new T.DodecahedronGeometry(.5,0),sphere:new T.SphereGeometry(.5,10,6)};
        function instance(kind,x,y,z,w,h,d,tint,yaw=0,glow=false){const key=kind+(glow?'_glow':'');if(!batches.has(key))batches.set(key,[]);batches.get(key).push({x,y,z,w,h,d,tint,yaw})}
        // Index the existing clearance samples once instead of rescanning the entire track per prop.
        const cell=32,grid=new Map();
        for(const p of line){
            const key=Math.floor(p.x/cell)+','+Math.floor(p.z/cell);
            let bin=grid.get(key);if(!bin){bin=[];grid.set(key,bin)}bin.push(p);
        }
        function safe(x,z,r=0){
            const reach=13+r,rr=reach*reach;
            for(let a=Math.floor((x-reach)/cell),ax=Math.floor((x+reach)/cell);a<=ax;a++){
                for(let b=Math.floor((z-reach)/cell),bx=Math.floor((z+reach)/cell);b<=bx;b++){
                    const bin=grid.get(a+','+b);if(!bin)continue;
                    for(const p of bin)if((p.x-x)**2+(p.z-z)**2<rr)return false;
                }
            }
            return true;
        }
        const detailRng=random(level*757+310);
        function atRoad(index,side,offset){const p=line[index],a=line[Math.max(0,index-1)],b=line[Math.min(line.length-1,index+1)];const yaw=Math.atan2(b.x-a.x,b.z-a.z);return{x:p.x+Math.cos(yaw)*side*offset,y:p.y,z:p.z-Math.sin(yaw)*side*offset,yaw}}
        function sign(text,sub,x,y,z,yaw,w=12,h=3){const c=document.createElement('canvas');c.width=768;c.height=192;const q=c.getContext('2d');q.fillStyle='#0a0e1b';q.fillRect(0,0,768,192);q.strokeStyle=color(theme.accent);q.lineWidth=8;q.strokeRect(4,4,760,184);q.textAlign='center';q.fillStyle='#fff2d8';q.font='bold 54px sans-serif';q.fillText(text,384,85,720);q.fillStyle=color(theme.accent);q.font='22px monospace';q.fillText(sub,384,139,720);const texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding;const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}));mesh.position.set(x,y,z);mesh.rotation.y=yaw;group.add(mesh);return mesh}
        const ground=document.createElement('canvas');ground.width=ground.height=256;const gx=ground.getContext('2d');
        const palette={belgium:'#34463b',city:'#373e4c',canyon:'#49303a',studio:'#11282d',storm:'#162638',neon:'#241e34',coast:'#123b49',industry:'#30262c',orbit:'#24283e',snow:'#a9b9c9',finale:'#212638'};
        gx.fillStyle=palette[theme.kind]||'#263447';gx.fillRect(0,0,256,256);
        const earth=random(level*621+51),built=['city','industry','neon','studio','finale'].includes(theme.kind);
        if(built){
            // Pavement blocks and service lanes beneath the elevated deck.
            for(let y=0;y<256;y+=64)for(let x=0;x<256;x+=64){
                gx.fillStyle=earth()>.5?(theme.kind==='city'?'#d7c69b33':'#7382922c'):'#080f2245';gx.fillRect(x+5,y+5,53,53);
                gx.strokeStyle=theme.kind==='city'?'#b8c2c366':'#a1b4ac22';gx.strokeRect(x+5,y+5,53,53);
                if(theme.kind==='city'){
                    gx.strokeStyle='#10162343';gx.strokeRect(x+10.5,y+10.5,42,42);
                    gx.fillStyle='#cfbca752';gx.fillRect(x+6,y+58,51,2);
                }
                gx.fillStyle='#343e4c30';gx.fillRect(x+9,y+8,46,3);
                gx.fillStyle='#c2a37d26';gx.fillRect(x+5,y+59,52,2);gx.fillRect(x+59,y+4,2,53);
            }
        }else{
            for(let i=0;i<42;i++){
                const x=earth()*256,y=earth()*256,r=8+earth()*36;
                const g=gx.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,theme.kind==='snow'?'#f3fcff70':theme.kind==='belgium'?(i%3===0?'#ab8c5357':'#86a76139'):'#b8b68c26');g.addColorStop(1,'#ffffff00');
                gx.fillStyle=g;gx.fillRect(x-r,y-r,r*2,r*2);
            }
        }
        for(let i=0;i<850;i++){
            gx.fillStyle=earth()>.52?'#d1d6df15':'#08152327';gx.fillRect(earth()*256,earth()*256,1+earth()*2,1);
        }
        if(theme.kind==='coast'||theme.kind==='snow'){
            gx.strokeStyle=theme.kind==='coast'?'#75acba2c':'#d9edfa50';gx.lineWidth=1;
            for(let row=8;row<256;row+=16){
                gx.beginPath();
                for(let col=0;col<=256;col+=8){
                    const y=row+Math.sin(col/256*Math.PI*4+row*.16)*3;
                    if(col===0)gx.moveTo(col,y);else gx.lineTo(col,y);
                }
                gx.stroke();
            }
        }
        const tex=new T.CanvasTexture(ground);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set((maxX-minX+400)/36,(maxZ-minZ+400)/36);tex.encoding=T.sRGBEncoding;
        const surface=new T.Mesh(new T.PlaneGeometry(maxX-minX+400,maxZ-minZ+400),new T.MeshBasicMaterial({map:tex}));surface.rotation.x=-Math.PI/2;surface.position.set((minX+maxX)/2,-2.025,(minZ+maxZ)/2);group.add(surface);

        // A pier is decoration, but must not occupy the lower deck on an overpass.
        function clearBelow(x,z,top){
            for(let j=1;j<line.length;j++){
                const a=line[j-1],b=line[j],dx=b.x-a.x,dz=b.z-a.z;
                const f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
                const y=a.y+(b.y-a.y)*f;
                if(y<=top-1.6&&Math.hypot(x-a.x-dx*f,z-a.z-dz*f)<8.6)return false;
            }
            return true;
        }

        // Lampadaires, balises et arbres/roches suivent toute la piste.
        let traveled=0,last=-100,lastSupport=-100,lamps=0;
        for(let i=1;i<line.length-1;i++){
            traveled+=Math.hypot(line[i].x-line[i-1].x,line[i].z-line[i-1].z);
            // Visible concrete piers below raised road, without adding colliders.
            if(traveled-lastSupport>=46 && line[i].y>=1.8){
                lastSupport=traveled;const p=atRoad(i,1,0),h=p.y+1.5;
                let supported=false;
                for(const side of [-1,1]){
                    const a=atRoad(i,side,2.1);
                    if(!clearBelow(a.x,a.z,p.y))continue;
                    supported=true;
                    instance('box',a.x,-2+h*.5,a.z,1.08,h,1.15,0x536273,p.yaw);
                    instance('box',a.x,-1.85,a.z,2.45,.32,2.45,0x445161,p.yaw);
                }
                if(supported&&clearBelow(p.x,p.z,p.y))instance('box',p.x,p.y-.58,p.z,6.8,.58,1.4,0x65717a,p.yaw);
            }
            if(traveled-last<32||line[i].y>5)continue;last=traveled;
            for(const side of [-1,1]){const p=atRoad(i,side,8.2);if(!safe(p.x,p.z,-6))continue;
                instance('cylinder',p.x,p.y+3,p.z,.13,6,.13,0x303f54);
                instance('box',p.x,p.y+6,p.z,1.6,.15,.7,theme.accent,p.yaw,true);
                instance('box',p.x,p.y+.6,p.z,.18,.8,.18,theme.secondary,0,true);lamps++;
            }
            const a=line[i-1],b=line[i],d=line[i+1],turn=(b.x-a.x)*(d.z-b.z)-(b.z-a.z)*(d.x-b.x);
            if(Math.abs(turn)>2&&i%3===0){const p=atRoad(i,turn>0?1:-1,10);sign(turn>0?'‹ ‹ ‹':'› › ›','',p.x,p.y+1.7,p.z,p.yaw+Math.PI,4.8,1.2)}
        }
        // Peuplement extérieur à la route : aucune forme dans les trajectoires.
        const count=level===4?90:340;
        for(let i=0;i<count;i++){
            const x=minX-130+rng()*(maxX-minX+260),z=minZ-130+rng()*(maxZ-minZ+260),h=5+rng()*14;
            if(!safe(x,z,8))continue;
            if(['canyon','orbit'].includes(theme.kind)){
                const rock=theme.kind==='canyon'?0x83514f:0x424b69;instance('rock',x,-2+h*.24,z,h,h*.5,h*.8,rock,rng()*6.28);
                if(i%4===0)instance('rock',x,-2+h*.66,z,h*.63,h*.5,h*.52,theme.kind==='canyon'?0xc77d66:0x69718a,rng()*6.28);
            }else if(['city','neon','industry','finale'].includes(theme.kind)&&i%3!==0){
                const warehouse=theme.kind==='industry'||i%8===0;
                const width=warehouse?15+rng()*13:8+rng()*13;
                const height=warehouse?5+rng()*10:theme.kind==='city'?10+rng()*(i%5===0?45:24):14+rng()*48;
                const depth=width*(warehouse?1.18:.82),yaw=i%6===0?Math.PI/2:0;
                if(!safe(x,z,Math.max(depth,width)*.76))continue;
                const warmFacade=theme.kind==='city'?i%3!==0:i%4===0;
                const variant=warehouse?1:(warmFacade?2:0);
                instance('box',x,-1.5,z,width+1,1,depth+1,0x253241,yaw);
                instance('facade'+variant,x,-2+height*.5,z,width,height,depth,0xffffff,yaw);
                instance('box',x,height-1.8,z,width+.5,.4,depth+.5,warehouse?0x554954:0x687a8b,yaw);
                // Project the details along the building's actual rotation.
                const cos=Math.cos(yaw),sin=Math.sin(yaw);
                const detail=(shape,u,y,v,w,h,d,c,glow=false)=>instance(shape,x+u*cos+v*sin,y,z-u*sin+v*cos,w,h,d,c,yaw,glow);
                if(warehouse){
                    detail('box',0,height-1.55,0,width*1.02,.16,depth*.81,0x696b74);
                    detail('box',0,2.05,depth*.57,width*.75,.25,depth*.20,0x40495a);
                    detail('box',0,-1.47,depth*.54,width*.87,.46,depth*.15,0x77787a);
                    for(const side of [-1,1])detail('box',width*.33*side,-.16,depth*.63,.16,4.05,.17,0x59606b);
                    if(i%3===0)detail('box',0,height-1.26,-depth*.19,width*.54,.5,depth*.13,0x435969);
                }else{
                    // Podiums, belt courses and small rooftop equipment break the plain tower silhouette.
                    detail('box',0,.1,0,width*1.058,4.2,depth*1.064,0x303d50);
                    detail('facade'+variant,0,.25,0,width*1.061,3.8,depth*1.067,0xffffff);
                    detail('box',0,2.35,0,width*1.085,.25,depth*1.10,0x687985);
                    if(height>27)detail('box',0,-1.9+height*.69,0,width*1.025,.18,depth*1.035,0x778893);
                    if(i%5===0){
                        detail('box',width*.12,height-.35,-depth*.11,width*.36,2.5,depth*.42,0x3e4c62);
                        detail('cylinder',width*.12,height+1.8,-depth*.11,.12,3,.12,0x9ca5b9);
                        detail('box',width*.12,height+3.35,-depth*.11,.29,.15,.29,theme.secondary,true);
                    }else if(i%3===0){
                        for(const side of [-1,1])detail('box',width*.16*side,height-1.24,depth*.25,width*.23,1.1,depth*.24,0x6a7480);
                    }
                }
            }else{
                const size=.63+detailRng()*.57,a=detailRng()*Math.PI*2,dx=Math.sin(a),dz=Math.cos(a);
                const tree=(shape,u,y,v,w,h,d,c,yaw=a)=>instance(shape,x+(u*dx+v*dz)*size,-2+y*size,z+(u*dz-v*dx)*size,w*size,h*size,d*size,c,yaw);
                tree('cylinder',0,2.25,0,.56,4.5,.52,0x584b41);
                if(['NL','JP','BE','IT'].includes(theme.country)){
                    const colors=theme.country==='JP'?[0x875e83,0xc887ad,0xe3abc5]:theme.country==='IT'?[0x2d5947,0x4f7758,0x7b8b59]:[0x31534a,0x54775c,0x78966c];
                    tree('sphere',-.38,6.15,.18,5.5,5.3,4.9,colors[0]);
                    tree('sphere',1.45,6.62,-.54,4.55,4.28,4.5,colors[1]);
                    tree('sphere',-.89,8.05,-.16,4.7,4.32,4.3,colors[1]);
                    tree('sphere',.31,7.8,1.32,3.4,3.35,3.4,colors[2]);
                }else{
                    const colors=theme.kind==='snow'?[0x4e6766,0x8caaab,0xcadbe0]:theme.kind==='coast'?[0x34564d,0x568171,0x668d79]:[0x28483f,0x3b6753,0x56816b];
                    tree('cone',-.2,4.8,.2,5.7,5.6,5.3,colors[0]);
                    tree('cone',.26,6.45,-.08,4.45,5.4,4.15,colors[1],a+.33);
                    tree('cone',.12,8.4,.16,3.2,4.45,3.1,colors[2],a+.77);
                }
            }
        }
        const pilotSigns=addPilotBoards(T,group,line,atRoad,safe,instance,level,pilots);
        // Stands et tribunes, avec public et drapeaux franco-belges.
        const start=line[0];
        for(const side of [-1,1]){
            const x=start.x+side*38,z=start.z+48;
            for(let tier=0;tier<5;tier++){
                instance('box',x+side*tier*1.5,-.9+tier*.7,z,9,1,42,0x253443);
                for(let row=0;row<22;row++){
                    instance('sphere',x+side*tier*1.5,-.05+tier*.7,z-19+row*1.8,.56,.7,.56,[theme.accent,theme.secondary,0xd8dfee,0xb75f68][row%4]);
                }
            }

        }
        // Paddock control building gives the start line a tangible landmark.
        const pit=atRoad(Math.min(7,line.length-2),1,30);
        if(safe(pit.x,pit.z,10)){
            instance('box',pit.x,-1.5,pit.z,16,1,12,0x354151,pit.yaw);
            instance('facade1',pit.x,1.35,pit.z,15,6.7,11,0xffffff,pit.yaw);
            instance('box',pit.x,4.85,pit.z,16,.5,12,0x78838b,pit.yaw);
            instance('box',pit.x,6.3,pit.z,6,2.4,5,0x32465a,pit.yaw);
            instance('box',pit.x,7.57,pit.z,6.6,.15,5.6,theme.accent,pit.yaw,true);
        }
        sign(theme.name,'KYRONEXT GRAND TOUR · BY MANIX',start.x-32,8,start.z+12,0,18,4.5);
        // Monument emblématique par environnement.
        const mark=atRoad(Math.min(8,line.length-2),-1,58);
        if(level===1&&window.LegacyModels?.atomium){
            // The previous fixed 58 m offset from the outward leg put the Atomium
            // directly on the returning Spa leg. Reserve its complete footprint
            // and the chase-camera corridor against every continuous route segment.
            const atom=LegacyModels.atomium(env);atom.name='LANDMARK_ATOMIUM';atom.scale.setScalar(4.6);
            const footprint=new T.Box3().setFromObject(atom);
            const radius=Math.hypot(Math.max(Math.abs(footprint.min.x),Math.abs(footprint.max.x)),
                Math.max(Math.abs(footprint.min.z),Math.abs(footprint.max.z)));
            const required=radius+16;
            function clearance(x,z){
                let distance2=Infinity;
                for(let i=1;i<line.length;i++){
                    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
                    const u=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
                    distance2=Math.min(distance2,(x-a.x-u*dx)**2+(z-a.z-u*dz)**2);
                }
                return Math.sqrt(distance2);
            }
            const anchor=Math.min(8,line.length-2),positions=[];
            for(const side of [-1,1])for(const offset of [58,72,86,100,116,132,152,180,220]){
                const p=atRoad(anchor,side,offset);
                if(clearance(p.x,p.z)>=required)positions.push(p);
            }
            positions.sort((a,b)=>Math.hypot(a.x-mark.x,a.z-mark.z)-Math.hypot(b.x-mark.x,b.z-mark.z));
            const position=positions[0]||{x:maxX+required+2,z:mark.z};
            atom.position.set(position.x,-2,position.z);
            atom.userData.routeClearance=clearance(position.x,position.z);atom.userData.footprintRadius=radius;
            group.add(atom);
        }
        else if(theme.kind==='coast'){
            const near=level===7?14:75,far=level===7?38:160;
            for(const side of [-1,1]){const x=start.x+side*14;instance('box',x,13,start.z+near,2,30,2,0x667482);instance('box',x,13,start.z+far,2,30,2,0x667482);instance('box',x,26,start.z+(near+far)/2,1,.6,far-near+4,theme.accent,0,true);for(let z=near+5;z<far;z+=8)instance('cylinder',x,14,start.z+z,.08,22,.08,0xadcdd2)}
            instance('box',start.x,27,start.z+near,30,1,2,0x47566e);instance('box',start.x,27,start.z+far,30,1,2,0x47566e);
        }else if(theme.kind==='industry'){
            for(let i=0;i<5;i++){const x=mark.x+i*8;instance('cylinder',x,10,mark.z,4,24,4,0x566079);instance('cylinder',x,23,mark.z,4.2,.5,4.2,theme.accent,0,true);instance('box',x,8,mark.z+10,6,20,8,0x343647)}
        }else if(theme.kind==='orbit'){
            for(let i=0;i<4;i++){instance('sphere',mark.x+i*18,2,mark.z,13,10,13,0x818ba7);instance('cylinder',mark.x+i*18,8,mark.z,.2,10,.2,theme.secondary,0,true)}
            sign('ORBITAL / 09','DEEP SPACE TRANSMISSION',mark.x+20,14,mark.z,0,26,5);
        }else if(theme.kind==='canyon'){
            // Keep the decorative rock row beyond the driving corridor, including returns.
            for(let i=0;i<5;i++){
                const x=mark.x+i*14-(level===3?24:0);
                if(safe(x,mark.z,16))instance('rock',x,13+i%2*5,mark.z,24,35+i%2*10,19,0x985d5b,i*.1);
            }
        }else if(theme.kind==='finale'){
            sign('BY MANIX','LE SIGNAL CONTINUE',mark.x,18,mark.z,0,34,8);
            for(const side of [-1,1]){instance('box',mark.x+side*21,12,mark.z,4,30,4,0x27354e);instance('box',mark.x+side*21,26,mark.z,4.3,1,4.3,theme.accent,0,true)}
        }
        const motion=WorldMotion.add(level,group,{theme,line,instance,safe,atRoad,bounds:{minX,maxX,minZ,maxZ}});
        const birds=addBirds(group,line,theme,level*307+1942);if(birds)motion.push(birds);
        let instances=0;
        for(const [key,items] of batches){
            const kind=key.replace('_glow',''),glow=key.endsWith('_glow');
            const facade=kind.startsWith('facade')?facadeTile(Number(kind.at(-1))):null;
            const mat=glow?new T.MeshBasicMaterial({color:0xffffff}):new T.MeshStandardMaterial({color:0xffffff,roughness:.85,metalness:.07,map:facade});
            if(facade)mat.userData.sharedMap=true;
            const clusters=new Map();
            for(const v of items){
                // Foliage is the dense geometry. Batch per region so r128 can
                // skip out-of-frame instances without changing any visible mesh.
                const id=kind==='sphere'?Math.floor(v.x/135)+','+Math.floor(v.z/135):'all';
                if(!clusters.has(id))clusters.set(id,[]);
                clusters.get(id).push(v);
            }
            const tint=new T.Color(),origin=new T.Vector3(),extent=new T.Vector3();
            for(const cluster of clusters.values()){
                const local=kind==='sphere',geom=local?geometries[kind].clone():geometries[kind];
                const mesh=new T.InstancedMesh(geom,mat,cluster.length),bounds=local?new T.Box3():null;
                cluster.forEach((v,i)=>{
                    dummy.position.set(v.x,v.y,v.z);dummy.rotation.set(0,v.yaw,0);dummy.scale.set(v.w,v.h,v.d);
                    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,tint.setHex(v.tint));
                    if(bounds){
                        const radius=.5*Math.max(v.w,v.d);
                        origin.set(v.x,v.y,v.z);extent.set(radius,v.h*.5,radius);
                        bounds.expandByPoint(origin.sub(extent));bounds.expandByPoint(origin.add(extent).add(extent));
                    }
                });
                if(bounds)geom.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
                mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=local;
                mesh.castShadow=!glow;mesh.receiveShadow=!glow;group.add(mesh);instances+=cluster.length;
            }
        }
        group.userData.stats={instances,lamps,theme:theme.name,pilotSigns,signs:group.children.filter(o=>o.geometry?.type==='PlaneGeometry').length};worlds.set(level,{group,theme,motion});
        return group.userData.stats;
    }
    function select(level,scene){
        const theme=worlds.get(level)?.theme||RacerTracks.themes[level];if(scene.fog)scene.fog.color.setHex(theme.fog);
        const outdoor=['BE','NL','IT','CH','FI'].includes(theme.country);
        for(const light of scene.children){if(light.isAmbientLight)light.intensity=outdoor?.48:theme.kind==='city'?.42:.36;
            if(light.isHemisphereLight)light.intensity=outdoor?.7:theme.kind==='city'?.61:.5;
            if(light.isDirectionalLight){light.intensity=outdoor?1.05:theme.kind==='city'?.89:.78;light.color.setHex(theme.country==='NL'||theme.country==='IT'||theme.kind==='city'?0xffe6ca:0xdce9ff)}}
        paintSky(theme.kind);
        return theme;
    }
    function update(t,level){for(const animate of worlds.get(level)?.motion||[])animate(t)}
    return {environment,decorate,select,worlds,update,roadFurniture,batchRoadFurniture,railVisible};
})();
