/* Optique de la VoiceBox : les segments et leur animation restent ceux du vumètre. */
(function () {
  'use strict';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  function element(name, attributes) {
    const node = document.createElementNS(SVG_NS, name);
    Object.entries(attributes || {}).forEach(([key, value]) => node.setAttribute(key, String(value)));
    return node;
  }

  function gradient(defs, id, stops, radial) {
    const node = element(radial ? 'radialGradient' : 'linearGradient', radial
      ? { id, cx: '.5', cy: '.5', r: '.72' }
      : { id, x1: '0', y1: '0', x2: '0', y2: '1' });
    stops.forEach(([offset, color, opacity]) => node.appendChild(element('stop', {
      offset, 'stop-color': color, 'stop-opacity': opacity === undefined ? 1 : opacity
    })));
    defs.appendChild(node);
    return node;
  }

  function init() {
    const box = document.getElementById('kittVoicebox');
    const svg = box && box.querySelector('.kitt-vb-svg');
    const display = svg && svg.querySelector('.kitt-vb-leds');
    if (!display || svg.dataset.lampOptics) return;
    const columns = Array.from(display.querySelectorAll('.kitt-vb-col'));
    if (columns.length !== 3) return;

    const defs = element('defs', { id: 'kittLampOpticsDefs' });
    gradient(defs, 'kittLampLensDim', [
      ['0', '#66202b'], ['.09', '#3f111b'], ['.25', '#260610'],
      ['.58', '#170208'], ['.86', '#2c050e'], ['1', '#0a0003']
    ]);
    gradient(defs, 'kittLampLensOn', [
      ['0', '#4f000d'], ['.075', '#ffb2a1'], ['.17', '#ff6558'],
      ['.34', '#ff253b'], ['.58', '#ed092b'], ['.83', '#a6001b'],
      ['.96', '#57000e'], ['1', '#280007']
    ]);
    gradient(defs, 'kittLampLensHot', [
      ['0', '#a7343e'], ['.09', '#fff7df'], ['.26', '#fffdf5'],
      ['.52', '#ffe1cd'], ['.76', '#ffa69d'], ['.94', '#ec4d60'], ['1', '#7c1025']
    ]);
    gradient(defs, 'kittLampLensRim', [
      ['0', '#ffad9f', '.72'], ['.18', '#a82c3c', '.6'],
      ['.52', '#540715', '.72'], ['1', '#1a0007', '.95']
    ]);
    gradient(defs, 'kittLampSpill', [
      ['0', '#ff2843', '.50'], ['.35', '#c00021', '.22'],
      ['.72', '#710016', '.10'], ['1', '#37000b', '0']
    ], true);
    const glass = gradient(defs, 'kittLampGlass', [
      ['0', '#fff2e9', '.09'], ['.12', '#eac9c7', '.035'],
      ['.32', '#ffffff', '0'], ['.70', '#ffffff', '0'],
      ['.87', '#ffc0b8', '.018'], ['1', '#ffffff', '0']
    ]);
    glass.setAttribute('x2', '1');
    const clip = element('clipPath', { id: 'kittLampWindowClip' });
    clip.appendChild(element('rect', { x: 133, y: 103, width: 96, height: 220, rx: 7 }));
    defs.appendChild(clip);

    // Un filtre limité à la petite fenêtre lumineuse, sans filtrer la photo de console.
    const bloom = element('filter', {
      id: 'kittLampBloom', x: 130, y: 100, width: 102, height: 226,
      filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB'
    });
    bloom.appendChild(element('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '1.65', result: 'diffusion' }));
    const soft = element('feComponentTransfer', { in: 'diffusion', result: 'diffusionDouce' });
    soft.appendChild(element('feFuncA', { type: 'linear', slope: '.28' }));
    bloom.appendChild(soft);
    bloom.appendChild(element('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '.48', result: 'haloProche' }));
    const near = element('feComponentTransfer', { in: 'haloProche', result: 'haloNet' });
    near.appendChild(element('feFuncA', { type: 'linear', slope: '.46' }));
    bloom.appendChild(near);
    const merge = element('feMerge');
    ['diffusionDouce', 'haloNet', 'SourceGraphic'].forEach(input => merge.appendChild(element('feMergeNode', { in: input })));
    bloom.appendChild(merge);
    defs.appendChild(bloom);
    svg.insertBefore(defs, svg.firstChild);

    const optics = element('g', { class: 'kitt-vb-window-optics', 'clip-path': 'url(#kittLampWindowClip)', 'aria-hidden': 'true' });
    const spill = element('rect', {
      class: 'kitt-vb-light-spill', x: 133, y: 103, width: 96, height: 220, rx: 7,
      fill: 'url(#kittLampSpill)', opacity: 0
    });
    const field = element('g', { class: 'kitt-vb-lamp-field', filter: 'url(#kittLampBloom)' });
    optics.appendChild(spill);
    optics.appendChild(field);
    // Déplacement des groupes existants : aucun segment n'est ajouté ou redimensionné.
    columns.forEach(column => field.appendChild(column));
    optics.appendChild(element('rect', {
      class: 'kitt-vb-glass-reflection', x: 133, y: 103, width: 96, height: 220, rx: 7,
      fill: 'url(#kittLampGlass)'
    }));
    display.appendChild(optics);
    svg.dataset.lampOptics = '20261026-1';

    let frame = 0;
    let previousSpill = -1;
    const center = columns[1];
    let centerLeds = Array.from(center.querySelectorAll('.kitt-vb-led'));
    function cacheCenterLeds() {
      centerLeds = Array.from(center.querySelectorAll('.kitt-vb-led'));
    }
    function refresh() {
      frame = 0;
      let on = 0;
      for (const led of centerLeds) if (led.classList.contains('on')) on++;
      const ratio = centerLeds.length ? on / centerLeds.length : 0;
      const level = document.hidden ? 0 : Math.round(Math.pow(ratio, 1.7) * 32) / 100;
      if (level !== previousSpill) {
        spill.setAttribute('opacity', String(level));
        previousSpill = level;
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(refresh);
    }
    new MutationObserver(records => {
      if (records.some(record => record.type === 'childList')) cacheCenterLeds();
      schedule();
    }).observe(field, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
    document.addEventListener('visibilitychange', schedule);
    refresh();
    window.KittLampOptics = Object.freeze({ refresh, version: '20261026-1' });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
