/* Keep embedded play surfaces and fullscreen sessions free of extra controls. */
(() => {
  const links = document.querySelectorAll('.ky-project-donate');
  const update = () => {
    const hidden = window.top !== window || Boolean(document.fullscreenElement || document.pointerLockElement);
    links.forEach(link => { link.hidden = hidden; });
  };
  document.addEventListener('fullscreenchange', update);
  document.addEventListener('pointerlockchange', update);
  update();
})();
