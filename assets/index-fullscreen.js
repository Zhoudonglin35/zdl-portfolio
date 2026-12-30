// Fullscreen the document so the project index, page scroll and previews stay together.
(() => {
  'use strict';
  const page = document.documentElement;
  const enter = page.requestFullscreen || page.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const hint = document.querySelector('.fullscreen-hint');
  if (!enter || !exit || (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) === false) return;

  const active = () => document.fullscreenElement || document.webkitFullscreenElement;
  function updateHint() {
    if (hint) hint.hidden = Boolean(active());
  }
  document.addEventListener('fullscreenchange', updateHint);
  document.addEventListener('webkitfullscreenchange', updateHint);
  window.addEventListener('pageshow', updateHint);
  updateHint();

  let switching = false;
  async function toggle() {
    const current = active();
    if (switching || (current && current !== page)) return;
    switching = true;
    try {
      if (current) await exit.call(document);
      else await enter.call(page);
    } catch {
      // The browser can decline a fullscreen request. Leave the page in place.
    } finally {
      switching = false;
    }
  }
  hint?.addEventListener('click', toggle);
  document.addEventListener('keydown', event => {
    const escape = event.key === 'Escape';
    if (!escape && event.key !== 'f' && event.key !== 'F' && event.code !== 'KeyF') return;
    if (switching || event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.isContentEditable ||
        event.target.closest?.('input, textarea, select, [role="textbox"], video, audio') ||
        document.querySelector('dialog[open]')) return;

    const current = active();
    if (current !== page && (escape || current)) return;
    event.preventDefault();
    toggle();
  });
})();
