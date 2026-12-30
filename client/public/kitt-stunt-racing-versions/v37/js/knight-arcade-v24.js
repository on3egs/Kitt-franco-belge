/* KYRONEXT BY MANIX // independent virtual Amiga-inspired 320x256 presentation. */
(function(){
'use strict';
const menu=document.getElementById('main-menu'),stage=document.getElementById('kx24-stage');if(!menu||!stage)return;
const requestedMode=new URLSearchParams(location.search).get('mode')==='2d'?'2d':'3d';let mode=requestedMode,isRetro=mode==='2d';
const list=document.getElementById('kx24-course-list'),legacyClose=document.getElementById('kx24-legacy-close');
let screen='title',radioReturn='title',selected=0,integer=false,lastFrame=0,anim=0;
const levels=[
 {id:1,name:'SPA-FRANCORCHAMPS',theme:'ARDENNES',desc:'FORETS / VIRAGES',col:'#375747',sky:'#729ec2'},
 {id:2,name:'MONACO',theme:'RIVIERA',desc:'NUIT / VILLE',col:'#34475e',sky:'#141d4c'},
 {id:3,name:'CANYON LOOP',theme:'ARIZONA',desc:'PENTES / SAUTS',col:'#755255',sky:'#b8838b'},
 {id:4,name:'MON CIRCUIT',theme:'ATELIER',desc:'CIRCUIT CREE',col:'#566c4c',sky:'#7eafd0'},
 {id:5,name:'MOULINS',theme:'POLDER',desc:'VENT / VISIBILITE',col:'#3a5867',sky:'#7b879b'},
 {id:6,name:'KYOTO NÉON',theme:'JAPON',desc:'LUMIERES / NUIT',col:'#3b3667',sky:'#251845'},
 {id:7,name:'RIVIERA',theme:'PONT',desc:'EAU / PASSAGES',col:'#356471',sky:'#7ca4bf'},
 {id:8,name:'IRON WORKS',theme:'RUHR',desc:'CHALEUR / ROCHES',col:'#745044',sky:'#dd7651'},
 {id:9,name:'LAPONIE',theme:'AURORE',desc:'HORIZON / TECH',col:'#394268',sky:'#161c40'},
 {id:10,name:'ALPES',theme:'FINALE',desc:'GRAND FINAL',col:'#61566d',sky:'#c59891'},
];
const titleArt=new Image(),fallback=new Image();titleArt.src='assets/KYRONEXT_KITT_V24_SpriteSheet.png';fallback.src='assets/garage-kitt.webp';
const show=document.getElementById('kx24-showroom'),q=show.getContext('2d',{alpha:false}),preview=document.getElementById('kx24-course-preview'),pq=preview.getContext('2d',{alpha:false});
const palette=['#07101b','#102233','#19354b','#26475d','#365b70','#537389','#8296aa','#becbd0','#e8e9de','#e9c476','#bc8053','#932f3b','#ee5145','#427f78','#101522','#2c3b4b'];
function fill(c,x,y,w,h){q.fillStyle=c;q.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))}
function path(g,col,pts){g.fillStyle=col;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(Math.round(x),Math.round(y)):g.moveTo(Math.round(x),Math.round(y)));g.closePath();g.fill()}
function paintShowroom(t=0){
  q.imageSmoothingEnabled=false;
  for(let i=0;i<8;i++)fill(palette[1+Math.min(i,5)],0,i*8,300,8);
  fill('#07121f',0,62,300,49);
  for(let i=0;i<10;i++){let y=63+i*i*.52;fill(i%2?'#314456':'#26384d',0,y,300,Math.max(1,(i+1)*1.2))}
  q.strokeStyle='#5e7180';q.lineWidth=1;for(let i=-6;i<=6;i++){q.beginPath();q.moveTo(150+i*9,62);q.lineTo(150+i*32,111);q.stroke()}
  // Original showroom lamps, restrained phosphor/palette-look, no copied logo.
  fill('#172a3d',0,7,300,3);fill('#a5bdc8',6,10,288,1);fill('#557d99',8,12,22,44);fill('#28495f',10,13,16,40);
  fill('#557d99',269,12,22,44);fill('#28495f',273,13,16,40);fill('#accbd2',8,12,1,44);fill('#accbd2',269,12,1,44);
  q.fillStyle='#061322';q.beginPath();q.ellipse(151,99,124,9,0,0,Math.PI*2);q.fill();
  if(titleArt.complete&&titleArt.naturalWidth){let src=[36,128,803,331],scale=Math.min(286/src[2],102/src[3]),dw=src[2]*scale,dh=src[3]*scale,dx=(300-dw)/2,dy=2;q.drawImage(titleArt,...src,Math.round(dx),dy,Math.round(dw),Math.round(dh));let x=dx+(619-src[0])*scale,y=dy+(307-src[1])*scale,w=(707-619)*scale,h=2;fill('#270e18',x,y,w,h);for(let i=0;i<8;i++){let phase=(t/1600)%1,c=7*(phase<.5?phase*2:(1-phase)*2),a=Math.exp(-Math.pow((i-c)/1.1,2));fill(a>.65?'#ff7851':a>.22?'#c32939':'#4d1920',x+i*w/8,y,Math.max(1,w/8-1),h)}}
  else if(fallback.complete&&fallback.naturalWidth){let dw=258,dh=dw*fallback.naturalHeight/fallback.naturalWidth;q.drawImage(fallback,21,(111-dh)/2,dw,dh)}
  fill('#8da7b7',0,0,300,1);fill('#8da7b7',0,110,300,1);
}
function tick(t){if(!menu.classList.contains('hidden')&&menu.classList.contains('kx24-classic')&&screen==='title'&&t-lastFrame>75){lastFrame=t;paintShowroom(t)}anim=requestAnimationFrame(tick)}
function fit(w,h){
 const tall=w<620&&h>w,logicalH=tall?400:256,raw=Math.min((w-10)/320,(h-10)/logicalH);return {tall,height:logicalH,scale:integer&&raw>=1?Math.floor(raw):raw}
}
function resize(){
 if(!menu.classList.contains('kx24-classic'))return;const f=fit(window.innerWidth,window.innerHeight);stage.classList.toggle('kx24-tall',f.tall);stage.style.transform='scale('+f.scale+')';menu.style.setProperty('--kx24-w',(320*f.scale)+'px');menu.style.setProperty('--kx24-h',(f.height*f.scale)+'px');
}
function syncMode(){const effective=window.__kittFallback2D||document.body.classList.contains('retro-race-mode')?'2d':requestedMode;mode=effective;isRetro=mode==='2d';document.getElementById('kx24-mode-label').textContent=isRetro?'ARCADE 16-BIT':'GRAND TOUR 3D';document.getElementById('kx24-course-mode').textContent=isRetro?'MODE ARCADE PSEUDO-3D':'MODE GRAND TOUR 3D'}
function showPage(name,focus=false){syncMode();
 if(!stage.querySelector('[data-screen="'+name+'"]'))return;
 screen=name;stage.querySelectorAll('[data-screen]').forEach(x=>{x.hidden=x.dataset.screen!==name});if(name==='title')paintShowroom(performance.now());if(name==='circuit')setCourse(selected,false);if(name==='config'&&window.KXRetroRoad?.quality)document.getElementById('kx24-quality').value=KXRetroRoad.quality;
 if(focus){let selector=name==='circuit'?'#kx24-course-list button[aria-selected="true"]':'[data-screen="'+name+'"] button';stage.querySelector(selector)?.focus({preventScroll:true})}resize();
}
function renderCourse(){
 const l=levels[selected];document.getElementById('kx24-course-name').textContent=l.theme+' // '+String(l.id).padStart(2,'0');let data=window.KITT?.levelData?.[l.id],route=RacerTracks.arcadeRoute(l.id),line=isRetro?route.points:(data?.line||route.points);
 document.getElementById('kx24-course-data').textContent=l.desc+(line?.length?' • '+Math.round(isRetro?route.length:(data?.length||route.length))+'m / TOUR'+(isRetro?' • '+Math.max(3,Math.min(7,Math.ceil(4600/route.length)))+' T':''):' • APERÇU ARCADE');
 pq.imageSmoothingEnabled=false;pq.fillStyle=l.sky;pq.fillRect(0,0,132,84);pq.fillStyle=l.col;pq.fillRect(0,28,132,56);
 for(let i=0;i<8;i++){let x=i*18,hh=5+((i*37+l.id*13)%17);path(pq,'#243b4a',[[x-9,28],[x,28-hh],[x+10,28]])}
 pq.fillStyle='#19313d';pq.fillRect(6,7,120,70);pq.strokeStyle='#7898a3';pq.strokeRect(6,7,120,70);
 let pts;
 if(line?.length){let xs=line.map(p=>p.x),zs=line.map(p=>p.z),minX=Math.min(...xs),minZ=Math.min(...zs),ww=Math.max(1,Math.max(...xs)-minX),hh=Math.max(1,Math.max(...zs)-minZ),sc=Math.min(106/ww,56/hh);pts=line.filter((_,i)=>!(i%3)||i===line.length-1).map(p=>[66-ww*sc/2+(p.x-minX)*sc,42-hh*sc/2+(p.z-minZ)*sc])}
 else{pts=Array.from({length:17},(_,i)=>[66+Math.cos(i*Math.PI/8)*(35+(l.id%3)*5)+Math.sin(i*Math.PI/4+l.id)*8,42+Math.sin(i*Math.PI/8)*(19+(l.id%2)*5)])}
 pq.strokeStyle='#d9c680';pq.lineWidth=3;pq.beginPath();pts.forEach(([x,y],i)=>i?pq.lineTo(x,y):pq.moveTo(x,y));pq.stroke();pq.strokeStyle='#606d73';pq.lineWidth=1;pq.beginPath();pts.forEach(([x,y],i)=>i?pq.lineTo(x,y):pq.moveTo(x,y));pq.stroke();pq.fillStyle='#fff0c8';pq.fillRect(pts[0][0]-2,pts[0][1]-2,4,4);if(isRetro){for(let q of route.checkpoints){let at=route.at(q),xs=line.map(p=>p.x),zs=line.map(p=>p.z),minX=Math.min(...xs),minZ=Math.min(...zs),ww=Math.max(1,Math.max(...xs)-minX),hh=Math.max(1,Math.max(...zs)-minZ),sc=Math.min(106/ww,56/hh);pq.fillStyle='#ffae64';pq.fillRect(66-ww*sc/2+(at.x-minX)*sc-1,42-hh*sc/2+(at.z-minZ)*sc-1,3,3)}}
}
function setCourse(value,focus=false){
 selected=(value+levels.length)%levels.length;list.querySelectorAll('button').forEach((x,i)=>x.setAttribute('aria-selected',String(i===selected)));renderCourse();if(focus)list.querySelectorAll('button')[selected]?.focus({preventScroll:true});
}
levels.forEach((l,i)=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.innerHTML='<b>'+String(l.id).padStart(2,'0')+'</b>'+l.name;b.addEventListener('click',()=>setCourse(i));b.addEventListener('dblclick',()=>{setCourse(i);launch()});list.append(b)});
function modeSet(m){syncMode();if(m===mode){showPage('circuit',true);return}let u=new URL(location.href);u.searchParams.set('mode',m);u.searchParams.set('screen','circuit');location.href=u.href}
function launch(){let id=levels[selected].id===4?'btn-custom':'btn-level'+levels[selected].id,b=document.getElementById(id);if(b){b.click()}else{document.getElementById('kx24-course-data').textContent='CIRCUIT NON DISPONIBLE'}}
function expert(){menu.classList.remove('kx24-classic');legacyClose.hidden=false;menu.style.removeProperty('--kx24-w');menu.style.removeProperty('--kx24-h')}
function classic(){legacyClose.hidden=true;menu.classList.add('kx24-classic');showPage('title');resize()}
function optionStatus(s){document.getElementById('kx24-options-status').textContent=s}
async function full(){try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else optionStatus('PLEIN ECRAN NON DISPONIBLE');resize()}catch(e){optionStatus('AFFICHAGE FENÊTRÉ CONSERVÉ')}}
function action(a){switch(a){case'play':case'circuit':showPage('circuit',true);break;case'mode2d':modeSet('2d');break;case'mode3d':modeSet('3d');break;case'back':showPage('title',true);break;case'launch':launch();break;case'radio':radioReturn=screen;showPage('radio',true);break;case'radio-back':showPage(radioReturn,true);break;case'garage':showPage('garage',true);break;case'config':showPage('config',true);break;case'legacy':expert();break;case'pixels':integer=!integer;document.getElementById('kx24-pixel-btn').textContent=integer?'PIXEL ENTIER':'AJUSTER';resize();break;case'full':full();break;case'sound':document.getElementById('btn-music')?.click();uiMuted=!uiMuted;optionStatus('SONS UI '+(uiMuted?'OFF':'ON')+(isRetro?' / EFFETS BASCULÉS':' / AUTORADIO BASCULÉ'));break;case'editor':if(isRetro){optionStatus('ÉDITEUR : SÉLECTIONNER LE MODE 3D')}else document.getElementById('btn-editor')?.click();break;case'scores':document.getElementById('btn-scores')?.click();if(isRetro){let b=document.getElementById('menu-best');if(b?.textContent)optionStatus(b.textContent)}break}}
// Short original pulse/chime UI effects; do not start an audio context on load
// or hover, and do not interfere with the MOD transport.
let uiAudio=null,uiLast=0,uiMuted=false;
function uiSound(type){
 if(!uiAudio||uiAudio.state!=='running'||uiMuted)return;
 let t=uiAudio.currentTime;if(t-uiLast<.065)return;uiLast=t;
 let o=uiAudio.createOscillator(),v=uiAudio.createGain();o.type='triangle';o.frequency.setValueAtTime(type==='click'?660:450,t);
 o.frequency.exponentialRampToValueAtTime(type==='click'?880:330,t+.036);v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(type==='click'?.025:.014,t+.006);v.gain.exponentialRampToValueAtTime(.0001,t+.058);o.connect(v);v.connect(uiAudio.destination);o.start(t);o.stop(t+.062)
}
function unlockUI(){try{uiAudio ||=new (window.AudioContext||window.webkitAudioContext)();if(uiAudio.state==='suspended')uiAudio.resume().catch(()=>{})}catch(e){uiMuted=true}}
stage.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&e.target.closest('button,a,select'))uiSound('hover')});
stage.addEventListener('click',e=>{if(!e.isTrusted||!e.target.closest('button,a,select'))return;unlockUI();uiSound('click')},true);
stage.addEventListener('keydown',e=>{if(e.isTrusted&&(e.key==='Enter'||e.key===' ')){unlockUI();uiSound('click')}});
stage.querySelectorAll('[data-kx24]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.kx24)));legacyClose.addEventListener('click',classic);
document.getElementById('kx24-quality').addEventListener('change',e=>{window.KXRetroRoad?.setQuality(e.target.value);try{localStorage.setItem('kx24-quality',e.target.value)}catch(e){}optionStatus('AFFICHAGE '+e.target.options[e.target.selectedIndex].text+' (ARCADE)')});
function visibleMenu(){return !menu.classList.contains('hidden')&&menu.classList.contains('kx24-classic')}
document.addEventListener('keydown',e=>{if(!visibleMenu()||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select,textarea'))return;const k=e.key;if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' ','Escape'].includes(k))return;
 if(k==='Escape'){e.preventDefault();e.stopPropagation();showPage(screen==='radio'?radioReturn:'title',true);return}
 if(screen==='circuit'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k)){e.preventDefault();e.stopPropagation();setCourse(selected+(k==='ArrowDown'||k==='ArrowRight'?1:-1),true);return}
 if(screen==='circuit'&&(k==='Enter'||k===' ')&&e.target.closest('#kx24-course-list,body')&&!e.target.closest('.kx24-actions')){e.preventDefault();e.stopPropagation();launch();return}
 if(k==='Enter'||k===' '){if(!e.target.closest('button,a')){e.preventDefault();e.stopPropagation();action(screen==='title'?'play':screen==='radio'?'radio-back':'back')}return}
 const items=Array.from(stage.querySelector('[data-screen="'+screen+'"]').querySelectorAll('button:not(:disabled),a[href]'));if(!items.length)return;e.preventDefault();e.stopPropagation();let i=items.indexOf(document.activeElement);items[(i+(k==='ArrowRight'||k==='ArrowDown'?1:-1)+items.length)%items.length].focus({preventScroll:true});
},true);
document.getElementById('kx24-mode-label').textContent=isRetro?'ARCADE 16-BIT':'GRAND TOUR 3D';document.getElementById('kx24-course-mode').textContent=isRetro?'MODE ARCADE PSEUDO-3D':'MODE GRAND TOUR 3D';
let requested=new URLSearchParams(location.search).get('screen');classic();if(requested==='circuit')showPage('circuit');else if(requested==='radio')showPage('radio');else if(requested==='garage')showPage('garage');
window.addEventListener('resize',resize);document.addEventListener('fullscreenchange',resize);titleArt.addEventListener('load',()=>paintShowroom(performance.now()));fallback.addEventListener('load',()=>paintShowroom(performance.now()));
new MutationObserver(()=>{if(visibleMenu()){syncMode();resize()}}).observe(menu,{attributes:true,attributeFilter:['class']});
anim=requestAnimationFrame(tick);
window.KX24={get screen(){return screen},get mode(){return mode},get selected(){return selected},showPage,setCourse,fit};
})();
