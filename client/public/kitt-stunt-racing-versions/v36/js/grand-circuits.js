/* Tracés fermés, raccords et thèmes originaux du Grand Tour KYRONEXT. */
window.RacerTracks=(()=>{
    const themes={
        1:{country:"BE",destination:"Belgique · Ardennes",name:'SPA-FRANCORCHAMPS',subtitle:'La Source · Raidillon · Kemmel · tracé arcade inspiré',accent:0xffbc6f,secondary:0x61dae3,fog:0x10182b,kind:'belgium'},
        2:{country:"MC",destination:"Monaco · Monte-Carlo",name:'MONACO',subtitle:'Casino · épingle · tunnel · port · tracé arcade inspiré',accent:0x4ee7ff,secondary:0xff557f,fog:0x0b132b,kind:'city'},
        3:{country:"US",destination:"États-Unis · Arizona",name:'CANYON LOOP',subtitle:'Roches cuivrées · looping · belvédère',accent:0xff945b,secondary:0x63e5f0,fog:0x291b28,kind:'canyon'},
        4:{country:"NL",destination:"Atelier · Pays-Bas",name:'MON CIRCUIT',subtitle:'Ton tracé · raccord automatique · By Manix',accent:0x83f4bd,secondary:0x7baaff,fog:0x101f28,kind:'studio'},
        5:{country:"NL",destination:"Pays-Bas · Moulins",name:'WINDMILL PARK',subtitle:'Digue suspendue · bosses jumelles · virages en S',accent:0x71cdff,secondary:0xb9a2ff,fog:0x12192f,kind:'storm'},
        6:{country:"JP",destination:"Japon · Kyoto",name:'NEON DISTRICT',subtitle:'Portiques lumineux · jardins · centre-ville',accent:0xee8aff,secondary:0x59f2db,fog:0x25142d,kind:'neon'},
        7:{country:"IT",destination:"Italie · Riviera",name:'COASTAL BRIDGE',subtitle:'Circuit aérien en huit · deux niveaux · trois rampes',accent:0x5fe5e0,secondary:0xffd18d,fog:0x142d3c,kind:'coast'},
        8:{country:"DE",destination:"Allemagne · Ruhr",name:'IRON WORKS',subtitle:'Viaduc de la fonderie · grande montée · virages inclinés',accent:0xffa258,secondary:0xffd98b,fog:0x281b26,kind:'industry'},
        9:{country:"FI",destination:"Finlande · Laponie",name:'AURORA LAPLAND',subtitle:'Neige · sapins · aurore boréale',accent:0x9bb8ff,secondary:0xc49bff,fog:0x101326,kind:'snow'},
        10:{country:"CH",destination:"Suisse · Alpes",name:'MANIX GRAND FINAL',subtitle:'Alpes · télécabine · grand duel',accent:0xffd88a,secondary:0xff516f,fog:0x221622,kind:'finale'}
    };
    const straight=(len,dy=0)=>({type:'straight',len,dy});
    const curve=(radius,angle=90)=>({type:'curve',radius,angle,dy:0});
    const cp=()=>({type:'checkpoint'});
    function template(name='grandprix'){
        if(name==='grandprix'){
            // Preset only: saved editor operations still load verbatim.
            return balance([straight(86),curve(46,75),cp(),straight(58),curve(58,35),
                straight(46),curve(55,-20),straight(52),curve(43,100),cp(),
                straight(136),curve(60,70),curve(37,25),cp(),straight(105),curve(47,75)]);
        }
        const length=name==='sprint'?55:name==='stunt'?80:90,radius=name==='sprint'?35:50;
        const result=[straight(length),curve(radius),cp(),straight(65),curve(radius),cp(),straight(length),curve(radius),cp(),straight(65),curve(radius)];
        if(name==='stunt')result.splice(1,0,{type:'loop'});
        return result;
    }
    function build(level,api){
        const {straight:s,curve:c,checkpoint:check,loop}=api;
        if(level===3){
            // Preserve the actual stunt loop, then open into an asymmetric canyon descent.
            const ops=balance([straight(72),cp(),{type:'loop'},straight(28),curve(52,85),
                straight(82,3),curve(68,20),curve(66,-28),curve(66,13),cp(),curve(57,95),
                straight(170),curve(56,83),cp(),straight(105,-3),curve(57,92),cp()]);
            for(const op of ops){
                if(op.type==='straight')s(op.len,op.dy);
                if(op.type==='curve')c(op.radius,op.angle,op.dy);
                if(op.type==='loop')loop(11);
                if(op.type==='checkpoint')check();
            }
            return;
        }
        const lengths={1:[135,95],2:[170,110],5:[160,135],6:[125,95],7:[210,125],8:[145,105],9:[155,145],10:[220,165]};
        const [long,short]=lengths[level]||[135,100];
        const radius=level===10?65:level===2?58:level===7?62:level===6?46:52;
        for(let side=0;side<4;side++){
            const len=side%2?short:long;
            // Small elevation changes give the two opening races a more
            // memorable road profile while preserving their closed layouts.
            if(side===0&&level===1){
                s(len*.46,1.8);s(len*.54,-1.8);
            }else if(side===0&&level===2){
                s(len*.46,-1.6);s(len*.54,1.6);
            }else if((level===5||level===6||level===9)&&side%2===0){
                s(len*.32,0);c(65,22,0);c(65,-44,0);c(65,22,0);s(len*.32,0);
            }else if(level===7&&side%2===0){s(len*.28,3);s(len*.44,0);s(len*.28,-3)}
            else if(level===8&&side%2===0){s(len*.4,1.7);s(len*.2,0);s(len*.4,-1.7)}
            else s(len,0);
            c(radius,90,0);
            if(side<3)check();
        }
    }

    // Tracés originaux inspirés des secteurs et du relief, pas des copies à l'échelle.
    // Les coordonnées d'arcade sont indépendantes des fonds de carte et des données GPS.
    const featuredRoutes = {
        1: {
            id:'spa', targetStep:6.4, maxPieces:228,
            points:[
                [0,0,0],[0,0,48],[0,2,92],[-15,5,120,'LA SOURCE'],[-42,6,117],
                [-58,5,92],[-58,3,50],[-50,1,13],[-55,.45,-21,'EAU ROUGE'],
                [-82,5,-53],[-112,12,-73,'RAIDILLON'],[-148,16,-103],
                [-218,17,-151],[-294,17,-204,'KEMMEL'],[-351,16,-230],
                [-374,14,-251,'LES COMBES'],[-405,11,-246],[-428,8,-284],
                [-405,5,-326],[-358,2,-352],[-313,1.3,-350,'POUHON'],
                [-260,1.6,-335],[-209,2,-356],[-157,4,-382],[-108,7,-361],
                [-66,9,-322],[-49,9,-267],[-59,7,-216,'BLANCHIMONT'],
                [-43,3,-163],[-12,1.2,-119],[-22,.3,-93,'CHICANE FINALE'],
                [-15,0,-68],[0,0,-45],[0,0,-21]
            ]
        },
        2: {
            id:'monaco', targetStep:5.2, maxPieces:199, tunnel:[19,23],
            points:[
                [0,0,0],[0,0,43],[0,1.2,77],[-19,4,104,'SAINTE-DÉVOTE'],
                [-54,8.5,131],[-95,12,143],[-141,13,139,'CASINO'],
                [-161,12,115],[-159,10,89],[-185,8,67],[-220,6,58],
                [-247,4,39],[-258,3.8,14,'ÉPINGLE'],[-239,3.4,-5],
                [-214,3,2],[-190,2.4,13],[-168,1.8,-1],[-164,1.15,-29],
                [-171,1,-57],[-160,1,-83,'TUNNEL'],[-143,1,-111],[-122,1,-138],
                [-95,1,-158],[-68,.6,-174],[-43,.2,-190,'CHICANE DU PORT'],
                [-18,0,-190],[1,0,-174],[-7,0,-151],[-13,0,-132],
                [4,0,-115,'PISCINE'],[18,0,-99],[14,0,-79],[-8,0,-65,'RASCASSE'],
                [-12,0,-51],[0,0,-33],[0,0,-15]
            ]
        },
        5: {
            id:'windmill',targetStep:6.25,maxPieces:184,
            points:[
                [0,0,0],[0,0,31],[0,3.8,62],[0,1.1,91],[-3,5.5,128,'BOSSES DES DIGUES'],
                [-34,3,155],[-77,2,160],[-117,1,145],[-139,1,105,'PASSAGE DES MOULINS'],
                [-124,2,68],[-148,4,26],[-188,5,11],[-228,5,-15],[-252,4,-60,'CHICANE DU CANAL'],
                [-227,2,-102],[-174,1,-111],[-134,1,-138],[-119,2,-190,'LEVÉE DU POLDER'],
                [-84,3,-216],[-34,2,-213],[-7,1,-175],[0,0,-99],[0,0,-32]
            ]
        },
        6: {
            id:'kyoto',targetStep:6.25,maxPieces:194,
            points:[
                [0,0,0],[0,0,58],[0,1,122],[32,2,159,'PORTIQUES'],[99,3,162],
                [142,3,138],[147,2,92],[151,1,64],[186,.5,39],[245,.5,33,'BOULEVARD NÉON'],
                [283,1,-1],[287,1,-64],[250,2,-105],[208,2,-117],[167,2,-110,'RIVE DU CANAL'],
                [133,2,-133],[107,1,-198],[67,1,-230],[24,.5,-218,'JARDINS'],
                [-10,0,-176],[-11,0,-108],[0,0,-65],[0,0,-24]
            ]
        },
        8: {
            id:'industrial',targetStep:6.4,maxPieces:212,
            points:[
                [0,0,0],[0,0,52],[-9,4,109],[-58,11,149,'RAMPE DE LA FONDERIE'],
                [-136,18,151],[-216,24,138],[-286,31,96],[-318,33,45,'VIADUC INDUSTRIEL'],
                [-307,30,-15],[-254,27,-66],[-200,24,-64],[-164,23,-92],
                [-156,19,-144],[-195,17,-177,'COURBES DES SILOS'],[-247,16,-180],
                [-286,14,-205],[-279,12,-249],[-216,8,-278,'DESCENTE DE LA RUHR'],
                [-149,5,-270],[-97,4,-229],[-59,2,-182],[-22,0,-124],[0,0,-74],[0,0,-28]
            ]
        },
        9: {
            id:'lapland',targetStep:6.7,maxPieces:196,
            points:[
                [0,0,0],[0,0,50],[-7,.5,111],[-38,2,166,'FORÊT BORÉALE'],
                [-103,3,187],[-179,4.5,184],[-244,6,137],[-271,8,66,'GRANDE COURBE'],
                [-258,9,-14],[-211,9,-61],[-153,7,-66],[-111,5,-91,'ÉPINGLE DE GLACE'],
                [-134,4,-140],[-177,4,-171],[-201,3,-211],[-173,3,-259,'AURORE'],
                [-99,2,-272],[-38,1,-245],[-6,.2,-197],[8,0,-123],[0,0,-70],[0,0,-25]
            ]
        },
        10: {
            id:'alpes',targetStep:6.4,maxPieces:221,
            points:[
                [0,0,0],[0,0,55],[-17,5,99],[-62,11,127,'MONTÉE DU COL'],
                [-107,16,112],[-132,22,78],[-155,27,62],[-203,33,66],
                [-249,37,110],[-291,39,109],[-319,41,71,'CRÊTE ALPINE'],
                [-314,38,26],[-267,32,-8],[-221,27,-26],[-195,23,-75,'LACETS'],
                [-211,20,-116],[-257,17,-135],[-280,12,-181],[-245,9,-221],
                [-170,6,-236],[-104,3,-215,'RETOUR EN VALLÉE'],[-45,1,-168],
                [-7,0,-119],[0,0,-70],[0,0,-27]
            ]
        }
    };
    function featuredCircuit(level, origin) {
        const route = featuredRoutes[level];
        if (!route) return null;
        const knots = route.points.map(([x,y,z]) => new THREE.Vector3(origin.x+x,origin.y+y,origin.z+z));
        const curve = new THREE.CatmullRomCurve3(knots,true,'centripetal');
        curve.arcLengthDivisions = route.points.length*30;
        const segments = Math.min(route.maxPieces,Math.max(96,Math.ceil(curve.getLength()/route.targetStep)));
        const points = curve.getSpacedPoints(segments).map(p=>({x:p.x,y:Math.max(origin.y,p.y),z:p.z,yaw:0,bank:0}));
        points[0] = {...origin,yaw:0,bank:0};
        points[segments] = {...points[0]};
        for(let i=1;i<segments;i++){
            const a=points[i-1],b=points[i],c=points[i+1];
            const iy=Math.atan2(b.x-a.x,b.z-a.z),oy=Math.atan2(c.x-b.x,c.z-b.z);
            const turn=Math.atan2(Math.sin(oy-iy),Math.cos(oy-iy));
            b.yaw=Math.atan2(c.x-a.x,c.z-a.z);
            b.bank=Math.max(-.052,Math.min(.052,-turn*.23));
        }
        function pointIndex(knotIndex){
            const knot=knots[knotIndex];let best=1,dist=Infinity;
            for(let i=1;i<segments;i++){
                const p=points[i], d=(p.x-knot.x)**2+(p.y-knot.y)**2+(p.z-knot.z)**2;
                if(d<dist){dist=d;best=i;}
            }
            return best;
        }
        const labels = new Map();
        route.points.forEach((point,i)=>{if(point[3])labels.set(pointIndex(i),point[3]);});
        const checkpointIndices=Array.from(labels.keys()).sort((a,b)=>a-b);
        const tunnel=route.tunnel ? route.tunnel.map(pointIndex) : null;
        return {points,checkpointIndices,checkpointLabels:labels,tunnel,id:route.id};
    }

    // Courbe fermée, tangente de départ +Z. Un seul véritable croisement
    // en plan, parcouru chaque fois à une altitude différente.
    function coastalFigureEight(origin) {
        const lobes = 128, sweep = 86, count = 174;
        const crossing = { x: origin.x - lobes, z: origin.z };
        const points = [];
        for (let i=0; i<=count; i++) {
            const t = Math.PI/2 + 2*Math.PI*i/count;
            const s = Math.sin(t), c = Math.cos(t);
            // Larger port-side lobe; same exact x/z at the two overpass centres.
            const lift = 2.7*(1-s) + 12.5*Math.max(0,c)**2 + 3.4*Math.sin(2*t)**2 + 1.8*Math.max(0,-s)**2;
            points.push({
                x: origin.x + lobes*(s-1) + 12*(1-s*s)*s,
                z: origin.z - sweep*Math.sin(2*t)*(1+.21*s+.1*s*s),
                y: origin.y + lift,
                yaw: 0
            });
        }
        points[0] = {...origin,yaw:0};
        points[count] = {...points[0]};
        for(let i=1;i<count;i++){
            const a=points[i-1],b=points[i],c=points[i+1];
            b.yaw=Math.atan2(c.x-a.x,c.z-a.z);
            const ti=Math.atan2(b.x-a.x,b.z-a.z),to=Math.atan2(c.x-b.x,c.z-b.z);
            b.bank=Math.max(-.052,Math.min(.052,-Math.atan2(Math.sin(to-ti),Math.cos(to-ti))*.28));
        }
        const checkpointLabels=new Map([[22,'RAMPE DU PORT'],[64,'TABLIER HAUT'],[109,'VIRAGE DE LA RIVIERA'],[151,'RETOUR AU QUAI']]);
        return {points,crossing,checkpointIndices:Array.from(checkpointLabels.keys()),checkpointLabels};
    }

    // Two closed profiles: low Dutch dikes with reverse bends, and a
    // longer industrial descent with progressively banked turns.
    function stuntCauseway(level,origin){
        if(level!==5 && level!==8)return null;
        const dutch=level===5,count=dutch?160:184,points=[];
        for(let i=0;i<=count;i++){
            const t=2*Math.PI*i/count,c=Math.cos(t),sin=Math.sin(t);
            const width=dutch?128:146,reach=dutch?116:150;
            const x=width*(1-c)+(dutch?17:8)*(1-Math.cos(3*t));
            const z=reach*sin+(dutch?9:-12)*Math.sin(2*t)+(dutch?-4:8)*Math.sin(3*t);
            const seam=Math.sin(t/2)**2;
            const y=dutch?seam*5+6.1*sin*sin:seam*(4+11*(.5+.5*Math.sin(t+.5)));
            points.push({x:origin.x+x,y:origin.y+y,z:origin.z+z,yaw:0,bank:0});
        }
        points[0]=points[count]={...origin,yaw:0,bank:0};
        for(let i=1;i<count;i++){
            const a=points[i-1],b=points[i],c=points[i+1];
            const iy=Math.atan2(b.x-a.x,b.z-a.z),oy=Math.atan2(c.x-b.x,c.z-b.z);
            const turn=Math.atan2(Math.sin(oy-iy),Math.cos(oy-iy));
            const ease=Math.min(1,i/10,(count-i)/10);
            b.yaw=Math.atan2(c.x-a.x,c.z-a.z);
            b.bank=Math.max(-.075,Math.min(.075,-turn*(dutch?.72:1.55)))*ease;
        }
        return {points,checkpointIndices:[.2,.43,.65,.84].map(t=>Math.round(count*t))};
    }

    function distance(line){let total=0;for(let i=1;i<line.length;i++)total+=Math.hypot(line[i].x-line[i-1].x,line[i].y-line[i-1].y,line[i].z-line[i-1].z);return total}
    function closePath(p,start,line,makeRoad){
        const gap=Math.hypot(p.x-start.x,p.z-start.z),heading=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw));
        if(gap<.05&&Math.abs(heading)<.001&&Math.abs(p.y-start.y)<.02){p.x=start.x;p.z=start.z;p.y=start.y;p.yaw=0;line.push({...start});return 0}
        const T=THREE,forward=new T.Vector3(Math.sin(p.yaw),0,Math.cos(p.yaw)),finishForward=new T.Vector3(0,0,1);
        const end=new T.Vector3(p.x,p.y,p.z),goal=new T.Vector3(start.x,start.y,start.z);
        const xs=line.map(v=>v.x),zs=line.map(v=>v.z),maxX=Math.max(start.x,...xs),minX=Math.min(start.x,...xs);
        const side=p.x>=start.x?1:-1,sideX=side>0?maxX+110:minX-110;
        const mid=new T.Vector3(sideX,(p.y+start.y)/2,(p.z+start.z)/2);
        const midDirection=goal.clone().sub(mid).setY(0).normalize();
        const span=Math.max(65,Math.min(160,gap*.45+55));
        const paths=[new T.CubicBezierCurve3(end,end.clone().addScaledVector(forward,span),mid.clone().addScaledVector(midDirection,-span),mid),new T.CubicBezierCurve3(mid,mid.clone().addScaledVector(midDirection,span),goal.clone().addScaledVector(finishForward,-span),goal)];
        let added=0;
        for(const path of paths){const pts=path.getSpacedPoints(Math.max(12,Math.ceil(path.getLength()/5)));for(let i=1;i<pts.length;i++){
            const a=pts[i-1],b=pts[i],dx=b.x-a.x,dz=b.z-a.z,horizontal=Math.hypot(dx,dz);
            if(horizontal<.01)continue;
            const yaw=Math.atan2(dx,dz);makeRoad((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,yaw,horizontal+.12,b.y-a.y);
            line.push({x:b.x,y:b.y,z:b.z});added+=a.distanceTo(b);
        }}
        p.x=start.x;p.y=start.y;p.z=start.z;p.yaw=0;
        return added;
    }
    function balance(list,selected=-1){
        if(!Array.isArray(list))return list;
        const ops=JSON.parse(JSON.stringify(list)),p={x:0,z:0,yaw:0},straightParts=[];
        const advance=len=>{p.x+=Math.sin(p.yaw)*len;p.z+=Math.cos(p.yaw)*len};
        for(let index=0;index<ops.length;index++){
            const op=ops[index];if(!op||typeof op!=='object')return list;
            if(op.type==='straight'){straightParts.push({index,x:Math.sin(p.yaw),z:Math.cos(p.yaw),len:op.len});advance(op.len||20)}
            else if(op.type==='curve'){const count=Math.max(4,Math.ceil(Math.abs(op.angle)/6)),step=op.angle*Math.PI/180/count,len=Math.abs(op.radius*step);for(let i=0;i<count;i++){advance(len);p.yaw+=step}}
            else if(op.type==='loop')advance(92.2);
            else if(op.type==='jump')advance(30.08);
            else if(op.type==='gap')advance((op.len||10)*.72);
        }
        if(Math.abs(Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw)))>.001||Math.hypot(p.x,p.z)<.03)return ops;
        let best=null;
        for(const a of straightParts)for(const b of straightParts){
            if(a.index===b.index||a.index===selected||b.index===selected)continue;
            const det=a.x*b.z-b.x*a.z;if(Math.abs(det)<.4)continue;
            const da=(-p.x*b.z+p.z*b.x)/det,db=(-p.z*a.x+p.x*a.z)/det;
            if(a.len+da<5||a.len+da>300||b.len+db<5||b.len+db>300)continue;
            const cost=Math.abs(da)+Math.abs(db)+Math.max(0,-da)+Math.max(0,-db);
            if(!best||cost<best.cost)best={a,b,da,db,cost};
        }
        if(best){ops[best.a.index].len=+(best.a.len+best.da).toFixed(2);ops[best.b.index].len=+(best.b.len+best.db).toFixed(2)}
        return ops;
    }
    // V26 CPU-only route atlas, same sector knots as 3D featured courses.
    const extraArcade={
      3:[[0,0,0],[0,0,72,'ENTRÉE DU CANYON'],[0,13,128,'BOUCLE / BELVÉDÈRE'],[-18,4,183],[-66,0,203],[-118,4,176],[-132,10,129],[-104,16,85,'LACET DES ROCHES'],[-153,24,49],[-217,30,30],[-264,20,-21],[-246,6,-76],[-189,1,-108,'DESCENTE ROUGE'],[-164,2,-174],[-112,7,-191],[-60,4,-164],[-26,0,-103],[0,0,-45]],
      4:[[0,0,0],[0,0,70],[-22,1,117],[-70,3,121,'CHICANE ATELIER'],[-91,4,91],[-124,3,107],[-186,2,91],[-222,1,34],[-211,0,-26,'ÉPINGLE'],[-157,5,-58],[-116,7,-114,'RAMPE DU GARAGE'],[-72,4,-134],[-37,0,-93],[-6,0,-55],[0,0,-25]]
    };
    const arcadeCache=new Map(),wrap=(v,n)=>((v%n)+n)%n,angle=(v)=>Math.atan2(Math.sin(v),Math.cos(v));
    function arcadeRoute(level){
      level=Math.max(1,Math.min(10,+level||1));
      if(arcadeCache.has(level))return arcadeCache.get(level);
      let source=featuredRoutes[level]?.points||extraArcade[level],raw=[];
      if(level===7){
        const c=coastalFigureEight({x:0,y:0,z:0});
        raw=c.points.slice(0,-1).map((v,i)=>({x:v.x,y:v.y,z:v.z,label:c.checkpointLabels.get(i)||''}));
      }else{
        const n=source.length;
        for(let i=0;i<n;i++){
          let a=source[(i+n-1)%n],b=source[i],c=source[(i+1)%n],d=source[(i+2)%n],steps=Math.max(5,Math.ceil(Math.hypot(c[0]-b[0],c[2]-b[2])/4));
          for(let j=0;j<steps;j++){let t=j/steps,t2=t*t,t3=t2*t;
            const coord=k=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);
            raw.push({x:coord(0),y:Math.max(0,coord(1)),z:coord(2),label:j===0?b[3]||'':''});
          }
        }
      }
      let total=0;const points=raw.map((v,i)=>{if(i){let a=raw[i-1];total+=Math.hypot(v.x-a.x,v.y-a.y,v.z-a.z)}let a=raw[(i+raw.length-1)%raw.length],b=raw[(i+1)%raw.length];return {...v,d:total,yaw:Math.atan2(b.x-a.x,b.z-a.z)}});
      let end=points[points.length-1],start=points[0];total+=Math.hypot(start.x-end.x,start.y-end.y,start.z-end.z);points.push({...start,d:total,label:''});
      const sectors=points.filter(v=>v.label).map(v=>({d:v.d,label:v.label})),checkpoints=[.25,.5,.75].map(t=>t*total);
      const route={level,points,length:total,sectors,checkpoints};
      route.at=d=>{d=wrap(d,total);let lo=0,hi=points.length-1;while(hi-lo>1){let m=(hi+lo)>>1;if(points[m].d<=d)lo=m;else hi=m}const a=points[lo],b=points[hi],t=(d-a.d)/Math.max(.0001,b.d-a.d);return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,yaw:a.yaw+angle(b.yaw-a.yaw)*t,d}};
      route.curveAt=d=>angle(route.at(d+18).yaw-route.at(d-8).yaw)/26;
      route.sector=d=>{d=wrap(d,total);let label='DÉPART / ARRIVÉE';for(let v of sectors){if(v.d>d)break;label=v.label}return label};
      route.nextSector=d=>{d=wrap(d,total);return sectors.find(v=>v.d>d+8)||{d:total,label:'DÉPART / ARRIVÉE'}};
      arcadeCache.set(level,route);return route
    }
    return {themes,template,build,closePath,distance,balance,featuredCircuit,coastalFigureEight,stuntCauseway,arcadeRoute};
})();
