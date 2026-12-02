(function (K) {
  'use strict';
  const held = Object.create(null);
  const edge = { up: false, down: false, left: false, right: false, confirm: false, back: false, mute: false, fps: false, full: false };
  const pointer = { x: 640, y: 280, just: false, type: 'mouse' };
  let stickLatch = false;
  const padLatch = {};
  let canvas = null;
  let captureText = false;
  let textCmd = '';

  function logical(event) {
    const view = K.view;
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * (canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (canvas.height / rect.height);
    return {
      x: (px - view.ox) / view.scale,
      y: (py - view.oy) / view.scale
    };
  }

  function setEdge(name) { edge[name] = true; }

  function onKeyDown(event) {
    const code = event.code;
    if (event.repeat && (code === 'Enter' || code === 'Space' || code === 'Escape')) {
      event.preventDefault();
      return;
    }
    held[code] = true;
    if (captureText) {
      if (code === 'Backspace') textCmd = 'back';
      else if (event.key && event.key.length === 1) textCmd = event.key;
    }
    if (code === 'ArrowUp' || code === 'KeyW') setEdge('up');
    if (code === 'ArrowDown' || code === 'KeyS') setEdge('down');
    if (code === 'ArrowLeft' || code === 'KeyA') setEdge('left');
    if (code === 'ArrowRight' || code === 'KeyD') setEdge('right');
    if (code === 'Enter' || code === 'Space') setEdge('confirm');
    if (code === 'Escape') setEdge('back');
    if (code === 'KeyM') setEdge('mute');
    if (code === 'F3') setEdge('fps');
    if (code === 'KeyF') setEdge('full');
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].indexOf(code) >= 0) event.preventDefault();
  }

  function onKeyUp(event) { held[event.code] = false; }

  function onPointerDown(event) {
    if (!canvas) return;
    const point = logical(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.just = true;
    pointer.type = event.pointerType || 'mouse';
    edge.confirm = true;
    try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* ignore */ }
    event.preventDefault();
  }

  function onPointerMove(event) {
    if (!canvas) return;
    if (event.pointerType === 'touch' && event.buttons === 0) return;
    const point = logical(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.type = event.pointerType || 'mouse';
  }

  function attach(target) {
    canvas = target;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('contextmenu', function (event) { event.preventDefault(); });
  }

  function axis() {
    let x = 0;
    let y = 0;
    if (held.ArrowLeft || held.KeyA) x -= 1;
    if (held.ArrowRight || held.KeyD) x += 1;
    if (held.ArrowUp || held.KeyW) y -= 1;
    if (held.ArrowDown || held.KeyS) y += 1;
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (err) { pads = []; }
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad) continue;
      const latch = padLatch[i] || (padLatch[i] = { fire: false, start: false });
      const lx = pad.axes[0] || 0;
      const ly = pad.axes[1] || 0;
      const rx = pad.axes[2] || 0;
      const ry = pad.axes[3] || 0;
      const sx = Math.abs(rx) > Math.abs(lx) ? rx : lx;
      const sy = Math.abs(ry) > Math.abs(ly) ? ry : ly;
      if (Math.abs(sx) > 0.22) x += sx;
      if (Math.abs(sy) > 0.22) y += sy;
      const firePressed = [0, 5, 7].some(function (index) {
        return pad.buttons[index] && pad.buttons[index].pressed;
      });
      if (firePressed && !latch.fire) {
        edge.confirm = true;
        latch.fire = true;
      }
      if (!firePressed) latch.fire = false;
      const start = pad.buttons[9];
      if (start && start.pressed && !latch.start) {
        edge.back = true;
        latch.start = true;
      }
      if (!start || !start.pressed) latch.start = false;
      if (sy < -0.55 && !stickLatch) { edge.up = true; stickLatch = true; }
      else if (sy > 0.55 && !stickLatch) { edge.down = true; stickLatch = true; }
      else if (sx < -0.55 && !stickLatch) { edge.left = true; stickLatch = true; }
      else if (sx > 0.55 && !stickLatch) { edge.right = true; stickLatch = true; }
      else if (Math.abs(sx) < 0.35 && Math.abs(sy) < 0.35) stickLatch = false;
    }
    return { x: x, y: y };
  }

  function endFrame() {
    edge.up = edge.down = edge.left = edge.right = false;
    edge.confirm = edge.back = edge.mute = edge.fps = edge.full = false;
    pointer.just = false;
    textCmd = '';
  }

  function rumble(ms, mag) {
    let pads = [];
    try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (err) { return; }
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      const actuator = pad && (pad.vibrationActuator || pad.hapticActuators && pad.hapticActuators[0]);
      if (!actuator || !actuator.playEffect) continue;
      actuator.playEffect('dual-rumble', {
        duration: ms,
        weakMagnitude: mag,
        strongMagnitude: mag * 0.65
      }).catch(function () {});
    }
  }

  K.input = {
    held: held,
    edge: edge,
    pointer: pointer,
    attach: attach,
    axis: axis,
    endFrame: endFrame,
    rumble: rumble,
    get captureText() { return captureText; },
    set captureText(value) { captureText = !!value; },
    takeText: function () { const value = textCmd; textCmd = ''; return value; }
  };
})(window.KADIJA = window.KADIJA || {});
