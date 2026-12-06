/* Local demonstration flag only: no network call, account, or traffic collection. */
(() => {
  'use strict';
  const button = document.querySelector('#end-test-mode');
  if (!button) return;
  const key = 'kyronex.cedric.demo-mode.v1';
  const get = scope => { try { return window[scope].getItem(key); } catch { return null; } };
  let active = (get('localStorage') ?? get('sessionStorage')) === '1';

  function show() {
    button.hidden = !active;
    document.body.dataset.testMode = active ? 'on' : 'off';
  }
  function save(enabled) {
    active = enabled;
    for (const scope of ['localStorage', 'sessionStorage']) {
      try {
        if (enabled) window[scope].setItem(key, '1');
        else window[scope].removeItem(key);
      } catch { /* Still effective on this page. */ }
    }
    show();
  }
  function takeLink() {
    if (location.hash !== '#essai') return;
    save(true);
    try { window.history.replaceState(window.history.state, '', location.pathname + location.search); }
    catch { /* Keep the explicit exit available when replaceState is blocked. */ }
  }
  button.addEventListener('click', () => {
    save(false);
    if (location.hash === '#essai') {
      try { window.history.replaceState(window.history.state, '', location.pathname + location.search); }
      catch { location.hash = ''; }
    }
  });
  takeLink();
  show();
  window.addEventListener('hashchange', takeLink);
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) {
      const current = get('localStorage');
      active = current === '1';
      try {
        if (active) sessionStorage.setItem(key, '1');
        else sessionStorage.removeItem(key);
      } catch { /* No effect on mode in this tab. */ }
      show();
    }
  });
})();