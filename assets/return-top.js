/* The footer and floating links share the reduced-motion scroll handler in site.js. */
(() => {
  const link = document.querySelector('.back-to-top');
  const hero = document.querySelector('[page-url="big-title"]');
  const footer = document.querySelector('.pinned-bottom a[rel="top"]');
  if (!link || !hero || !footer || !('IntersectionObserver' in window)) return;

  // A jump to the first project leaves the hero exactly against the top edge.
  const inView = new Set();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) inView.add(entry.target);
      else inView.delete(entry.target);
    }
    link.classList.toggle('is-visible', inView.size === 0);
  }, {rootMargin:'-2px 0px 0px'});
  observer.observe(hero);
  observer.observe(footer);

  function restoreIndex(event) {
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    if (!event.detail) hero.querySelector('.index-frames .is-selected')?.focus({preventScroll:true});
  }
  link.addEventListener('click', restoreIndex);
  footer.addEventListener('click', restoreIndex);
})();
