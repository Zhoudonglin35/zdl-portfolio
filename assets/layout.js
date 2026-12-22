// Fit the editable heading to its column and reserve the measured header height.
(() => {
  const root = document.documentElement;
  const header = document.querySelector('.pinned-top');
  const hero = document.querySelector('[uses="fit-text"]');
  const columns = [...document.querySelectorAll('column-unit')];
  for (const col of columns) {
    if (!col.children.length && !col.textContent.trim()) col.classList.add('is-empty');
  }
  const sample = document.createElement('canvas').getContext('2d');
  function fit() {
    root.style.setProperty('--header-height', (header?.getBoundingClientRect().height || 0) + 'px');
    if (!hero || !sample) return;
    const style = getComputedStyle(hero);
    // Keep the original line height and fit the widest line horizontally even
    // after a title edit or a change of self-hosted typeface.
    const columnWidth = hero.parentElement.getBoundingClientRect().width;
    sample.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    sample.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    const lines = hero.innerText.trim().split(/\n/);
    const widest = Math.max(...lines.map(s => sample.measureText(s.trim()).width));
    if (columnWidth && widest) hero.style.transform = 'scaleX(' + (columnWidth / widest) + ')';
  }
  fit();
  const observer = new ResizeObserver(fit);
  if (header) observer.observe(header);
  if (hero) {
    observer.observe(hero.parentElement);
    new MutationObserver(fit).observe(hero, {childList:true, subtree:true, characterData:true});
  }
  document.fonts?.ready.then(fit);
  window.addEventListener('resize', fit, {passive:true});
})();
