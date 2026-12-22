'use strict';
const back = document.getElementById('back');
const reader = document.getElementById('reader');

// Native history preserves the selected Cargo thumbnail and the exact scroll offset.
if (location.protocol !== 'file:' && document.referrer) {
  const from = new URL(document.referrer);
  const root = new URL('../../',location.href);
  const section = reader.dataset.section || 'pandora';
  const entries = ['', 'work-1/', 'contact-form/', encodeURI(section) + '/'];
  if (from.origin === root.origin &&
      entries.some(entry => [root.pathname + entry, root.pathname + entry + 'index.html'].includes(from.pathname))) {
    back.href = from.pathname + from.search + '#' + encodeURI(section);
    back.addEventListener('click', e => {
      if (e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || history.length <= 1) return;
      e.preventDefault();
      history.back();
    });
  }
}

// Optional keyboard fullscreen for projection. Scrolling and touch stay native.
if (document.fullscreenEnabled) {
  const board = reader.querySelector('.board');
  const unit = () => board.getBoundingClientRect().height;
  const fraction = el => el.scrollTop / unit();
  let position = 0;
  reader.addEventListener('scroll', () => {
    if (document.fullscreenElement === reader) position = fraction(reader);
  }, {passive:true});
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.key.toLowerCase() !== 'f' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.isComposing) return;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else {
      position = fraction(document.scrollingElement);
      reader.requestFullscreen().then(() => { reader.scrollTop = position * unit(); }).catch(() => {});
    }
  });
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) {
      window.scrollTo(0, position * unit());
    }
  });
}
