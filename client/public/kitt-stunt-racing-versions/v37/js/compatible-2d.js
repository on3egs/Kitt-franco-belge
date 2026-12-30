/* Mode compatible repris du site et raccordé aux dix niveaux du Jetson. */
function initFallback2D() {
    let canvas = document.getElementById('game-canvas');
    let ctx = canvas && canvas.getContext('2d');
    if(!ctx && canvas){const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;ctx=canvas.getContext('2d');}
    if (!ctx) {
        showError('Le rendu 2D de secours ne peut pas être démarré dans ce navigateur.');
        return;
    }

    const pursuit=KXArcadePursuit, boostButton=document.getElementById('kx27-boost'),mobileBoost=document.getElementById('kx27-mobile-boost'),spmButton=document.getElementById('spm-toggle'),notice=document.getElementById('kx27-notice');
    const fallback = {
        active: false, level: 1, lane: 0, speed: 0, distance: 0,
        pursuit:pursuit.create(),markerSet:[],markerCursor:0,markerLap:0,elapsed: 0, spawn: 0, lap:1,totalLaps:3,recoveries:0,lastPassed:0,lapStart:0,bestLap:0,topSpeed:0, checkpoint:0, sector:"DÉPART / ARRIVÉE", score: 0, lives: 5,collisionCooldown:0,throttle:false, turbo: 100, jumpTime: 0, spm: false,
        obstacles: [], keys: new Set(), touchKeys: new Set(), turboKeyHeld: false, turboRequested: false, muted: true, lastTime: 0,
        best: Number(localStorage.getItem('kx-stunt-2d-best') || 0),
        audio: null, hitFlash: 0, hitSide: 0, dentLeft: 0, dentRight: 0
    };
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    document.body.classList.add('retro-race-mode');
    const viewButton=document.getElementById('retro-view-toggle');
    if(viewButton){viewButton.hidden=false;viewButton.addEventListener('click',()=>{const v=window.KXRetroRoad.toggle();viewButton.textContent=v==='cockpit'?'VUE ARRIERE':'COCKPIT';viewButton.setAttribute('aria-pressed',String(v==='cockpit'))})}

    const menu = document.getElementById('main-menu');
    const hud = document.getElementById('hud');
    const pauseMenu = document.getElementById('pause-menu');
    const results = document.getElementById('results-screen');
    const editorButton = document.getElementById('btn-editor');

    function resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const { width, height } = getGameViewportSize(canvas);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function beep(freq, duration = 0.11, type = 'square', volume = 0.08, delay = 0, slideTo) {
        if (fallback.muted) return;
        // A single audio graph for the compatible mode when supported; the simple fallback stays available.
        if (window.KA?.simpleTone && window.KA.ensure(true)) {
            window.KA.simpleTone(freq,duration,type,volume,delay,slideTo);
            return;
        }
        try {
            fallback.audio ||= new (window.AudioContext || window.webkitAudioContext)();
            const audio = fallback.audio;
            if (audio.state === 'suspended') audio.resume().catch(() => {});
            const osc = audio.createOscillator();
            const gain = audio.createGain();
            osc.type = type;
            const start = audio.currentTime + delay;
            osc.frequency.setValueAtTime(freq, start);
            if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
            osc.connect(gain).connect(audio.destination);
            osc.start(start);
            osc.stop(start + duration + 0.02);
        } catch (_) { /* Audio is optional; the game remains playable without it. */ }
    }

    const hasInput=code=>fallback.keys.has(code)||fallback.touchKeys.has(code)||(code==='Space'&&fallback.turboKeyHeld);
    function setScreen(screen) {
        document.body.classList.toggle('race-mobile-controls', screen === 'race');
        if (screen !== 'race') {
            fallback.keys.clear(); fallback.touchKeys.clear(); fallback.turboKeyHeld=false; fallback.turboRequested=false;
            stopManualTurboGuyVoice();
            window.KA?.stopVehicle();
            document.querySelectorAll('#mobile-race-controls [data-drive], #mobile-turbo-bar').forEach(control=>control.dispatchEvent(new Event('drive-reset')));
        }
        menu.classList.toggle('hidden', screen !== 'menu');
        hud.classList.toggle('hidden', screen !== 'race');
        pauseMenu.classList.toggle('hidden', screen !== 'pause');
        results.classList.toggle('hidden', screen !== 'results');
    }

    function startRace(level = 1, gesture) {
        if(gesture?.isTrusted)requestStandaloneFullscreen();
        fallback.active = true;
        fallback.level = Math.max(1, Math.min(10, Number(level) || 1));
        window.FlagRoadEvents?.fallbackReset(fallback.level);
        fallback.lane = 0;
        fallback.speed = 0;
        fallback.distance = 0;
        fallback.elapsed = 0;
        fallback.lap=1;fallback.checkpoint=0;fallback.recoveries=0;fallback.lastPassed=0;fallback.lapStart=0;fallback.bestLap=0;fallback.topSpeed=0;fallback.totalLaps=Math.max(3,Math.min(7,Math.ceil(4600/RacerTracks.arcadeRoute(fallback.level).length)));fallback.sector="DÉPART / ARRIVÉE";
        fallback.spawn = 0;
        fallback.score = 0;
        fallback.lives = 5;fallback.collisionCooldown=0;fallback.throttle=false;
        fallback.turbo = 100;
        fallback.jumpTime = 0;
        fallback.pursuit=pursuit.create();fallback.markerSet=pursuit.markers(RacerTracks.arcadeRoute(fallback.level));fallback.markerCursor=0;fallback.markerLap=0;
        setSpm2D(false);refreshPursuit();
        fallback.obstacles = [];
        fallback.hitFlash = fallback.hitSide = fallback.dentLeft = fallback.dentRight = 0;
        state = 'racing';
        paused = false;
        setScreen('race');
        const seg=document.querySelector('#race-lap .race-lap-segments');if(seg)seg.replaceChildren(...Array.from({length:fallback.totalLaps},(_,i)=>{let el=document.createElement('i');if(!i)el.className='active';return el}));
        document.getElementById('hud-level').textContent = `NIVEAU ${fallback.level} · MODE COMPATIBLE`;
        document.getElementById('lives')?.replaceChildren(...Array.from({ length: fallback.lives }, () => {
            const life = document.createElement('span'); life.textContent = '♥'; return life;
        }));
        beep(620, 0.16);
    }

    function endRace(won = false) {
        fallback.active = false;
        state = 'finished';
        const elapsedText = formatTime(fallback.elapsed);
        document.getElementById('results-time').textContent = elapsedText;
        document.getElementById('results-speed').textContent = Math.round(fallback.topSpeed||fallback.speed*3.6);
        document.getElementById('results-rank').textContent = won ? 'MISSION RÉUSSIE · '+fallback.totalLaps+' TOURS' : 'KITT RETOUR AU GARAGE · TOUR '+fallback.lap+'/'+fallback.totalLaps;
        document.getElementById('results-best').textContent = `SCORE ${fallback.best.toLocaleString('fr-FR')}`;
        document.getElementById('results-record').textContent = (fallback.score>=fallback.best?'RECORD LOCAL ! · ':'')+'MEILLEUR TOUR '+(fallback.bestLap?formatTime(fallback.bestLap):'—')+' · ASSISTANCES '+fallback.recoveries;
        if (fallback.score > fallback.best) {
            fallback.best = fallback.score;
            localStorage.setItem('kx-stunt-2d-best', String(fallback.best));
        }
        setScreen('results');
    }

    function pauseRace(focusResume = true) {
        if (!fallback.active) return;
        paused = !paused;
        fallback.keys.clear();
        state = paused ? 'paused' : 'racing';
        setScreen(paused ? 'pause' : 'race');
        if (paused && focusResume) document.getElementById('btn-resume')?.focus({ preventScroll: true });
    }

    function roadCenter(t, width) {
        const bend = Math.sin((fallback.distance * 0.0013) + t * 2.8 + fallback.level) * width * 0.2;
        return width * 0.5 + bend * (1 - t * 0.58);
    }

    const setSpm2D = (enabled) => {
        fallback.spm = enabled;
        document.body.classList.toggle('spm-on', enabled);
        document.getElementById('spm-toggle')?.setAttribute('aria-pressed', String(enabled));
    };
    function refreshPursuit(){
        const p=fallback.pursuit,cd=p.cooldown>0?' · '+Math.ceil(p.cooldown)+'s':'';
        if(boostButton){boostButton.textContent=p.jump>0?'BOOST !':p.cooldown>0?'BOOST '+Math.ceil(p.cooldown)+'s':'BOOST [J]';boostButton.setAttribute('aria-pressed',String(p.jump>0))}
        if(mobileBoost){mobileBoost.textContent=p.jump>0?'BOOST !':p.cooldown>0?'BOOST '+Math.ceil(p.cooldown)+'s':'BOOST';mobileBoost.setAttribute('aria-pressed',String(p.jump>0))}
        if(spmButton)spmButton.textContent=p.spm>0?'SPM '+Math.ceil(p.spm)+'s':p.charge?'SPM PRÊT [S]':'SPM BONUS [S]';
        if(notice){notice.textContent=p.noticeTime>0?p.notice:'';notice.hidden=!p.noticeTime}
    }
    const toggleSpm2D = () => {
        if(state!=='racing')return;
        pursuit.activate(fallback.pursuit,fallback.speed);setSpm2D(fallback.pursuit.spm>0);refreshPursuit();
    };
    function boost2D(){
        if(state!=='racing')return false;
        const r=pursuit.boost(fallback.pursuit,fallback.speed,fallback.turbo);fallback.turbo=r.energy;
        fallback.jumpTime=fallback.pursuit.jump;refreshPursuit();
        if(r.ok){fallback.speed=Math.min(64,fallback.speed+4);beep(740,.12,'triangle',.07)}
        return r.ok
    }
    function routeItems(route){
        if(!fallback.markerSet.length)return;
        // Project scripted items by actual track distance. Only one lap's
        // markers are queued, no duplicated pickups across a start line.
        while(fallback.markerLap<fallback.totalLaps){
            let m=fallback.markerSet[fallback.markerCursor];
            if(!m){fallback.markerCursor=0;fallback.markerLap++;continue}
            let d=fallback.markerLap*route.length+m.d;
            if(d-fallback.distance>71)break;
            if(d-fallback.distance>=-4)fallback.obstacles.push({...m,world:d,z:.88-(d-fallback.distance)/80});
            fallback.markerCursor++;
        }
    }


    function drawCar(x, y, w, h, color = '#10141c', player = false) {
        ctx.save();
        if(player && !motion.matches){
            const pulse=Math.sin(fallback.hitFlash*12)*fallback.hitFlash;
            x+=fallback.hitSide*pulse*5;
            y+=pulse*2;
        }
        ctx.translate(x, y);
        if (player && fallback.spm) {
            ctx.fillStyle = '#344558';
            ctx.strokeStyle = '#92c7eb';
            ctx.lineWidth = Math.max(1, w * .019);
            for (const side of [-1, 1]) {
                ctx.beginPath();
                ctx.moveTo(side * w * .25, -h * .33);
                ctx.lineTo(side * w * .54, -h * .19);
                ctx.lineTo(side * w * .56, h * .33);
                ctx.lineTo(side * w * .28, h * .48);
                ctx.closePath(); ctx.fill(); ctx.stroke();
            }
            ctx.scale(1.05, 1.12);
        }
        ctx.fillStyle = '#030508';
        ctx.fillRect(-w * 0.42, h * 0.28, w * 0.2, h * 0.32);
        ctx.fillRect(w * 0.22, h * 0.28, w * 0.2, h * 0.32);
        ctx.beginPath();
        ctx.moveTo(-w * 0.46, h * 0.48); ctx.lineTo(-w * 0.38, -h * 0.12);
        ctx.lineTo(-w * 0.22, -h * 0.48+(player?fallback.dentLeft:0));
        ctx.lineTo(w * 0.22, -h * 0.48+(player?fallback.dentRight:0));
        ctx.lineTo(w * 0.38, -h * 0.12); ctx.lineTo(w * 0.46, h * 0.48); ctx.closePath();
        ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = player ? '#72849b' : '#cc2634'; ctx.lineWidth = Math.max(1, w * 0.025); ctx.stroke();
        ctx.fillStyle = '#152b3b';
        ctx.beginPath(); ctx.moveTo(-w * 0.24, -h * 0.12); ctx.lineTo(-w * 0.12, -h * 0.39);
        ctx.lineTo(w * 0.12, -h * 0.39); ctx.lineTo(w * 0.24, -h * 0.12); ctx.closePath(); ctx.fill();
        ctx.fillStyle = player ? '#ff2636' : '#ffcb69';
        ctx.shadowColor = player ? '#ff1a2d' : '#ffae45'; ctx.shadowBlur = player ? 14 : 5;
        ctx.fillRect(-w * 0.31, -h * 0.03, w * 0.62, Math.max(2, h * 0.045));
        ctx.restore();
    }

    function draw(now) {
        window.KXRetroRoad.render(ctx,fallback,now,motion.matches,state);
    }

    function frame(now) {
        const dt = Math.min(0.045, fallback.lastTime ? (now - fallback.lastTime) / 1000 : 0.016);
        fallback.lastTime = now;
        if (fallback.active && !paused) {
            fallback.elapsed += dt;
            const route=window.RacerTracks.arcadeRoute(fallback.level);
            const accel = hasInput('ArrowUp') || hasInput('KeyW');
            const brake = hasInput('ArrowDown');fallback.throttle=accel;fallback.collisionCooldown=Math.max(0,fallback.collisionCooldown-dt);
            pursuit.tick(fallback.pursuit,dt,fallback.speed);fallback.jumpTime=fallback.pursuit.jump;if(fallback.spm!==(fallback.pursuit.spm>0))setSpm2D(fallback.pursuit.spm>0);
            const turboRequested=hasInput('Space')||hasInput('ShiftLeft')||hasInput('ShiftRight');
            const turbo=turboRequested&&fallback.turbo>0;
            if(turbo&&!fallback.turboRequested&&!fallback.muted)playManualTurboGuyVoice(false);
            fallback.turboRequested=turboRequested;
            fallback.speed += (accel ? 15 : -8) * dt;
            if (brake) fallback.speed -= 28 * dt;
            if(fallback.spm&&accel)fallback.speed+=5*dt;
            if (turbo) { fallback.speed += 24 * dt; fallback.turbo = Math.max(0, fallback.turbo - 25 * dt); }
            else fallback.turbo = Math.min(100, fallback.turbo + 9 * dt);
            fallback.speed = Math.max(0, Math.min(turbo ? (fallback.spm ? pursuit.C.spmTurboMax : 64) : (fallback.spm ? pursuit.C.spmNormalMax : 43), fallback.speed));
            if(!fallback.muted&&window.KA?.ready())window.KA.setEngine(fallback.speed*3.6,accel?1:0,true,turbo||fallback.spm||fallback.jumpTime>0);
            const left = hasInput('ArrowLeft') || hasInput('KeyA');
            const right = hasInput('ArrowRight') || hasInput('KeyD');
            // Actual route progression: no distance or checkpoints while stationary.
            // Curve pressure encourages steering, while remaining forgiving.
            const steer=(right?1:0)-(left?1:0),curv=route.curveAt(fallback.distance);
            const pressure=Math.max(-.70,Math.min(.70,curv*fallback.speed*fallback.speed*.036));
            fallback.lane=Math.max(-1.15,Math.min(1.15,fallback.lane+(steer*2.4-pressure)*dt));
            if(Math.abs(fallback.lane)>1.02&&fallback.speed>4)fallback.speed=Math.max(0,fallback.speed-8*dt);
            fallback.distance += fallback.speed*dt;
            const lap=Math.floor(fallback.distance/route.length)+1,dist=fallback.distance%route.length;
            fallback.lap=Math.min(fallback.totalLaps,lap);fallback.checkpoint=route.checkpoints.filter(v=>dist>=v).length;
            fallback.topSpeed=Math.max(fallback.topSpeed,fallback.speed*3.6);
            const passed=(lap-1)*3+fallback.checkpoint;
            if(passed>fallback.lastPassed){fallback.lastPassed=passed;fallback.score+=125;if(fallback.lives<5)fallback.lives++;fallback.turbo=Math.min(100,fallback.turbo+15);fallback.pursuit.notice='CHECKPOINT +125 · ASSISTANCE';fallback.pursuit.noticeTime=2}
            if(lap>1&&dist<fallback.speed*dt+.1){const lapTime=fallback.elapsed-fallback.lapStart;if(!fallback.bestLap||lapTime<fallback.bestLap)fallback.bestLap=lapTime;fallback.lapStart=fallback.elapsed}
            fallback.sector=route.sector(dist);
            routeItems(route);
            if(fallback.speed>4&&fallback.distance>120)fallback.spawn += fallback.speed*dt;
            if (fallback.spawn > 58 + Math.max(0,25-fallback.speed)) {
                fallback.spawn = 0;
                const isPickup = Math.random() < .24;
                let lane=Math.floor(Math.random()*3)-1;if(fallback.obstacles.some(v=>!v.hit&&v.z<.28&&Math.abs(v.lane-lane)<.3))lane=lane===1?-1:lane+1;
                fallback.obstacles.push({ lane, z: 0, pace:isPickup?0:9+Math.random()*12, kind: isPickup ? 'pickup' : 'car', color: ['#573b96','#21635e','#6e2634'][Math.floor(Math.random()*3)] });
            }
            for (const item of fallback.obstacles) {
                if(Number.isFinite(item.world))item.z=.88-(item.world-fallback.distance)/80;
                else item.z+=dt*((fallback.speed-(item.pace||0))/80);
                if(!item.hit&&item.z>.86&&item.z<1.04&&Math.abs(item.lane-fallback.lane)<.5){
                    if(item.kind==='spm'){
                        item.hit=true;if(pursuit.collect(fallback.pursuit,fallback.speed)){fallback.score+=175;setSpm2D(fallback.pursuit.spm>0);beep(880,.12,'triangle')}
                    }else if(item.kind==='barrier'){
                        item.hit=true;if(pursuit.barrier(fallback.pursuit)){fallback.score+=250;beep(1020,.10,'triangle')}
                        else if(!fallback.collisionCooldown){fallback.lives--;fallback.collisionCooldown=1.5;fallback.speed*=.68;fallback.hitFlash=.75;beep(145,.14,'sawtooth')}
                    }else if(item.kind==='pickup'){
                        item.hit=true;fallback.score+=100;fallback.turbo=Math.min(100,fallback.turbo+28);
                        if(!fallback.muted){if(window.KA?.sfx?.pickup)window.KA.sfx.pickup('turbo',beep);else beep(880,.13,'triangle')}
                    }else if(item.kind==='car'){
                        item.hit=true;
                        if(pursuit.altitude(fallback.pursuit)>.32){fallback.score+=50}
                        else if(!fallback.collisionCooldown){const hit=RacerImpact.flatHit(fallback.speed);fallback.lives--;fallback.collisionCooldown=1.5;fallback.speed=hit.speed;fallback.hitFlash=1;fallback.hitSide=Math.sign(item.lane-fallback.lane)||1;const panel=fallback.hitSide<0?'dentLeft':'dentRight';fallback[panel]=Math.min(17,fallback[panel]+hit.dent);beep(160-55*hit.k,.16+hit.k*.09,'sawtooth')}
                    }
                }
                if(item.z>1.12&&item.kind==='car'&&!item.hit){item.hit=true;fallback.score+=10}
            }
            fallback.obstacles = fallback.obstacles.filter(item => item.z < 1.16 && item.z > -.4);
            fallback.score += Math.floor(fallback.speed * dt * .42);
            fallback.hitFlash = Math.max(0, fallback.hitFlash - dt * 2.7);
            document.getElementById('speed-value').textContent = Math.round(fallback.speed * 3.6);
            document.getElementById('timer').textContent = formatTime(fallback.elapsed);
            document.getElementById('checkpoint-info').textContent = `${fallback.checkpoint}/3`;
            refreshPursuit();
            document.getElementById('turbo-fill').style.width = `${fallback.turbo}%`;
            const livesEl = document.getElementById('lives');
            if (livesEl) livesEl.textContent = '♥ '.repeat(Math.max(0, fallback.lives)).trim() || '—';
            const lapLabel=document.getElementById('race-lap');if(lapLabel){lapLabel.firstChild.nodeValue='TOUR '+fallback.lap+' / '+fallback.totalLaps;lapLabel.setAttribute('aria-label','Tour '+fallback.lap+' sur '+fallback.totalLaps);lapLabel.querySelectorAll('i').forEach((el,k)=>el.classList.toggle('active',k<fallback.lap))}
            const sectorLabel=document.getElementById('kx26-sector');if(sectorLabel){let slope=(route.at(fallback.distance+24).y-route.at(fallback.distance-8).y)/32;sectorLabel.textContent=(slope>.035?'↗ ':slope<-.035?'↘ ':'')+fallback.sector}
            // Preserve the challenge without ending a new race after twenty seconds.
            // Early recovery costs score and a restart from the current road position.
            if(fallback.lives<=0 && fallback.elapsed<120){
                fallback.recoveries++;fallback.lives=2;fallback.score=Math.max(0,fallback.score-350);
                fallback.speed=0;fallback.lane=0;fallback.turbo=Math.max(fallback.turbo,35);fallback.collisionCooldown=4;
                fallback.obstacles=fallback.obstacles.filter(v=>v.z<.48||v.z>1.12);
                fallback.pursuit.notice='ASSISTANCE KITT · -350';fallback.pursuit.noticeTime=3;
            }
            if(fallback.distance>=route.length*fallback.totalLaps || fallback.lives<=0)endRace(fallback.lives>0);
        }
        draw(now);
        window.FlagRoadEvents?.fallbackDraw(ctx,window.innerWidth,window.innerHeight,now/1000,state);
        window.FlagRoadEvents?.fallbackTick({
            dt,state,speed:fallback.speed,elapsed:fallback.elapsed,
            pause:()=>{if(state!=='racing')return false;pauseRace(false);pauseMenu.classList.add('hidden');fallback.touchKeys.clear();return true;},
            resume:()=>{if(state==='paused')pauseRace(false);}
        });
        requestAnimationFrame(frame);
    }

    observeGameViewport(canvas, resize);
    const isGameInput = e => !!e.target?.matches?.('input, textarea, select, [contenteditable="true"]');
    window.addEventListener('keydown', e => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isGameInput(e)) return;
        const code = raceControlCode(e);
        const control = e.target?.closest?.('button, a[href], [role="button"]');
        if ((code === 'Enter' || (code === 'Space' && state !== 'racing')) && control?.getClientRects().length) return;
        const controlled = ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(code);
        if (controlled && state === 'racing') e.preventDefault();
        if(code==='KeyJ'&&!e.repeat&&state==='racing'){e.preventDefault();boost2D()}
        if ((code === 'KeyS' || code === 'KeyG') && !e.repeat) toggleSpm2D();
        fallback.keys.add(code);
        if (e.code === 'Escape' && !e.repeat) pauseRace();
        if (e.code === 'KeyP' && !e.repeat) document.getElementById('btn-music')?.click();
        if(e.code==='KeyV'&&!e.repeat&&state==='racing')viewButton?.click();
        if(e.code==='KeyR' && !e.repeat && state==='racing')fallback.dentLeft=fallback.dentRight=fallback.hitFlash=0;
        if (e.code === 'KeyR' && state === 'finished') startRace(fallback.level);
        if ((e.code === 'KeyX' || e.code === 'KeyF' || e.code === 'KeyK') && fallback.active) beep(1040,.12,'sawtooth');
    });
    window.addEventListener('keyup', e => fallback.keys.delete(raceControlCode(e)));
    const suspendDriving = () => {
        if (state === 'racing') pauseRace(false);
        else fallback.keys.clear();
    };
    window.addEventListener('blur', suspendDriving);
    document.addEventListener('visibilitychange', () => { if (document.hidden) suspendDriving(); });
    document.getElementById('btn-race-pause')?.addEventListener('click', () => {
        if (state === 'racing') pauseRace();
    });
    document.getElementById('btn-level1').addEventListener('click', event => startRace(1,event));
    document.getElementById('btn-level2').addEventListener('click', event => startRace(2,event));
    document.getElementById('btn-level3').addEventListener('click', event => startRace(3,event));
    for(const level of [5,6,7,8,9,10])document.getElementById('btn-level'+level)?.addEventListener('click',event=>startRace(level,event));
    document.getElementById('btn-home')?.addEventListener('click',()=>{fallback.active=false;paused=false;state='menu';setScreen('menu')});
    document.getElementById('btn-custom')?.addEventListener('click', event => startRace(4,event));
    editorButton?.addEventListener('click', () => {
        const subtitle = menu.querySelector('.subtitle');
        if (subtitle) subtitle.textContent = 'L’éditeur avancé nécessite WebGL; les courses restent jouables dans ce mode compatible.';
    });
    document.getElementById('btn-scores')?.addEventListener('click', () => {
        const best = localStorage.getItem('kx-stunt-2d-best') || '0';
        const bestEl = document.getElementById('menu-best');
        bestEl.textContent = `RECORD LOCAL 2D : ${Number(best).toLocaleString('fr-FR')} POINTS`;
        bestEl.classList.remove('hidden');
    });
    document.getElementById('btn-music')?.addEventListener('click', e => {
        fallback.muted = !fallback.muted;
        if(fallback.muted){
            stopManualTurboGuyVoice();window.KA?.stopAll();
        }else window.KA?.resumeAll();
        const label = fallback.muted ? '♪ SONS : OFF' : '♪ SONS : ON';
        e.currentTarget.textContent = label;
        e.currentTarget.title = 'Sons arcade (P)';
        const pauseSoundButton = document.getElementById('btn-music-pause');
        if (pauseSoundButton) { pauseSoundButton.textContent = label; pauseSoundButton.title = 'Sons arcade (P)'; }
        beep(660,.1);
    });
    const soundButton = document.getElementById('btn-music');
    if (soundButton) {
        const label = fallback.muted ? '♪ SONS : OFF' : '♪ SONS : ON';
        soundButton.textContent = label;
        soundButton.title = 'Sons arcade (P)';
        const pauseSoundButton = document.getElementById('btn-music-pause');
        if (pauseSoundButton) { pauseSoundButton.textContent = label; pauseSoundButton.title = 'Sons arcade (P)'; }
    }
    document.getElementById('btn-music-pause')?.addEventListener('click', () => document.getElementById('btn-music')?.click());
    document.getElementById('btn-resume')?.addEventListener('click', pauseRace);
    document.getElementById('btn-quit')?.addEventListener('click', () => { paused=false; fallback.active=false; setSpm2D(false); state='menu'; setScreen('menu'); });
    document.getElementById('btn-restart')?.addEventListener('click', () => startRace(fallback.level));
    document.getElementById('btn-menu')?.addEventListener('click', () => { fallback.active=false; setSpm2D(false); state='menu'; setScreen('menu'); });
    document.getElementById('btn-scores-close')?.addEventListener('click', () => setScreen('menu'));
    const setTouch=(code,active)=>{if(active)fallback.touchKeys.add(code);else fallback.touchKeys.delete(code);};
    document.querySelectorAll('#mobile-race-controls [data-drive]').forEach(button=>{
        const code={left:'ArrowLeft',right:'ArrowRight',accelerate:'ArrowUp',brake:'ArrowDown'}[button.dataset.drive];
        if(code)bindRacePointerControl(button,active=>setTouch(code,active));
    });
    document.getElementById('spm-toggle')?.addEventListener('click',toggleSpm2D);
    boostButton?.addEventListener('click',boost2D);mobileBoost?.addEventListener('click',boost2D);
    const turboBar=document.getElementById('mobile-turbo-bar');
    bindRacePointerControl(turboBar,active=>setTouch('Space',active));
    const setTurboPressed=(event,pressed)=>{
        if(event.code!=='Enter'&&event.code!=='Space')return;
        if(!stuntDriveActive()&&pressed)return;
        event.preventDefault();fallback.turboKeyHeld=pressed;
    };
    turboBar?.addEventListener('keydown',event=>setTurboPressed(event,true));
    turboBar?.addEventListener('keyup',event=>setTurboPressed(event,false));
    turboBar?.addEventListener('blur',()=>{fallback.turboKeyHeld=false;});
    const retroGrid=document.createElement('div');retroGrid.className='retro-level-grid';retroGrid.setAttribute('aria-label','Circuits arcade');const first=document.getElementById('btn-level1');if(first){first.before(retroGrid);for(const n of [1,2,3,5,6,7,8,9,10]){let b=document.getElementById('btn-level'+n);if(b)retroGrid.append(b)}const custom=document.getElementById('btn-custom');if(custom)retroGrid.append(custom)}
    const subtitle = menu.querySelector('.subtitle');
    if (subtitle) subtitle.textContent = 'Grand Circuit V26 · dix tracés distincts · distance et secteurs réels · vue cockpit ou arrière.';
    const controlsHelp = menu.querySelector('.controls-help');
    if (controlsHelp) controlsHelp.innerHTML = '<p><strong>Départ</strong> : choisis un niveau · <strong>Flèches / Q / D</strong> : conduire · <strong>↑ / Z / W</strong> : accélérer · <strong>↓</strong> : freiner</p><p><strong>Espace</strong> : turbo · <strong>S</strong> : bonus SPM · <strong>J</strong> : Turbo Boost (barrières) · <strong>P</strong> : sons activés/coupés · <strong>Échap</strong> : pause</p><p><strong>R</strong> : rejouer après la course · Le bouton <strong>SONS</strong> règle les effets audio.</p>';
    const hint = document.createElement('p');
    hint.className = 'compatibility-note';
    hint.setAttribute('role','status');
    hint.textContent = 'Q/D direction · Z accélération · Espace turbo · J Turbo Boost · S bonus SPM · V cockpit · Échap pause';
    subtitle?.insertAdjacentElement('afterend', hint);
    if (editorButton) { editorButton.disabled = true; editorButton.title = 'L’éditeur 3D nécessite WebGL'; }
    state = 'menu';
    document.getElementById('loading-screen').classList.add('hidden');
    setScreen('menu');
    resize();
    requestAnimationFrame(frame);
    window.__kittFallback2D = { get state(){return state;}, get score(){return fallback.score;}, get level(){return fallback.level;}, get progress(){return {distance:fallback.distance,lap:fallback.lap,totalLaps:fallback.totalLaps,bestLap:fallback.bestLap,topSpeed:fallback.topSpeed,recoveries:fallback.recoveries,checkpoint:fallback.checkpoint,sector:fallback.sector,speed:fallback.speed,lane:fallback.lane,lives:fallback.lives,spm:fallback.spm,jump:fallback.pursuit.jump,cooldown:fallback.pursuit.cooldown,charge:fallback.pursuit.charge,deploy:fallback.pursuit.deploy,spmTime:fallback.pursuit.spm,cleared:fallback.pursuit.cleared,spmCollected:fallback.pursuit.spmCollected,items:fallback.obstacles.filter(v=>['barrier','spm'].includes(v.kind)&&!v.hit).map(v=>({kind:v.kind,lane:v.lane,z:v.z,world:v.world}))}}, startRace };
}

