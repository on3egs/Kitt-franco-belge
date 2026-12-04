(function() {
  const canvas = document.getElementById('orb');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const voiceboxAnalyser = null;

  // Pré-allouer le buffer fréquences (évite GC chaque frame)
  const freqBuf = new Uint8Array(64);

  // Résolution : suivre le viewport
  function resize() {
    canvas.width  = Math.max(1, canvas.clientWidth);
    canvas.height = Math.max(1, canvas.clientHeight);
  }
  resize();
  window.addEventListener('resize', () => { resize(); if (reduce.matches && !_orbRafId) draw(); });

  // ── Distribution de Fibonacci sur la sphère ──
  const N = window.innerWidth <= 600 ? 80 : 130;
  const pts = [];
  const golden = Math.PI * (1 + Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const theta = Math.acos(1 - 2 * (i + 0.5) / N);
    const phi   = golden * i;
    pts.push([
      Math.sin(theta) * Math.cos(phi),
      Math.sin(theta) * Math.sin(phi),
      Math.cos(theta)
    ]);
  }

  let ax = 0, ay = 0, t = 0;
  const proj = new Array(N); // réutilisé chaque frame

  let _orbRafId = null;
  function draw() {
    _orbRafId = (!document.hidden && !reduce.matches) ? requestAnimationFrame(draw) : null;

    const W = canvas.width, H = canvas.height;
    const cx = W * 0.5, cy = H * 0.5;
    const speaking = document.body.classList.contains('kitt-working');

    // ── Énergie audio ──
    let energy = speaking ? 0.13 : 0;
    let hasAudio = false;
    if (voiceboxAnalyser && speaking) {
      voiceboxAnalyser.getByteFrequencyData(freqBuf);
      let sum = 0;
      for (let i = 0; i < freqBuf.length; i++) sum += freqBuf[i];
      energy = sum / (freqBuf.length * 255);
      hasAudio = true;
    }

    t += 0.016;

    // ── Traîne sur canvas transparent (destination-out) ──
    // Efface progressivement le canvas sans fond opaque
    ctx.globalCompositeOperation = 'destination-out';
    ctx.globalAlpha = speaking ? 0.18 : 0.10;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // ── Vitesse de rotation ──
    const speed = speaking ? 1 + energy * 3.5 : 0.55;
    ay += 0.006 * speed;
    ax += 0.0022 * speed;
    const cay = Math.cos(ay), say = Math.sin(ay);
    const cax = Math.cos(ax), sax = Math.sin(ax);

    // ── Rayon + pulsation ──
    const baseR    = Math.min(W, H) * 0.21;
    const idlePulse  = 1 + 0.045 * Math.sin(t * 1.1);
    const speakPulse = 1 + energy * 0.48;
    const R = baseR * (speaking ? speakPulse : idlePulse);

    // ── Projeter les N points ──
    for (let i = 0; i < N; i++) {
      let [px, py, pz] = pts[i];

      if (hasAudio) {
        // Distorsion par fréquence audio
        const fi = Math.floor((i / N) * freqBuf.length * 0.7);
        const fv = freqBuf[fi] / 255;
        const d  = 1 + fv * 0.40;
        px *= d; py *= d; pz *= d;
      } else {
        // Déformation organique idle
        const n = 1 + 0.028 * Math.sin(t * 0.75 + i * 0.9);
        px *= n; py *= n; pz *= n;
      }

      // Rotation Y
      const x1 = px * cay + pz * say;
      const z1 = -px * say + pz * cay;
      // Rotation X
      const y2 = py * cax - z1 * sax;
      const z2 = py * sax + z1 * cax;

      // Projection perspective simple
      const fov  = 2.8;
      const s    = fov / (fov + z2);
      const sx   = cx + x1 * R * s;
      const sy   = cy + y2 * R * s;
      const depth = (z2 + 1.5) / 3.0; // 0..1

      proj[i] = { sx, sy, depth, z: z2, i };
    }

    // ── Trier back-to-front ──
    proj.sort((a, b) => a.z - b.z);

    // ── Halo central ──
    const haloR = R * 0.75;
    const haloA = speaking
      ? 0.18 + energy * 0.22
      : 0.10 + 0.04 * Math.sin(t * 0.85);
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
    grd.addColorStop(0,    `rgba(255,80,0,${haloA})`);
    grd.addColorStop(0.4,  `rgba(220,20,0,${(haloA * 0.5).toFixed(3)})`);
    grd.addColorStop(0.75, `rgba(160,0,0,${(haloA * 0.15).toFixed(3)})`);
    grd.addColorStop(1,    'rgba(0,0,0,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // ── Lignes de connexion (mode speaking uniquement) ──
    if (speaking && energy > 0.07) {
      ctx.shadowBlur = 0;
      const maxD  = 42 + energy * 38;
      const maxD2 = maxD * maxD;
      const front = [];
      for (let i = 0; i < N; i++) {
        if (proj[i].depth > 0.38) front.push(proj[i]);
      }
      const lim = Math.min(front.length, 50);
      for (let i = 0; i < lim; i++) {
        for (let j = i + 1; j < lim; j++) {
          const dx = front[i].sx - front[j].sx;
          const dy = front[i].sy - front[j].sy;
          const d2 = dx * dx + dy * dy;
          if (d2 < maxD2) {
            const la = (1 - Math.sqrt(d2) / maxD) * energy * 0.55;
            ctx.strokeStyle = `rgba(255,75,0,${la.toFixed(3)})`;
            ctx.lineWidth = 0.55;
            ctx.beginPath();
            ctx.moveTo(front[i].sx, front[i].sy);
            ctx.lineTo(front[j].sx, front[j].sy);
            ctx.stroke();
          }
        }
      }
    }

    // ── Points de la sphère ──
    ctx.shadowColor = '#ff3300';
    ctx.shadowBlur  = speaking ? 16 + energy * 14 : 5;
    for (let k = 0; k < N; k++) {
      const p = proj[k];
      if (p.depth < 0.05) continue;
      const dotR  = speaking ? 2.5 + p.depth * 5.0 : 1.8 + p.depth * 3.0;
      const alpha = speaking
        ? 0.55 + p.depth * 0.45
        : 0.35 + p.depth * 0.45;
      const em = window._kittOrbEmotion || { r: 255, g: 0, b: 0 };
      const rr = Math.min(255, em.r + Math.floor(p.depth * 55));
      const gg = speaking ? Math.min(255, em.g + Math.floor(energy * 90)) : em.g;
      ctx.fillStyle = `rgba(${rr},${gg},${em.b},${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }

  _orbRafId = requestAnimationFrame(draw);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && _orbRafId) {cancelAnimationFrame(_orbRafId);_orbRafId=null;} else if (!document.hidden && !_orbRafId) _orbRafId=requestAnimationFrame(draw);
  });
})();
