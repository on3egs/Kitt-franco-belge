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
                    float edge=smoothstep(.02,.18,markCoord.x)*(1.0-smoothstep(.82,.98,markCoord.x));
                    float tread=1.0-.17*smoothstep(.45,.78,abs(sin(markCoord.x*22.0+markCoord.y*29.0)));
                    float fade=(1.0-smoothstep(lifetime*.58,lifetime,age));
                    gl_FragColor=vec4(.023,.021,.020,edge*tread*fade*timePower.y);
                    #include <fog_fragment>
                }`
        });
        const mesh=new T.Mesh(geometry,material);
        mesh.name='KX_TIRE_CONTACT_TRACES';mesh.visible=false;mesh.frustumCulled=false;
        scene.add(mesh);
        let cursor=0,count=0,lastMark=-Infinity;
        const wheels=Array.from({length:4},()=>({valid:false,x:0,y:0,z:0,lx:0,ly:0,lz:0,distance:0,side:false,nx:0,ny:1,nz:0}));
        const halfWidth=.112,zlift=.012;
        function writeVertex(index,x,y,z,u,v,t,power){
            positions[index*3]=x;positions[index*3+1]=y;positions[index*3+2]=z;
            uv[index*2]=u;uv[index*2+1]=v;timing[index*2]=t;timing[index*2+1]=power;
        }
        function cut(){for(const w of wheels){w.valid=w.side=false;w.distance=0}}
        function clear(){cursor=count=0;lastMark=-Infinity;mesh.visible=false;geometry.setDrawRange(0,0);cut()}
        function tick(time){material.uniforms.time.value=time;mesh.visible=count>0&&time-lastMark<lifetime}
        function anchor(w,x,y,z,n){
            w.valid=true;w.side=false;w.x=x;w.y=y;w.z=z;w.distance=0;
            w.nx=n.x;w.ny=n.y;w.nz=n.z;
        }
        function sample(time,infos,speed,lateral,braking){
            if(!Number.isFinite(speed)||!Number.isFinite(lateral)||speed<3.8){cut();return 0}
            let changed=0;
            for(let i=0;i<4;i++){
                const w=wheels[i],info=infos?.[i],ray=info?.raycastResult,n=ray?.hitNormalWorld,hit=ray?.hitPointWorld;
                const slip=Number.isFinite(info?.skidInfo)?Math.max(0,Math.min(1,1-info.skidInfo)):0;
                const scrub=Math.min(1,Math.max(0,(lateral-.95)/5.5));
                const lock=braking&&i>=2&&speed>7?Math.max(.14,slip):0;
                const power=Math.min(.59,scrub*.29+slip*.36+lock*.43);
                if(power<.105||!info?.isInContact||!ray?.hasHit||!hit||!n||n.y<.56||ray.body?.mass!==0||ray.body?.kxCrashRail){w.valid=w.side=false;continue}
                const x=hit.x+n.x*zlift,y=hit.y+n.y*zlift,z=hit.z+n.z*zlift;
                if(!Number.isFinite(x+y+z)){w.valid=w.side=false;continue}
                if(!w.valid){anchor(w,x,y,z,n);continue}
                const dx=x-w.x,dy=y-w.y,dz=z-w.z,len2=dx*dx+dy*dy+dz*dz;
                if(len2<.115*.115)continue;
                // Refuse to join teleports, holes, guardrails, or very sharp banks.
                if(len2>2.3*2.3 || Math.abs(dy)>.6 || n.x*w.nx+n.y*w.ny+n.z*w.nz<.87){anchor(w,x,y,z,n);continue}
                let lx=n.y*dz-n.z*dy,ly=n.z*dx-n.x*dz,lz=n.x*dy-n.y*dx;
                const mag=Math.hypot(lx,ly,lz);
                if(mag<.02){anchor(w,x,y,z,n);continue}
                lx*=halfWidth/mag;ly*=halfWidth/mag;lz*=halfWidth/mag;
                if(w.side&&w.lx*lx+w.ly*ly+w.lz*lz<0){anchor(w,x,y,z,n);continue}
                const px=w.side?w.lx:lx,py=w.side?w.ly:ly,pz=w.side?w.lz:lz;
                const wa=w.distance,wb=wa+Math.sqrt(len2);
                const a=cursor*6;
                writeVertex(a,w.x-px,w.y-py,w.z-pz,0,wa,time,power);
                writeVertex(a+1,w.x+px,w.y+py,w.z+pz,1,wa,time,power);
                writeVertex(a+2,x+lx,y+ly,z+lz,1,wb,time,power);
                writeVertex(a+3,w.x-px,w.y-py,w.z-pz,0,wa,time,power);
                writeVertex(a+4,x+lx,y+ly,z+lz,1,wb,time,power);
                writeVertex(a+5,x-lx,y-ly,z-lz,0,wb,time,power);
                cursor=(cursor+1)%capacity;count=Math.min(capacity,count+1);changed++;
                w.x=x;w.y=y;w.z=z;w.side=true;w.lx=lx;w.ly=ly;w.lz=lz;w.distance=wb;
                w.nx=n.x;w.ny=n.y;w.nz=n.z;
            }
            if(changed){
                geometry.attributes.position.needsUpdate=geometry.attributes.uv.needsUpdate=geometry.attributes.markTimePower.needsUpdate=true;
                geometry.setDrawRange(0,count*6);lastMark=time;tick(time);
            }
            return changed;
        }
        return {mesh,sample,clear,cut,tick};
    }
    root.StuntTyreMarks=Object.freeze({create});
})(window);
