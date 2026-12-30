/* Lightweight fictional driver. No network, photos or textures. */
(function(root){
    'use strict';
    const approved = new Map(), validId = /^[a-z0-9][a-z0-9-]{0,62}$/;
    let consentVersion=0;
    const palette = [0x52667f,0x71463d,0x5c6356,0x63536d,0x485c67,0x78624b];
    const accents = [0xe8c159,0x9dbcec,0xef926e,0xbbd8a8,0xe5a9c5,0xaec2e1];
    // Anchors are in chassis coordinates: x across, y up, z to the nose.
    // The exported optional avatar follows the same origin (hip/seat base),
    // faces +Z, and should fit a seated height of .59 game units.
    const seats = {
        atelier:[.413,.155,-.39,.95], convertible:[-.40,.66,-.32,.94],
        kr95:[-.34,.61,-.39,.92], default:[-.36,.34,-.39,.92]
    };
    function registerOptIn(id,factory,options={}){
        // A trusted integrator must get and record explicit permission first.
        // This only accepts a preloaded local mesh; it does not fetch/import anything.
        if(typeof id!=='string'||!validId.test(id)||typeof factory!=='function'||options.confirmedConsent!==true)return false;
        approved.set(id,factory);consentVersion++;return true;
    }
    function revokeOptIn(id){
        if(!approved.delete(id))return false;
        consentVersion++;return true;
    }
    function approvedAvatar(id,T){
        const factory=approved.get(id);if(!factory)return null;
        try{
            const art=factory();
            if(!art?.isObject3D||art.parent)return null;
            let meshCount=0,triangles=0,unsupported=false;
            art.traverse(o=>{
                if(o.isLight||o.isCamera||o.isSprite)unsupported=true;
                if(o.isMesh){meshCount++;triangles+=(o.geometry?.index?.count||o.geometry?.attributes?.position?.count||0)/3}
            });
            if(!meshCount||meshCount>24||triangles>14000||unsupported)return null;
            const size=new T.Box3().setFromObject(art).getSize(new T.Vector3());
            return size.x>.08&&size.x<.66&&size.y>.13&&size.y<.64&&size.z>.08&&size.z<.74?art:null;
        }catch{return null}
    }
    function create(T,compact){
        const actor=new T.Group();actor.name='RACE_DRIVER';
        const torso=new T.Group(),head=new T.Group(),grip=new T.Group();
        torso.name='DRIVER_SUIT';head.name='DRIVER_HELMET';grip.name='DRIVER_HANDS_ON_WHEEL';
        actor.add(torso,head,grip);
        const matte=(color,roughness=.76,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
        const suit=matte(0x536076),shell=matte(0x5b4b36,.43,.20),stripe=matte(0xe4ce8d,.53,.13);
        const cuff=matte(0x252a32,.85),visor=matte(0x202c3b,.23,.36);
        const visorGlint=matte(0x8198af,.41,.13);
        const round=new T.SphereGeometry(1,12,8), limb=new T.CylinderGeometry(1,1,1,8,1);
        const box=new T.BoxGeometry(1,1,1),yAxis=new T.Vector3(0,1,0),direction=new T.Vector3();
        function piece(parent,g,m,x,y,z,sx,sy,sz){
            const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);parent.add(o);return o;
        }
        function bar(parent,material,a,b,width){
            const d=direction.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
            const o=piece(parent,limb,material,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,d.length(),width);
            o.quaternion.setFromUnitVectors(yAxis,d.normalize());
        }
        piece(torso,round,suit,0,.19,-.01,.176,.175,.094);
        piece(torso,round,cuff,0,.332,.004,.094,.041,.086);
        piece(torso,box,stripe,0,.242,.085,.081,.017,.007);
        const wheelY=.215,wheelZ=.49;
        grip.position.set(0,wheelY,wheelZ);
        for(const side of [-1,1]){
            piece(torso,round,suit,side*.137,.26,.014,.063,.071,.068);
            piece(torso,round,stripe,side*.135,.297,.031,.04,.019,.045);
            const elbow=[side*.187,.14,.245],hand=[side*.137,wheelY+.025,wheelZ];
            bar(torso,suit,[side*.133,.277,.024],elbow,.046);
            bar(torso,suit,elbow,[side*.136,hand[1],hand[2]-.044],.043);
            piece(grip,round,cuff,hand[0],hand[1]-wheelY,0,.042,.044,.038);
        }
        head.position.set(0,.405,.027);
        piece(head,round,shell,0,.035,0,.123,.119,.133);
        piece(head,round,shell,0,-.013,.064,.109,.068,.107);
        piece(head,round,visor,0,.043,.088,.109,.047,.085);
        piece(head,round,visorGlint,0,.064,.153,.08,.008,.019);
        piece(head,round,stripe,0,.139,.002,.033,.016,.075);
        for(const g of [torso,head,grip]){
            if(compact)compact(g);
            g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false}});
        }
        if(compact){round.dispose();limb.dispose();box.dispose()}
        let avatar=null, factory=null, currentId=null;
        let currentProfile=null, currentSeat=null, observedConsent=consentVersion;
        const showHelmet=visible=>{torso.visible=head.visible=grip.visible=visible};
        const controller={
            mesh:actor,
            profile(profile,atelierSeat){
                currentProfile=profile;currentSeat=atelierSeat;observedConsent=consentVersion;
                const id=typeof profile?.id==='string'?profile.id:'generic';
                const seat=atelierSeat||seats[profile?.carClass]||seats.default;
                actor.position.set(seat[0],seat[1],seat[2]);
                actor.scale.setScalar(seat[3]);
                const registered=approved.get(id);
                if(id!==currentId||registered!==factory){
                    currentId=id;factory=registered;
                    if(avatar)actor.remove(avatar);
                    avatar=approvedAvatar(id,T);
                    if(avatar)actor.add(avatar);
                    showHelmet(!avatar);
                    let h=0;
                    for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))|0;
                    const i=(h>>>0)%palette.length;
                    suit.color.setHex(palette[i]);stripe.color.setHex(accents[i]);
                    shell.color.setHex(palette[(i+2)%palette.length]);
                    actor.userData.avatarSource=avatar?'consented-local':'fictional-helmet';
                }
            },
            steer(value){
                if(currentProfile&&observedConsent!==consentVersion)controller.profile(currentProfile,currentSeat);
                value=Number.isFinite(value)?Math.max(-.4,Math.min(.4,value)):0;
                head.rotation.y=-value*.55;
                grip.rotation.z=-value*.36;
            }
        };
        return controller;
    }
    root.RacerDriverAvatar=Object.freeze({create,registerOptIn,revokeOptIn,atelierSeat:Object.freeze(seats.atelier)});
})(window);
