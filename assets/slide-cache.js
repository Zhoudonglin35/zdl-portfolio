// Fetch the responsive previews in the background. Leave video and original
// artwork out of the queue. A 6400px full-size frame can use 90MB decoded.
(() => {
  'use strict';
  const constrained = navigator.connection?.saveData ||
    /(^|-)2g$/.test(navigator.connection?.effectiveType);
  const queue = new Set();
  const underway = new WeakMap();
  const ready = new WeakMap();
  let busy = 0;

  function request(img, urgent = false) {
    queue.delete(img);
    if (urgent) img.fetchPriority = 'high';
    if (underway.has(img)) return underway.get(img);
    if (img.complete && img.naturalWidth) return Promise.resolve();
    if (!urgent && !img.hasAttribute('fetchpriority')) img.fetchPriority = 'low';
    const loaded = new Promise(resolve => {
      function finish() {
        img.removeEventListener('load', finish);
        img.removeEventListener('error', finish);
        resolve();
      }
      img.addEventListener('load', finish);
      img.addEventListener('error', finish);
      // Use the image itself so the browser selects the correct srcset and DPR.
      img.loading = 'eager';
      if (img.complete) finish();
    }).finally(() => underway.delete(img));
    underway.set(img, loaded);
    return loaded;
  }

  function prepare(img, urgent = false) {
    const fetched = request(img, urgent);
    if (ready.has(img)) return ready.get(img);
    const decoded = fetched.then(() => {
      if (img.naturalWidth && img.decode) return img.decode().catch(() => {});
    }).finally(() => ready.delete(img));
    ready.set(img, decoded);
    return decoded;
  }

  function pump() {
    if (document.hidden) return;
    while (busy < 2 && queue.size) {
      const img = queue.values().next().value;
      busy++;
      request(img).finally(() => { busy--; pump(); });
    }
  }

  // Keep an already visible preview in place until a fallback for the new
  // frame exists. The user can still reverse direction or close immediately.
  function navigation() {
    let latest;
    function move(items, current, delta, loop, show, direction) {
      let i = (latest?.i ?? current) + delta;
      if (loop) i = (i + items.length) % items.length;
      if (!items[i]) return;
      const img = items[i].querySelector('img');
      latest = null;
      if (i === current) return;
      if (!img || (img.complete && !ready.has(img))) return show(i, direction);
      const intent = latest = {i};
      prepare(img, true).then(() => {
        if (latest !== intent) return;
        latest = null;
        show(i, direction);
      });
    }
    return {move, cancel() {latest = null;}};
  }

  const rails = [...document.querySelectorAll('gallery-slideshow')];
  function adjacent(rail) {
    const slides = rail.querySelectorAll(':scope > media-item');
    const i = Number(rail.dataset.slide || 1) - 1, n = slides.length;
    if (!n) return;
    for (const offset of new Set([0, 1, n - 1])) {
      const item = slides[(i + offset) % n];
      for (const img of item.querySelectorAll('img')) prepare(img, true);
    }
  }

  // A fast jump to a project takes precedence over the background queue.
  const near = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) adjacent(entry.target);
  }, {rootMargin:'75% 0px'});
  for (const rail of rails) {
    near.observe(rail);
    for (const event of ['pointerenter','focusin','pointerdown']) {
      rail.addEventListener(event, () => adjacent(rail), {passive:true});
    }
  }
  document.addEventListener('DOMContentLoaded', () => {
    if (!location.hash && rails.length && !document.hidden) adjacent(rails[0]);
    if (constrained) return;
    for (const rail of rails) {
      const slides = [...rail.querySelectorAll(':scope > media-item')];
      const first = Number(rail.dataset.slide || 1) - 1;
      for (let step = 0; step < slides.length; step++) {
        // Current, next, previous, then continue forwards.
        const offset = step === 2 ? -1 : step > 2 ? step - 1 : step;
        const item = slides[(first + offset + slides.length) % slides.length];
        for (const img of item.querySelectorAll('img')) queue.add(img);
      }
    }
    for (const img of document.querySelectorAll('#reader .board img')) queue.add(img);
    document.addEventListener('visibilitychange', pump);
    if (document.readyState === 'complete') pump();
    else window.addEventListener('load', pump, {once:true});
  }, {once:true});

  // Only hold the two adjacent originals while viewing a full-size gallery.
  // Avoid forcing decodes of very large originals on memory-limited devices.
  let originals = new Map();
  function preview(items, i, loop) {
    const next = new Map();
    for (const offset of [1, -1]) {
      const j = i + offset;
      const item = items[loop ? (j + items.length) % items.length : j];
      if (!item || item === items[i]) continue;
      const img = item.querySelector('img');
      if (!img) continue;
      prepare(img, true);
      const url = img.dataset.full || item.dataset.full || img.src;
      if (constrained || !url || url === img.currentSrc || next.has(url)) continue;
      let preload = originals.get(url);
      if (!preload) {
        preload = new Image();
        preload.fetchPriority = 'low';
        preload.src = url;
      }
      next.set(url, preload);
    }
    originals = next;
  }
  window.SlideCache = {prepare, adjacent, preview, navigation, waiting:img=>ready.has(img), clear:() => originals.clear()};
})();
