// ============================================
// KITT STUNT RACING v7 — Moteur audio
// 100% WebAudio synthétisé, aucun asset.
// By Manix - KITT FRANCO BELGE
// ============================================
window.KA = (function () {
    'use strict';

    let ctx = null;
    let master = null;
    let comp = null;
    let noiseBuf = null;
    let effects = null;

    // Moteur
    let eng = null;
    // Vent / dérapage
    let wind = null, skid = null;
    // Ambiance environnementale
    let ambience = null;
    // Musique
    let musicOn = false;
    let musicNodes = null;
    let musicTimer = null;
    let musicStep = 0;
    let musicNextT = 0;
    let musicScene = 'menu';
    let suspendedByHide = false;
    let voiceDucked = false;
    let wasPlayingBeforeHide = false;
    let hardStopped = false;   // arrêt total demandé (quitter/pause/visibilitychange)

    const MUSIC_KEY = 'kittStuntRacingMusic';
    const gearAtKmh = [0, 52, 94, 135, 180, 226, 287];
    const clamp01 = n=>Math.max(0,Math.min(1,Number(n)||0));

    // Two bands of phased pulses. This is expressive synthesis, not a sampled or calibrated engine.
    function exhaustWave(alternate) {
        const a=[0,.92,.23,.37,.18,.13,.08,.048,.029];
        const real=new Float32Array(a.length),imag=new Float32Array(a.length);
        for(let i=1;i<a.length;i++){
            const phase=alternate?(i%2?.28:-.24):0;
            real[i]=a[i]*Math.cos(phase);imag[i]=a[i]*Math.sin(phase);
        }
        return ctx.createPeriodicWave(real,imag);
    }
    function engineRpm(speed, gear, load, boost){
        if(speed<12) return 780+(Math.min(speed,12)/12)*1180+(880*load)*(1-speed/12);
        const lo=gearAtKmh[gear],hi=gearAtKmh[gear+1];
        const fraction=gear===0?clamp01((speed-12)/(hi-12)):clamp01((speed-lo)/(hi-lo));
        return Math.min(6900,(gear===0?1960:2050+gear*185)+fraction*(gear===0?3840:3370)+(gear===0?350*Math.min(1,fraction*3):350)*load+(boost?480:0));
    }

    // ---------- utilitaires ----------
    function makeNoise() {
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        return buf;
    }

    function createEffects() {
        const bus = ctx.createGain();
        bus.gain.value = .92;
        bus.connect(master);
        return bus;
    }

    function ensure(engineOnly = false) {
        if (ctx) { if (!hardStopped && ctx.state === 'suspended') ctx.resume(); return true; }
        try {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) { return false; }

        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 22;
        comp.ratio.value = 8;
        comp.attack.value = 0.004;
        comp.release.value = 0.18;

        master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(comp);
        comp.connect(ctx.destination);
        effects = createEffects();

        noiseBuf = makeNoise();

        // Three continuous oscillators, a shared noise buffer and two simple filters.
        const o1 = ctx.createOscillator(); o1.setPeriodicWave(exhaustWave(false));
        const o2 = ctx.createOscillator(); o2.setPeriodicWave(exhaustWave(true)); o2.detune.value=2.2;
        const o3 = ctx.createOscillator(); o3.type = 'triangle';
        const intake = ctx.createBufferSource(); intake.buffer = noiseBuf; intake.loop = true;
        const intakeBP = ctx.createBiquadFilter(); intakeBP.type = 'bandpass';
        intakeBP.frequency.value = 700; intakeBP.Q.value = 0.8;
        const engLP = ctx.createBiquadFilter(); engLP.type = 'lowpass'; engLP.frequency.value = 470; engLP.Q.value = 0.65;
        const dc = ctx.createBiquadFilter(); dc.type='highpass'; dc.frequency.value=35; dc.Q.value=.7;
        const g1 = ctx.createGain(); g1.gain.value=.52;
        const g2 = ctx.createGain(); g2.gain.value=.19;
        const g3 = ctx.createGain(); g3.gain.value=.25;
        const gIntake = ctx.createGain(); gIntake.gain.value=.025;
        const engGain = ctx.createGain(); engGain.gain.value=0;

        o1.connect(g1);g1.connect(engLP);
        o2.connect(g2);g2.connect(engLP);
        o3.connect(g3);g3.connect(engLP);
        intake.connect(intakeBP);intakeBP.connect(gIntake);gIntake.connect(engLP);
        engLP.connect(dc);dc.connect(engGain);engGain.connect(master);
        o1.start();o2.start();o3.start();intake.start();
        eng={o1,o2,o3,intake,intakeBP,gIntake,lp:engLP,gain:engGain,gear:0,load:0,rpm:780,targetGain:0,shiftUntil:0,stamp:-1};

        // ---- Vent (boucle de bruit filtrée)
        const wSrc = ctx.createBufferSource(); wSrc.buffer = noiseBuf; wSrc.loop = true;
        const wLP = ctx.createBiquadFilter(); wLP.type = 'lowpass'; wLP.frequency.value = 380; wLP.Q.value = 0.4;
        const wGain = ctx.createGain(); wGain.gain.value = 0;
        wSrc.connect(wLP); wLP.connect(wGain); wGain.connect(master);
        wSrc.start();
        // The same continuous noise source also carries tyre rolling texture.
        const roadFilter=ctx.createBiquadFilter();roadFilter.type='bandpass';roadFilter.Q.value=.85;roadFilter.frequency.value=240;
        const roadGain=ctx.createGain();roadGain.gain.value=0;
        wSrc.connect(roadFilter);roadFilter.connect(roadGain);roadGain.connect(wGain);
        wind = { lp: wLP, gain: wGain, roadFilter,roadGain,targetGain:0, targetCutoff:380 };

        // ---- Dérapage (boucle de bruit passe-bande)
        const sSrc = ctx.createBufferSource(); sSrc.buffer = noiseBuf; sSrc.loop = true;
        const sBP = ctx.createBiquadFilter(); sBP.type = 'bandpass'; sBP.frequency.value = 950; sBP.Q.value = 1.3;
        const sGain = ctx.createGain(); sGain.gain.value = 0;
        sSrc.connect(sBP); sBP.connect(sGain); sGain.connect(master);
        sSrc.start();
        skid = { bp: sBP, gain: sGain };

        // ---- Ambiance environnementale (bruit de ville lointaine + vent léger)
        const aSrc = ctx.createBufferSource(); aSrc.buffer = noiseBuf; aSrc.loop = true;
        const aLP = ctx.createBiquadFilter(); aLP.type = 'lowpass'; aLP.frequency.value = 200; aLP.Q.value = 0.5;
        const aGain = ctx.createGain(); aGain.gain.value = 0;
        aSrc.connect(aLP); aLP.connect(aGain); aGain.connect(master);
        aSrc.start();
        ambience = { lp: aLP, gain: aGain };

        // Restaure le choix musique
        // V23 radio requires an explicit user gesture; never restore legacy music automatically.
        musicOn = false;
        if (musicOn) startMusic();

        // Quand la page devient invisible (fermeture de l'overlay kyronex,
        // changement d'onglet), on suspend TOUT l'audio — sinon le moteur
        // continue de vibrer en arrière-plan.
        document.addEventListener('visibilitychange', () => {
            if (!ctx) return;
            if (document.hidden) {
                wasPlayingBeforeHide = !hardStopped;
                if (wasPlayingBeforeHide) stopAll();
            } else if (wasPlayingBeforeHide && suspendedByHide) {
                wasPlayingBeforeHide = false;
                resumeAll();
            }
        });

        return true;
    }

    // Télémétrie de test : la mécanique audio headless fige currentTime
    // (contexte suspendu), on instrumente donc les appels eux-mêmes.
    const dbg = { engineCalls: 0, stopCalls: 0, lastKmh: 0, lastActive: false };

    // Coupe immédiatement moteur / vent / dérapage (menu, pause, fin, éditeur).
    function stopVehicle() {
        dbg.stopCalls++;
        dbg.lastActive = false;
        if (!ctx || !eng) return;
        const t = ctx.currentTime;
        try {
            eng.gain.gain.setTargetAtTime(0, t, 0.08);
            if (wind) { wind.targetGain=0; wind.gain.gain.setTargetAtTime(0, t, 0.08); }
            if (skid) skid.gain.gain.setTargetAtTime(0, t, 0.06);
            if (ambience) ambience.gain.gain.setTargetAtTime(0, t, 0.15);
        } catch (e) { /* noop */ }
        eng.gear=0;eng.load=0;eng.rpm=780;eng.targetGain=0;eng.shiftUntil=0;eng.stamp=-1;
    }

    // Télémétrie de test : gains actuels des boucles véhicule.
    function debugGains() {
        if (!ctx || !eng) return null;
        return {
            engine: +eng.gain.gain.value.toFixed(4),
            wind: wind ? +wind.gain.gain.value.toFixed(4) : 0,
            skid: skid ? +skid.gain.gain.value.toFixed(4) : 0
        };
    }

    // Télémétrie de test : compteurs d'appels (fiable en headless).
    function debugState() {
        return { engineCalls: dbg.engineCalls, stopCalls: dbg.stopCalls, lastKmh: +dbg.lastKmh.toFixed(1), lastActive: dbg.lastActive, rpm: Math.round(eng?.rpm||0), gear: (eng?.gear??0)+1, load: +(eng?.load||0).toFixed(3), targetGain: +(eng?.targetGain||0).toFixed(4),
            contextState: ctx?.state ?? 'uninitialized', musicScene, musicRunning: !!musicNodes,
            musicStep: musicNodes ? musicStep : 0, musicGain: +(musicNodes?.bus.gain.value ?? 0).toFixed(4),
            masterGain: +(master?.gain.value ?? 0).toFixed(4), windTargetGain:+(wind?.targetGain||0).toFixed(4), windTargetCutoff:Math.round(wind?.targetCutoff||0), voiceDucked, hardStopped };
    }

    // ---------- moteur ----------
    // Appelé à chaque frame. kmh : vitesse, throttle 0..1, active : en course.
    function setEngine(kmh, throttle, active, turbo) {
        if (!ctx || !eng) return;
        if (!isFinite(kmh)) return;                 // garde-fou physique
        dbg.engineCalls++;
        dbg.lastKmh = kmh;
        dbg.lastActive = !!active && !hardStopped;
        const t = ctx.currentTime;
        if (!active || hardStopped) {
            eng.targetGain=0;
            eng.gain.gain.setTargetAtTime(0, t, 0.2);
            wind.targetGain=0;
            wind.gain.gain.setTargetAtTime(0, t, 0.2);
            skid.gain.gain.setTargetAtTime(0, t, 0.15);
            if (ambience) ambience.gain.gain.setTargetAtTime(0, t, 0.15);
            return;
        }
        // Active l'ambiance en course
        if (ambience) ambience.gain.gain.setTargetAtTime(0.03, t, 0.3);
        const speed=Math.max(0,Math.min(340,Math.abs(Number(kmh)))),v=speed/3.6;
        const command=clamp01(throttle);
        const dt=eng.stamp<0?.016:Math.max(.004,Math.min(.1,t-eng.stamp));
        eng.stamp=t;
        eng.load+=(command-eng.load)*(1-Math.exp(-dt/(command>eng.load?.105:.16)));
        // A 6 km/h hysteresis stops gear chatter when travelling near a threshold.
        let desired=eng.gear;
        while(desired<gearAtKmh.length-2&&speed>=gearAtKmh[desired+1]+2)desired++;
        while(desired>0&&speed<gearAtKmh[desired]-4)desired--;
        if(desired!==eng.gear){
            const up=desired>eng.gear;
            eng.gear=desired;
            eng.shiftUntil=t+.108;
            if(!voiceDucked&&speed>20){
                noiseHit(.043,up?1180:870,.023,'bandpass');
                tone(up?170:128,.052,'triangle',.022,0,up?122:204);
            }
        }
        const rpmTarget=engineRpm(speed,eng.gear,eng.load,!!turbo);
        eng.rpm+=(rpmTarget-eng.rpm)*(1-Math.exp(-dt/(t<eng.shiftUntil?.024:.085)));
        const firing=eng.rpm/15, rpm01=clamp01((eng.rpm-760)/6140);
        eng.o1.frequency.setTargetAtTime(firing,t,.028);
        eng.o2.frequency.setTargetAtTime(firing,t,.033);
        eng.o3.frequency.setTargetAtTime(firing*.5,t,.042);
        eng.lp.frequency.setTargetAtTime(350+rpm01*1120+eng.load*420,t,.065);
        eng.intakeBP.frequency.setTargetAtTime(560+rpm01*880+eng.load*170,t,.067);
        eng.gIntake.gain.setTargetAtTime(.017+eng.load*.08+rpm01*.036,t,.09);

        const shiftDip=t<eng.shiftUntil ? .57+.43*clamp01(1-(eng.shiftUntil-t)/.108) : 1;
        eng.targetGain=Math.min(.105,(.024+eng.load*.052+rpm01*.022+(turbo?.009:0))*shiftDip);
        eng.gain.gain.setTargetAtTime(eng.targetGain,t,.064);

        // Vent : croît avec le carré de la vitesse
        // Separate acceleration airflow from regular wind with the existing filter.
        // Preserve the prior peak gain and the shared compressor/voice ducking.
        const breeze = Math.pow(Math.min(1, v / 64), 1.8);
        const boostAir = turbo ? clamp01((speed-20)/100) : 0;
        wind.targetGain = Math.min(.083, .083*(breeze + .055*boostAir));
        wind.targetCutoff = 300 + Math.min(1, v / 62) * 900 + 230*boostAir;
        wind.gain.gain.setTargetAtTime(wind.targetGain, t, 0.22);
        wind.lp.frequency.setTargetAtTime(wind.targetCutoff, t, 0.25);
        wind.roadFilter.frequency.setTargetAtTime(190+Math.min(1,speed/240)*390,t,.20);
        wind.roadGain.gain.setTargetAtTime(.08+.21*Math.min(1,speed/210),t,.20);
    }

    function setSkid(amount) {
        if (!ctx || !skid || hardStopped) return;
        const a = Math.pow(clamp01(amount), 1.35);
        skid.gain.gain.setTargetAtTime(a * .09, ctx.currentTime, a > .3 ? .037 : .12);
        skid.bp.frequency.setTargetAtTime(620 + a * 890, ctx.currentTime, .085);
    }

    // ---------- one-shots ----------
    function envelope(gain, start, dur, level, attack, floor = .0002) {
        gain.setValueAtTime(floor, start);
        gain.exponentialRampToValueAtTime(Math.max(floor * 2, level), start + Math.min(attack, dur * .28));
        gain.exponentialRampToValueAtTime(floor, start + dur);
    }

    function finish(source, start, dur, nodes) {
        source.onended = () => {
            source.disconnect();
            for (const n of nodes) n.disconnect();
        };
        source.start(start);
        source.stop(start + dur + .016);
    }

    function tone(freq, dur, type, vol, when, slideTo) {
        if (!ctx || hardStopped || !effects) return;
        try {
            const t0 = ctx.currentTime + (when || 0);
            const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
            o.type = type || 'triangle';
            o.frequency.setValueAtTime(freq, t0);
            if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
            f.type = 'lowpass'; f.frequency.value = type === 'square' ? 2300 : 4650; f.Q.value = .45;
            envelope(g.gain,t0,dur,vol ?? .10,.009);
            o.connect(f); f.connect(g); g.connect(effects);
            finish(o,t0,dur,[f,g]);
        } catch (e) { /* silencieux */ }
    }

    function noiseHit(dur, filterFreq, vol, type, when, sweepTo) {
        if (!ctx || hardStopped || !effects) return;
        try {
            const t0 = ctx.currentTime + (when || 0);
            const src = ctx.createBufferSource(); src.buffer = noiseBuf;
            const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.Q.value = .9;
            f.frequency.setValueAtTime(filterFreq,t0);
            if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo,t0+dur);
            const g = ctx.createGain();
            envelope(g.gain,t0,dur,vol,.012);
            src.connect(f); f.connect(g); g.connect(effects);
            finish(src,t0,dur,[f,g]);
        } catch (e) { /* silencieux */ }
    }

    // Signaux de ramassage originaux : turbo montant, SPM plus grave et mécanique.
    // Le même motif est disponible en mode 2D sans ouvrir un deuxième contexte audio.
    const pickupNotes = {
        turbo: [[420,.07,'triangle',.072,0,690],[760,.105,'sine',.083,.065,1160]],
        spm: [[240,.095,'triangle',.085,0,165],[405,.08,'triangle',.064,.075,540],[690,.10,'sine',.075,.145,880]]
    };
    let lastPickupAt = -Infinity;
    function pickup(kind, emit = tone) {
        if (emit === tone && (!ctx || hardStopped)) return;
        const notes = Object.hasOwn(pickupNotes, kind) ? pickupNotes[kind] : null;
        if (!notes) return;
        const now = performance.now();
        if (now - lastPickupAt < 220) return;
        lastPickupAt = now;
        for (const note of notes) emit(...note);
    }

    function phrase(notes, spacing, volume) {
        notes.forEach((f,i)=>tone(f,i===notes.length-1 ? .35 : .144,'triangle',volume,i*spacing));
    }

    const sfx = {
        pickup,
        beep: (f, dur) => tone(f || 440, dur || .12, 'triangle', .103),
        countBeep: () => tone(415, .16, 'triangle', .13),
        countGo: () => { tone(554,.23,'triangle',.10); tone(831,.29,'sine',.083,.035); },
        click: () => tone(1050,.061,'sine',.048),
        checkpoint: () => { tone(659,.12,'triangle',.082); tone(988,.20,'sine',.086,.072); },
        loopSuccess: () => phrase([523,659,784,1047],.069,.074),
        // A short mechanical launch, a rising airflow and one turbine note.
        turbo: () => {
            tone(93,.23,'sine',.15,0,48);
            noiseHit(.57,420,.15,'bandpass',.018,2350);
            tone(225,.48,'triangle',.086,.045,1050);
        },
        scanner: () => {
            tone(232,.37,'sine',.105,0,1080);
            tone(1080,.33,'sine',.067,.33,260);
        },
        arcadeRay: (rival) => {
            tone(rival?960:1650,.16,'triangle',.11,0,rival?210:390);
            tone(rival?420:820,.115,'sine',.065,.016,rival?145:190);
        },
        arcadeImpact: (heavy) => {
            noiseHit(.12,heavy?1950:2400,.085,'bandpass',0,510);
            tone(heavy?185:255,.16,'triangle',.07,0,80);
        },
        arcadeExplosion: () => {
            tone(112,.42,'sine',.16,0,37);
            noiseHit(.46,850,.14,'lowpass',.005,125);
            tone(1210,.42,'sine',.048,.09,175);
            noiseHit(.20,2350,.036,'bandpass',.04,420);
        },
        karrProximity: () => { tone(487,.105,'triangle',.071); tone(728,.14,'sine',.068,.12); },
        collision: (i) => {
            const k = Math.max(.15,Math.min(1,i || .4));
            tone(92-k*24,.11+k*.10,'sine',.09+k*.12,0,43);
            noiseHit(.08+k*.14,400+k*1210,.07+k*.105,'bandpass',.004,220);
        },
        thud: (i) => {
            const k = Math.max(.2,Math.min(1,i || .5));
            tone(75,.18,'sine',.22*k,0,42);
            noiseHit(.10,520,.12*k,'lowpass',.008,170);
        },
        land: () => { tone(86,.13,'sine',.11,0,51); noiseHit(.08,580,.058,'lowpass',0,230); },
        fanfare: () => phrase([440,523,659,880],.11,.095),
        record: () => phrase([440,554,659,880,1109],.078,.09),
        menuOpen: () => { tone(330,.082,'triangle',.055); tone(554,.15,'sine',.055,.051); },
        pilotSelect: () => { tone(518,.074,'triangle',.066); tone(777,.16,'sine',.07,.05); },
        whoosh: (direction = 1) => {
            const inwards = direction < 0;
            noiseHit(.19,inwards?1650:410,.074,'bandpass',0,inwards?420:1660);
        }
    };

    // Original eight-bar cue; shared motif, different orchestration per screen.
    const BPM = 108, SPB = 60 / BPM, STEP = SPB / 4;
    const G = {
        menu:    { gain:.58, cutoff:3900, drums:.42, bass:.70, pad:1, lead:.83 },
        pilot:   { gain:.43, cutoff:3050, drums:0,   bass:.42, pad:1, lead:.56 },
        race:    { gain:.68, cutoff:6100, drums:1,   bass:1,   pad:.61, lead:.79 },
        victory: { gain:.65, cutoff:5200, drums:.48, bass:.72, pad:1, lead:1.04 }
    };
    const BARS = [
        {r:0, pad:[19,24,28],  lead:{0:31, 5:28, 8:36, 12:33}},
        {r:-3,pad:[16,21,28],  lead:{0:33, 6:36, 12:40}},
        {r:3, pad:[19,26,31],  lead:{0:38, 5:36, 8:31, 12:33}},
        {r:-2,pad:[17,21,29],  lead:{0:29, 6:33, 10:36, 14:31}},
        {r:0, pad:[19,24,33],  lead:{0:31, 5:28, 8:36, 11:40, 14:43}},
        {r:-3,pad:[16,24,31],  lead:{0:40, 6:36, 11:33, 14:36}},
        {r:3, pad:[19,24,31],  lead:{0:38, 5:33, 8:36, 12:31}},
        {r:4, pad:[20,23,26],  lead:{0:35, 6:38, 10:32, 13:35}}
    ];
    const mt = semi => 55 * Math.pow(2,semi/12);
    const BASS = {0:0, 2:0, 4:12, 6:0, 8:7, 10:0, 12:12, 14:7};

    function synth(t,dur,p) {
        const o=ctx.createOscillator(), f=ctx.createBiquadFilter(), g=ctx.createGain();
        o.type=p.type; o.frequency.setValueAtTime(p.freq,t);
        if(p.glide) o.frequency.exponentialRampToValueAtTime(p.glide,t+Math.min(dur*.78,.15));
        f.type='lowpass'; f.Q.value=p.q ?? .62; f.frequency.setValueAtTime(p.cutoff,t);
        if(p.close)f.frequency.exponentialRampToValueAtTime(p.close,t+dur*.91);
        envelope(g.gain,t,dur,p.gain,p.attack ?? .014);
        o.connect(f); f.connect(g); g.connect(p.out);
        finish(o,t,dur,[g,f]);
    }

    function percussion(t,dur,type,freq,p,pan = 0) {
        const src=ctx.createBufferSource(), f=ctx.createBiquadFilter(), g=ctx.createGain();
        src.buffer=noiseBuf; f.type=type; f.frequency.value=freq; f.Q.value=.75;
        envelope(g.gain,t,dur,p,.004);
        src.connect(f);f.connect(g);
        const nodes=[f,g];
        if(pan&&ctx.createStereoPanner){
            const stereo=ctx.createStereoPanner();stereo.pan.value=pan;g.connect(stereo);stereo.connect(musicNodes.in);nodes.push(stereo);
        } else g.connect(musicNodes.in);
        finish(src,t,dur,nodes);
    }

    function musicTick() {
        if(!musicOn||!ctx||!musicNodes||hardStopped||ctx.state!=='running')return;
        const now=ctx.currentTime;
        // Never stack missed notes after throttling or a suspended tab.
        if(musicNextT<now-.06){
            musicStep += Math.max(0,Math.floor((now-musicNextT)/STEP));
            musicNextT=now+.018;
        }
        let budget=4;
        while(musicNextT<now+.17 && budget-- > 0) {
            const step=musicStep%16, bar=Math.floor(musicStep/16)%BARS.length;
            const h=BARS[bar], mix=G[musicScene], out=musicNodes.in;
            const t=Math.max(now+.004,musicNextT)+(step%2 ? .014 : 0);
            const scene=musicScene;
            const make=(dur,p)=>synth(t,dur,{out,...p});
            if(mix.drums){
                if(step%4===0)make(.235,{type:'sine',freq:136,glide:43,cutoff:715,gain:.225*mix.drums,attack:.004});
                if(step===4||step===12){
                    percussion(t,.125,'bandpass',1730,.075*mix.drums,-.15);
                    make(.095,{type:'triangle',freq:183,glide:124,cutoff:700,gain:.044*mix.drums,attack:.005});
                }
                if((scene==='race'&&step%4===2)||step===10||step===14)
                    percussion(t,step===14?.093:.047,'highpass',step===14?5600:6450,.037*mix.drums,step===14?.26:-.24);
            }
            if(step in BASS && (scene==='race'||step%4===0||step===14)){
                make(STEP*(step%4===0?1.64:1.34),{type:'sawtooth',freq:mt(h.r+BASS[step]),cutoff:1060,close:175,q:1.15,gain:(step%4===0?.146:.092)*mix.bass});
            }
            if(step===0){
                h.pad.forEach((semi,i)=>make(SPB*3.94,{type:i===1?'triangle':'sine',freq:mt(semi),cutoff:980,gain:.035*mix.pad,attack:.46,out:musicNodes.pad[i%2]}));
            }
            if(step in h.lead && (scene!=='pilot'||step===0||step===12)){
                const params={type:scene==='race'?'triangle':'sine',freq:mt(h.lead[step]+(scene==='victory'?12:0)),cutoff:2700,close:870,gain:.068*mix.lead,attack:.018};
                make(.29,params);
                if(scene!=='pilot')synth(t+.132,.25,{...params,gain:params.gain*.26,out:musicNodes.pad[(step+bar)%2]});
            }
            musicNextT+=STEP;musicStep++;
        }
    }

    function startMusic() {
        if(!ctx||musicNodes||hardStopped)return;
        const input=ctx.createGain(), eq=ctx.createBiquadFilter(), hp=ctx.createBiquadFilter(), bus=ctx.createGain();
        eq.type='lowpass'; eq.Q.value=.63; eq.frequency.value=G[musicScene].cutoff;
        hp.type='highpass'; hp.Q.value=.65; hp.frequency.value=37;
        input.connect(eq);eq.connect(hp);hp.connect(bus);bus.connect(master);
        const pan=position=>{
            if(!ctx.createStereoPanner)return input;
            const p=ctx.createStereoPanner();p.pan.value=position;p.connect(input);return p;
        };
        bus.gain.value=0;
        bus.gain.setTargetAtTime(G[musicScene].gain,ctx.currentTime,.11);
        musicNodes={in:input,bus,eq,hp,pad:[pan(-.34),pan(.34)]};
        musicStep=0;musicNextT=ctx.currentTime+.085;
        musicTimer=setInterval(musicTick,42);
    }

    function stopMusic(immediate = false) {
        if(musicTimer){clearInterval(musicTimer);musicTimer=null;}
        if(!musicNodes)return;
        const old=musicNodes;musicNodes=null;
        const disconnect=()=>{
            for(const p of new Set(old.pad))if(p!==old.in)p.disconnect();
            old.in.disconnect();old.eq.disconnect();old.hp.disconnect();old.bus.disconnect();
        };
        if(immediate){disconnect();return;}
        old.bus.gain.setTargetAtTime(0,ctx.currentTime,.028);
        setTimeout(disconnect,150);
    }

    // Arrêt TOTAL du son : véhicule + musique + suspension du contexte WebAudio.
    // Utilisé à la sortie, en pause, sur visibilitychange et beforeunload.
    function stopAll() {
        hardStopped = true;
        suspendedByHide = true;
        try { stopVehicle(); } catch (e) { /* noop */ }
        try { stopMusic(true); } catch (e) { /* noop */ }
        if (effects) { effects.disconnect(); effects = null; }
        if (ctx) { try { ctx.suspend(); } catch (e) { /* noop */ } }
    }

    // Réveil après stopAll() : relance la musique si elle était activée.
    function resumeAll() {
        suspendedByHide = false;
        if (!hardStopped) {
            if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* noop */ } }
            return;
        }
        hardStopped = false;
        if (!ctx) return;
        if (!effects) effects = createEffects();
        try { ctx.resume(); } catch (e) { /* noop */ }
        if (musicOn) startMusic();
    }

    function toggleMusic() {
        musicOn = !musicOn;
        try { localStorage.setItem(MUSIC_KEY, musicOn ? '1' : '0'); } catch (e) { /* noop */ }
        if (musicOn && ctx) startMusic();
        if (!musicOn) stopMusic();
        return musicOn;
    }

    function setMusicScene(scene) {
        musicScene = Object.hasOwn(G,scene) ? scene : 'menu';
        if(ctx&&musicNodes){
            const mix=G[musicScene],t=ctx.currentTime;
            musicNodes.bus.gain.setTargetAtTime(mix.gain,t,.14);
            musicNodes.eq.frequency.setTargetAtTime(mix.cutoff,t,.17);
        }
        return musicScene;
    }

    // Réduit le son du jeu pendant la reconnaissance vocale afin de limiter
    // la réinjection du moteur et de la musique dans le microphone.
    function setVoiceDucking(active) {
        voiceDucked = Boolean(active);
        if (!ctx || !master) return;
        try {
            master.gain.setTargetAtTime(voiceDucked ? .07 : .9, ctx.currentTime, voiceDucked ? .033 : .16);
        } catch (e) { /* audio optionnel */ }
    }

    return {
        ensure,
        simpleTone: tone,
        setEngine,
        setSkid,
        stopVehicle,
        stopAll,
        resumeAll,
        debugGains,
        debugState,
        sfx,
        toggleMusic,
        setMusicScene,
        setVoiceDucking,
        musicOn: () => musicOn,
        ready: () => !!ctx
    };
})();
