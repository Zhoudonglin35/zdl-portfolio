/* The footer shows the visitor’s local time, as on the original site. */
(() => {
  const clocks = Array.from(document.querySelectorAll('digital-clock'));
  function tick() {
    const now = new Date();
    const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
      .map(value => String(value).padStart(2, '0')).join(':');
    clocks.forEach(clock => { clock.textContent = time; });
  }
  tick();
  if (clocks.length) window.setInterval(tick, 1000);
  document.querySelectorAll('a[rel="top"]').forEach(link =>
    link.addEventListener('click', event => {
      event.preventDefault();
      window.scrollTo({top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    })
  );
})();

/* Defer large MP4 transfers until their section is near the viewport. */
(() => {
  const videos = document.querySelectorAll('video[data-autoplay]');
  if (!videos.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  function update(video) {
    if (reduce.matches) video.controls = true;
    if (!visible.has(video) || document.hidden || reduce.matches) video.pause();
    else if (!video.dataset.userPaused) video.play().catch(() => { video.controls = true; });
  }
  reduce.addEventListener('change', () => videos.forEach(update));
  document.addEventListener('visibilitychange', () => visible.forEach(update));
  if (reduce.matches) videos.forEach(update);
  if (!('IntersectionObserver' in window)) {
    videos.forEach(video => { visible.add(video); update(video); });
    return;
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      update(target);
    }
  }, {rootMargin: '180px 0px'});
  videos.forEach(video => observer.observe(video));
})();
