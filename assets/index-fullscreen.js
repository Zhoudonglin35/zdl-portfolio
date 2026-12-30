// Fullscreen the document so the project index, page scroll and previews stay together.
(() => {
  'use strict';
  const page = document.documentElement;
  const enter = page.requestFullscreen || page.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (!enter || !exit) return;

  let switching = false;
  document.addEventListener('keydown', async event => {
    const escape = event.key === 'Escape';
    if (!escape && event.key !== 'f' && event.key !== 'F' && event.code !== 'KeyF') return;
    if (switching || event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.isContentEditable ||
        event.target.closest?.('input, textarea, select, [role="textbox"], video, audio') ||
        document.querySelector('dialog[open]')) return;

    const current = document.fullscreenElement || document.webkitFullscreenElement;
    if (current !== page && (escape || current)) return;
    event.preventDefault();
    switching = true;
    try {
      if (current) await exit.call(document);
      else await enter.call(page);
    } catch {
      // The browser can decline a fullscreen request. Leave the page in place.
    } finally {
      switching = false;
    }
  });
})();
