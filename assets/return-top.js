/* The footer and floating links share the reduced-motion scroll handler in site.js. */
(() => {
  const link = document.querySelector('.back-to-top');
  const hero = document.querySelector('[page-url="big-title"]');
  const footer = document.querySelector('.pinned-bottom a[rel="top"]');
  if (!link || !hero || !footer || !('IntersectionObserver' in window)) return;

  // A jump to the first project leaves the hero exactly against the top edge.
  const inView = new Set();
  function update(entries) {
    for (const entry of entries) {
      if (entry.isIntersecting) inView.add(entry.target);
      else inView.delete(entry.target);
    }
    link.classList.toggle('is-visible', inView.size === 0);
  }
  const observer = new IntersectionObserver(update, {rootMargin:'-2px 0px 0px'});
  observer.observe(hero);
  observer.observe(footer);

  // The return arrow and detail links share the same left margin.
  // Give the project link priority while it crosses the floating control.
  const details = document.querySelectorAll('.ani-interview');
  let crossings;
  function watchDetails() {
    crossings?.disconnect();
    const style = getComputedStyle(link);
    const space = (parseFloat(style.bottom) || 10) + (parseFloat(style.height) || 48);
    const top = Math.max(0, innerHeight - space - 4);
    crossings = new IntersectionObserver(update, {rootMargin:`-${top}px 0px 0px`});
    details.forEach(detail => crossings.observe(detail));
  }
  watchDetails();
  window.addEventListener('resize', watchDetails, {passive:true});

  function restoreIndex(event) {
    if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    if (!event.detail) hero.querySelector('.index-frames .is-selected')?.focus({preventScroll:true});
  }
  link.addEventListener('click', restoreIndex);
  footer.addEventListener('click', restoreIndex);
})();
