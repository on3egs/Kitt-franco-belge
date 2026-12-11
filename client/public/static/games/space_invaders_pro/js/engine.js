'use strict';
/* NEBULA COMBAT ENGINE — modern arcade refit */
const CONFIG={maxFPS:60,maxEnemies:24,maxEnemyBullets:42,maxPlayerBullets:32,maxParticles:620,maxExplosions:18,maxAudioVoices:3,uiInterval:100};
let gameState='loading',currentJetson='ajx',selectedPilot=null,selectedDifficulty='Normal',selectedShip='vector',selectedWeapon='pulse';
let score=0,highScore=0,credits=0,health=100,maxHealth=100,specialCharge=0,combo=0,currentWave=1,totalWaves=10,enemiesDestroyed=0,playerLevel=1,nextLevelScore=1000,explosions=[],boss=null,lastBark=0;
let canvas,ctx,bgCanvas,bgCtx,loadingScreen,mainMenu,gameScreen,gameoverScreen,pauseScreen,howtoScreen,scoresScreen,victoryScreen,particles=[],stars=[],enemies=[],bullets=[],enemyBullets=[],powerups=[],arcadeMusic=null,menuMusic=null,oneShotAudio=null,arcadeSoundEnabled=true,renderScale=1,fxLastPlayed={};
const particlePool=[],bulletPool=[],enemyBulletPool=[],explosionPool=[],floaterPool=[];let floaters=[];
let uiLastUpdate=0;
let pausedAt=0;
let difficulty=getDifficultyLevel('Normal');
let totalEnemiesDestroyed=0;
const waveTarget=wave=>18+(wave-1)*3;
let bossDefeatedThisWave=false,grazeCount=0,lastGrazeNotice=0;
const perfStats={frames:0,lastFrameMs:0,maxFrameMs:0,particles:0,explosions:0,enemyBullets:0,enemies:0,bullets:0,peakParticles:0,peakExplosions:0,peakEnemyBullets:0,peakEnemies:0,peakBullets:0,fxQuality:1,safeMode:false,droppedFX:0,renderScale:1,heapUsedMB:null,rendererRSSMB:null};
const fxAudioPools={};
const renderCache={enemy:new Map(),player:new Map(),projectile:new Map(),scene:null,sceneKey:'',backgroundGradient:null,backgroundSize:''};
let safeMode=false,fxQuality=1,qualityLastCheck=0,qualityFrameBase=0,qualityDropCount=0,qualityRecentMaxFrameMs=0,stressRunning=false;
let transientPilotAudio=null,jingleNodes=[],gameRunId=0,scoreSavedRun=-1;
let keys={},pointerFiring=false,lastFrame=0,lastShot=0,lastSpawn=0,lastPowerup=0,gameTime=0,shake=0,powerMode='',powerModeUntil=0;
const SHIPS={vector:{name:'VECTOR MK-II',tag:'INTERCEPTEUR',color:'#5cf5ff',accent:'#2563ff',speed:15,armor:92,fire:1.08,special:'PHASE DASH'},bastion:{name:'BASTION AEGIS',tag:'CUIRASSÉ',color:'#65f5a0',accent:'#0a9b72',speed:10,armor:145,fire:.82,special:'AEGIS WALL'},phantom:{name:'PHANTOM X',tag:'FURTIF',color:'#d69aff',accent:'#7b3fe4',speed:17,armor:78,fire:1.18,special:'CLOAK'},nova:{name:'NOVA CARRIER',tag:'SUPPORT',color:'#ffb84e',accent:'#ff4f63',speed:12,armor:112,fire:.94,special:'NOVA BURST'}};
const WEAPONS={pulse:{name:'PULSE CANNON',icon:'✦',desc:'Tir rapide concentré',rate:130,damage:22,color:'#5cf5ff'},spread:{name:'TRI-BEAM',icon:'⟁',desc:'Trois projectiles en éventail',rate:235,damage:18,color:'#65f5a0'},rail:{name:'RAIL PIERCER',icon:'┃',desc:'Projectile perforant',rate:360,damage:62,color:'#d69aff',piercing:true},drone:{name:'DRONE SWARM',icon:'◇',desc:'Deux drones autonomes',rate:190,damage:15,color:'#ffb84e',drone:true}};
WEAPONS.plasma={name:'PLASMA NOVA',icon:'◎',desc:'Orbes lourds à double impact',rate:290,damage:48,color:'#ff71de',piercing:true};
const ARCH=[{type:'scout',hp:32,score:120,color:'#ff527d',accent:'#ffd2df',speed:72,size:20},{type:'fighter',hp:55,score:220,color:'#ffb84e',accent:'#fff0b3',speed:52,size:27},{type:'bomber',hp:130,score:480,color:'#b777ff',accent:'#efd9ff',speed:28,size:36},{type:'drone',hp:78,score:340,color:'#5cf5ff',accent:'#d7fbff',speed:44,size:25},{type:'kamikaze',hp:26,score:300,color:'#ff3b30',accent:'#ffe08a',speed:96,size:18},{type:'elite',hp:175,score:620,color:'#ff8c1a',accent:'#fff6e0',speed:40,size:31}];
const player={x:0,y:0,w:58,h:54,invuln:0};
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function kxSet(id,p,v){const n=$(id);if(n)n[p]=v} function ship(){return SHIPS[selectedShip]||SHIPS.vector}
function initGame(j='ajx'){if(window.__nebulaReady)return;window.__nebulaReady=true;currentJetson=j;safeMode=j==='ajx'||/arm|aarch|jetson/i.test(navigator.userAgent)||((navigator.deviceMemory||8)<=4);fxQuality=safeMode?.72:1;loadingScreen=$('loading-screen');mainMenu=$('main-menu');gameScreen=$('game-screen');gameoverScreen=$('gameover-screen');pauseScreen=$('pause-screen');howtoScreen=$('howto-screen');scoresScreen=$('scores-screen');victoryScreen=$('victory-screen');canvas=$('game-canvas');bgCanvas=$('bg-canvas');ctx=canvas.getContext('2d');bgCtx=bgCanvas.getContext('2d');resizeCanvas();addEventListener('resize',resizeCanvas);stars=Array.from({length:safeMode?120:180},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,z:.2+Math.random()*1.2}));perfStats.safeMode=safeMode;perfStats.fxQuality=fxQuality;buildLoadout();buildDifficultyPicker();bindInputs();buildPilots();syncSoundButtons();setTimeout(()=>{loadingScreen?.classList.add('hidden');mainMenu?.classList.remove('hidden');gameState='menu';const q=new URLSearchParams(location.search);if(q.has('stress'))setTimeout(()=>window.__nebulaStress({frames:Number(q.get('stressFrames'))||undefined}),700)},350);requestAnimationFrame(loop)}
function resizeCanvas(){if(!canvas)return;renderScale=innerWidth>=1800?.72:innerWidth>=1300?.86:1;[canvas,bgCanvas].forEach(c=>{c.width=Math.max(1,Math.floor(innerWidth*renderScale));c.height=Math.max(1,Math.floor(innerHeight*renderScale));c.style.width='100vw';c.style.height='100vh'});ctx?.setTransform(renderScale,0,0,renderScale,0,0);bgCtx?.setTransform(renderScale,0,0,renderScale,0,0);renderCache.enemy.clear();renderCache.player.clear();renderCache.projectile.clear();renderCache.scene=null;renderCache.sceneKey='';renderCache.backgroundSize='';renderCache.backgroundGradient=null;perfStats.renderScale=renderScale;if(!player.x)player.x=innerWidth/2;player.x=clamp(player.x,34,innerWidth-34);player.y=clamp(player.y,innerHeight*.42,innerHeight-44)}
function buildLoadout(){const p=$('pilot-preview');if(!p||$('ship-loadout'))return;const box=document.createElement('div');box.id='ship-loadout';box.innerHTML='<div class="loadout-title">CHÂSSIS & ARMEMENT <span>CONFIGURATION ACTIVE</span></div><div class="ship-grid"></div><div class="weapon-grid"></div>';p.appendChild(box);const sg=box.querySelector('.ship-grid'),wg=box.querySelector('.weapon-grid');sg.innerHTML=Object.entries(SHIPS).map(([id,s])=>`<button class="ship-option ${id===selectedShip?'active':''}" data-ship="${id}"><i style="--ship:${s.color}">${id==='vector'?'◈':id==='bastion'?'⬢':id==='phantom'?'◇':'✦'}</i><b>${s.name}</b><small>${s.tag} · ARM ${s.armor}</small></button>`).join('');wg.innerHTML=Object.entries(WEAPONS).map(([id,w])=>`<button class="weapon-option ${id===selectedWeapon?'active':''}" data-weapon="${id}"><b style="color:${w.color}">${w.icon} ${w.name}</b><small>${w.desc}</small></button>`).join('');sg.querySelectorAll('[data-ship]').forEach(b=>b.onclick=()=>{selectedShip=b.dataset.ship;sg.querySelectorAll('.active').forEach(x=>x.classList.remove('active'));b.classList.add('active');updateUI()});wg.querySelectorAll('[data-weapon]').forEach(b=>b.onclick=()=>{selectedWeapon=b.dataset.weapon;wg.querySelectorAll('.active').forEach(x=>x.classList.remove('active'));b.classList.add('active')})}
function buildPilots(){const g=$('pilot-grid');if(!g)return;g.innerHTML='';getUnlockedPilots().forEach(p=>{const b=document.createElement('button');b.className='pilot-card';b.dataset.pilotId=p.id;b.innerHTML=`<img src="${p.portrait}" alt=""><span>${p.name}</span><small>${p.specialAbility||'TACTIQUE'}</small>`;b.onclick=()=>{selectPilot(p);try{localStorage.setItem('spaceInvadersPro.selectedPilot',p.id)}catch{}playVoice(p.id)};g.appendChild(b)});let savedId;try{savedId=localStorage.getItem('spaceInvadersPro.selectedPilot')}catch{}const pilots=getUnlockedPilots();selectPilot(pilots.find(p=>p.id===savedId)||pilots[0]||PILOTS[0])}
const firingPointers = new Set();
let steeringPointer = null;

function clearCombatInput() {
  keys = {};
  pointerFiring = false;
  firingPointers.clear();
  steeringPointer = null;
  $('mobile-fire')?.classList.remove('firing');
}

function aimAtPointer(event) {
  const box = canvas.getBoundingClientRect();
  player.x = clamp(event.clientX - box.left, 35, innerWidth - 35);
  player.y = clamp(event.clientY - box.top, innerHeight * .42, innerHeight - 44);
}

function bindInputs() {
  const actions = [
    ['btn-continue', startGame], ['btn-start', startGame], ['btn-restart', restartGame],
    ['btn-menu', () => showScreen('menu')], ['btn-gameover-scores', () => showScreen('scores')],
    ['btn-howto', () => showScreen('howto')], ['btn-scores', () => showScreen('scores')],
    ['btn-close-howto', () => showScreen('menu')], ['btn-close-scores', () => showScreen('menu')],
    ['btn-resume', () => togglePause()], ['btn-quit', () => showScreen('menu')],
    ['mobile-special', activateSpecial], ['mobile-pause', () => togglePause()],
    ['mobile-fullscreen', toggleGameFullscreen], ['mobile-audio', toggleArcadeSound],
    ['btn-settings', toggleArcadeSound], ['voice-btn', () => selectedPilot && playStory(selectedPilot.id)],
  ];
  for (const [id, action] of actions) $(id)?.addEventListener('click', action);
  addEventListener('keydown', handleKeyDown);
  addEventListener('keyup', e => { delete keys[e.code]; });

  const fireButton = $('mobile-fire');
  const beginFire = (event, control) => {
    if (gameState !== 'playing' || event.button !== 0) return;
    firingPointers.add(event.pointerId);
    if (control === fireButton) {
      fireButton.classList.add('firing');
      try { control.setPointerCapture(event.pointerId); } catch { /* point déjà relâché */ }
    }
    unlockArcadeAudio();
    fireBullet();
  };
  fireButton?.addEventListener('pointerdown', event => beginFire(event, fireButton));
  fireButton?.addEventListener('click', event => {
    if (event.detail === 0 && gameState === 'playing') fireBullet();
  });
  const release = event => {
    firingPointers.delete(event.pointerId);
    if (steeringPointer === event.pointerId) steeringPointer = null;
    if (!firingPointers.size) fireButton?.classList.remove('firing');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    addEventListener(type, release);
  }
  canvas.addEventListener('pointerdown', event => {
    if (gameState !== 'playing' || event.button !== 0) return;
    if (event.pointerType === 'touch') {
      if (steeringPointer !== null) return;
      steeringPointer = event.pointerId;
      try { canvas.setPointerCapture(event.pointerId); } catch { /* point déjà relâché */ }
      aimAtPointer(event);
    } else {
      aimAtPointer(event);
      beginFire(event, canvas);
    }
  });
  canvas.addEventListener('pointermove', event => {
    if (gameState === 'playing' && (event.pointerType !== 'touch' || steeringPointer === event.pointerId)) {
      aimAtPointer(event);
    }
  });
  const suspend = () => {
    clearCombatInput();
    if (gameState === 'playing') togglePause(false);
  };
  addEventListener('blur', suspend);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      suspend();
      stopArcadeAudio();
      stopMenuAudio();
    } else if (gameState === 'menu') {
      startMenuAudio();
    }
  });
  addEventListener('pointerdown', unlockArcadeAudio, { passive:true });
}

function handleKeyDown(event) {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
  const { code, repeat } = event;
  if (code === 'Escape' && !repeat) {
    if (gameState === 'playing' || gameState === 'paused') togglePause();
    else if (gameState === 'howto' || gameState === 'scores') showScreen('menu');
    return;
  }
  if (gameState !== 'playing') return;
  if (code === 'Space' && target?.closest('button, a[href], [role="button"]')) return;
  keys[code] = true;
  if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
  if (code.startsWith('Shift') && !repeat) activateSpecial();
}

function buildDifficultyPicker() {
  const group = $('difficulty-buttons');
  if (!group) return;
  const descriptions = {
    Facile: 'Tirs espacés', Normal: 'Rythme équilibré', Difficile: 'Assauts rapides',
    Expert: 'Escadrons renforcés', Insane: 'Pression maximale',
  };
  for (const mode of DIFFICULTY_LEVELS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'difficulty-btn';
    button.dataset.difficulty = mode.name;
    const label = document.createElement('strong');
    label.textContent = mode.name === 'Insane' ? 'Extrême' : mode.name;
    const detail = document.createElement('small');
    detail.textContent = descriptions[mode.name];
    button.append(label, detail);
    button.addEventListener('click', () => selectDifficulty(mode.name));
    group.appendChild(button);
  }
  let saved;
  try { saved = localStorage.getItem('spaceInvadersPro.difficulty'); } catch { /* facultatif */ }
  selectDifficulty(saved || 'Normal');
}

function selectPilot(p){selectedPilot=p;kxSet('preview-name','textContent',p.name);kxSet('preview-quote','textContent',p.quote||'');kxSet('preview-ship','textContent',ship().name);kxSet('preview-ability','textContent',ship().special);kxSet('preview-story-text','textContent',p.story||'');const i=$('preview-portrait');if(i)i.src=p.portrait;document.querySelectorAll('.pilot-card').forEach(c=>c.classList.toggle('selected',c.dataset.pilotId===p.id));updateUI()}
function selectDifficulty(name) {
  selectedDifficulty = getDifficultyLevel(name)?.name || 'Normal';
  for (const button of document.querySelectorAll('.difficulty-btn')) {
    const active = button.dataset.difficulty === selectedDifficulty;
    button.classList.toggle('selected', active);
    button.setAttribute('aria-pressed', String(active));
  }
  try { localStorage.setItem('spaceInvadersPro.difficulty', selectedDifficulty); } catch { /* facultatif */ }
}
function updateUI(force=false){const now=performance.now();if(!force&&now-uiLastUpdate<CONFIG.uiInterval)return;uiLastUpdate=now;kxSet('hud-pilot-name','textContent',selectedPilot?.name||'PILOTE');const i=$('hud-pilot-img');if(i&&selectedPilot)i.src=selectedPilot.portrait;kxSet('score-value','textContent',Math.floor(score).toLocaleString());kxSet('level-value','textContent',playerLevel);kxSet('credits-value','textContent',credits.toLocaleString());kxSet('health-value','textContent',`${Math.round(clamp(health/maxHealth*100,0,100))}%`);const h=$('health-fill');if(h)h.style.width=`${clamp(health/maxHealth*100,0,100)}%`;const s=$('special-fill');if(s)s.style.width=`${specialCharge}%`;kxSet('wave-value','textContent',`${currentWave}/${totalWaves}`);
  kxSet('wave-objective','textContent',boss?'BOSS':`${enemiesDestroyed}/${waveTarget(currentWave)}`);
  const ready=specialCharge>=100;
  const button=$('mobile-special');
  if(button && button.dataset.ready!==String(ready)){
    button.dataset.ready=String(ready);
    button.setAttribute('aria-disabled',String(!ready));
  }
}
function showScreen(n){gameState=n;clearCombatInput();gameScreen.inert=false;stopArcadeAudio();exitGameFullscreen();[mainMenu,howtoScreen,scoresScreen,gameScreen,gameoverScreen,pauseScreen,victoryScreen].forEach(x=>x?.classList.add('hidden'));if(n==='menu'){mainMenu?.classList.remove('hidden');startMenuAudio();$('btn-start')?.focus({preventScroll:true})}if(n==='howto')howtoScreen?.classList.remove('hidden');if(n==='scores'){scoresScreen?.classList.remove('hidden');if(typeof updateScoresDisplay==='function')updateScoresDisplay('top')}}
function clearActive(list,pool){const cap=pool===particlePool?CONFIG.maxParticles:pool===bulletPool?CONFIG.maxPlayerBullets:pool===enemyBulletPool?CONFIG.maxEnemyBullets:CONFIG.maxExplosions;while(list.length){const item=list.pop();if(pool.length<cap)pool.push(item)}}
function startGame(){difficulty=getDifficultyLevel(selectedDifficulty)||getDifficultyLevel('Normal');clearCombatInput();gameScreen.inert=false;gameTime=totalEnemiesDestroyed=lastShot=lastBark=lastGrazeNotice=shake=0;floaters.length=0;bossDefeatedThisWave=false;grazeCount=0;player.invuln=1500;[gameoverScreen,pauseScreen,victoryScreen].forEach(el=>el?.classList.add('hidden'));stopArcadeAudio();stopMenuAudio();gameRunId++;scoreSavedRun=-1;mainMenu?.classList.add('hidden');gameScreen?.classList.remove('hidden');gameState='playing';score=credits=0;currentWave=1;playerLevel=1;nextLevelScore=1000;enemiesDestroyed=0;boss=null;clearActive(explosions,explosionPool);clearActive(particles,particlePool);clearActive(bullets,bulletPool);clearActive(enemyBullets,enemyBulletPool);specialCharge=0;health=maxHealth=ship().armor;combo=0;powerMode='';powerModeUntil=0;enemies=[];powerups=[];player.x=innerWidth/2;player.y=innerHeight-100;lastSpawn=performance.now();lastPowerup=performance.now();updateUI(true);canvas.focus();enterGameFullscreen();startArcadeAudio();playArcadeJingle('start')}
function restartGame(){startGame()}
function togglePause(focus=true){
  if(gameState==='playing'){
    clearCombatInput();
    gameState='paused';pausedAt=performance.now();
    gameScreen.inert=true;
    pauseScreen?.classList.remove('hidden');arcadeMusic?.pause();
    if(focus)$('btn-resume')?.focus({preventScroll:true});
  }
  else if(gameState==='paused'){
    const gap=performance.now()-pausedAt;
    lastSpawn+=gap;lastShot+=gap;lastPowerup+=gap;
    if(powerModeUntil)powerModeUntil+=gap;
    enemies.forEach(e=>e.lastShot+=gap);if(boss)boss.lastShot+=gap;
    gameState='playing';pauseScreen?.classList.add('hidden');gameScreen.inert=false;canvas.focus({preventScroll:true});startArcadeAudio();
  }
}
function activateSpecial(){if(gameState!=='playing'||specialCharge<100)return;specialCharge=0;player.invuln=ship().special==='AEGIS WALL'?5200:4200;shake=14;audioFx('special',ship().special);if(ship().special==='NOVA BURST')enemies.forEach(e=>e.hp-=130);else if(ship().special!=='CLOAK')enemies.forEach(e=>{if(Math.hypot(e.x-player.x,e.y-player.y)<innerWidth*.55)e.hp-=110});burst(player.x,player.y,ship().color,38)}
function fireBullet(){const w=WEAPONS[selectedWeapon]||WEAPONS.pulse,now=performance.now();if(now-lastShot<w.rate/ship().fire||bullets.length>=CONFIG.maxPlayerBullets)return;lastShot=now;audioFx('shoot',selectedWeapon);const spread=powerMode==='spread'||selectedWeapon==='spread',a=spread?[-.22,-.11,0,.11,.22]:w.drone?[-.18,.18]:[0],damage=w.damage*(selectedPilot?.stats?.damage||10)/10*(powerMode==='overdrive'?2:1);a.forEach(v=>{if(bullets.length>=CONFIG.maxPlayerBullets)return;const b=bulletPool.pop()||{};Object.assign(b,{x:player.x,y:player.y-30,vx:Math.sin(v)*520,vy:-900,r:selectedWeapon==='plasma'?10:powerMode==='overdrive'?6:5,homing:!!w.drone,hitIds:new Set(),damage,color:powerMode==='overdrive'?'#fff2a8':w.color,piercing:w.piercing||powerMode==='overdrive',dead:false});bullets.push(b)})}
const POWERUPS={spread:{label:'TRI-BEAM',color:'#65f5a0',duration:9000},overdrive:{label:'OVERDRIVE',color:'#ffb84e',duration:8500},bomb:{label:'NOVA BOMB',color:'#ff527d',duration:0},shield:{label:'SHIELD',color:'#5cf5ff',duration:7000},repair:{label:'RÉPARATION',color:'#7dffa8',duration:0}};
function spawnBoss(){const hp=Math.round((2600+currentWave*420)*difficulty.bossHealthMultiplier);boss={x:innerWidth/2,y:-110,hp,maxHp:hp,size:74,color:'#ff3158',phase:0,lastShot:performance.now()+900};pilotBark('Alerte ! Boss détecté !');showNotification('BOSS // KARR OMEGA');}
function spawnEnemy(){if(enemies.length>=CONFIG.maxEnemies)return;const roll=Math.random();let a=ARCH[0];if(currentWave>=4&&roll<.12)a=ARCH[5];else if(currentWave>=2&&roll<.30)a=ARCH[4];else a=ARCH[Math.floor(Math.random()*4)];const sc=1+(currentWave-1)*.12;enemies.push({type:a.type,accent:a.accent,x:35+Math.random()*(innerWidth-70),y:-50,hp:a.hp*sc,maxHp:a.hp*sc,size:a.size,color:a.color,speed:a.speed*(1+currentWave*.04)*(difficulty.enemySpeed/.7),phase:Math.random()*7,lastShot:performance.now()+800+Math.random()*1500,score:a.score,dead:false})}
function spawnPowerup(){if(powerups.length>=2||gameState!=='playing')return;const types=Object.keys(POWERUPS),type=types[Math.floor(Math.random()*types.length)];powerups.push({x:34+Math.random()*(innerWidth-68),y:-30,type,angle:0,vy:72+Math.random()*35,color:POWERUPS[type].color})}
function collectPowerup(p){const spec=POWERUPS[p.type];audioFx('bonus',p.type);showNotification(`${spec.label} ACTIVÉ`);burst(p.x,p.y,p.color,30);if(p.type==='bomb'){for(let i=enemies.length-1;i>=0;i--)destroyEnemyAt(i);if(boss){boss.hp=Math.max(1,boss.hp-700);megaExplosion(boss.x,boss.y,'#5cf5ff')}clearActive(enemyBullets,enemyBulletPool);shake=16;return}if(p.type==='repair'){health=Math.min(maxHealth,health+22);addFloater(player.x,player.y-46,'+22 VIE','#7dffa8',16);return}powerMode=p.type;powerModeUntil=performance.now()+spec.duration;if(p.type==='shield')player.invuln=spec.duration;if(p.type==='overdrive')specialCharge=100}
function enterGameFullscreen(){const root=document.documentElement;let embedded=false;try{embedded=window.self!==window.top}catch(_){embedded=true}try{if(!embedded&&!document.fullscreenElement&&root.requestFullscreen)root.requestFullscreen({navigationUI:'hide'}).catch(()=>{});else if(!embedded&&!document.fullscreenElement&&root.webkitRequestFullscreen)root.webkitRequestFullscreen()}catch(_){ }gameScreen?.classList.add('game-immersive')}
function exitGameFullscreen(){gameScreen?.classList.remove('game-immersive');try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});else if(document.webkitFullscreenElement&&document.webkitExitFullscreen)document.webkitExitFullscreen()}catch(_){}}
function toggleGameFullscreen(){if(document.fullscreenElement||document.webkitFullscreenElement||gameScreen?.classList.contains('game-immersive'))exitGameFullscreen();else enterGameFullscreen()}
function addExplosion(x,y,color,life=720,r=8,flash=1,primary=true){const cap=safeMode?(fxQuality<.55?10:14):CONFIG.maxExplosions;if(explosions.length>=cap){const old=explosions.findIndex(e=>!e.primary);const remove=old>=0?old:0;const recycled=explosions.splice(remove,1)[0];if(recycled)explosionPool.push(recycled);perfStats.droppedFX++}const e=explosionPool.pop()||{};Object.assign(e,{x,y,color,life,max:life,r,flash,primary});explosions.push(e)}
function megaExplosion(x,y,c){addExplosion(x,y,c);const pressure=particles.length/CONFIG.maxParticles;const safety=safeMode?.68:1;const scale=(pressure>.72?.42:pressure>.5?.68:1)*safety;burst(x,y,'#fff4b0',Math.round(24*scale));burst(x,y,'#ffb52e',Math.round(16*scale));burst(x,y,'#ff3b52',Math.round(9*scale));shake=Math.max(shake,safeMode?12:18);audioFx('explode',c)}
function impactExplosion(x,y,c){addExplosion(x,y,c,260,5,.45,false);burst(x,y,c,Math.round(6*Math.min(1,fxQuality+.15)));audioFx('hit',c)}
function burst(x,y,c,n=14){const cap=Math.max(120,Math.round(CONFIG.maxParticles*(safeMode?Math.min(1,fxQuality):1)));const room=Math.max(0,cap-particles.length);const count=Math.min(n,room);if(count<n)perfStats.droppedFX+=n-count;for(let i=0;i<count;i++){const p=particlePool.pop()||{};Object.assign(p,{x,y,vx:(Math.random()-.5)*260,vy:(Math.random()-.5)*260,life:450+Math.random()*550,max:1000,size:1+Math.random()*5,color:c});particles.push(p)}}
function releaseParticle(p){if(particlePool.length<CONFIG.maxParticles)particlePool.push(p)}
function addFloater(x,y,text,color='#fff',size=15){if(floaters.length>=24)floaters.shift();const f=floaterPool.pop()||{};Object.assign(f,{x:clamp(x,40,innerWidth-40),y,text:String(text),color,life:950,max:950,size});floaters.push(f)}
function drawFloaters(){if(!floaters.length)return;ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';for(let i=0;i<floaters.length;i++){const f=floaters[i],a=clamp(f.life/f.max,0,1);ctx.globalAlpha=a;ctx.font=`bold ${f.size}px monospace`;ctx.fillStyle=f.color;ctx.fillText(f.text,f.x,f.y)}ctx.restore();ctx.globalAlpha=1}
function releaseBullet(b){if(bulletPool.length<CONFIG.maxPlayerBullets)bulletPool.push(b)}
function releaseEnemyBullet(b){if(enemyBulletPool.length<CONFIG.maxEnemyBullets)enemyBulletPool.push(b)}
function enemyShot(x,y,vx,vy,r,color,damage){if(enemyBullets.length>=CONFIG.maxEnemyBullets)return;const b=enemyBulletPool.pop()||{};Object.assign(b,{x,y,vx,vy,r,color,damage,grazed:false});enemyBullets.push(b)}
function destroyEnemyAt(index){const e=enemies[index];if(!e||e.dead)return false;e.dead=true;const gained=Math.round(e.score*(1+Math.min(combo,30)*.04));score+=gained;credits+=Math.ceil(e.score/80*difficulty.creditsMultiplier);combo++;enemiesDestroyed++;totalEnemiesDestroyed++;addFloater(e.x,e.y,'+'+gained.toLocaleString('fr-FR'),e.accent||'#fff');if(combo>0&&combo%10===0){const bonus=combo*15;score+=bonus;addFloater(player.x,player.y-52,`COMBO x${combo} // +${bonus}`,'#ff71de',18);showNotification(`COMBO x${combo} // BONUS +${bonus}`);audioFx('combo');if(typeof SFX!=='undefined')SFX.combo?.()}if(Math.random()<.13&&powerups.length<3){const type=['shield','overdrive','spread','bomb','repair'][Math.floor(Math.random()*5)];powerups.push({x:e.x,y:e.y,type,angle:0,vy:75,color:POWERUPS[type].color})}megaExplosion(e.x,e.y,e.color);pilotBark(['Prends ça !','Et voilà !','Dans ta face, métal !','Yahou ! Cible pulvérisée !'][Math.floor(Math.random()*4)]);const last=enemies.pop();if(index<enemies.length)enemies[index]=last;return true}
/*
 * Mise à jour déterministe : les anciennes boucles splice/forEach restent
 * documentées dans l'historique mais cette version est celle appelée par le
 * moteur. Chaque entité morte est retirée une seule fois, par index inverse.
 */
function update(dt){
  const sec=dt/1000,now=performance.now(),s=ship(),goal=waveTarget(currentWave),cadence=difficulty.spawnRate/1500;
  gameTime+=dt; player.invuln=Math.max(0,player.invuln-dt);
  if(powerMode&&now>powerModeUntil){powerMode='';showNotification('BONUS TERMINÉ')}
  // ZQSD est le repère AZERTY local ; WASD et les flèches restent compatibles.
  const dx=(keys.ArrowRight||keys.KeyD?1:0)-(keys.ArrowLeft||keys.KeyQ||keys.KeyA?1:0),dy=(keys.ArrowDown||keys.KeyS?1:0)-(keys.ArrowUp||keys.KeyZ||keys.KeyW?1:0);
  const inputScale=Math.max(1,Math.hypot(dx,dy));
  player.x=clamp(player.x+dx/inputScale*s.speed*55*sec,34,innerWidth-34);player.y=clamp(player.y+dy/inputScale*s.speed*55*sec,innerHeight*.42,innerHeight-44);
  if(pointerFiring||firingPointers.size||keys.Space)fireBullet();
  if(enemiesDestroyed+enemies.length<goal&&now-lastSpawn>Math.max(180,(590-currentWave*26)*cadence)){spawnEnemy();lastSpawn=now}
  if(now-lastPowerup>7000){spawnPowerup();lastPowerup=now}
  if(boss){boss.y=Math.min(150,boss.y+90*sec);boss.x=innerWidth/2+Math.sin(now/900)*Math.min(innerWidth*.28,220);if(now>boss.lastShot){for(let k=-1;k<=1;k++)enemyShot(boss.x+k*34,boss.y+boss.size/2,k*85,260+currentWave*10,8,'#ff3158',15);boss.phase++;boss.lastShot=now+(boss.hp<boss.maxHp*.4?620:950);if(boss.phase%3===0){for(let k=0;k<9;k++){const angle=Math.PI*(.15+k*.0875);enemyShot(boss.x,boss.y,Math.cos(angle)*190,Math.sin(angle)*220,6,'#ffb84e',12)}}}}

  for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];if(e.dead){enemies.splice(i,1);continue}if(e.hp<=0){destroyEnemyAt(i);continue}if(e.type==='kamikaze'&&e.y>40){e.x+=clamp((player.x-e.x)*3.2,-260,260)*sec;e.y+=e.speed*2.1*sec;if(!e.warned){e.warned=true;audioFx('alarm');addFloater(e.x,e.y-24,'!!','#ff3b30')}}else{e.y+=e.speed*sec;e.x+=Math.sin(now/650+e.phase)*18*sec}if(e.type!=='kamikaze'&&now>e.lastShot&&e.y>30){enemyShot(e.x,e.y+e.size/2,(player.x-e.x)*.08,220+currentWave*8,5,e.color,8);e.lastShot=now+(1300+Math.random()*1700)*cadence}if(e.y>innerHeight+70){enemies.splice(i,1);health-=8}}
  for(let i=powerups.length-1;i>=0;i--){const p=powerups[i];p.y+=p.vy*sec;p.angle+=sec*3.2;if(Math.hypot(p.x-player.x,p.y-player.y)<42){collectPowerup(p);powerups.splice(i,1)}else if(p.y>innerHeight+45)powerups.splice(i,1)}
  for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];if(b.homing){const target=boss||enemies.find(e=>e.y<b.y&&!e.dead);if(target)b.vx+=(clamp((target.x-b.x)*5,-360,360)-b.vx)*Math.min(1,sec*8)}b.x+=b.vx*sec;b.y+=b.vy*sec;if(b.y<-70||b.x<-80||b.x>innerWidth+80){bullets.splice(i,1);releaseBullet(b)}}
  for(let i=enemyBullets.length-1;i>=0;i--){const b=enemyBullets[i];b.x+=b.vx*sec;b.y+=b.vy*sec;if(b.y>innerHeight+20){enemyBullets.splice(i,1);releaseEnemyBullet(b);continue}const distance=Math.hypot(b.x-player.x,b.y-player.y);if(distance<32&&player.invuln<=0){enemyBullets.splice(i,1);releaseEnemyBullet(b);health-=b.damage;combo=0;shake=9;audioFx('damage');burst(player.x,player.y,'#ff4068',12)}else if(!b.grazed&&distance>=32&&distance<56&&b.y>=player.y-10&&player.invuln<=0){b.grazed=true;grazeCount++;score+=35*currentWave;specialCharge=Math.min(100,specialCharge+2);burst(player.x,player.y,'#5cf5ff',4);if(now-lastGrazeNotice>1200){lastGrazeNotice=now;showNotification('ESQUIVE PRÉCISE // +'+35*currentWave)}}}

  for(let bi=bullets.length-1;bi>=0;bi--){const b=bullets[bi];if(b.dead)continue;if(boss&&(!b.hitIds||!b.hitIds.has(boss))&&Math.hypot(b.x-boss.x,b.y-boss.y)<boss.size+b.r){b.hitIds?.add(boss);boss.hp-=b.damage;impactExplosion(b.x,b.y,'#ff6688');const bossDestroyed=boss.hp<=0;if(bossDestroyed){bossDefeatedThisWave=true;score+=5000;credits+=80;megaExplosion(boss.x,boss.y,'#ffe16b');pilotBark('Boss pulvérisé ! On continue !');showNotification('BOSS DÉTRUIT // +5000');boss=null}if(!b.piercing){bullets.splice(bi,1);releaseBullet(b);continue}if(bossDestroyed)break}
    // A piercing round still checks enemies when there is no boss.
    for(let ei=enemies.length-1;ei>=0;ei--){const e=enemies[ei];if(e.dead||b.hitIds?.has(e)||Math.hypot(b.x-e.x,b.y-e.y)>=e.size+b.r)continue;b.hitIds?.add(e);e.hp-=b.damage;burst(b.x,b.y,b.color,5);if(!b.piercing){bullets.splice(bi,1);releaseBullet(b)}if(e.hp<=0)destroyEnemyAt(ei);if(!b.piercing)break}
  }
  for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*sec;p.y+=p.vy*sec;p.life-=dt;if(p.life<=0){particles.splice(i,1);releaseParticle(p)}}
  for(let i=floaters.length-1;i>=0;i--){const f=floaters[i];f.y-=46*sec;f.life-=dt;if(f.life<=0){floaters.splice(i,1);if(floaterPool.length<32)floaterPool.push(f)}}
  for(let i=explosions.length-1;i>=0;i--){const e=explosions[i];e.life-=dt;e.r+=dt*.24;e.flash=Math.max(0,e.flash-dt*.004);if(e.life<=0){explosions.splice(i,1);if(explosionPool.length<CONFIG.maxExplosions)explosionPool.push(e)}}
  if(score>=nextLevelScore){playerLevel++;nextLevelScore+=Math.round(1000+playerLevel*650);specialCharge=100;pilotBark(['Niveau '+playerLevel+' atteint !','On passe à la vitesse supérieure !','Ça devient sérieux !'][playerLevel%3]);showNotification('NIVEAU '+playerLevel+' // PUISSANCE AUGMENTÉE')}
  specialCharge=clamp(specialCharge+dt*.012,0,100);
  if(enemiesDestroyed>=goal&&enemies.length===0&&health>0){
    if(currentWave%3===0&&!bossDefeatedThisWave&&!boss)spawnBoss();
    if(!boss&&(currentWave%3!==0||bossDefeatedThisWave)){
      if(currentWave>=totalWaves){completeCampaign();return}
      currentWave++;enemiesDestroyed=0;bossDefeatedThisWave=false;
      health=Math.min(maxHealth,health+12);combo=0;
      clearActive(enemyBullets,enemyBulletPool);lastSpawn=now;lastPowerup=now;
      showNotification('VAGUE '+currentWave+' // ARMURE RESTAURÉE');
    }
  }
  if(health<=0)endGame();updateUI();perfStats.particles=particles.length;perfStats.explosions=explosions.length;perfStats.enemyBullets=enemyBullets.length;
}

function buildSceneLayer(w,h){
  const rw=Math.max(480,Math.floor(w*renderScale)),rh=Math.max(320,Math.floor(h*renderScale)),key=`${rw}x${rh}`;
  if(renderCache.scene&&renderCache.sceneKey===key)return renderCache.scene;
  const c=document.createElement('canvas');c.width=rw;c.height=rh;const x=c.getContext('2d'),horizon=rh*.42;
  let g=x.createLinearGradient(0,0,rw,rh);g.addColorStop(0,'#020312');g.addColorStop(.34,'#07143a');g.addColorStop(.68,'#120b35');g.addColorStop(1,'#21051f');x.fillStyle=g;x.fillRect(0,0,rw,rh);
  x.save();x.globalCompositeOperation='screen';
  g=x.createRadialGradient(rw*.16,rh*.28,0,rw*.16,rh*.28,rw*.58);g.addColorStop(0,'rgba(45,180,255,.19)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,rw,rh);
  g=x.createRadialGradient(rw*.84,rh*.58,0,rw*.84,rh*.58,rw*.52);g.addColorStop(0,'rgba(226,36,137,.16)');g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(0,0,rw,rh);x.restore();
  x.strokeStyle='rgba(92,245,255,.075)';x.lineWidth=1;
  for(let gx=0;gx<rw;gx+=Math.max(54,rw/18)){x.beginPath();x.moveTo(rw/2+(gx-rw/2)*.12,horizon);x.lineTo(gx,rh);x.stroke()}
  for(let i=1;i<=12;i++){const q=i/12,y=horizon+(rh-horizon)*q*q;x.globalAlpha=.035+.08*q;x.beginPath();x.moveTo(0,y);x.lineTo(rw,y);x.stroke()}x.globalAlpha=1;
  x.fillStyle='rgba(1,2,13,.36)';x.fillRect(0,rh*.78,rw,rh*.22);
  renderCache.scene=c;renderCache.sceneKey=key;return c;
}
function drawBackground(dt){
  const w=innerWidth,h=innerHeight;bgCtx.clearRect(0,0,w,h);bgCtx.drawImage(buildSceneLayer(w,h),0,0,w,h);
  for(let i=0;i<stars.length;i++){const s=stars[i];s.y+=s.z*dt*(.035+.018*fxQuality);if(s.y>h)s.y=-4;const streak=1+s.z*3;bgCtx.fillStyle=`rgba(150,220,255,${.22+s.z*.32})`;bgCtx.fillRect(s.x,s.y,1+s.z,streak);if(s.z>.95&&fxQuality>.55){bgCtx.globalAlpha=.22;bgCtx.fillRect(s.x-2,s.y-4,1,speedLineLength(s));bgCtx.globalAlpha=1}}
  const pulse=.18+.10*Math.sin(gameTime*.002);bgCtx.fillStyle=`rgba(92,245,255,${pulse})`;bgCtx.fillRect(0,h*.42,w,1);
}
function speedLineLength(s){return 3+s.z*7}
function drawPowerups(){powerups.forEach(p=>{const s=15+Math.sin(gameTime*.008+p.angle)*2;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.shadowColor=p.color;ctx.shadowBlur=24;ctx.strokeStyle=p.color;ctx.lineWidth=2;ctx.fillStyle=`${p.color}22`;ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*.72,-s*.35);ctx.lineTo(s*.72,s*.35);ctx.lineTo(0,s);ctx.lineTo(-s*.72,s*.35);ctx.lineTo(-s*.72,-s*.35);ctx.closePath();ctx.fill();ctx.stroke();ctx.rotate(-p.angle*2);ctx.fillStyle=p.color;ctx.font='bold 8px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(p.type==='bomb'?'B':p.type==='shield'?'S':p.type==='spread'?'3':'⚡',0,0);ctx.restore()})}
function drawExplosions(){const crowded=explosions.length>4||particles.length>220;explosions.forEach(e=>{const a=Math.max(0,e.life/e.max),glow=e.primary&&!crowded&&fxQuality>.58;ctx.save();ctx.globalAlpha=a;if(glow)ctx.globalCompositeOperation='lighter';ctx.strokeStyle=e.color;ctx.lineWidth=e.primary?5+10*a:3+5*a;if(glow){ctx.shadowColor='#ff6b2c';ctx.shadowBlur=22*fxQuality}ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,Math.PI*2);ctx.stroke();if(e.primary){ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(e.x,e.y,e.r*1.35,e.r*.55,.3,0,Math.PI*2);ctx.stroke();}ctx.fillStyle=e.primary?'#ffb52e':e.color;ctx.beginPath();ctx.arc(e.x,e.y,Math.max(2,e.r*(e.primary?.25:.16)),0,Math.PI*2);ctx.fill();if(e.flash>0&&e.primary){ctx.fillStyle='#fff';ctx.globalAlpha=e.flash*.6;ctx.beginPath();ctx.arc(e.x,e.y,e.r*.55,0,Math.PI*2);ctx.fill()}ctx.restore()})}
function makeEnemySprite(type='scout',color='#ff527d',accent='#fff',size=22){const key=`${type}:${color}:${size}`;let c=renderCache.enemy.get(key);if(c)return c;c=document.createElement('canvas');c.width=c.height=size*2+32;const x=c.getContext('2d'),o=size+16,g=x.createLinearGradient(0,-size,0,size);g.addColorStop(0,accent);g.addColorStop(.24,color);g.addColorStop(.72,color);g.addColorStop(1,'#06091c');x.translate(o,o);x.fillStyle=g;x.strokeStyle='rgba(235,251,255,.9)';x.lineWidth=1.4;x.shadowColor=color;x.shadowBlur=9;
  x.beginPath();
  if(type==='fighter'){x.moveTo(0,-size);x.lineTo(size*.35,-size*.38);x.lineTo(size,-size*.05);x.lineTo(size*.58,size*.58);x.lineTo(0,size*.72);x.lineTo(-size*.58,size*.58);x.lineTo(-size,-size*.05);x.lineTo(-size*.35,-size*.38)}
  else if(type==='bomber'){x.moveTo(-size*.45,-size*.74);x.lineTo(size*.45,-size*.74);x.lineTo(size*.92,-size*.24);x.lineTo(size*.72,size*.68);x.lineTo(size*.30,size);x.lineTo(-size*.30,size);x.lineTo(-size*.72,size*.68);x.lineTo(-size*.92,-size*.24)}
  else if(type==='drone'){for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,r=i%2?size*.72:size;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}}
  else{x.moveTo(0,-size);x.lineTo(size*.88,-size*.08);x.lineTo(size*.48,size*.28);x.lineTo(size*.72,size*.82);x.lineTo(0,size*.54);x.lineTo(-size*.72,size*.82);x.lineTo(-size*.48,size*.28);x.lineTo(-size*.88,-size*.08)}
  x.closePath();x.fill();x.stroke();x.shadowBlur=0;
  x.fillStyle='#030711';x.beginPath();x.ellipse(0,-size*.05,size*.42,size*.24,0,0,Math.PI*2);x.fill();x.strokeStyle=color;x.stroke();
  x.fillStyle=accent;x.fillRect(-size*.24,-size*.08,size*.16,Math.max(2,size*.07));x.fillRect(size*.08,-size*.08,size*.16,Math.max(2,size*.07));
  x.strokeStyle=color;x.globalAlpha=.75;x.beginPath();x.moveTo(-size*.46,size*.38);x.lineTo(-size*.52,size*.78);x.moveTo(size*.46,size*.38);x.lineTo(size*.52,size*.78);x.stroke();x.globalAlpha=1;
  renderCache.enemy.set(key,c);return c}
function drawEnemySprite(e){const s=e.size;ctx.save();ctx.translate(e.x,e.y);ctx.rotate(Math.sin(gameTime*.0014+e.phase)*.035);ctx.drawImage(makeEnemySprite(e.type||'scout',e.color,e.accent||'#fff',s),-s-16,-s-16);ctx.restore()}
function makeProjectileSprite(color,r,enemy=false){const key=`${enemy?1:0}:${color}:${r}`;let c=renderCache.projectile.get(key);if(c)return c;c=document.createElement('canvas');c.width=enemy?30:22;c.height=enemy?44:58;const x=c.getContext('2d'),cx=c.width/2;x.shadowColor=color;x.shadowBlur=10;x.strokeStyle=color;x.fillStyle=color;if(enemy){const g=x.createRadialGradient(cx,16,1,cx,16,r*2.3);g.addColorStop(0,'#fff');g.addColorStop(.28,color);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.beginPath();x.arc(cx,16,r*2.2,0,Math.PI*2);x.fill();x.globalAlpha=.6;x.fillStyle=color;x.fillRect(cx-1.5,21,3,17)}else{const g=x.createLinearGradient(cx,4,cx,c.height-4);g.addColorStop(0,'rgba(255,255,255,.05)');g.addColorStop(.55,color);g.addColorStop(1,'#fff');x.strokeStyle=g;x.lineWidth=Math.max(3,r*1.25);x.lineCap='round';x.beginPath();x.moveTo(cx,c.height-4);x.lineTo(cx,5);x.stroke();x.globalAlpha=.7;x.lineWidth=1.5;x.strokeStyle='#fff';x.beginPath();x.moveTo(cx,c.height-14);x.lineTo(cx,5);x.stroke()}renderCache.projectile.set(key,c);return c}
function drawProjectile(b,enemy=false){const c=makeProjectileSprite(b.color,b.r,enemy),angle=Math.atan2(b.vy,b.vx)+Math.PI/2;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(angle);ctx.drawImage(c,-c.width/2,-c.height/2);ctx.restore()}
function draw(){const w=innerWidth,h=innerHeight;ctx.clearRect(0,0,w,h);ctx.save();if(shake){ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);shake*=.88}drawExplosions();const particleShadow=particles.length>140||fxQuality<.7?0:(renderScale<1?5:10);for(let i=0;i<particles.length;i++){const p=particles[i];ctx.globalAlpha=clamp(p.life/p.max,0,1);ctx.fillStyle=p.color;if(particleShadow){ctx.shadowColor=p.color;ctx.shadowBlur=particleShadow*fxQuality}ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill()}ctx.globalAlpha=1;ctx.shadowBlur=0;for(let i=0;i<enemies.length;i++)drawEnemySprite(enemies[i]);drawPowerups();drawBoss();for(let i=0;i<bullets.length;i++)drawProjectile(bullets[i],false);for(let i=0;i<enemyBullets.length;i++)drawProjectile(enemyBullets[i],true);drawPlayer();ctx.restore()}
function drawBoss(){if(!boss)return;const a=boss.hp/boss.maxHp;ctx.save();ctx.translate(boss.x,boss.y);ctx.rotate(Math.sin(gameTime*.001)*.05);ctx.shadowColor='#ff3158';ctx.shadowBlur=38;ctx.fillStyle='#ff3158';ctx.beginPath();ctx.moveTo(0,-boss.size);ctx.lineTo(boss.size,0);ctx.lineTo(boss.size*.62,boss.size*.72);ctx.lineTo(0,boss.size*.45);ctx.lineTo(-boss.size*.62,boss.size*.72);ctx.lineTo(-boss.size,0);ctx.closePath();ctx.fill();ctx.fillStyle='#150518';ctx.fillRect(-30,-8,60,16);ctx.strokeStyle='#ffe16b';ctx.lineWidth=3;ctx.stroke();ctx.restore();ctx.save();ctx.fillStyle='#280819';ctx.fillRect(boss.x-80,boss.y-boss.size-18,160,8);ctx.fillStyle='#ff3158';ctx.fillRect(boss.x-80,boss.y-boss.size-18,160*a,8);ctx.restore()}
function makePlayerSprite(s){const key=`${s.color}:${s.accent}`;let c=renderCache.player.get(key);if(c)return c;c=document.createElement('canvas');c.width=88;c.height=108;const x=c.getContext('2d');x.translate(44,50);x.shadowColor=s.color;x.shadowBlur=16;const g=x.createLinearGradient(0,-38,0,32);g.addColorStop(0,'#fff');g.addColorStop(.18,s.color);g.addColorStop(.55,s.accent);g.addColorStop(1,'#05091c');x.fillStyle=g;x.beginPath();x.moveTo(0,-38);x.lineTo(31,24);x.lineTo(14,19);x.lineTo(0,32);x.lineTo(-14,19);x.lineTo(-31,24);x.closePath();x.fill();x.shadowBlur=0;x.strokeStyle='#efffff';x.lineWidth=1.5;x.stroke();x.fillStyle='#06132b';x.beginPath();x.ellipse(0,-9,11,16,0,0,Math.PI*2);x.fill();x.strokeStyle=s.color;x.stroke();x.fillStyle='#fff';x.globalAlpha=.8;x.fillRect(-4,-13,8,3);x.globalAlpha=1;x.fillStyle='#ffb52e';x.beginPath();x.moveTo(-17,17);x.lineTo(-9,17);x.lineTo(-13,35);x.closePath();x.fill();x.beginPath();x.moveTo(9,17);x.lineTo(17,17);x.lineTo(13,35);x.closePath();x.fill();renderCache.player.set(key,c);return c}
function drawPlayer(){const s=ship();ctx.save();ctx.translate(player.x,player.y);const thrust=10+Math.sin(gameTime*.018)*4;
  ctx.globalCompositeOperation='lighter';ctx.shadowColor=s.accent;ctx.shadowBlur=18;ctx.fillStyle=s.accent;ctx.beginPath();ctx.moveTo(-16,22);ctx.lineTo(-7,22+thrust);ctx.lineTo(0,23);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(16,22);ctx.lineTo(7,22+thrust);ctx.lineTo(0,23);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.globalCompositeOperation='source-over';ctx.drawImage(makePlayerSprite(s),-44,-50);
  if(player.invuln>0){ctx.globalAlpha=.4;ctx.strokeStyle=s.color;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,42+Math.sin(gameTime*.01)*4,0,Math.PI*2);ctx.stroke()}ctx.restore()}
function updateQuality(frameMs){qualityRecentMaxFrameMs=Math.max(qualityRecentMaxFrameMs,frameMs);const now=performance.now();if(now-qualityLastCheck<500)return;qualityLastCheck=now;const recentMaxFrameMs=qualityRecentMaxFrameMs;qualityRecentMaxFrameMs=0;const pressured=frameMs>24||recentMaxFrameMs>42||explosions.length>10||particles.length>500;if(pressured){const next=Math.max(.42,fxQuality-.12);if(next<fxQuality)qualityDropCount++;fxQuality=next}else if(fxQuality<(safeMode?.72:1)&&recentMaxFrameMs<16&&explosions.length<4)fxQuality=Math.min(safeMode?.72:1,fxQuality+.04);perfStats.fxQuality=Number(fxQuality.toFixed(2));perfStats.droppedFX=perfStats.droppedFX;}
function loop(t){if(document.hidden){lastFrame=t;requestAnimationFrame(loop);return}const frameStart=performance.now(),dt=Math.min(40,t-(lastFrame||t));lastFrame=t;if(!stressRunning){drawBackground(dt);if(gameState==='playing'){update(dt);draw()}else if(gameState==='paused')draw();}const frameMs=performance.now()-frameStart;perfStats.frames++;perfStats.lastFrameMs=frameMs;perfStats.maxFrameMs=Math.max(perfStats.maxFrameMs,frameMs);updateQuality(frameMs);perfStats.particles=particles.length;perfStats.explosions=explosions.length;perfStats.enemyBullets=enemyBullets.length;perfStats.enemies=enemies.length;perfStats.bullets=bullets.length;perfStats.peakParticles=Math.max(perfStats.peakParticles,particles.length);perfStats.peakExplosions=Math.max(perfStats.peakExplosions,explosions.length);perfStats.peakEnemyBullets=Math.max(perfStats.peakEnemyBullets,enemyBullets.length);perfStats.peakEnemies=Math.max(perfStats.peakEnemies,enemies.length);perfStats.peakBullets=Math.max(perfStats.peakBullets,bullets.length);perfStats.heapUsedMB=performance.memory?Math.round(performance.memory.usedJSHeapSize/104857.6)/10:null;requestAnimationFrame(loop)}
function completeCampaign(){
  if(gameState!=='playing')return;
  gameState='victory';clearCombatInput();stopArcadeAudio();exitGameFullscreen();
  clearActive(enemyBullets,enemyBulletPool);setHighScore(score);
  if(typeof recordLeaderboardScore==='function'&&scoreSavedRun!==gameRunId){
    recordLeaderboardScore(score,localStorage.getItem('spaceInvadersProPlayerName')||selectedPilot?.name||'PILOTE');scoreSavedRun=gameRunId;
  }
  gameScreen?.classList.add('hidden');victoryScreen?.classList.remove('hidden');
  kxSet('victory-text','textContent','Les dix vagues sont vaincues. La Terre est protégée.');
  kxSet('victory-boss','textContent','CAMPAGNE TERMINÉE');
  kxSet('victory-score','textContent',Math.floor(score).toLocaleString('fr-FR'));
  kxSet('btn-continue','textContent','REJOUER LA CAMPAGNE');playArcadeJingle('score');
}
function endGame(){if(gameState==='gameover')return;gameState='gameover';health=0;clearCombatInput();stopArcadeAudio();exitGameFullscreen();clearActive(enemyBullets,enemyBulletPool);setHighScore(score);updateUI(true);gameScreen?.classList.add('hidden');gameoverScreen?.classList.remove('hidden');kxSet('gameover-level','textContent',currentWave);kxSet('gameover-score','textContent',Math.floor(score).toLocaleString());kxSet('gameover-kills','textContent',totalEnemiesDestroyed);kxSet('gameover-credits','textContent',credits);if(typeof prepareHighScoreEntry==='function')prepareHighScoreEntry(score);playGameOverAudio()}
function showVictory(){gameState='victory';setHighScore(score);victoryScreen?.classList.remove('hidden');kxSet('victory-score','textContent',`+${Math.floor(score*.5).toLocaleString()}`)}
window.__nebulaPerf=perfStats;
window.__nebulaStress=async function(options={}){
  if(stressRunning)throw new Error('Test de charge déjà en cours');
  stressRunning=true;
  const frames=Math.max(180,Number(options.frames)||Math.round((Number(options.seconds)||180)*60));
  const yieldEvery=Number(options.yieldEvery)||60;
  const before={heap:performance.memory?performance.memory.usedJSHeapSize:null,frames:perfStats.frames,droppedFX:perfStats.droppedFX};
  gameState='playing';mainMenu?.classList.add('hidden');gameScreen?.classList.remove('hidden');
  clearActive(explosions,explosionPool);clearActive(particles,particlePool);clearActive(bullets,bulletPool);clearActive(enemyBullets,enemyBulletPool);
  enemies.length=0;powerups.length=0;boss={x:innerWidth/2,y:120,hp:999999,maxHp:999999,size:74,color:'#ff3158',phase:0,lastShot:0};
  for(let i=0;i<CONFIG.maxEnemies;i++){const a=ARCH[i%ARCH.length];enemies.push({x:40+(i%12)*((innerWidth-80)/11),y:90+Math.floor(i/12)*55,hp:1,maxHp:1,size:a.size,color:a.color,speed:0,phase:i,lastShot:Infinity,score:100,dead:false})}
  pointerFiring=true;keys.Space=true;
  let stressPeak={particles:0,explosions:0,enemies:0,bullets:0,enemyBullets:0},stressMaxFrameMs=0;
  for(let frame=0;frame<frames;frame++){
    const dt=16.6667;gameTime+=dt;
    if(frame%90===0){for(let i=enemies.length-1;i>=0;i--)destroyEnemyAt(i);for(let i=0;i<26;i++)megaExplosion(80+(i%13)*((innerWidth-160)/12),180+Math.floor(i/13)*80,ARCH[i%ARCH.length].color);for(let i=0;i<12;i++)enemyShot(player.x+i*3,player.y-80-i*8,0,80,5,'#ff3158',1);for(let i=0;i<24;i++){const b=bulletPool.pop()||{};Object.assign(b,{x:player.x+i*3-36,y:player.y-30,vx:0,vy:-900,r:5,damage:4,color:'#5cf5ff',piercing:false,dead:false});bullets.push(b)}}
    const stressFrameStart=performance.now();update(dt);drawBackground(dt);draw();stressMaxFrameMs=Math.max(stressMaxFrameMs,performance.now()-stressFrameStart);stressPeak.particles=Math.max(stressPeak.particles,particles.length);stressPeak.explosions=Math.max(stressPeak.explosions,explosions.length);stressPeak.enemies=Math.max(stressPeak.enemies,enemies.length);stressPeak.bullets=Math.max(stressPeak.bullets,bullets.length);stressPeak.enemyBullets=Math.max(stressPeak.enemyBullets,enemyBullets.length);
    if(frame%yieldEvery===yieldEvery-1)await new Promise(resolve=>setTimeout(resolve,0));
    if(frame%300===299){enemies.length=0;for(let i=0;i<CONFIG.maxEnemies;i++){const a=ARCH[i%ARCH.length];enemies.push({x:40+(i%12)*((innerWidth-80)/11),y:100+Math.floor(i/12)*55,hp:1,maxHp:1,size:a.size,color:a.color,speed:0,phase:i,lastShot:Infinity,score:100,dead:false})}}
  }
  pointerFiring=false;keys.Space=false;boss=null;clearActive(explosions,explosionPool);clearActive(particles,particlePool);clearActive(bullets,bulletPool);clearActive(enemyBullets,enemyBulletPool);enemies.length=0;powerups.length=0;
  gameState='menu';
  const after={heap:performance.memory?performance.memory.usedJSHeapSize:null,frames:perfStats.frames,droppedFX:perfStats.droppedFX,maxFrameMs:Math.max(perfStats.maxFrameMs,stressMaxFrameMs),peak:stressPeak,active:{enemies:enemies.length,bullets:bullets.length,enemyBullets:enemyBullets.length,particles:particles.length,explosions:explosions.length},fxQuality:fxQuality,safeMode:safeMode};
  perfStats.stress={before,after,heapDeltaMB:before.heap&&after.heap?Math.round((after.heap-before.heap)/104857.6)/10:null};stressRunning=false;return perfStats.stress;
};
function activateSpecialPublic(){activateSpecial()} function updateGame(dt){if(gameState==='playing')update(dt)} function updatePlayerPosition(){} function checkCollisions(){}
document.addEventListener('DOMContentLoaded',()=>initGame(new URLSearchParams(location.search).get('jetson')||'ajx'));
function playPilotAudio(src){if(!src)return;try{transientPilotAudio?.pause();transientPilotAudio=new Audio(src);transientPilotAudio.volume=.9;transientPilotAudio.play().catch(()=>{})}catch(_) {}}
function playVoice(id){const p=getPilot(id);if(p?.voiceFile)playPilotAudio(p.voiceFile)}
function playStory(id){const p=getPilot(id);if(p?.storyFile)playPilotAudio(p.storyFile)}
function updateSpecialTimer(){const t=$('special-timer');if(t)t.textContent=specialCharge>=100?'PRÊT':`${Math.ceil(specialCharge)}%`}
function showNotification(msg){const n=$('notification-container');if(!n)return;const d=document.createElement('div');d.className='notification';d.textContent=msg;n.appendChild(d);setTimeout(()=>d.remove(),1800)}

let nebulaAudio=null;
function ensureNebulaAudio(){if(!arcadeSoundEnabled)return null;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;nebulaAudio ||= new AC();if(nebulaAudio.state==='suspended')nebulaAudio.resume().catch(()=>{});return nebulaAudio}catch(_){return null}}
function stopJingles(){jingleNodes.splice(0).forEach(n=>{try{n.stop();n.disconnect()}catch(_){}})}
function playArcadeJingle(kind='start'){if(!arcadeSoundEnabled)return;const ac=ensureNebulaAudio();if(!ac)return;stopJingles();const patterns={start:[[220,.00,.07],[330,.08,.07],[440,.16,.07],[660,.24,.08],[880,.33,.13]],gameover:[[440,.00,.12],[392,.13,.12],[330,.26,.12],[262,.39,.14],[196,.54,.16],[131,.72,.34]],score:[[523,.00,.08],[659,.09,.08],[784,.18,.08],[1047,.28,.16]]};const notes=patterns[kind]||patterns.start,bus=ac.createGain();bus.gain.value=kind==='gameover'?.075:.055;bus.connect(ac.destination);notes.forEach(([freq,delay,dur],i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay;o.type=i%3===2?'triangle':'square';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(1,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g).connect(bus);o.start(t);o.stop(t+dur+.02);jingleNodes.push(o)});setTimeout(()=>{try{bus.disconnect()}catch(_){}},1400)}
function startMenuAudio(){if(!arcadeSoundEnabled||gameState!=='menu')return;try{if(!menuMusic){menuMusic=new Audio('/static/games/space_invaders_pro/assets/sounds/menu_music.mp3');menuMusic.loop=true;menuMusic.volume=.16;menuMusic.preload='auto'}if(menuMusic.paused)menuMusic.play().catch(()=>{})}catch(_){}}
function stopMenuAudio(){try{menuMusic?.pause();if(menuMusic)menuMusic.currentTime=0}catch(_){}}
function playGameOverAudio(){if(!arcadeSoundEnabled)return;try{oneShotAudio?.pause();oneShotAudio=new Audio('/static/games/space_invaders_pro/assets/sounds/game_over.mp3');oneShotAudio.volume=.52;oneShotAudio.preload='auto';oneShotAudio.play().catch(()=>{})}catch(_){}playArcadeJingle('gameover')}
function unlockArcadeAudio(){if(!arcadeSoundEnabled)return;ensureNebulaAudio();if(gameState==='playing')startArcadeAudio();else if(gameState==='menu')startMenuAudio()}
function startArcadeAudio(){if(!arcadeSoundEnabled)return;try{const track=currentJetson==='manix'?'manix_theme':currentJetson==='pascal'?'pascal_theme':'ajx_theme';if(!arcadeMusic){arcadeMusic=new Audio(`/static/games/space_invaders_pro/assets/sounds/music/${track}.mp3`);arcadeMusic.loop=true;arcadeMusic.volume=.30;arcadeMusic.preload='auto';arcadeMusic.addEventListener('error',()=>showNotification('AUDIO LOCAL INDISPONIBLE'),{once:true})}arcadeMusic.play().catch(()=>{});ensureNebulaAudio()}catch(_){}}
function stopArcadeAudio(){try{arcadeMusic?.pause();if(arcadeMusic)arcadeMusic.currentTime=0;oneShotAudio?.pause();if(oneShotAudio)oneShotAudio.currentTime=0;stopJingles();transientPilotAudio?.pause();Object.values(fxAudioPools).forEach(pool=>pool.forEach(a=>{try{a.pause();a.currentTime=0}catch(_){}}));if('speechSynthesis' in window)speechSynthesis.cancel();document.querySelectorAll('#notification-container .notification,#notification-container .pilot-bark').forEach(n=>n.remove())}catch(_){}}
function syncSoundButtons() {
  const mobile = $('mobile-audio');
  const settings = $('btn-settings');
  if (mobile) {
    mobile.textContent = arcadeSoundEnabled ? '🔊' : '🔇';
    mobile.setAttribute('aria-pressed', String(arcadeSoundEnabled));
  }
  if (settings) {
    settings.textContent = arcadeSoundEnabled ? '🔊 SON ACTIVÉ' : '🔇 SON COUPÉ';
    settings.setAttribute('aria-pressed', String(arcadeSoundEnabled));
  }
}
function toggleArcadeSound() {
  arcadeSoundEnabled = !arcadeSoundEnabled;
  syncSoundButtons();
  if (arcadeSoundEnabled) unlockArcadeAudio();
  else { stopArcadeAudio(); stopMenuAudio(); }
}
function playLocalFx(kind){if(!arcadeSoundEnabled)return true;const files={special:'special.mp3',damage:'damage.mp3',explode:'explosion.mp3',bonus:'credit.mp3'};const file=files[kind];if(!file)return false;const now=performance.now(),minGap=kind==='explode'?110:70;if(now-(fxLastPlayed[kind]||0)<minGap)return true;fxLastPlayed[kind]=now;try{let pool=fxAudioPools[file];if(!pool){pool=[];fxAudioPools[file]=pool}let a=pool.find(v=>v.paused||v.ended);if(!a&&pool.length<CONFIG.maxAudioVoices){a=new Audio(`/static/games/space_invaders_pro/assets/sounds/${file}`);a.preload='auto';a.volume=kind==='explode'?.55:.7;pool.push(a)}if(!a)return true;a.currentTime=0;a.play().catch(()=>{});return true}catch(_){return false}}
function audioFx(kind, tone){
  if(!arcadeSoundEnabled)return;
  const now=performance.now();
  // Les impacts sont fréquents : sans garde-fou, chaque collision créait
  // un nouvel oscillateur WebAudio et le navigateur finissait par décrocher.
  const minGap={shoot:85,hit:55,explode:110,damage:100,special:120,bonus:80}[kind]||0;
  if(minGap&&now-(fxLastPlayed[kind]||0)<minGap)return;
  if(minGap)fxLastPlayed[kind]=now;
  try {
    if(playLocalFx(kind))return;
    const ac=ensureNebulaAudio(); if(!ac)return;
    const o=ac.createOscillator(), g=ac.createGain(), f=ac.createBiquadFilter();
    const now=ac.currentTime, map={shoot:[tone==='rail'?180:tone==='drone'?360:tone==='spread'?520:740,.055,'sawtooth'],hit:[120,.045,'square'],explode:[65,.13,'sawtooth'],damage:[90,.12,'square'],special:[240,.2,'triangle'],bonus:[880,.12,'sine']};
    const [freq,dur,type]=map[kind]||map.hit; o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.42),now+dur);f.type='lowpass';f.frequency.value=kind==='explode'?900:2400;g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.12,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+dur);o.connect(f).connect(g).connect(ac.destination);o.onended=()=>{o.disconnect();f.disconnect();g.disconnect()};o.start(now);o.stop(now+dur+.02);
  } catch(_){ }
}

function pilotBark(text){const now=performance.now();if(now-lastBark<2600||!text)return;lastBark=now;try{if('speechSynthesis' in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='fr-FR';u.rate=1.05;u.pitch=/Virginie|Elsa|Alexia|Laura|Lilou|Maëva/i.test(selectedPilot?.name||'')?1.14:.94;u.volume=.95;speechSynthesis.speak(u)}}catch(_){}const n=$('notification-container');if(n){const d=document.createElement('div');d.className='pilot-bark';d.textContent=`${selectedPilot?.name||'PILOTE'} // ${text}`;n.appendChild(d);setTimeout(()=>d.remove(),2400)}}
