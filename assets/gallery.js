/* Sliding galleries, keyboard / touch navigation, full-size portfolio media.
   No libraries, remote requests, or platform APIs are needed. */
(() => {
  'use strict';
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const galleries = new Map();
  const wrap = (index, length) => (index % length + length) % length;
  const mediaOf = item => item.querySelector('img,video');
  const isZoomable = item => item.classList.contains('zoomable') && !item.hasAttribute('href') &&
    !item.closest('[disable-zoom="true"]') && Boolean(mediaOf(item));
  function button(action, label) {
    const b = document.createElement('button');
    const shape = { next: 'M13.7 28l10-10-10-10', prev: 'M22.3 28l-10-10 10-10', close: 'M9 9l18 18M27 9L9 27' };
    b.type = 'button'; b.className = 'portfolio-gallery-button'; b.dataset.action = action;
    b.setAttribute('aria-label', label);
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 36 36"><circle class="disc" cx="18" cy="18" r="18"/><path d="'+shape[action]+'"/></svg>';
    return b;
  }
  // Horizontal swipes change slides. Vertical movement remains native page scrolling.
  function swipes(node, change, enabled = () => true) {
    let start, blockClickUntil = 0;
    node.addEventListener('pointerdown', e => {
      if (!enabled() || !e.isPrimary || e.button !== 0 || e.target.closest('button, video[controls], a:not(.ani-art)')) return;
      start = { x:e.clientX, y:e.clientY, id:e.pointerId };
    });
    node.addEventListener('pointercancel', () => { start = null; });
    node.addEventListener('pointerup', e => {
      if (!start || start.id !== e.pointerId) return;
      const dx=e.clientX-start.x, dy=e.clientY-start.y; start=null;
      if (Math.abs(dx)<38 || Math.abs(dx)<Math.abs(dy)*1.4) return;
      blockClickUntil=performance.now()+400; change(dx < 0 ? 1 : -1);
    });
    node.addEventListener('click', e => {
      if (performance.now()<blockClickUntil) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }

  $$('gallery-slideshow').forEach(g => {
    const items=$$(':scope > media-item',g);
    if (!items.length) return;
    let active=0, inView=false, hovering=false, timer=0, animating=[];
    g.setAttribute('role','region'); g.setAttribute('aria-roledescription','轮播');
    if (!g.hasAttribute('aria-label')) g.setAttribute('aria-label','项目作品轮播');
    g.tabIndex=0;
    const controls=[];
    const updateTop=()=>{
      const el=mediaOf(items[active]);
      if (el && el.offsetHeight) g.style.setProperty('--gallery-button-top',(el.offsetTop+el.offsetHeight/2)+'px');
    };
    function schedule() {
      clearTimeout(timer);
      if (items.length<2 || g.getAttribute('autoplay')==='false' || !inView || hovering || document.hidden ||
          reduceMotion.matches || document.querySelector('.portfolio-viewer[open]') || g.contains(document.activeElement)) return;
      const seconds=Number(g.getAttribute('autoplay-delay')) || 3;
      timer=setTimeout(()=>go(active+1,1),Math.max(.5,seconds)*1000);
    }
    function go(idx,dir=0,animate=true) {
      const next=wrap(idx,items.length), old=active;
      animating.forEach(a=>a.cancel()); animating=[];
      items.forEach((m,i)=>{m.hidden=i!==next; m.toggleAttribute('inert',i!==next);});
      active=next; g.dataset.slide=String(next+1);
      if (animate && old!==next && dir && !reduceMotion.matches) {
        const before=items[old], after=items[next], duration=1000*((g.hasAttribute('transition-speed') ? Number(g.getAttribute('transition-speed')) : .8));
        before.hidden=false;
        const gap=g.getAttribute('gutter')||'0px';
        const shift=sign=>sign===1?'calc(100% + '+gap+')':'calc(-100% - '+gap+')';
        const options={duration, easing:'ease-in-out'};
        const a=before.animate([{transform:'translateX(0)'},{transform:'translateX('+shift(-dir)+')'}],options);
        const b=after.animate([{transform:'translateX('+shift(dir)+')'},{transform:'translateX(0)'}],options);
        a.onfinish=()=>{ if(items[active]!==before)before.hidden=true; };
        animating=[a,b];
      }
      requestAnimationFrame(updateTop); schedule();
    }
    if (items.length>1) {
      for(const [action,delta,label] of [['prev',-1,'上一张'],['next',1,'下一张']]) {
        const b=button(action,label); b.addEventListener('click',()=>go(active+delta,delta));
        g.appendChild(b); controls.push(b);
      }
      swipes(g,dir=>go(active+dir,dir));
      g.addEventListener('keydown',e=>{
        const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
        if(dx) {e.preventDefault();go(active+dx,dx);}
      });
    }
    const ro=new ResizeObserver(updateTop);
    items.forEach((it,i)=>{
      const m=mediaOf(it); if(m)ro.observe(m);
      it.setAttribute('aria-label',(m?.alt || '作品')+'（'+(i+1)+' / '+items.length+'）');
    });
    new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;schedule();}).observe(g);
    g.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&g.getAttribute('pause-on-hover')==='true'){hovering=true;schedule();}});
    g.addEventListener('pointerleave',()=>{hovering=false;schedule();});
    g.addEventListener('focusin',schedule);g.addEventListener('focusout',()=>setTimeout(schedule));
    document.addEventListener('visibilitychange',schedule);reduceMotion.addEventListener('change',schedule);
    // A larger preview and its thumbnail carousel share the same selection.
    g.addEventListener('preview-slide', e => {
      const n = items.indexOf(e.target.closest('media-item'));
      if (n >= 0 && n !== active) go(n,0,false);
    });
    galleries.set(g,{items,go,schedule});
    const first = g.closest('.ani-index') ? items.findIndex(it => !it.hidden) : 0;
    go(Math.max(0,first),0,false);
  });

  // Restore previously shared chapter and board links in their own galleries.
  function revealLinkedBoard() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id === 'pandora' ? 'p01' : id);
    if (!target?.closest('.ani-full')) return;
    const gallery = target.closest('gallery-slideshow');
    const group = galleries.get(gallery);
    if (!group) return;
    const board = target.closest('media-item')?.dataset.board || gallery.dataset.start;
    const index = board ? group.items.findIndex(item => item.dataset.board === board) : 0;
    if (index < 0) return;
    const wasHidden = group.items[index].hidden;
    group.go(index, 0, false);
    if (target.dataset.board && wasHidden && id !== 'pandora') gallery.scrollIntoView({block:'nearest'});
  }
  if (document.querySelector('.ani-full')) {
    if (location.hash) revealLinkedBoard();
    window.addEventListener('hashchange', revealLinkedBoard);
  }

  let viewer,stage,caption,prev,next,close,group=[],index=0,opener,restoreOverflow='';
  function showSlide(i) {
    index=wrap(i,group.length);
    const item=group[index], m=mediaOf(item);
    stage.querySelector('video')?.pause(); stage.replaceChildren(); stage.classList.remove('is-enlarged');
    let full;
    if (m.tagName==='VIDEO') {
      full=m.cloneNode(true); full.controls=true; full.muted=m.muted;
      full.autoplay=true; full.preload='metadata';
    } else {
      full=new Image(); full.alt=m.alt; full.draggable=false;
      full.src=m.dataset.full || item.dataset.full || m.currentSrc || m.src;
      full.addEventListener('click', e=>{
        const expand=!stage.classList.contains('is-enlarged');
        if (!expand) {stage.classList.remove('is-enlarged');full.style.width='';return;}
        if(!full.naturalWidth)return;
        const bounds=full.getBoundingClientRect(), fx=(e.clientX-bounds.left)/bounds.width, fy=(e.clientY-bounds.top)/bounds.height;
        const width=full.naturalWidth; if(width<=bounds.width+1)return;
        stage.classList.add('is-enlarged');full.style.width=width+'px';
        // Preserve the point that the visitor zoomed into.
        stage.scrollLeft=fx*full.offsetWidth-stage.clientWidth/2;
        stage.scrollTop=fy*full.offsetHeight-stage.clientHeight/2;
      });
    }
    stage.appendChild(full);
    if(full.tagName==='VIDEO')full.play().catch(()=>{});
    caption.textContent=item.querySelector('figcaption')?.textContent.trim()||'';
    viewer.setAttribute('aria-label',(m.alt || m.getAttribute('aria-label') || '作品预览')+'（'+(index+1)+' / '+group.length+'）');
    prev.hidden=next.hidden=group.length<2;
    const g=galleries.get(item.closest('gallery-slideshow'));
    if(g)g.go(g.items.indexOf(item),0,false);
  }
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
  function makeViewer() {
    viewer=document.createElement('dialog'); viewer.className='portfolio-viewer';
    stage=document.createElement('div');stage.className='portfolio-viewer-stage';
    caption=document.createElement('div');caption.className='portfolio-viewer-caption';
    prev=button('prev','上一张'); next=button('next','下一张'); close=button('close','关闭预览');
    viewer.append(stage,caption,prev,next,close);document.body.append(viewer);
    bindEdgeNavigation(viewer);
    prev.onclick=()=>showSlide(index-1);next.onclick=()=>showSlide(index+1);close.onclick=()=>viewer.close();
    viewer.addEventListener('click',e=>{if(e.target===viewer||e.target===stage)viewer.close();});
    viewer.addEventListener('keydown',e=>{
      if (e.key==='Tab') viewer.classList.add('keyboard-nav');
      if (e.key==='Escape') { e.preventDefault(); viewer.close(); return; }
      const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      if(dx&&group.length>1){e.preventDefault();showSlide(index+dx);}
    });
    swipes(stage,dx=>{if(group.length>1)showSlide(index+dx);},()=>!stage.classList.contains('is-enlarged'));
    viewer.addEventListener('close',()=>{
      stage.querySelector('video')?.pause();stage.replaceChildren();group=[];
      document.documentElement.style.overflow=restoreOverflow;
      const focusBack=opener?.closest('gallery-slideshow') || opener;
      focusBack?.focus({preventScroll:true});
      galleries.forEach(g=>g.schedule());
    });
  }
  function open(item, keyboard) {
    if(!viewer)makeViewer();
    const collection=item.closest('gallery-slideshow,gallery-grid');
    // A gallery wraps at its own first and last photographs.
    const section=collection || item.closest('.page,section') || document;
    group=$$('media-item',section).filter(other=>isZoomable(other) && (collection || !other.closest('gallery-slideshow,gallery-grid')));
    if(!group.includes(item))group=[item];
    opener=item;restoreOverflow=document.documentElement.style.overflow;
    viewer.classList.toggle('keyboard-nav', keyboard);
    viewer.showModal();document.documentElement.style.overflow='hidden';showSlide(group.indexOf(item));
    close.focus({preventScroll:true});galleries.forEach(g=>g.schedule());
  }
  for(const item of $$('media-item')) {
    const link=item.getAttribute('href'), zoom=isZoomable(item);
    if(!link && !zoom)continue;
    const nativeLink=item.querySelector('a[href]');
    // An anchor from the build already supports modified clicks and keyboard input.
    if (link && nativeLink)continue;
    item.tabIndex=0;item.setAttribute('role',link?'link':'button');
    if(!link)item.setAttribute('aria-haspopup','dialog');
    if(!item.hasAttribute('aria-label'))item.setAttribute('aria-label',mediaOf(item)?.alt||mediaOf(item)?.getAttribute('aria-label')||'查看作品');
    const activate=(keyboard=true)=>{if(link){location.href=link;}else{open(item, keyboard);}};
    item.addEventListener('click',e=>{if(!e.target.closest('a,button,video[controls]')) activate(e.detail===0);});
    item.addEventListener('keydown',e=>{if(e.target===item&&(e.key==='Enter'||e.key===' ')){e.preventDefault();activate();}});
  }
})();
