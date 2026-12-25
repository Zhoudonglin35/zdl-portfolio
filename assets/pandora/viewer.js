// One viewer for the editorial grid and the continuous case study.
(() => {
  'use strict';
  const motion = window.PortfolioMotion || {viewerDrag(){},open(){},reset(){},turn(){},close:panel=>panel.close()};
  const reader = document.getElementById('reader');
  const article = reader || document.querySelector('.ani-full');
  if (!article || !window.HTMLDialogElement?.prototype.showModal) return;
  const all = [...article.querySelectorAll(reader ? '.board' : '.ani-art')];
  if (!all.length) return;
  let items = all;
  // Reveal navigation near either edge without overlaying invisible click targets.
  function bindEdgeNavigation(panel) {
    const hide = () => panel.classList.remove('near-edge');
    panel.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' || e.buttons) return;
      const width = panel.clientWidth;
      const edge = Math.min(218, Math.max(86, width * .14));
      const near = e.clientX < edge || width - e.clientX < edge;
      panel.classList.toggle('near-edge', near && !e.target.closest('[data-action="close"]'));
    }, {passive:true});
    panel.addEventListener('pointerleave', hide);
    panel.addEventListener('pointercancel', hide);
    panel.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') hide(); });
    panel.addEventListener('close', hide);
    window.addEventListener('blur', hide);
  }
  const dialog = document.createElement('dialog');
  dialog.className = reader ? 'ani-deck' : 'ani-deck is-gallery';
  const stage = document.createElement('div');
  stage.className = 'ani-stage';
  stage.setAttribute('aria-live', 'polite');
  dialog.append(stage);
  function control(action, label, path) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.action = action;
    button.setAttribute('aria-label', label);
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
    dialog.append(button);
    return button;
  }
  const close = control('close', '关闭预览', 'M6 6l12 12M6 18 18 6');
  const prev = control('prev', '上一张', 'M15 5l-7 7 7 7');
  const next = control('next', '下一张', 'M9 5l7 7-7 7');
  (reader || document.body).append(dialog);
  bindEdgeNavigation(dialog);

  // Defer video loading until its slide is visible. The lightbox has its own native controls.
  const visibleClips = new Set();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function syncClips() {
    for (const clip of visibleClips) {
      if (reduced.matches || document.hidden || dialog.open) clip.pause();
      else { clip.muted = true; clip.play().catch(() => {}); }
    }
  }
  if (reader?.querySelector('.board > video')) {
    const watch = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visibleClips.add(entry.target);
        else { visibleClips.delete(entry.target); entry.target.pause(); }
      }
      syncClips();
    });
    reader.querySelectorAll('.board > video').forEach(v => watch.observe(v));
    document.addEventListener('visibilitychange',syncClips);
    reduced.addEventListener('change',syncClips);
  }

  const eyes = article.querySelector('.ani-eye-panel');
  const home = eyes?.parentElement;
  // Reuse the playing video and retain its position in browsers without moveBefore.
  function placeEyes(parent) {
    if (!eyes || parent === eyes.parentElement) return;
    if (parent.moveBefore) parent.moveBefore(eyes, null);
    else {
      const video = eyes.querySelector('video');
      const time = video.currentTime;
      parent.append(eyes);
      if (time) video.currentTime = time;
    }
  }
  let index, opener, canvas, press, suppress = false;
  const navigation = window.SlideCache?.navigation();
  const selectFrame=motion.filmstrip?.(dialog,(delta,animate)=>{
    navigation?.cancel();
    if(delta)turn(delta,animate?Math.sign(delta):0);
  });
  function turn(delta, direction=0) {
    if (navigation) navigation.move(items,index,delta,!reader,show,direction);
    else show(index+delta,direction);
  }
  function show(i, direction=0) {
    navigation?.cancel();
    if (!reader) i = (i+items.length) % items.length;
    if (i < 0 || i >= items.length) return;
    motion.reset(dialog);
    index = i;
    const item = items[i], image = item.querySelector('img'), movie = item.querySelector(':scope > video');
    const label = movie ? movie.getAttribute('aria-label') : image.alt;
    placeEyes(home);
    stage.querySelector('.ani-canvas > video')?.pause();
    stage.classList.remove('is-large','panning');
    stage.classList.toggle('long-form', !!reader?.classList.contains('long-form'));
    canvas = document.createElement('div');
    canvas.className = 'ani-canvas';
    if (reader?.classList.contains('mixed')) {
      const media = movie || image;
      canvas.style.aspectRatio = media.getAttribute('width') + ' / ' + media.getAttribute('height');
    }
    if (movie) {
      const full = movie.cloneNode(true);
      full.muted = true;
      full.controls = true;
      full.preload = 'auto';
      if (movie.currentTime) full.currentTime = movie.currentTime;
      canvas.append(full);
    } else {
      if (image.naturalWidth && image.currentSrc) canvas.style.backgroundImage = 'url("'+image.currentSrc+'")';
      const full = new Image();
      full.alt = image.alt;
      full.draggable = false;
      full.fetchPriority = 'high';
      full.addEventListener('error', () => {
        if (image.currentSrc && image.currentSrc !== full.src) full.src = image.currentSrc;
      }, {once:true});
      full.src = image.dataset.full || image.src;
      canvas.append(full);
      const motion = item.querySelector('img.screen, img.ani-screen');
      if (motion) {
        const screen = new Image();
        screen.alt = '';
        screen.className = 'ani-screen';
        screen.src = motion.src;
        canvas.append(screen);
      }
    }
    stage.replaceChildren(canvas);
    selectFrame?.(items,index);
    motion.turn(canvas,direction);
    window.SlideCache?.preview(items,index,!reader);
    stage.scrollTo(0,0);
    if (item === home) placeEyes(canvas);
    if (movie && !reduced.matches) canvas.querySelector('video').play().catch(() => {});
    dialog.setAttribute('aria-label', '第 '+(i+1)+' 张，共 '+items.length+' 张。'+label);
    prev.hidden = reader ? i === 0 : items.length < 2;
    next.hidden = reader ? i === items.length-1 : items.length < 2;
    if (!reader) item.dispatchEvent(new Event('preview-slide',{bubbles:true}));
    if (dialog.open && document.activeElement?.hidden) close.focus({preventScroll:true});
  }
  function zoom(x, y) {
    if (canvas.querySelector(':scope > video')) return;
    if (motion.zoom) return motion.zoom(dialog,stage,canvas,'is-large',x,y);
    const b = canvas.getBoundingClientRect();
    if (!stage.classList.toggle('is-large')) { stage.scrollTo(0,0); return; }
    const fx = x === undefined ? .5 : (x-b.left)/b.width;
    const fy = y === undefined ? .5 : (y-b.top)/b.height;
    stage.scrollTo(fx*canvas.offsetWidth - stage.clientWidth/2, fy*canvas.offsetHeight - stage.clientHeight/2);
  }
  all.forEach((item,i) => {
    item.setAttribute('aria-haspopup','dialog');
    if (reader) {
      item.setAttribute('role','button');
      item.tabIndex = 0;
      item.setAttribute('aria-label', '放大第 '+(i+1)+' 页，'+(item.querySelector('img')?.alt || item.querySelector('video').getAttribute('aria-label')));
      item.addEventListener('keydown', e => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {e.preventDefault(); item.click();}
      });
    }
    item.addEventListener('click', e => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button || dialog.open) return;
      e.preventDefault();
      opener = item;
      document.documentElement.classList.add('ani-on');
      const gallery = item.closest('gallery-slideshow');
      items = reader ? all : gallery ? [...gallery.querySelectorAll('.ani-art')] : [item];
      show(items.indexOf(item));
      dialog.classList.toggle('keyboard-nav', e.detail === 0);
      dialog.showModal();
      motion.open(dialog, item.querySelector('img,video'),canvas,e.detail===0);
      syncClips();
      close.focus({preventScroll:true});
    });
  });
  function dismiss(e) {
    navigation?.cancel();
    motion.close(dialog,items[index].querySelector('img,video'),canvas,e);
  }
  close.onclick = dismiss;
  prev.onclick = e => turn(-1,e.detail?-1:0);
  next.onclick = e => turn(1,e.detail?1:0);
  motion.viewerDrag(dialog,stage,()=>canvas,
    ()=>items.length>1 && !stage.classList.contains('is-large'),
    dir=>!reader || (index+dir>=0 && index+dir<items.length),
    dir=>turn(dir,dir));
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Tab') dialog.classList.add('keyboard-nav');
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    switch (e.key) {
      case 'ArrowLeft': turn(-1); break;
      case 'ArrowRight': turn(1); break;
      case 'Escape': dialog.close(); break;
      case 'z': case 'Z': zoom(); break;
      default: return;
    }
    e.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    press = null;
    placeEyes(home);
    stage.querySelector('.ani-canvas > video')?.pause();
    stage.replaceChildren();
    navigation?.cancel();window.SlideCache?.clear();
    syncClips();
    document.documentElement.classList.remove('ani-on');
    (reader ? opener : items[index])?.focus({preventScroll:true});
  });

  // Swipe when fitted. When enlarged, use native touch scrolling or drag with a mouse.
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('video[controls]') || e.button || !e.isPrimary) {press=null; return;}
    suppress = false;
    if(!stage.classList.contains('is-large'))return;
    press = {id:e.pointerId, x:e.clientX, y:e.clientY, left:stage.scrollLeft, top:stage.scrollTop};
  });
  stage.addEventListener('pointermove', e => {
    if (!press || e.pointerId !== press.id) return;
    const dx=e.clientX-press.x, dy=e.clientY-press.y;
    if (Math.hypot(dx,dy) < 7) return;
    suppress = true;
    if (stage.classList.contains('is-large') && e.pointerType === 'mouse') {
      stage.setPointerCapture(press.id);
      stage.classList.add('panning');
      stage.scrollTo(press.left-dx, press.top-dy);
    }
  });
  stage.addEventListener('pointerup', e => {
    if (!press || e.pointerId !== press.id) return;
    press = null;
    stage.classList.remove('panning');
  });
  stage.addEventListener('pointercancel', () => {press = null; stage.classList.remove('panning');});
  stage.addEventListener('click', e => {
    if (suppress) {suppress = false; return;}
    if (e.target === stage) dismiss(e);
    else zoom(e.clientX, e.clientY);
  });
})();
