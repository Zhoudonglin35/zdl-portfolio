/* Two optional enhancements. The project links remain native fragment links. */
(() => {
  'use strict';
  const nav = document.querySelector('.project-index');
  if (nav) {
    const links = [...nav.querySelectorAll('.index-frames a')];
    const caption = nav.querySelector('.index-caption');
    const count = caption.querySelector('.index-count');
    const name = caption.querySelector('.index-name');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let active = links.findIndex(link => link.classList.contains('is-selected'));
    let frame = 0, previous = 0, pointer;
    // Distribute one fixed span across all covers. Every boundary follows
    // the same critically damped motion, so reversing keeps its velocity.
    const shares = links.map((_, i) => ({ value: +(i === active), speed: 0 }));
    function draw() {
      let offset = 0;
      for (const [i, { value }] of shares.entries()) {
        links[i].style.setProperty('--offset', offset.toFixed(6));
        links[i].style.setProperty('--open', value.toFixed(6));
        offset += value;
      }
    }
    function settle() {
      cancelAnimationFrame(frame);
      frame = 0;
      links.forEach((link,i) => {
        shares[i].value = +(i === active);
        shares[i].speed = 0;
        link.style.removeProperty('--offset');
        link.style.removeProperty('--open');
      });
    }
    function tick(now) {
      const dt = Math.max(0, (now - previous) / 1000);
      previous = Math.max(previous, now);
      // The exact solution keeps the same response at 60 and 120 Hz.
      const omega = 19, decay = Math.exp(-omega * dt);
      let moving = false;
      for (const [i, s] of shares.entries()) {
        const goal = +(i === active);
        const delta = s.value - goal;
        const rate = s.speed + omega * delta;
        s.value = goal + (delta + rate * dt) * decay;
        s.speed = (s.speed - omega * rate * dt) * decay;
        if (Math.abs(s.value - goal) > .0006 || Math.abs(s.speed) > .012) moving = true;
      }
      if (!moving) return settle();
      draw();
      frame = requestAnimationFrame(tick);
    }
    reduce.addEventListener('change', settle);
    window.addEventListener('pagehide', settle);
    function select(link) {
      if (link.classList.contains('is-selected')) return;
      active = links.indexOf(link);
      if (reduce.matches) settle();
      else if (!frame) {
        draw();
        previous = performance.now();
        frame = requestAnimationFrame(tick);
      }
      for (const item of links) item.classList.toggle('is-selected', item === link);
      count.textContent = link.dataset.number;
      name.textContent = link.dataset.name;
      caption.setAttribute('href', link.getAttribute('href'));
      caption.setAttribute('aria-label', '前往 ' + link.dataset.name);
    }
    function hover(e) {
      if (e.pointerType === 'touch' || e.buttons) return;
      // Sliding an edge beneath a resting mouse must not select a neighbour.
      if (pointer && pointer.x === e.clientX && pointer.y === e.clientY) return;
      pointer = {x:e.clientX, y:e.clientY};
      select(e.currentTarget);
    }
    nav.addEventListener('pointerleave', () => { pointer = null; });
    links.forEach((link, i) => {
      link.addEventListener('pointerenter', hover);
      link.addEventListener('pointermove', hover);
      link.addEventListener('focus', () => { if (link.matches(':focus-visible')) select(link); });
      link.addEventListener('click', () => select(link));
      link.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        const next = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:links.length-1}[e.key];
        if (next === undefined) return;
        e.preventDefault();
        const target = links[(next + links.length) % links.length];
        select(target);
        target.focus({preventScroll:true});
      });
    });
  }

  // Let a drag win immediately. Only a still mouse held on the art for
  // 340ms owns the gesture. Touch, pen, buttons and videos stay native.
  const root = document.documentElement;
  const clamp = (x,a,b) => Math.max(a,Math.min(x,b));
  let hold, blockClick = false;
  function finish() {
    const p = hold;
    if (!p) return;
    hold = null;
    clearTimeout(p.timer);
    if (!p.lens) return;
    // A scroll or resize may hide the lens long before the mouse comes up.
    // The next real pointerdown starts a new gesture, without a timeout.
    blockClick = true;
    cancelAnimationFrame(p.frame);
    p.lens.remove();
    root.classList.remove('inspecting');
    if (p.img.hasPointerCapture?.(p.id)) p.img.releasePointerCapture(p.id);
  }
  function paint(p) {
    p.frame = 0;
    if (hold !== p) return;
    if (!p.img.isConnected || p.img.closest('[hidden], dialog:not([open])')) return finish();
    const b = p.img.getBoundingClientRect();
    if (!b.width || !b.height) return finish();
    // Keep the lens on the page and the pixel under the mouse stationary,
    // even at the edges of a cropped or scrolled image.
    const r = p.radius;
    const x = clamp(p.x,b.left,b.right), y = clamp(p.y,b.top,b.bottom);
    const left = clamp(x-r,Math.max(0,b.left),Math.min(innerWidth,b.right)-2*r);
    const top = clamp(y-r,Math.max(0,b.top),Math.min(innerHeight,b.bottom)-2*r);
    p.lens.style.transform = 'translate3d('+left+'px,'+top+'px,0)';
    const ctx = p.ctx;
    ctx.clearRect(0,0,2*r,2*r);
    ctx.drawImage(p.source, 2*b.left-x-left, 2*b.top-y-top, 2*b.width, 2*b.height);
  }
  function schedule(p) {
    if (hold === p && !p.frame) p.frame = requestAnimationFrame(() => paint(p));
  }
  function begin(p) {
    const img = p.img;
    if (hold !== p || !img.isConnected || !img.naturalWidth || img.closest('[hidden], .dragging, .returning')) return finish();
    const b = img.getBoundingClientRect();
    const radius = Math.floor(Math.min(150, innerHeight*.145, innerWidth*.145, b.width/2, b.height/2));
    if (radius < 48 || p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom) return finish();
    const lens = document.createElement('canvas');
    const ctx = lens.getContext('2d');
    if (!ctx) return finish();
    const size = 2 * radius;
    lens.width = lens.height = Math.round(size * Math.min(2,window.devicePixelRatio || 1));
    lens.style.width = lens.style.height = size+'px';
    lens.className = 'detail-loupe';
    lens.setAttribute('aria-hidden','true');
    ctx.scale(lens.width/size,lens.height/size);
    ctx.imageSmoothingQuality = 'high';
    Object.assign(p,{radius,lens,ctx,source:img});
    (img.closest('dialog[open]') || document.fullscreenElement || document.body).append(lens);
    root.classList.add('inspecting');
    try { img.setPointerCapture(p.id); } catch { return finish(); }
    paint(p);
    const src = img.dataset.full;
    if (src && new URL(src,document.baseURI).href !== img.currentSrc) {
      const large = new Image();
      large.onload = () => {
        if (hold === p) { p.source = large; schedule(p); }
      };
      large.src = src;
    }
  }
  document.addEventListener('pointerdown', e => {
    finish();
    blockClick = false;
    if (e.pointerType !== 'mouse' || !e.isPrimary || e.button !== 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    const img = e.target.closest('.portfolio-viewer-stage > img, .ani-canvas > img:not(.ani-screen), .board > img, .ani-art > img:not(.ani-screen), media-item.zoomable > img');
    if (!img || img.closest('[href]:not(.ani-art), .frame-strip') || !img.naturalWidth) return;
    const b = img.getBoundingClientRect();
    if (!img.closest('dialog') && b.width < 300) return;
    const p = hold = {id:e.pointerId,img,x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY};
    p.timer = setTimeout(() => begin(p),340);
  },true);
  document.addEventListener('pointermove', e => {
    const p = hold;
    if (!p || p.id !== e.pointerId) return;
    if (!(e.buttons & 1)) return finish();
    p.x = e.clientX; p.y = e.clientY;
    if (!p.lens) {
      if (Math.hypot(p.x-p.originX,p.y-p.originY) >= 6) finish();
      return;
    }
    e.stopPropagation();
    schedule(p);
  },true);
  document.addEventListener('dragstart', e => { if (hold) e.preventDefault(); },true);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(type,e => { if (hold?.id === e.pointerId) finish(); },true);
  }
  document.addEventListener('click',e => {
    if (blockClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    blockClick = false;
  },true);
  window.addEventListener('blur',finish);
  for (const type of ['pagehide','resize','wheel','scroll','keydown','visibilitychange','close']) {
    window.addEventListener(type,finish,{capture:true,passive:true});
  }
})();
