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
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) videos.forEach(video => { video.controls = true; });
  function start(video) { video.play().catch(() => { video.controls = true; }); }
  if (!('IntersectionObserver' in window)) {
    if (!reduce) videos.forEach(start);
    return;
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) target.pause();
      else if (!reduce && !target.dataset.userPaused) start(target);
    }
  }, {rootMargin: '180px 0px'});
  videos.forEach(video => observer.observe(video));
})();
