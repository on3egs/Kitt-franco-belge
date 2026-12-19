(function (K) {
  'use strict';
  const U = K.util;
  const TAUNT_M = ['Trop lent, KARR.', 'KITT m\'attend déjà.', 'Tu vises à côté.'];
  const TAUNT_K = ['Prototype défaillant.', 'Scanner rouge. Réflexes lents.', 'Michael est passé.'];
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  const G = {
    state: 'boot',
    t: 0,
    clock: 0,
    mode: 'A',
    round: 1,
    score: 0,
    lives: 3,
    wave: -1,
    hits: 0,
    perfect: true,
    bonusGiven: false,
    slots: emptySlots(),
    recent: [],
    ammo: 3,
    cool: 0,
    waveTime: 6,
    waveLeft: 6,
    phase: 'flush',
    phaseT: 0,
    actors: [],
    protector: null,
    lasers: [],
    sparks: [],
    popups: [],
    scene: null,
    env: 'prairie',
    occluders: [],
    locked: false,
    lockedTarget: null,
    shieldT: 0,
    heat: 0.15,
    mood: 'idle',
    moodT: 0,
    flash: 0,
    shake: 0,
    message: '',
    menuIndex: 0,
    rects: [],
    idle: 0,
    demo: false,
    demoT: 0,
    demoShoot: 0.6,
    droneOn: false,
    showFps: false,
    fps: 0,
    fpsAcc: 0,
    fpsN: 0,
    dropped: false,
    endReason: 'fail',
    submitted: false,
    name: ['K', 'R', 'R'],
    namePos: 0,
    recordMode: 'A',
    confirmReset: false,
    need: 6,
    tallyOk: false,
    pendingLife: false,
    taunt: null,
    didStartup: false,
    didInitVoice: false,
    lockSaid: false,
    missSaid: false,
    hitSaid: false,
    escapeSaid: false,
    shieldSaid: false,
    ctx: null
  };

  let rescueReduced=false;
  function showRescue(active) {
    document.getElementById('rescue-ui').hidden=!active;
  }
  function finishRescue(){
    K.rescue.resetVoice();showRescue(false);G.state='over';G.t=0;G.menuIndex=0;
  }
  function enterRescue(){
    G.state='rescue';G.t=0;G.menuIndex=0;
    rescueReduced=!!(K.storage.settings.reducedFlash||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    K.rescue.load();K.rescue.resetVoice();showRescue(true);
    document.getElementById('rescue-caption').textContent=K.rescue.caption(0);
  }

  function emptySlots() {
    return [null, null, null, null, null, null, null, null, null, null];
  }

  function modeInfo(id) {
    const modes = K.config.modes;
    for (let i = 0; i < modes.length; i++) if (modes[i].id === id) return modes[i];
    return modes[0];
  }

  function setDrone(on) {
    if (on && !G.droneOn) { K.audio.startDrone(); G.droneOn = true; }
    if (!on && G.droneOn) { K.audio.stopDrone(); G.droneOn = false; }
  }

  function addScore(n) {
    G.score = Math.min(999999, G.score + (n | 0));
  }

  function applyEnv(force) {
    const id = K.rules.environmentFor(G.round, G.mode);
    if (!force && id === G.env && G.scene) return;
    G.env = id;
    const seed = ((G.round * 131 + G.mode.charCodeAt(0) * 17) >>> 0) || 1;
    G.scene = K.world.build(id, seed, K.view.w || 1280);
  }

  function refreshOccluders() {
    if (!G.scene) { G.occluders = []; return; }
    G.occluders = K.world.occluders(G.scene, K.view.ground);
  }

  function makeActor(kind, klass) {
    const view = K.view;
    const widthScale = view.w / 1280;
    const base = (kind === 'kitt' ? 118 : 76) * K.rules.speedScale(G.round, G.mode) * K.rules.classMultiplier(klass) * widthScale;
    const dir = Math.random() < 0.5 ? -1 : 1;
    return {
      kind: kind,
      role: 'target',
      klass: klass,
      x: 180 + Math.random() * (view.w - 360),
      y: view.ground,
      vx: dir * base,
      dir: dir,
      baseSpeed: base,
      pose: kind === 'kitt' ? 'drive' : 'run',
      phase: Math.random() * 3,
      state: 'active',
      hittable: false,
      occluded: false,
      emerge: 0,
      think: 0.35 + Math.random() * 0.4,
      hideX: view.w / 2,
      hideT: 0.8,
      smokeT: 0
    };
  }

  function spawnWave() {
    const rng = Math.random;
    const actors = [];
    if (G.mode === 'B') actors.push(makeActor('kitt', K.rules.rollClass(G.round, rng)));
    else if (G.mode === 'C') {
      actors.push(makeActor('michael', K.rules.rollClass(G.round, rng)));
      const kitt = makeActor('kitt', K.rules.rollClass(G.round, rng));
      kitt.x = Math.min(K.view.w - 160, Math.max(160, actors[0].x + 220));
      actors.push(kitt);
    } else actors.push(makeActor('michael', K.rules.rollClass(G.round, rng)));
    G.actors = actors;
    G.protector = null;
    const protect = (G.mode === 'A' || G.mode === 'C' || G.mode === 'D' || G.mode === 'E') && G.round >= 2 && Math.random() < 0.36;
    if (protect) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      G.protector = makeActor('kitt', 'fast');
      G.protector.role = 'protector';
      G.protector.emerge = 1;
      G.protector.hittable = true;
      G.protector.x = dir > 0 ? -120 : K.view.w + 120;
      G.protector.vx = dir * G.protector.baseSpeed * 1.15;
      G.protector.dir = dir;
    }
    actors.forEach(function (actor) { K.world.disturb(G.scene, actor.x, actor.y); });
    K.audio.rustle();
    K.audio.bird();
    if (actors.some(function (actor) { return actor.kind === 'michael'; })) K.voice.say('michael', 1);
    if (actors.some(function (actor) { return actor.kind === 'kitt'; }) || G.protector) K.voice.say('kitt', 1);
  }

  function nextWave() {
    if (G.mode !== 'D' && G.wave >= 9) { enterTally(); return; }
    G.wave += 1;
    G.ammo = 3;
    G.cool = 0;
    G.waveTime = K.rules.waveDuration(G.round, G.mode);
    G.waveLeft = G.waveTime;
    G.phase = 'flush';
    G.phaseT = 0.68;
    G.lockSaid = false;
    G.missSaid = false;
    G.hitSaid = false;
    G.escapeSaid = false;
    G.shieldSaid = false;
    G.shieldT = 0;
    G.message = '';
    G.taunt = null;
    spawnWave();
    if (G.state !== 'play') G.state = 'play';
  }

  function enterTally() {
    G.need = K.rules.passLine(G.round);
    G.tallyOk = G.hits >= G.need;
    if (G.tallyOk && G.perfect && !G.bonusGiven) {
      addScore(K.rules.scoreTable(G.round).perfect);
      G.bonusGiven = true;
      K.voice.say('perfect', 2);
      K.audio.perfect();
    } else if (G.tallyOk) K.voice.say('pass', 1);
    else { K.voice.say('poor', 2); K.audio.fail(); }
    G.state = 'tally';
    G.t = 0;
    G.menuIndex = 0;
  }

  function goAfterName() {
    if (G.endReason === 'milestone') { G.state = 'milestone'; G.t = 0; return; }
    if (G.endReason === 'quit') { G.state = 'menu'; G.t = 0; setDrone(true); return; }
    if(G.endReason==='fail'){enterRescue();return;}
    G.state = 'over';
    G.t = 0;
  }

  function commitName() {
    if (!G.submitted && !G.demo) {
      const saved = K.storage.submit(G.mode, G.name.join(''), G.score, G.round);
      if (saved) { G.submitted = true; K.voice.say('record', 2); }
    }
    goAfterName();
  }

  function askName(reason) {
    G.endReason = reason;
    if (G.demo) { if (reason === 'fail') exitDemo(); return; }
    if (!G.submitted && K.rules.qualifies(K.storage.data.records[G.mode], G.score)) {
      G.state = 'name';
      G.t = 0;
      G.namePos = 0;
      return;
    }
    goAfterName();
  }

  function failGame() {
    if (G.demo) { exitDemo(); return; }
    K.voice.say('fail', 2);
    askName('fail');
  }

  function startMode(id, asDemo) {
    showRescue(false);
    G.demo = !!asDemo;
    G.demoT = 0;
    G.mode = id;
    G.round = 1;
    G.score = 0;
    G.lives = 3;
    G.wave = -1;
    G.hits = 0;
    G.perfect = true;
    G.bonusGiven = false;
    G.submitted = false;
    G.slots = emptySlots();
    G.recent = [];
    G.actors = [];
    G.protector = null;
    G.lasers = [];
    G.sparks = [];
    G.popups = [];
    G.pendingLife = false;
    G.taunt = null;
    G.menuIndex = 0;
    G.t = 0;
    applyEnv(true);
    G.state = 'brief';
    setDrone(false);
    const voiceId = { A: 'modeA', B: 'modeB', C: 'modeC', D: 'modeD', E: 'modeE' }[id];
    K.voice.say(asDemo ? 'demo' : voiceId, 1);
    if (id === 'E') K.voice.say('night', 1);
  }

  function exitDemo() {
    G.demo = false;
    G.actors = [];
    G.protector = null;
    G.lasers = [];
    G.sparks = [];
    G.state = 'title';
    G.t = 0;
    G.idle = 0;
    setDrone(true);
  }

  function think(actor) {
    const hideP = Math.min(0.34, 0.08 + G.round * 0.02);
    const erratic = Math.min(0.75, 0.22 + G.round * 0.04);
    actor.think = 0.32 + Math.random() * (1.15 / (1 + G.round * 0.05));
    if (Math.random() < erratic) {
      actor.vx = -actor.vx;
      if (!actor.vx) actor.vx = -actor.baseSpeed;
    }
    const sign = actor.vx >= 0 ? 1 : -1;
    const roll = Math.random();
    if (actor.kind === 'kitt') {
      if (roll < 0.18) { actor.pose = 'smoke'; actor.smokeT = 0.5; actor.vx = sign * actor.baseSpeed * 0.45; }
      else if (roll < 0.42) { actor.pose = 'dash'; actor.vx = sign * actor.baseSpeed * 1.65; }
      else { actor.pose = 'drive'; actor.vx = sign * actor.baseSpeed; }
      return;
    }
    if (roll < hideP && G.occluders.length) {
      let best = G.occluders[0];
      let bestD = Infinity;
      G.occluders.forEach(function (item) {
        const dist = Math.abs(item.x - actor.x);
        if (dist < bestD) { bestD = dist; best = item; }
      });
      actor.pose = 'hide';
      actor.hideX = best.x;
      actor.hideT = 0.7 + Math.random() * 0.5;
      actor.vx = Math.sign(best.x - actor.x || 1) * actor.baseSpeed;
      return;
    }
    if (roll < hideP + 0.18) { actor.pose = 'crouch'; actor.vx = sign * actor.baseSpeed * 0.42; return; }
    if (roll < hideP + 0.36) { actor.pose = 'dash'; actor.vx = sign * actor.baseSpeed * 1.7; return; }
    actor.pose = 'run';
    actor.vx = sign * actor.baseSpeed * (0.9 + Math.random() * 0.25);
  }

  function updateActors(dt) {
    const view = K.view;
    const left = 56;
    const right = view.w - 56;
    G.actors.forEach(function (actor) {
      actor.y = view.ground;
      if (actor.state === 'hit' || actor.state === 'gone') {
        actor.phase += dt;
        actor.hittable = false;
        return;
      }
      if (G.phase === 'flush') {
        actor.emerge = Math.min(1, (actor.emerge || 0) + dt / 0.68);
        actor.phase += dt * 1.6;
      }
      if (G.phase === 'escape') {
        actor.pose = actor.kind === 'kitt' ? 'dash' : 'dash';
        const dir = actor.x < view.w / 2 ? -1 : 1;
        actor.vx = dir * actor.baseSpeed * 2.3;
        actor.x += actor.vx * dt;
        actor.dir = dir;
        actor.phase += dt * 2.2;
        if (actor.x < -120 || actor.x > view.w + 120) actor.state = 'gone';
        actor.hittable = false;
        return;
      }
      if (G.phase === 'hunt') {
        if (actor.kind === 'kitt' && actor.pose === 'smoke') {
          actor.smokeT -= dt;
          if (actor.smokeT <= 0) actor.pose = 'drive';
        }
        actor.think -= dt;
        if (actor.think <= 0 && actor.pose !== 'hide') think(actor);
        if (actor.pose === 'hide') {
          if (Math.abs(actor.x - actor.hideX) > 12) actor.vx = Math.sign(actor.hideX - actor.x || 1) * actor.baseSpeed * 1.15;
          else {
            actor.x = actor.hideX;
            actor.vx = 0;
            actor.hideT -= dt;
            if (actor.hideT <= 0) {
              actor.pose = 'dash';
              actor.vx = (Math.random() < 0.5 ? -1 : 1) * actor.baseSpeed * 1.55;
              actor.think = 0.4;
            }
          }
        }
        actor.x += actor.vx * dt;
        if (actor.x < left) { actor.x = left; actor.vx = Math.abs(actor.baseSpeed); }
        if (actor.x > right) { actor.x = right; actor.vx = -Math.abs(actor.baseSpeed); }
        if (actor.vx) actor.dir = actor.vx > 0 ? 1 : -1;
        actor.phase += dt * (actor.pose === 'dash' ? 2.3 : 1.45);
      }
      actor.occluded = false;
      if (actor.pose === 'hide') {
        G.occluders.forEach(function (item) {
          if (Math.abs(actor.x - item.x) < item.w + 6) actor.occluded = true;
        });
      }
      if (actor.kind === 'kitt' && actor.pose === 'smoke') actor.occluded = true;
      actor.hittable = actor.state === 'active' && !actor.occluded && (actor.emerge == null || actor.emerge >= 0.35);
    });
  }

  function updateProtector(dt) {
    const guard = G.protector;
    if (!guard) return;
    guard.y = K.view.ground;
    guard.x += guard.vx * dt;
    guard.phase += dt * 2;
    guard.dir = guard.vx >= 0 ? 1 : -1;
    guard.hittable = true;
    guard.occluded = false;
    guard.state = 'active';
    const michael = G.actors.filter(function (actor) { return actor.kind === 'michael' && actor.state === 'active'; })[0];
    if (michael && Math.abs(guard.x - michael.x) < 78 && G.shieldT <= 0) {
      G.shieldT = 0.95;
      if (!G.shieldSaid) { K.voice.say('shield', 2); K.audio.alert(); G.shieldSaid = true; }
    }
    if (guard.x < -180 || guard.x > K.view.w + 180) G.protector = null;
  }

  function slop() {
    if (!K.storage.settings.touchSlop) return 0;
    if (K.input.pointer.type !== 'touch') return 0;
    return 8 * (K.view.unit || 1);
  }

  function pickTarget(x, y) {
    const unit = K.view.unit || 1;
    const extra = slop();
    let best = null;
    let bestD = Infinity;
    const pool = G.actors.slice();
    if (G.protector) pool.push(G.protector);
    pool.forEach(function (actor) {
      if (!actor.hittable || actor.occluded || actor.state !== 'active') return;
      const box = K.rules.hitbox(actor, unit);
      if (!K.rules.ellipseHit(x, y, box.cx, box.cy, box.hw + extra, box.hh + extra)) return;
      const dist = Math.hypot(x - box.cx, y - box.cy);
      if (dist < bestD) { bestD = dist; best = actor; }
    });
    return best;
  }

  function closeWave() {
    if (G.phase === 'escape' || G.phase === 'success' || G.phase === 'taunt') return;
    const anyHit = G.actors.some(function (actor) { return actor.state === 'hit'; });
    const allHit = G.actors.length > 0 && G.actors.every(function (actor) { return actor.state === 'hit'; });
    if (G.mode === 'D') {
      G.recent.push(anyHit ? 'hit' : 'miss');
      if (G.recent.length > 10) G.recent.shift();
      G.slots = G.recent.slice();
      while (G.slots.length < 10) G.slots.push(null);
    } else if (G.wave >= 0 && G.wave < 10) {
      G.slots[G.wave] = anyHit ? 'hit' : 'miss';
    }
    if (anyHit) G.hits += 1;
    if (!allHit) G.perfect = false;
    if (G.mode === 'D' && !anyHit) G.pendingLife = true;
    if (!allHit) {
      G.phase = 'escape';
      G.phaseT = 1.05;
      G.message = 'ÉCHAPPÉ';
      if (!G.escapeSaid) { K.voice.say('escape', 1); G.escapeSaid = true; }
    } else {
      G.phase = 'success';
      G.phaseT = 0.48;
      G.message = 'NEUTRALISÉ';
    }
    if (G.ammo === 0 && !allHit) K.voice.say('ammo', 0);
  }

  function burst(x, y, color, count) {
    const n = count || 8;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 180;
      G.sparks.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.22 + Math.random() * 0.2,
        color: color
      });
    }
  }

  function fireAt(x, y) {
    if (G.phase !== 'hunt' && G.phase !== 'flush') return false;
    if (G.ammo <= 0 || G.cool > 0) return false;
    G.ammo -= 1;
    G.cool = 0.2;
    G.heat = 1;
    G.mood = 'fire';
    G.moodT = 0.18;
    G.shake = K.storage.settings.shake && !K.storage.settings.reducedFlash ? 6 : 0;
    G.flash = K.storage.settings.reducedFlash ? 0 : 0.45;
    K.audio.laser();
    K.input.rumble(70, 0.45);
    G.lasers.push({ x0: K.view.w / 2, y0: K.view.windBottom - 8, x1: x, y1: y, life: 0.18, hit: false });
    const target = pickTarget(x, y);
    if (!target) {
      G.mood = 'miss';
      G.moodT = 0.28;
      K.audio.miss();
      burst(x, y, '#ffb060', 6);
      G.message = 'TIR MANQUÉ';
      if (!G.missSaid) { K.voice.say('miss', 0); G.missSaid = true; }
      if (G.ammo === 0) closeWave();
      return true;
    }
    const blocked = target.role === 'protector' || (target.kind === 'michael' && G.shieldT > 0);
    if (blocked) {
      G.mood = 'miss';
      G.moodT = 0.28;
      K.audio.alert();
      G.message = target.role === 'protector' ? 'KITT ENCAISSE' : 'BOUCLIER KITT';
      if (target.role !== 'protector') K.voice.say('shield', 1);
      if (G.ammo === 0) closeWave();
      return true;
    }
    target.state = 'hit';
    target.pose = 'hit';
    target.hittable = false;
    const ratio = G.waveTime > 0 ? 1 - (G.waveLeft / G.waveTime) : 1;
    const gained = K.rules.shotScore(G.round, target.klass, ratio, G.ammo);
    addScore(gained.total);
    G.lasers[G.lasers.length - 1].hit = true;
    G.popups.push({ x: target.x, y: target.y - 80 * (K.view.unit || 1), text: '+' + gained.total, life: 0.9, vy: -28 });
    G.mood = 'hit';
    G.moodT = 0.28;
    G.flash = K.storage.settings.reducedFlash ? 0 : 0.7;
    K.audio.hit();
    burst(target.x, target.y - 40 * (K.view.unit || 1), '#ffe14a', 12);
    K.input.rumble(120, 0.8);
    G.message = 'TOUCHÉ';
    if (!G.hitSaid) { K.voice.say('hit', 1); G.hitSaid = true; }
    const still = G.actors.some(function (actor) { return actor.state === 'active'; });
    if (!still || G.ammo === 0) closeWave();
    return true;
  }

  function finishBeat() {
    if (G.pendingLife) {
      G.pendingLife = false;
      G.lives -= 1;
      if (G.lives <= 0) { failGame(); return; }
    }
    if (G.mode === 'D' && G.wave >= 0 && (G.wave + 1) % 4 === 0) {
      G.round += 1;
      applyEnv(false);
    }
    nextWave();
  }

  function openTaunt() {
    const escaped = G.actors.filter(function (actor) { return actor.state !== 'hit'; });
    const kind = escaped.some(function (actor) { return actor.kind === 'michael'; }) || G.mode === 'A' || G.mode === 'D' || G.mode === 'E' ? 'michael' : 'kitt';
    const pool = kind === 'kitt' ? TAUNT_K : TAUNT_M;
    G.taunt = {
      kind: kind,
      line: pool[(Math.random() * pool.length) | 0],
      x: K.view.w / 2,
      y: K.view.ground,
      dir: 1,
      pose: 'taunt',
      phase: 0,
      emerge: 1,
      klass: 'med',
      state: 'active'
    };
    G.phase = 'taunt';
    G.phaseT = 1.65;
  }

  function updatePlay(dt) {
    refreshOccluders();
    G.cool = Math.max(0, G.cool - dt);
    G.heat += (0.15 - G.heat) * Math.min(1, dt * 3);
    if (G.shieldT > 0) G.shieldT -= dt;
    if (G.phase === 'flush') {
      G.phaseT -= dt;
      updateActors(dt);
      updateProtector(dt);
      if (G.phaseT <= 0) { G.phase = 'hunt'; G.message = ''; }
    } else if (G.phase === 'hunt') {
      G.waveLeft -= dt;
      updateActors(dt);
      updateProtector(dt);
      if (G.waveLeft <= 0) { G.waveLeft = 0; closeWave(); }
    } else if (G.phase === 'escape') {
      updateActors(dt);
      G.phaseT -= dt;
      const gone = G.actors.every(function (actor) { return actor.state !== 'active'; });
      if (G.phaseT <= 0 || gone) openTaunt();
    } else if (G.phase === 'success') {
      G.actors.forEach(function (actor) { actor.phase += dt; actor.y = K.view.ground; });
      G.phaseT -= dt;
      if (G.phaseT <= 0) finishBeat();
    } else if (G.phase === 'taunt') {
      if (G.taunt) { G.taunt.phase += dt; G.taunt.emerge = Math.min(1, G.taunt.emerge + dt * 2); }
      G.phaseT -= dt;
      if (G.phaseT <= 0) finishBeat();
    }
    if (G.demo && (G.phase === 'hunt' || G.phase === 'flush')) driveDemo(dt);
    const box = nearestBox();
    G.lockedTarget = box && box.dist < Math.max(box.hw, box.hh) * 1.5 ? box : null;
    G.locked = !!G.lockedTarget;
    if (G.locked && !G.lockSaid && G.phase === 'hunt') { K.voice.say('lock', 1); K.audio.lock(); G.lockSaid = true; }
  }

  function nearestBox() {
    const unit = K.view.unit || 1;
    const pointer = K.input.pointer;
    let best = null;
    const targets = G.actors.slice();
    if (G.protector) targets.push(G.protector);
    targets.forEach(function (actor) {
      if (actor.state !== 'active' || !actor.hittable || actor.occluded) return;
      if (actor.role === 'protector' || (actor.kind === 'michael' && G.shieldT > 0)) return;
      const hb = K.rules.hitbox(actor, unit);
      const dist = Math.hypot(pointer.x - hb.cx, pointer.y - hb.cy);
      if (!best || dist < best.dist) best = { dist: dist, hw: hb.hw, hh: hb.hh, actor: actor, box: hb };
    });
    return best;
  }

  function driveDemo(dt) {
    const target = G.actors.filter(function (actor) { return actor.state === 'active' && !actor.occluded; })[0] || G.actors.filter(function (actor) { return actor.state === 'active'; })[0];
    if (!target) return;
    const hb = K.rules.hitbox(target, K.view.unit || 1);
    const aimX = hb.cx + Math.sin(G.clock * 3) * 12;
    const aimY = hb.cy + Math.cos(G.clock * 2.2) * 8;
    K.input.pointer.x += (aimX - K.input.pointer.x) * Math.min(1, dt * 3);
    K.input.pointer.y += (aimY - K.input.pointer.y) * Math.min(1, dt * 3);
    G.demoShoot -= dt;
    if (G.demoShoot <= 0 && G.phase === 'hunt') {
      G.demoShoot = 0.42 + Math.random() * 0.45;
      if (Math.random() < 0.74) fireAt(K.input.pointer.x, K.input.pointer.y);
      else fireAt(K.input.pointer.x + 70, K.input.pointer.y - 40);
    }
  }

  function placeMenu(count, top, rowH, gap) {
    const width = Math.min(620, K.view.w * 0.72);
    const x = (K.view.w - width) / 2;
    const h = rowH || 48;
    const stride = h + (gap == null ? 6 : gap);
    const limit = K.view.windBottom - 16;
    let y = top;
    if (y + count * stride > limit) y = Math.max(72, limit - count * stride);
    G.rects = [];
    for (let i = 0; i < count; i++) G.rects.push({ i: i, x: x, y: y + i * stride, w: width, h: h });
    return { x: x, w: width, h: h };
  }

  function hover() {
    const pointer = K.input.pointer;
    const previousX = G.px == null ? pointer.x : G.px;
    const previousY = G.py == null ? pointer.y : G.py;
    const moved = Math.abs(pointer.x - previousX) + Math.abs(pointer.y - previousY) > 3;
    G.px = pointer.x;
    G.py = pointer.y;
    for (let i = 0; i < G.rects.length; i++) {
      const rect = G.rects[i];
      if (pointer.x >= rect.x && pointer.x <= rect.x + rect.w && pointer.y >= rect.y && pointer.y <= rect.y + rect.h) {
        if ((moved || pointer.just) && G.menuIndex !== rect.i) { G.menuIndex = rect.i; K.audio.tick(); }
        return !!pointer.just;
      }
    }
    return false;
  }

  function moveMenu(count) {
    if (K.input.edge.up) { G.menuIndex = (G.menuIndex - 1 + count) % count; K.audio.tick(); }
    if (K.input.edge.down) { G.menuIndex = (G.menuIndex + 1 + count) % count; K.audio.tick(); }
  }

  function chosen(count) {
    moveMenu(count);
    const clicked = hover();
    const keyed = K.input.edge.confirm && !K.input.pointer.just;
    return clicked || keyed;
  }

  function bestOverall() {
    let best = 0;
    'ABCDE'.split('').forEach(function (id) { best = Math.max(best, K.storage.topScore(id)); });
    return best;
  }

  function continueFromTally() {
    if (!G.tallyOk) { failGame(); return; }
    if (G.round % 10 === 0) {
      K.voice.say('done', 2);
      if (G.mode === 'B' || G.mode === 'C') K.voice.say('superior', 1);
      askName('milestone');
      if (G.state !== 'name') { G.state = 'milestone'; G.t = 0; }
      return;
    }
    G.round += 1;
    G.hits = 0;
    G.perfect = true;
    G.bonusGiven = false;
    G.wave = -1;
    G.slots = emptySlots();
    applyEnv(false);
    G.state = 'brief';
    G.t = 0;
  }

  function continueMilestone() {
    G.round += 1;
    G.hits = 0;
    G.perfect = true;
    G.bonusGiven = false;
    G.wave = -1;
    G.slots = emptySlots();
    applyEnv(false);
    G.state = 'brief';
    G.t = 0;
    setDrone(false);
  }

  function settingsMetrics() {
    const count = settingsRows().length;
    const gap = 2;
    const titleY = Math.min(K.view.h * 0.16, K.view.windBottom * 0.22);
    const top = titleY + 44;
    const limit = K.view.windBottom - 14;
    const room = Math.max(count * 20, limit - top);
    const rowH = Math.max(18, Math.min(28, Math.floor(room / count) - gap));
    return { top: top, rowH: rowH, gap: gap };
  }

  function updateSettings(dt) {
    const rows = settingsRows();
    const metrics = settingsMetrics();
    placeMenu(rows.length, metrics.top, metrics.rowH, metrics.gap);
    K.input.captureText = rows[G.menuIndex] && rows[G.menuIndex].id === 'piper';
    if (K.input.captureText) {
      const ch = K.input.takeText();
      if (ch === 'back') K.storage.settings.piperUrl = K.storage.settings.piperUrl.slice(0, -1);
      else if (ch && K.storage.settings.piperUrl.length < 90) K.storage.settings.piperUrl += ch;
      if (ch) K.storage.save();
    }
    const activate = chosen(rows.length) && !K.input.edge.up && !K.input.edge.down;
    const row = rows[G.menuIndex];
    if (K.input.edge.left) tweak(row, -1);
    if (K.input.edge.right) tweak(row, 1);
    if (activate) tweak(row, 1);
    if (K.input.edge.back) { G.state = 'menu'; G.menuIndex = 0; G.idle = 0; K.input.captureText = false; K.audio.back(); }
    G.t += dt;
  }

  function voiceLabel(mode) {
    if (mode === 'guy') return 'GUY CHAPELIER';
    if (mode === 'visual') return 'VISUEL';
    if (mode === 'synth') return 'SYNTHÈSE';
    if (mode === 'piper') return 'PIPER';
    return 'GUY CHAPELIER';
  }

  function settingsRows() {
    const s = K.storage.settings;
    return [
      { id: 'volume', label: 'VOLUME', value: String(s.volume) },
      { id: 'quality', label: 'QUALITÉ', value: s.quality.toUpperCase() },
      { id: 'voice', label: 'VOIX', value: voiceLabel(s.voiceMode) },
      { id: 'piper', label: 'PIPER LOCAL', value: s.piperUrl || '(désactivé)' },
      { id: 'shake', label: 'SECOUSSE', value: s.shake ? 'OUI' : 'NON' },
      { id: 'scan', label: 'BALAYAGE', value: s.scanlines ? 'OUI' : 'NON' },
      { id: 'flash', label: 'FLASH RÉDUIT', value: s.reducedFlash ? 'OUI' : 'NON' },
      { id: 'slop', label: 'AIDE TACTILE', value: s.touchSlop ? 'OUI' : 'NON' },
      { id: 'full', label: 'PLEIN ÉCRAN', value: 'ENTRÉE' },
      { id: 'reset', label: G.confirmReset ? 'CONFIRMER L\'EFFACEMENT' : 'EFFACER LES RECORDS', value: '' }
    ];
  }

  function tweak(row, dir) {
    const s = K.storage.settings;
    if (!row) return;
    if (row.id === 'volume') { s.volume = U.clamp(s.volume + dir, 0, 10); K.audio.setVolume(s.volume); }
    else if (row.id === 'quality') {
      const order = ['auto', 'low', 'med', 'high'];
      const index = order.indexOf(s.quality);
      s.quality = order[(index + (dir > 0 ? 1 : order.length - 1)) % order.length];
      if (K.relayout) K.relayout();
    } else if (row.id === 'voice') {
      const order = ['guy', 'visual', 'synth', 'piper'];
      const index = Math.max(0, order.indexOf(s.voiceMode));
      s.voiceMode = order[(index + (dir > 0 ? 1 : order.length - 1)) % order.length];
      if (s.voiceMode === 'guy') K.voice.say('module', 2);
    } else if (row.id === 'shake') s.shake = !s.shake;
    else if (row.id === 'scan') s.scanlines = !s.scanlines;
    else if (row.id === 'flash') s.reducedFlash = !s.reducedFlash;
    else if (row.id === 'slop') s.touchSlop = !s.touchSlop;
    else if (row.id === 'full' && dir > 0) { if (K.toggleFullscreen) K.toggleFullscreen(); }
    else if (row.id === 'reset' && dir > 0) {
      if (!G.confirmReset) G.confirmReset = true;
      else { K.storage.resetRecords(); G.confirmReset = false; }
    } else return;
    if (row.id !== 'reset') G.confirmReset = false;
    K.storage.save();
    K.audio.tick();
  }

  function updateFlow(dt) {
    const edge = K.input.edge;
    if(G.state==='rescue'){
      G.t+=dt;
      const cap=K.rescue.caption(rescueReduced?(G.t<.6?4.65:7.35):G.t);
      const el=document.getElementById('rescue-caption');
      if(el.textContent!==cap)el.textContent=cap;
      K.rescue.tickVoice(G.t,rescueReduced);
      if(edge.back||(edge.confirm&&!K.input.pointer.just)||G.t>=(rescueReduced?6.0:K.rescue.duration))finishRescue();
      return;
    }
    if (G.state === 'boot') {
      G.t += dt;
      if (!G.didStartup && G.t > 0.35) { G.didStartup = true; K.audio.startup(); }
      if (!G.didInitVoice && G.t > 2.4) { G.didInitVoice = true; K.voice.say('init', 1); }
      setDrone(G.t > 1.2);
      if (edge.confirm || edge.back || G.t > 7.2) {
        G.state = 'title';
        G.t = 0;
        G.idle = 0;
        K.voice.say('online', 0);
      }
      return;
    }
    if (G.state === 'title') {
      G.t += dt;
      G.idle += dt;
      setDrone(true);
      if (edge.confirm || edge.back) { G.state = 'menu'; G.menuIndex = 0; G.t = 0; G.idle = 0; K.audio.confirm(); }
      else if (G.idle > 24) startMode('A', true);
      return;
    }
    if (G.state === 'menu') {
      G.t += dt;
      G.idle += dt;
      setDrone(true);
      const items = ['play', 'records', 'settings', 'demo', 'intro'];
      placeMenu(items.length, K.view.h * 0.34, 54);
      if (chosen(items.length)) {
        const id = items[G.menuIndex];
        K.audio.confirm();
        G.idle = 0;
        if (id === 'play') { G.state = 'modes'; G.menuIndex = 0; }
        else if (id === 'records') { G.state = 'records'; G.menuIndex = 0; }
        else if (id === 'settings') { G.state = 'settings'; G.menuIndex = 0; G.confirmReset = false; }
        else if (id === 'demo') startMode('A', true);
        else { G.state = 'boot'; G.t = 0; G.didStartup = false; G.didInitVoice = false; }
      } else if (edge.back) { G.state = 'title'; G.t = 0; K.audio.back(); }
      else if (G.idle > 28) startMode('A', true);
      return;
    }
    if (G.state === 'modes') {
      placeMenu(K.config.modes.length, K.view.windBottom * 0.34, 46, 4);
      if (chosen(K.config.modes.length)) startMode(K.config.modes[G.menuIndex].id, false);
      else if (edge.back) { G.state = 'menu'; G.menuIndex = 0; K.audio.back(); }
      return;
    }
    if (G.state === 'records') {
      if (edge.left || edge.right) {
        const ids = ['A', 'B', 'C', 'D', 'E'];
        const index = ids.indexOf(G.recordMode);
        G.recordMode = ids[(index + (edge.right ? 1 : 4)) % 5];
        K.audio.tick();
      }
      if (edge.back || edge.confirm) { G.state = 'menu'; K.audio.back(); }
      return;
    }
    if (G.state === 'settings') { updateSettings(dt); return; }
    if (G.state === 'brief') {
      G.t += dt;
      setDrone(false);
      if (G.demo && G.t > 0.25 && (edge.confirm || edge.back)) { exitDemo(); return; }
      if (G.t > 1.7 || edge.confirm) { G.t = 0; G.state = 'play'; nextWave(); }
      return;
    }
    if (G.state === 'play') {
      if (G.demo) {
        G.demoT += dt;
        if (G.demoT > 48) { exitDemo(); return; }
        if (edge.confirm || edge.back || edge.up || edge.down || edge.left || edge.right) { exitDemo(); return; }
      } else if (edge.back) { G.state = 'pause'; G.menuIndex = 0; return; }
      else if (edge.confirm) {
        const pointer = K.input.pointer;
        const inside = pointer.x >= 0 && pointer.x <= K.view.w && pointer.y >= 0 && pointer.y <= K.view.windBottom - 6;
        if (inside) fireAt(pointer.x, pointer.y);
        else if(!pointer.just)fireAt(U.clamp(pointer.x,0,K.view.w),U.clamp(pointer.y,0,K.view.windBottom-6));
      }
      updatePlay(dt);
      return;
    }
    if (G.state === 'pause') {
      const items = ['resume', 'retry', 'quit'];
      placeMenu(items.length, K.view.h * 0.4, 54);
      if (edge.back) { G.state = 'play'; return; }
      if (chosen(items.length)) {
        const id = items[G.menuIndex];
        if (id === 'resume') G.state = 'play';
        else if (id === 'retry') startMode(G.mode, false);
        else askName('quit');
      }
      return;
    }
    if (G.state === 'tally') {
      G.t += dt;
      if (edge.confirm || edge.back || G.t > 2.4) continueFromTally();
      return;
    }
    if (G.state === 'milestone') {
      const items = ['go', 'menu'];
      placeMenu(items.length, K.view.h * 0.58, 54);
      if (chosen(items.length)) {
        if (items[G.menuIndex] === 'go') continueMilestone();
        else { G.state = 'menu'; setDrone(true); }
      }
      return;
    }
    if (G.state === 'name') {
      G.t += dt;
      if (edge.left) G.namePos = (G.namePos + 2) % 3;
      if (edge.right) G.namePos = (G.namePos + 1) % 3;
      if (edge.up) G.name[G.namePos] = ALPHA[(ALPHA.indexOf(G.name[G.namePos]) + 1) % ALPHA.length];
      if (edge.down) G.name[G.namePos] = ALPHA[(ALPHA.indexOf(G.name[G.namePos]) + ALPHA.length - 1) % ALPHA.length];
      placeName();
      if (hover()) {
        const rect = G.rects[G.menuIndex];
        if (rect && rect.ok) commitName();
        else if (rect) {
          G.namePos = rect.i;
          G.name[G.namePos] = ALPHA[(ALPHA.indexOf(G.name[G.namePos]) + 1) % ALPHA.length];
        }
      }
      if (edge.confirm && !K.input.pointer.just) commitName();
      else if (edge.back) goAfterName();
      return;
    }
    if (G.state === 'over') {
      const items = ['retry', 'menu'];
      placeMenu(items.length, K.view.h * 0.58, 54);
      if (chosen(items.length)) {
        if (items[G.menuIndex] === 'retry') startMode(G.mode, false);
        else { G.state = 'menu'; G.menuIndex = 0; setDrone(true); }
      }
    }
  }

  function placeName() {
    const width = 90;
    const x0 = K.view.w / 2 - 150;
    const y = K.view.h * 0.46;
    G.rects = [0, 1, 2].map(function (i) { return { i: i, x: x0 + i * 100, y: y, w: width, h: 80, ok: false }; });
    G.rects.push({ i: 3, x: K.view.w / 2 - 110, y: y + 100, w: 220, h: 48, ok: true });
  }

  function step(dt) {
    const edge = K.input.edge;
    if (edge.confirm || edge.back || edge.up || K.input.pointer.just) K.audio.unlock();
    if (edge.mute) K.audio.setMuted(!K.audio.muted);
    if (edge.fps) G.showFps = !G.showFps;
    if (edge.full && K.toggleFullscreen) K.toggleFullscreen();
    if (!G.demo && G.state === 'play') {
      const stick = K.input.axis();
      if (stick.x || stick.y) {
        K.input.pointer.x = U.clamp(K.input.pointer.x + stick.x * dt * (K.view.w * 0.55), 0, K.view.w);
        K.input.pointer.y = U.clamp(K.input.pointer.y + stick.y * dt * (K.view.h * 0.4), 0, K.view.windBottom);
        K.input.pointer.type = 'stick';
      }
    } else K.input.axis();
    G.clock += dt;
    G.flash = Math.max(0, G.flash - dt * 3.5);
    G.shake = Math.max(0, G.shake - dt * 18);
    K.voice.update(dt);
    updateFlow(dt);
    if (G.scene) K.world.update(G.scene, dt, K.view.w);
    for (let i = G.lasers.length - 1; i >= 0; i--) {
      G.lasers[i].life -= dt;
      if (G.lasers[i].life <= 0) G.lasers.splice(i, 1);
    }
    for (let i = G.sparks.length - 1; i >= 0; i--) {
      const spark = G.sparks[i];
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 80 * dt;
      spark.life -= dt;
      if (spark.life <= 0) G.sparks.splice(i, 1);
    }
    for (let i = G.popups.length - 1; i >= 0; i--) {
      const popup = G.popups[i];
      popup.y += popup.vy * dt;
      popup.life -= dt;
      if (popup.life <= 0) G.popups.splice(i, 1);
    }
    if (G.moodT > 0) { G.moodT -= dt; if (G.moodT <= 0) G.mood = 'idle'; }
    G.fpsAcc += dt;
    G.fpsN += 1;
    if (G.fpsAcc >= 0.5) {
      G.fps = Math.round(G.fpsN / G.fpsAcc);
      if (K.storage.settings.quality === 'auto' && G.fps > 0 && G.fps < 40 && !G.dropped && G.fpsN > 20) {
        G.dropped = true;
        K.storage.settings.quality = 'low';
        K.storage.save();
        if (K.relayout) K.relayout();
      }
      G.fpsAcc = 0;
      G.fpsN = 0;
    }
  }

  function focusX() {
    const actor = G.actors.filter(function (item) { return item.state === 'active'; })[0];
    return actor ? actor.x : null;
  }

  function drawActors(ctx) {
    const unit = K.view.unit || 1;
    const nvg = G.mode === 'E' || G.env === 'night';
    if (G.protector) K.sprites.kitt(ctx, G.protector, unit, nvg);
    G.actors.forEach(function (actor) {
      const hidden = actor.occluded && actor.state === 'active' && actor.pose === 'hide';
      if (!hidden) {
        if (actor.kind === 'kitt') K.sprites.kitt(ctx, actor, unit, nvg);
        else K.sprites.michael(ctx, actor, unit, nvg);
        ctx.fillStyle = K.config.classColor[actor.klass] || '#fff';
        ctx.fillRect(actor.x - 7, actor.y - 102 * unit, 14, 4);
      }
      if (actor.kind === 'michael' && G.shieldT > 0 && actor.state === 'active') K.sprites.shield(ctx, actor, unit, G.clock);
    });
    if (G.taunt && G.phase === 'taunt') {
      if (G.taunt.kind === 'kitt') K.sprites.kitt(ctx, G.taunt, unit, nvg);
      else K.sprites.michael(ctx, G.taunt, unit, nvg);
      bubble(ctx, G.taunt.x, G.taunt.y - 110 * unit, G.taunt.line);
    }
  }

  function bubble(ctx, x, y, line) {
    ctx.fillStyle = 'rgba(8,10,14,0.88)';
    U.roundRect(ctx, x - 150, y - 18, 300, 36, 8);
    ctx.fill();
    ctx.strokeStyle = '#ff9a1f';
    ctx.stroke();
    U.text(ctx, line, x, y, { size: 16, align: 'center', color: '#ffe7b0' });
  }

  function drawGlass(ctx) {
    const view = K.view;
    const info = modeInfo(G.mode);
    if (G.state === 'boot' || G.state === 'title' || G.state === 'menu') return;
    U.text(ctx, 'R' + String(G.round).padStart(2, '0') + '  ' + info.hud, 36, 28, { size: 16, mono: true, color: '#ffb000', shadow: true });
    const hi = Math.max(G.score, K.storage.topScore(G.mode));
    U.text(ctx, 'S ' + String(G.score).padStart(6, '0') + '   R ' + String(hi).padStart(6, '0'), 36, 48, { size: 13, mono: true, color: '#ffd27a', shadow: true });
    const barW = Math.min(360, view.w * 0.28);
    const left = (view.w - barW) / 2;
    const ratio = G.waveTime > 0 ? U.clamp(G.waveLeft / G.waveTime, 0, 1) : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(left, 28, barW, 8);
    ctx.fillStyle = ratio < 0.28 ? '#ff3b3b' : '#ff9a1f';
    ctx.fillRect(left, 28, barW * ratio, 8);
    const slots = G.slots || [];
    const pass = G.mode === 'D' ? 0 : K.rules.passLine(G.round);
    for (let i = 0; i < 10; i++) {
      const x = 36 + i * 22;
      const y = view.windBottom - 42;
      ctx.fillStyle = slots[i] === 'hit' ? '#ffb000' : slots[i] === 'miss' ? '#ff3b3b' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, y, 16, 10);
      if (G.mode !== 'D' && i === pass) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(x - 3, y - 3, 2, 16);
      }
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < G.ammo ? '#ff5a1a' : '#3a2418';
      ctx.fillRect(view.w - 110 + i * 24, view.windBottom - 44, 16, 12);
    }
    if (G.mode === 'D') U.text(ctx, 'VIES ' + G.lives, view.w / 2, view.windBottom - 48, { size: 14, mono: true, align: 'center', color: '#ffe14a' });
    if (G.message && (G.phase === 'escape' || G.phase === 'success' || G.mood !== 'idle')) {
      U.text(ctx, G.message, view.w / 2, view.horizon + 10, { size: 28, align: 'center', color: '#ffe7c2', shadow: true, weight: 800 });
    }
    const caption = K.voice.text();
    if (caption) U.text(ctx, caption, view.w / 2, 62, { size: 16, align: 'center', color: '#fff4d2', shadow: true });
    G.popups.forEach(function (popup) {
      ctx.globalAlpha = Math.max(0, popup.life);
      U.text(ctx, popup.text, popup.x, popup.y, { size: 18, align: 'center', color: '#ffe14a', shadow: true, mono: true });
      ctx.globalAlpha = 1;
    });
  }

  function drawCockpit(ctx) {
    const view = K.view;
    const blips = [];
    G.actors.forEach(function (actor) {
      if (actor.state === 'gone') return;
      const ang = Math.atan2((actor.y - view.ground) * 0.2, actor.x - view.w / 2);
      const dist = U.clamp(Math.abs(actor.x - view.w / 2) / (view.w * 0.5), 0.15, 0.95);
      blips.push({ a: ang, d: dist, kind: actor.kind });
    });
    const boot = G.state === 'boot' ? U.clamp((G.t - 1.6) / 3.4, 0, 1) : 1;
    K.cockpit.draw(ctx, {
      layout: view,
      time: G.clock,
      boot: boot,
      mode: G.mode,
      modeName: modeInfo(G.mode).hud,
      round: G.round,
      score: G.score,
      ammo: G.ammo,
      lives: G.lives,
      pass: G.mode === 'D' ? G.lives : K.rules.passLine(G.round),
      slots: G.slots,
      locked: G.locked,
      shield: G.shieldT > 0,
      heat: G.heat,
      mood: G.mood,
      wheel: ((K.input.pointer.x / view.w) - 0.5) * 0.7,
      speaking: K.voice.speaking(),
      voiceEnergy: K.voice.energy(),
      voiceText: K.voice.text(),
      blips: blips,
      lamps: {
        SYS: true, SCAN: true, ARM: G.phase === 'hunt', LOCK: G.locked, PWR: true,
        ECM: G.shieldT > 0, LSR: G.heat > 0.45, OIL: true, TEMP: true, AUTO: G.mode === 'D'
      }
    });
  }

  function panel(ctx, title, sub) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, K.view.w, K.view.h);
    U.text(ctx, title, K.view.w / 2, Math.min(K.view.h * 0.16, K.view.windBottom * 0.22), { size: 36, align: 'center', color: '#ff9a1f', shadow: true, weight: 800 });
    if (sub) U.text(ctx, sub, K.view.w / 2, Math.min(K.view.h * 0.16, K.view.windBottom * 0.22) + 28, { size: 15, align: 'center', color: '#ffe7c2', mono: true });
  }

  function drawItems(ctx) {
    G.rects.forEach(function (rect, index) {
      const on = index === G.menuIndex;
      ctx.fillStyle = on ? 'rgba(255,154,31,0.9)' : 'rgba(10,12,16,0.78)';
      U.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
      ctx.fill();
      ctx.strokeStyle = on ? '#ffe14a' : '#6a4a22';
      ctx.stroke();
    });
  }

  function drawOverlay(ctx) {
    const view = K.view;
    if (G.state === 'boot') {
      ctx.fillStyle = 'rgba(0,0,0,' + U.clamp(1.15 - G.t / 2.2, 0, 0.92) + ')';
      ctx.fillRect(0, 0, view.w, view.h);
      if (G.t > 0.4) K.sprites.logo(ctx, view.w / 2, view.windBottom * 0.28, G.t, Math.min(1, view.w / 1280));
      return;
    }
    if (G.state === 'title') {
      K.sprites.logo(ctx, view.w / 2, view.windBottom * 0.3, G.t + 1, Math.min(1, view.w / 1200));
      const blink = Math.sin(G.clock * 4) > 0;
      if (blink) U.text(ctx, 'APPUYEZ SUR START', view.w / 2, view.windBottom * 0.62, { size: 22, align: 'center', color: '#ffe7c2', mono: true, shadow: true });
      U.text(ctx, 'RECORD ' + String(bestOverall()).padStart(6, '0'), view.w / 2, view.windBottom * 0.74, { size: 16, align: 'center', color: '#ffb000', mono: true });
      return;
    }
    if (G.state === 'menu') {
      panel(ctx, 'KADIJA K4000', 'MENU PRINCIPAL');
      const labels = ['MISSION', 'RECORDS', 'PARAMÈTRES', 'DÉMONSTRATION', 'INTRODUCTION'];
      placeMenu(labels.length, view.h * 0.34, 54);
      drawItems(ctx);
      labels.forEach(function (label, i) {
        const rect = G.rects[i];
        U.text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, { size: 20, align: 'center', color: i === G.menuIndex ? '#1a0c00' : '#ffb000' });
      });
      return;
    }
    if (G.state === 'modes') {
      panel(ctx, 'SÉLECTION', 'CINQ PROTOCOLES');
      placeMenu(K.config.modes.length, view.windBottom * 0.34, 46, 4);
      drawItems(ctx);
      K.config.modes.forEach(function (mode, i) {
        const rect = G.rects[i];
        U.text(ctx, mode.id + '   ' + mode.label, rect.x + 18, rect.y + 22, { size: 18, color: i === G.menuIndex ? '#1a0c00' : '#ffb000' });
        U.text(ctx, mode.blurb, rect.x + 18, rect.y + 44, { size: 12, color: i === G.menuIndex ? '#3a2208' : '#d8c09a' });
      });
      return;
    }
    if (G.state === 'records') {
      panel(ctx, 'RECORDS', 'MODE ' + G.recordMode + '  ·  ' + modeInfo(G.recordMode).label);
      const rows = K.storage.data.records[G.recordMode] || [];
      if (!rows.length) U.text(ctx, 'AUCUN SCORE', view.w / 2, view.windBottom * 0.55, { size: 22, align: 'center', color: '#ffb000' });
      rows.forEach(function (row, i) {
        U.text(ctx, (i + 1) + '   ' + row.name + '    ' + String(row.score).padStart(6, '0') + '    R' + String(row.round).padStart(2, '0'), view.w / 2, view.windBottom * 0.42 + i * 28, { size: 20, align: 'center', mono: true, color: '#ffe7c2' });
      });
      U.text(ctx, 'GAUCHE / DROITE : MODE    ENTRÉE : RETOUR', view.w / 2, view.windBottom - 22, { size: 13, align: 'center', mono: true, color: '#c8a060' });
      return;
    }
    if (G.state === 'settings') {
      const rows = settingsRows();
      panel(ctx, 'PARAMÈTRES', 'RÉGLAGES LOCAUX');
      const metrics = settingsMetrics();
      placeMenu(rows.length, metrics.top, metrics.rowH, metrics.gap);
      drawItems(ctx);
      rows.forEach(function (row, i) {
        const rect = G.rects[i];
        U.text(ctx, row.label, rect.x + 16, rect.y + rect.h / 2, { size: 15, color: i === G.menuIndex ? '#1a0c00' : '#ffb000' });
        U.text(ctx, row.value, rect.x + rect.w - 16, rect.y + rect.h / 2, { size: 14, align: 'right', mono: true, color: i === G.menuIndex ? '#3a2208' : '#ffe7c2' });
      });
      return;
    }
    if (G.state === 'brief') {
      const env = K.config.envs[G.env];
      panel(ctx, env.name, modeInfo(G.mode).label);
      const quota = G.mode === 'D' ? 'Trois vies. La fuite élimine.' : ('Quota : ' + K.rules.passLine(G.round) + ' réussites sur 10');
      U.text(ctx, 'MANCHE ' + String(G.round).padStart(2, '0'), view.w / 2, view.h * 0.4, { size: 28, align: 'center', color: '#ffe7c2', mono: true });
      U.text(ctx, quota, view.w / 2, view.h * 0.48, { size: 18, align: 'center', color: '#ffb000' });
      U.text(ctx, modeInfo(G.mode).blurb, view.w / 2, view.h * 0.56, { size: 15, align: 'center', color: '#f0e2c8' });
      return;
    }
    if (G.state === 'pause') {
      panel(ctx, 'PAUSE', 'F OU ÉCHAP');
      const labels = ['REPRENDRE', 'RECOMMENCER', 'ABANDONNER'];
      placeMenu(labels.length, view.h * 0.4, 54);
      drawItems(ctx);
      labels.forEach(function (label, i) {
        const rect = G.rects[i];
        U.text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, { size: 18, align: 'center', color: i === G.menuIndex ? '#1a0c00' : '#ffb000' });
      });
      U.text(ctx, 'SOURIS, TOUCHER, CLAVIER, MANETTE  ·  3 TIRS', view.w / 2, view.windBottom - 22, { size: 13, align: 'center', mono: true, color: '#c8a060' });
      return;
    }
    if (G.state === 'tally') {
      panel(ctx, G.tallyOk ? 'NIVEAU RÉUSSI' : 'NIVEAU PERDU', G.hits + ' / 10   QUOTA ' + G.need);
      U.text(ctx, 'SCORE ' + String(G.score).padStart(6, '0'), view.w / 2, view.h * 0.48, { size: 28, align: 'center', mono: true, color: '#ffe14a' });
      if (G.bonusGiven && G.tallyOk) U.text(ctx, 'BONUS PRÉCISION PARFAITE', view.w / 2, view.h * 0.56, { size: 16, align: 'center', color: '#fff' });
      return;
    }
    if (G.state === 'milestone') {
      panel(ctx, 'MISSION ACCOMPLIE', 'MANCHE ' + String(G.round).padStart(2, '0'));
      U.text(ctx, String(G.score).padStart(6, '0'), view.w / 2, view.h * 0.42, { size: 40, align: 'center', mono: true, color: '#ffe14a' });
      const labels = ['CONTINUER', 'MENU'];
      placeMenu(labels.length, view.h * 0.58, 54);
      drawItems(ctx);
      labels.forEach(function (label, i) {
        const rect = G.rects[i];
        U.text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, { size: 18, align: 'center', color: i === G.menuIndex ? '#1a0c00' : '#ffb000' });
      });
      return;
    }
    if (G.state === 'name') {
      panel(ctx, 'NOUVEAU RECORD', 'TROIS SIGNES');
      placeName();
      G.rects.forEach(function (rect) {
        const on = rect.ok || rect.i === G.namePos;
        ctx.fillStyle = on ? '#ff9a1f' : '#12141a';
        U.roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 8);
        ctx.fill();
        U.text(ctx, rect.ok ? 'VALIDER' : G.name[rect.i], rect.x + rect.w / 2, rect.y + rect.h / 2, {
          size: rect.ok ? 16 : 36,
          align: 'center',
          mono: !rect.ok,
          color: on ? '#1a0c00' : '#ffe7c2'
        });
      });
      U.text(ctx, 'HAUT / BAS : LETTRE    ENTRÉE OU VALIDER', view.w / 2, view.windBottom - 22, { size: 14, align: 'center', mono: true, color: '#c8a060' });
      return;
    }
    if (G.state === 'over') {
      panel(ctx, 'GAME OVER', modeInfo(G.mode).label);
      U.text(ctx, String(G.score).padStart(6, '0'), view.w / 2, view.h * 0.42, { size: 40, align: 'center', mono: true, color: '#ff5a3a' });
      const labels = ['REJOUER', 'MENU'];
      placeMenu(labels.length, view.h * 0.58, 54);
      drawItems(ctx);
      labels.forEach(function (label, i) {
        const rect = G.rects[i];
        U.text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2, { size: 18, align: 'center', color: i === G.menuIndex ? '#1a0c00' : '#ffb000' });
      });
    }
  }

  function draw() {
    const ctx = G.ctx;
    const view = K.view;
    if (!ctx || !view) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    if (G.shake > 0.4) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    const frame = {
      env: G.env || 'prairie',
      scene: G.scene,
      layout: view,
      time: G.clock,
      focusX: focusX(),
      quality: K.storage.settings.quality === 'high' ? 'high' : (K.storage.settings.quality === 'low' ? 'low' : 'med'),
      nvg: G.mode === 'E'
    };
    if(G.state==='rescue'){K.rescue.draw(ctx,view,G.t,rescueReduced);drawCockpit(ctx);return;}
    if (frame.scene) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, view.w, view.windBottom);
      ctx.clip();
      K.world.drawBack(ctx, frame);
      drawActors(ctx);
      K.world.drawFront(ctx, frame);
      G.lasers.forEach(function (beam) { K.sprites.laser(ctx, beam); });
      G.sparks.forEach(function (spark) {
        ctx.globalAlpha = Math.max(0, spark.life / 0.35);
        ctx.fillStyle = spark.color;
        ctx.fillRect(spark.x, spark.y, 3, 3);
      });
      ctx.globalAlpha = 1;
      if (G.state === 'play' || G.state === 'pause') K.sprites.crosshair(ctx, K.input.pointer.x, K.input.pointer.y, G.lockedTarget, G.clock);
      if (G.flash > 0) {
        ctx.fillStyle = 'rgba(255,244,220,' + (G.flash * 0.18) + ')';
        ctx.fillRect(0, 0, view.w, view.windBottom);
      }
      drawGlass(ctx);
      ctx.restore();
    }
    drawCockpit(ctx);
    drawOverlay(ctx);
    if (K.storage.settings.scanlines) {
      ctx.fillStyle = 'rgba(0,0,0,0.13)';
      for (let y = 0; y < view.h; y += 3) ctx.fillRect(0, y, view.w, 1);
    }
    if (G.showFps) U.text(ctx, G.fps + ' FPS', 20, view.h - 16, { size: 12, mono: true, color: '#39ff88' });
    if (G.demo && G.state === 'play') U.text(ctx, 'DÉMONSTRATION', view.w / 2, view.windBottom - 64, { size: 14, align: 'center', mono: true, color: '#ffe7c2', shadow: true });
  }

  function onResize() {
    const ground = K.view.ground;
    G.actors.forEach(function (actor) { actor.y = ground; });
    K.input.pointer.x = U.clamp(K.input.pointer.x,0,K.view.w);
    K.input.pointer.y = U.clamp(K.input.pointer.y,0,K.view.windBottom-6);
    if (G.protector) G.protector.y = ground;
    if (G.taunt) G.taunt.y = ground;
    if (G.env) applyEnv(true);
  }

  function init(canvas) {
    G.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    G.state = 'boot';
    G.t = 0;
    G.env = 'prairie';
    G.mode = 'A';
    G.scene = K.world.build('prairie', 7, K.view.w || 1280);
    K.audio.setVolume(K.storage.settings.volume || 0);
  }

  function selftest() {
    const lines = [];
    let fails = 0;
    function check(cond, msg) {
      if (!cond) fails += 1;
      lines.push((cond ? 'OK   ' : 'FAIL ') + msg);
    }
    check(K.rules.passLine(1) === 6 && K.rules.passLine(11) === 7 && K.rules.passLine(20) === 10, 'quota');
    check(K.rules.shotScore(1, 'slow', 0, 2).total === 900, 'score ' + K.rules.shotScore(1, 'slow', 0, 2).total);
    check(K.rules.environmentFor(3, 'A') === 'forest' && K.rules.environmentFor(1, 'E') === 'night', 'environnements');
    const actor = { kind: 'michael', x: 400, y: 100, pose: 'run' };
    const box = K.rules.hitbox(actor, 1);
    check(K.rules.ellipseHit(box.cx, box.cy, box.cx, box.cy, box.hw, box.hh), 'ellipse centre');
    check(!K.rules.ellipseHit(box.cx + box.hw + 4, box.cy, box.cx, box.cy, box.hw, box.hh), 'ellipse hors cible');
    G.state = 'play';
    G.phase = 'hunt';
    G.mode = 'A';
    G.round = 1;
    G.ammo = 3;
    G.cool = 0;
    G.wave = 0;
    G.waveTime = 6;
    G.waveLeft = 6;
    G.score = 0;
    G.slots = emptySlots();
    G.hits = 0;
    G.perfect = true;
    G.demo = false;
    G.pendingLife = false;
    G.protector = null;
    G.lasers = [];
    G.sparks = [];
    G.popups = [];
    G.lockSaid = true;
    G.hitSaid = true;
    G.missSaid = true;
    G.scene = K.world.build('prairie', 3, K.view.w || 1280);
    G.env = 'prairie';
    G.actors = [{
      kind: 'michael', x: 400, y: K.view.ground, dir: 1, pose: 'run', phase: 0, klass: 'slow',
      state: 'active', hittable: true, occluded: false, emerge: 1, vx: 40, baseSpeed: 80, think: 2, hideT: 1, role: 'target'
    }];
    const hb = K.rules.hitbox(G.actors[0], K.view.unit || 1);
    G.actors[0].hittable = true;
    G.shieldT = 0;
    K.input.pointer.x = hb.cx;
    K.input.pointer.y = hb.cy;
    check(!!nearestBox(), 'verrouillage viseur sur cible accessible');
    G.shieldT = 0.5;
    check(!nearestBox(), 'pas de verrouillage sur cible protégée');
    G.shieldT = 0;
    G.actors[0].hittable = false;
    check(!nearestBox(), 'pas de verrouillage sur cible inaccessible');
    G.actors[0].hittable = true;
    fireAt(hb.cx, hb.cy);
    check(G.actors[0].state === 'hit', 'tir au centre');
    check(G.ammo === 2, 'munition décrémentée');
    check(G.score === 900, 'points ' + G.score);
    G.phase = 'hunt';
    G.cool = 0;
    G.actors[0].state = 'active';
    G.actors[0].hittable = true;
    G.actors[0].occluded = false;
    const score = G.score;
    fireAt(8, 8);
    check(G.score === score, 'tir à côté sans points');
    check(G.ammo === 1, 'munition après raté');
    G.actors[0].occluded = true;
    G.cool = 0;
    G.phase = 'hunt';
    fireAt(hb.cx, hb.cy);
    check(G.actors[0].state === 'active', 'pas de touche si caché');
    ['prairie', 'forest', 'desert', 'road', 'night', 'flag'].forEach(function (id) {
      G.env = id;
      G.mode = id === 'night' ? 'E' : 'A';
      G.scene = K.world.build(id, 5, K.view.w || 1280);
      G.actors[0].occluded = false;
      draw();
    });
    check(true, 'dessin des six décors et du cockpit');
    G.mood = 'fire';
    draw();
    G.mood = 'miss';
    draw();
    const drawStarted = performance.now();
    for (let i = 0; i < 40; i++) { G.clock += 0.016; draw(); }
    lines.push('DRAW40_MS ' + (performance.now() - drawStarted).toFixed(1));
    G.mode = 'A';
    G.round = 1;
    G.wave = 9;
    G.hits = 6;
    G.perfect = false;
    G.bonusGiven = false;
    G.demo = false;
    G.actors = [];
    nextWave();
    check(G.state === 'tally' && G.tallyOk === true, 'quota 6 valide la manche');
    G.state = 'play';
    G.wave = 9;
    G.hits = 5;
    G.perfect = false;
    nextWave();
    check(G.state === 'tally' && G.tallyOk === false, 'quota manqué');
    G.mode = 'D';
    G.state = 'play';
    G.lives = 1;
    G.wave = 1;
    G.pendingLife = true;
    G.score = 0;
    finishBeat();
    check(G.state === 'rescue' || G.state === 'name', 'survie: dernière vie');
    if(G.state==='rescue')finishRescue();
    lines.push('FAILS ' + fails);
    lines.push('FPS_SAMPLE ' + (G.fps || 0));
    return lines.join('\n');
  }

  K.game = {
    init: init,
    step: step,
    draw: draw,
    onResize: onResize,
    inspect: function () {
      return {state:G.state,phase:G.phase,mode:G.mode,round:G.round,ammo:G.ammo,score:G.score,env:G.env,
        actors:G.actors.map(function (actor) { return {kind:actor.kind,state:actor.state,occluded:actor.occluded,...K.rules.hitbox(actor,K.view.unit)}; }),
        rescue:G.state==='rescue'?{time:G.t,reduced:rescueReduced,caption:document.getElementById('rescue-caption').textContent,voice:K.rescue.voiceState()}:null,
        pointer:{x:K.input.pointer.x,y:K.input.pointer.y,type:K.input.pointer.type}};
    },
    selftest: selftest,
    startMode: startMode,
    skipRescue: function () { if(G.state==='rescue')finishRescue(); },
    requestPause: function () {
      if (G.demo) { exitDemo(); return; }
      if (G.state === 'play') { G.state = 'pause'; G.menuIndex = 0; }
      else if (G.state === 'pause') G.state = 'play';
    },
    skipIntro: function () {
      G.state = 'menu';
      G.t = 0;
      G.idle = 0;
      setDrone(true);
    },
    requestClose: function () {
      K.rescue.resetVoice();showRescue(false);
      setDrone(false);
      G.state = 'title';
      try {
        if (window.parent && window.parent !== window) window.parent.postMessage({ type: 'kadija-k4000', action: 'closed' }, '*');
      } catch (err) { /* ignore */ }
      if (window.opener) window.close();
    }
  };
})(window.KADIJA = window.KADIJA || {});
