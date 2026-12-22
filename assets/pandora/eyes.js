/* Blend the original motion with the clean screen plate. Keep the poster on failure. */
(() => {
  const movie = document.querySelector('video.ani-eyes');
  if (!movie) return;
  const panel = movie.parentElement;
  const plate = panel.querySelector('.ani-base');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = !('IntersectionObserver' in window);
  const show = () => {
    if (plate.naturalWidth && !movie.paused && movie.readyState >= 2) panel.classList.add('playing');
  };
  const poster = () => panel.classList.remove('playing');
  const update = () => {
    if (visible && !reduce.matches && !document.hidden) {
      movie.muted = true;
      movie.play().catch(poster);
    } else {
      movie.pause();
      if (reduce.matches) poster();
    }
  };
  plate.addEventListener('load', show);
  plate.addEventListener('error', poster);
  movie.addEventListener('playing', show);
  movie.addEventListener('error', poster);
  movie.addEventListener('emptied', () => {poster(); update();});
  reduce.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  if (visible) update();
  else new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    update();
  }).observe(panel);
})();
