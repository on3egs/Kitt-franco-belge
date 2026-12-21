/* Tire contact ribbons: one finite ring batch, no per-frame mesh/texture creation. */
(function(root){
    'use strict';
    function create(T,scene,lowPower=false){
        const capacity=lowPower?112:240, lifetime=24, vertices=capacity*6;
        const positions=new Float32Array(vertices*3), uv=new Float32Array(vertices*2), timing=new Float32Array(vertices*2);
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
        geometry.setAttribute('uv',new T.BufferAttribute(uv,2).setUsage(T.DynamicDrawUsage));
        geometry.setAttribute('markTimePower',new T.BufferAttribute(timing,2).setUsage(T.DynamicDrawUsage));
        geometry.setDrawRange(0,0);
        const material=new T.ShaderMaterial({
            transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
            defines:lowPower?{KX_SIMPLE_MARK:1}:{},
            fog:true,uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{time:{value:0},lifetime:{value:lifetime}}]),
            vertexShader:`
                #include <fog_pars_vertex>
                attribute vec2 markTimePower;
                varying vec2 markCoord;
                varying vec2 timePower;
                void main() {
                    markCoord=uv; timePower=markTimePower;
                    vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
                    gl_Position=projectionMatrix*mvPosition;
                    #include <fog_vertex>
                }`,
            fragmentShader:`
                #include <fog_pars_fragment>
                uniform float time;
                uniform float lifetime;
                varying vec2 markCoord;
                varying vec2 timePower;
                void main() {
                    float age=time-timePower.x;
                    if(age>=lifetime)discard;
                    float across=abs(markCoord.x*2.0-1.0);
                    float edge=1.0-smoothstep(.66,1.0,across);
                    // A loaded shoulder and a soft centre channel read as rubber,
                    // rather than parallel lines painted across every skid.
                    float shoulder=smoothstep(.2,.65,across);
                    float groove=(1.0-smoothstep(.04,.12,abs(across-.34)))*.21;
                    float tread=1.0;
                    #ifndef KX_SIMPLE_MARK
                        float chevron=abs(fract(markCoord.y*4.4-across*.47)-.5);
                        tread=1.0-.16*(1.0-smoothstep(.055,.15,chevron));
                    #endif
                    float fade=1.0-smoothstep(lifetime*.40,lifetime,age);
                    float contact=edge*(.82+shoulder*.18-groove)*tread;
                    gl_FragColor=vec4(.021,.017,.015,contact*fade*timePower.y);
                    #include <fog_fragment>
                }`
        });
        const mesh=new T.Mesh(geometry,material);
        mesh.name='KX_TIRE_CONTACT_TRACES';mesh.visible=false;mesh.frustumCulled=false;
        scene.add(mesh);
        let cursor=0,count=0,lastMark=-Infinity;
        const wheels=Array.from({length:4},()=>({valid:false,x:0,y:0,z:0,lx:0,ly:0,lz:0,distance:0,power:0,side:false,nx:0,ny:1,nz:0}));
        const zlift=.012;
        // Keep the same single ring buffer and upload only modified vertices.
        // On older Three versions updateRange is reset after each render;
        // union pending spans if more than one physics tick precedes it.
        function upload(attr,first,last,stride){
            const range=attr.updateRange;
            if(range){
                const start=first*stride,end=(last+1)*stride;
                const low=range.count>=0?Math.min(range.offset,start):start;
                const high=range.count>=0?Math.max(range.offset+range.count,end):end;
                range.offset=low;range.count=high-low;
            }
            attr.needsUpdate=true;
        }
        function writeVertex(index,x,y,z,u,v,t,power){
            positions[index*3]=x;positions[index*3+1]=y;positions[index*3+2]=z;
            uv[index*2]=u;uv[index*2+1]=v;timing[index*2]=t;timing[index*2+1]=power;
        }
        function cut(){for(const w of wheels){w.valid=w.side=false;w.distance=0}}
        function clear(){cursor=count=0;lastMark=-Infinity;mesh.visible=false;geometry.setDrawRange(0,0);cut()}
        function tick(time){material.uniforms.time.value=time;mesh.visible=count>0&&time-lastMark<lifetime}
        function anchor(w,x,y,z,n,power){
            w.valid=true;w.side=false;w.x=x;w.y=y;w.z=z;w.distance=0;w.power=power;
            w.nx=n.x;w.ny=n.y;w.nz=n.z;
        }
        function sample(time,infos,speed,lateral,braking){
            if(!Number.isFinite(time)||!Number.isFinite(speed)||!Number.isFinite(lateral)||speed<3.8){cut();return 0}
            let changed=0,first=vertices,last=0;
            for(let i=0;i<4;i++){
                const w=wheels[i],info=infos?.[i],ray=info?.raycastResult,n=ray?.hitNormalWorld,hit=ray?.hitPointWorld;
                const slip=Number.isFinite(info?.skidInfo)?Math.max(0,Math.min(1,1-info.skidInfo)):0;
                const scrub=Math.min(1,Math.max(0,(Math.abs(lateral)-.95)/5.5));
                const lock=braking&&i>=2&&speed>7?Math.max(.14,slip):0;
                const power=Math.min(.59,scrub*.29+slip*.36+lock*.43);
                if(power<(w.valid?.077:.105)||!ray?.hasHit||!hit||!n||n.y<.56||ray.body?.mass!==0||ray.body?.kxCrashRail){w.valid=w.side=false;continue}
                const x=hit.x+n.x*zlift,y=hit.y+n.y*zlift,z=hit.z+n.z*zlift;
                if(!Number.isFinite(x+y+z)){w.valid=w.side=false;continue}
                if(!w.valid){anchor(w,x,y,z,n,power);continue}
                const dx=x-w.x,dy=y-w.y,dz=z-w.z,len2=dx*dx+dy*dy+dz*dz;
                if(len2<.115*.115)continue;
                // Refuse to join teleports, holes, guardrails, or very sharp banks.
                if(len2>2.3*2.3 || Math.abs(dy)>.6 || n.x*w.nx+n.y*w.ny+n.z*w.nz<.87){anchor(w,x,y,z,n,power);continue}
                let lx=n.y*dz-n.z*dy,ly=n.z*dx-n.x*dz,lz=n.x*dy-n.y*dx;
                const mag=Math.hypot(lx,ly,lz);
                if(mag<.02){anchor(w,x,y,z,n,power);continue}
                const halfWidth=.083+.057*Math.min(1,power/.59);
                lx*=halfWidth/mag;ly*=halfWidth/mag;lz*=halfWidth/mag;
                if(w.side&&w.lx*lx+w.ly*ly+w.lz*lz<0){anchor(w,x,y,z,n,power);continue}
                const px=w.side?w.lx:lx,py=w.side?w.ly:ly,pz=w.side?w.lz:lz;
                const wa=w.distance,wb=wa+Math.sqrt(len2);
                const a=cursor*6,fromPower=w.side?w.power:power*.64;
                first=Math.min(first,a);last=Math.max(last,a+5);
                writeVertex(a,w.x-px,w.y-py,w.z-pz,0,wa,time,fromPower);
                writeVertex(a+1,w.x+px,w.y+py,w.z+pz,1,wa,time,fromPower);
                writeVertex(a+2,x+lx,y+ly,z+lz,1,wb,time,power);
                writeVertex(a+3,w.x-px,w.y-py,w.z-pz,0,wa,time,fromPower);
                writeVertex(a+4,x+lx,y+ly,z+lz,1,wb,time,power);
                writeVertex(a+5,x-lx,y-ly,z-lz,0,wb,time,power);
                cursor=(cursor+1)%capacity;count=Math.min(capacity,count+1);changed++;
                w.x=x;w.y=y;w.z=z;w.side=true;w.lx=lx;w.ly=ly;w.lz=lz;w.distance=wb;w.power=power;
                w.nx=n.x;w.ny=n.y;w.nz=n.z;
            }
            if(changed){
                upload(geometry.attributes.position,first,last,3);
                upload(geometry.attributes.uv,first,last,2);
                upload(geometry.attributes.markTimePower,first,last,2);
                geometry.setDrawRange(0,count*6);lastMark=time;tick(time);
            }
            return changed;
        }
        return {mesh,sample,clear,cut,tick};
    }
    root.StuntTyreMarks=Object.freeze({create});
})(window);
