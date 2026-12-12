(function (K) {
  'use strict';
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(location.search);

  K.view = { w: 1280, h: 720, scale: 1, ox: 0, oy: 0, windBottom: 446, horizon: 250, ground: 400, unit: 1 };

  function dprFor(quality) {
    const device = window.devicePixelRatio || 1;
    if (quality === 'low') return 1;
    if (quality === 'med') return Math.min(1.25, device);
    if (quality === 'high') return Math.min(2, device);
    const cores = navigator.hardwareConcurrency || 8;
    const memory = navigator.deviceMemory || 8;
    if (cores <= 6 || memory <= 4) return 1;
    if (cores <= 8) return Math.min(1.25, device);
    return Math.min(1.75, device);
  }

  function resize() {
    const settings = K.storage.settings;
    let dpr = dprFor(settings.quality);
    const maxW = settings.quality === 'low' ? 1280 : 1920;
    const maxH = settings.quality === 'low' ? 720 : 1080;
    if (window.innerWidth * dpr > maxW) dpr = maxW / window.innerWidth;
    if (window.innerHeight * dpr > maxH) dpr = Math.min(dpr, maxH / window.innerHeight);
    canvas.width = Math.max(2, Math.floor(window.innerWidth * dpr));
    canvas.height = Math.max(2, Math.floor(window.innerHeight * dpr));
    const aspect = canvas.width / canvas.height;
    let logicalW;
    let logicalH;
    if (aspect >= 1) {
      logicalH = 720;
      logicalW = Math.round(720 * aspect);
      if (logicalW > 1600) { logicalW = 1600; logicalH = Math.round(1600 / aspect); }
      if (logicalW < 1100) { logicalW = 1100; logicalH = Math.round(1100 / aspect); }
    } else {
      logicalW = 900;
      logicalH = Math.round(900 / aspect);
      if (logicalH > 1400) { logicalH = 1400; logicalW = Math.round(1400 * aspect); }
    }
    const scale = Math.min(canvas.width / logicalW, canvas.height / logicalH);
    const view = K.view;
    view.w = logicalW;
    view.h = logicalH;
    view.scale = scale;
    view.ox = (canvas.width - logicalW * scale) / 2;
    view.oy = (canvas.height - logicalH * scale) / 2;
    view.windBottom = Math.round(logicalH * 0.62);
    view.horizon = Math.round(view.windBottom * 0.56);
    view.ground = Math.round(view.windBottom * 0.9);
    view.unit = (logicalH / 720) * 1.7;
    if (K.game && K.game.onResize) K.game.onResize();
  }

  function toggleFullscreen() {
    const root = document.documentElement;
    const active = document.fullscreenElement || document.webkitFullscreenElement;
    if (active) {
      if (document.exitFullscreen) document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      return;
    }
    try {
      const request=root.requestFullscreen ? root.requestFullscreen() : root.webkitRequestFullscreen?.();
      if(request?.catch)request.catch(function () {});
    } catch (err) { /* CSS shell remains viewport-sized if native fullscreen is unavailable. */ }
  }

  K.relayout = resize;
  K.toggleFullscreen = toggleFullscreen;

  try {
    if (!localStorage.getItem(K.config.storageKey) && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      K.storage.settings.shake = false;
      K.storage.settings.scanlines = false;
      K.storage.settings.reducedFlash = true;
      K.storage.save();
    }
  } catch (err) { /* stockage privé */ }

  resize();
  K.input.attach(canvas);
  K.game.init(canvas);

  document.getElementById('btn-pause').addEventListener('click', function (event) {
    event.stopPropagation();
    event.preventDefault();
    K.audio.unlock();
    K.game.requestPause();
  });
  document.getElementById('btn-full').addEventListener('click', function (event) {
    event.stopPropagation();
    event.preventDefault();
    K.audio.unlock();
    toggleFullscreen();
  });

  document.getElementById('rescue-skip').addEventListener('click',function () { K.game.skipRescue(); });
  window.addEventListener('resize', resize);
  window.addEventListener('message', function (event) {
    if(window.parent===window||event.source!==window.parent)return;
    const data = event.data;
    if (!data || data.type !== 'kadija-k4000') return;
    if (data.action === 'close') K.game.requestClose();
    if (data.action === 'pause') K.game.requestPause();
  });
  window.addEventListener('error', function (event) {
    const fault = document.getElementById('fault');
    fault.hidden = false;
    fault.textContent = event.message || 'Erreur JavaScript';
    const report = document.getElementById('report');
    if (report && report.textContent) report.textContent += '\nERROR ' + event.message;
  });

  if (params.get('selftest') === '1') {
    const report = document.getElementById('report');
    report.className = 'on';
    try {
      report.textContent = K.game.selftest();
    } catch (err) {
      report.textContent = 'FAIL exception\n' + (err && err.stack ? err.stack : err);
    }
  }

  const requested = (params.get('mode') || 'A').toUpperCase();
  if (params.get('autostart') === '1' && 'ABCDE'.indexOf(requested) >= 0) K.game.startMode(requested, false);
  else if (params.get('skipintro') === '1') K.game.skipIntro();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!document.hidden) {
      try {
        K.game.step(dt);
        K.game.draw();
      } catch (err) {
        const fault = document.getElementById('fault');
        fault.hidden = false;
        fault.textContent = err && err.message ? err.message : String(err);
      }
      K.input.endFrame();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})(window.KADIJA);
