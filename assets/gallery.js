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
  // A cached page may still be using the previous header without motion.js.
  const motion=window.PortfolioMotion || {
    enabled:()=>false, drag(){}, viewerDrag(){}, open(){}, reset(){}, turn(){},
    close:panel=>panel.close()
  };
  $$('gallery-slideshow').forEach(g => {
    const items=$$(':scope > media-item',g);
    if (!items.length) return;
    let active=0, inView=false, hovering=false, timer=0, animating=[];
    g.setAttribute('role','region'); g.setAttribute('aria-roledescription','轮播');
    if (!g.hasAttribute('aria-label')) g.setAttribute('aria-label','项目作品轮播');
    g.tabIndex=0;
    const updateTop=()=>{
      const el=mediaOf(items[active]);
      if (el && el.offsetHeight) g.style.setProperty('--gallery-button-top',(el.offsetTop+el.offsetHeight/2)+'px');
    };
    function schedule() {
      clearTimeout(timer);
      if (items.length<2 || g.getAttribute('autoplay')==='false' || !inView || hovering || document.hidden ||
          reduceMotion.matches || document.querySelector('dialog[open]') || g.classList.contains('dragging') || g.contains(document.activeElement)) return;
      const seconds=Number(g.getAttribute('autoplay-delay')) || 5;
      timer=setTimeout(()=>step(1,'auto'),Math.max(.5,seconds)*1000);
    }
    let neighbor=null, distance=0, pending=null;
    function step(dir, animate, velocity=0) {
      const next = wrap((pending?.next ?? active)+dir,items.length);
      const img = items[next].querySelector('img');
      const watch = window.SlideCache;
      if (!watch || !img || (img.complete && !watch.waiting(img)) || next===active || distance) {
        go(next,dir,animate,velocity);
        return;
      }
      // On a cold connection keep the outgoing frame visible. Only the most
      // recent request may commit if the user taps several times quickly.
      clearTimeout(timer);
      const intent = pending = {next};
      watch.prepare(img,true).then(()=>{
        if (intent===pending) go(next,dir,animate,velocity);
      });
    }
    function clear() {
      animating.forEach(a=>a.cancel());
      animating=[];
      for(const m of [items[active],neighbor])if(m)m.style.transform='';
      neighbor=null;distance=0;
    }
    function follow(dx,w) {
      clearTimeout(timer);
      pending=null;
      if(animating.length) {
        clear();
        items.forEach((m,i)=>m.hidden=i!==active);
      }
      const dir=dx<0?1:-1;
      const coming=items[wrap(active+dir,items.length)];
      const img=coming.querySelector('img');
      if (!distance && img && !img.complete && window.SlideCache) {
        window.SlideCache.prepare(img,true);
        return;
      }
      if(neighbor && neighbor!==coming){neighbor.hidden=true;neighbor.style.transform='';}
      neighbor=coming;
      neighbor.hidden=false;
      distance=Math.max(-w,Math.min(w,dx));
      items[active].style.transform=motion.shift(distance);
      neighbor.style.transform=motion.shift(distance+dir*w);
    }
    function go(idx,dir=0,animate=true,velocity=0) {
      pending=null;
      const next=wrap(idx,items.length), old=active, before=items[old], after=items[next];
      const drag=distance, edge=neighbor;
      const w=animate && (drag || dir) ? g.clientWidth : 0;
      const first=drag?before.style.transform:'none';
      const second=drag && edge===after?edge.style.transform:'';
      clear();
      items.forEach((m,i)=>{m.hidden=i!==next; m.toggleAttribute('inert',i!==next);});
      active=next;g.dataset.slide=String(next+1);
      if (inView || animate || old!==next) window.SlideCache?.adjacent(g);
      if (animate && motion.enabled() && w && (drag || (old!==next && dir))) {
        const returning=old===next;
        const leaving=returning ? edge : before;
        const incoming=returning ? first : second || motion.shift(dir*w);
        const outgoing=returning ? motion.shift(-Math.sign(drag)*w) : motion.shift(-dir*w);
        leaving.hidden=false;
        const release=returning ? motion.shift(drag-Math.sign(drag)*w) : first;
        const options={duration:drag ? Math.round(Math.max(145,288-40*Math.abs(velocity)-75*Math.abs(drag)/w))
           : g.hasAttribute('transition-speed') ? 356 : 448,
          easing: drag ? motion.ease : 'cubic-bezier(.3,.09,.16,1)'};
        const auto=animate==='auto';
        if(auto) {
          // Only the top slide changes opacity, so there is no dark dip between frames.
          options.duration=480;
          options.easing='cubic-bezier(.37,.06,.23,.99)';
        }
        options.fill='both';
        const a=leaving.animate(auto?{opacity:old>next?[1,0]:[1,1]}:{transform:[release,outgoing]},options);
        const b=after.animate(auto?{opacity:old>next?[1,1]:[0,1]}:{transform:[incoming,'none']},options);
        a.onfinish=()=>{if(animating[0]===a){leaving.hidden=true;clear();}};
        animating=[a,b];
      }
      requestAnimationFrame(updateTop);schedule();
    }
    if (items.length>1) {
      for(const [action,delta,label] of [['prev',-1,'上一张'],['next',1,'下一张']]) {
        const b=button(action,label); b.addEventListener('click',e=>step(delta,!!e.detail));
        g.appendChild(b);
      }
      motion.drag(g,()=>true,follow,(dir,dx,v)=>{
        if(distance && dir===Math.sign(distance))dir=0;
        step(dir,true,v);
      });
      g.addEventListener('dragstart',e=>{if(!e.target.closest('figcaption'))e.preventDefault();});
      g.addEventListener('keydown',e=>{
        const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
        if(dx) {e.preventDefault();step(dx,false);}
      });
    }
    const ro=new ResizeObserver(updateTop);
    items.forEach((it,i)=>{
      const m=mediaOf(it); if(m)ro.observe(m);
      it.setAttribute('aria-label',(m?.alt || '作品')+'（'+(i+1)+' / '+items.length+'）');
    });
    new IntersectionObserver(([entry])=>{
      inView=entry.intersectionRatio>=.35;schedule();
    },{threshold:[0,.35]}).observe(g);
    g.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&g.getAttribute('pause-on-hover')==='true'){hovering=true;schedule();}});
    g.addEventListener('pointerleave',()=>{hovering=false;schedule();});
    document.addEventListener('portfolio-preview',schedule);
    document.addEventListener('close',schedule,true);
    g.addEventListener('focusin',schedule);g.addEventListener('focusout',()=>setTimeout(schedule));
    document.addEventListener('visibilitychange',schedule);reduceMotion.addEventListener('change',()=>go(active,0,false));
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

  let viewer,stage,selectFrame,caption,prev,next,close,group=[],index=0,opener,restoreOverflow='';
  const navigation=window.SlideCache?.navigation();
  function turn(delta, direction=0) {
    if(navigation) navigation.move(group,index,delta,true,showSlide,direction);
    else showSlide(index+delta,direction);
  }
  function showSlide(i, dir=0) {
    navigation?.cancel();
    motion.reset(viewer);
    index=wrap(i,group.length);
    const item=group[index], m=mediaOf(item);
    stage.querySelector('video')?.pause(); stage.replaceChildren(); stage.classList.remove('is-enlarged');
    let full;
    if (m.tagName==='VIDEO') {
      full=m.cloneNode(true); full.controls=true; full.muted=m.muted;
      full.autoplay=!reduceMotion.matches; full.preload='metadata';
    } else {
      full=new Image(); full.alt=m.alt; full.draggable=false;
      // Render the already decoded picture while its high-resolution copy loads.
      if(m.naturalWidth && m.currentSrc) {
        full.style.aspectRatio=m.naturalWidth+' / '+m.naturalHeight;
        full.style.background='center / contain no-repeat url("'+m.currentSrc+'")';
        full.style.width='min(100%, '+(stage.clientHeight*m.naturalWidth/m.naturalHeight)+'px)';
        full.addEventListener('load',()=>{
          if(!stage.classList.contains('is-enlarged'))full.style.width='';
          full.style.background='';
        },{once:true});
        full.addEventListener('error',()=>{full.src=m.currentSrc;},{once:true});
      }
      full.src=m.dataset.full || item.dataset.full || m.currentSrc || m.src;
      full.addEventListener('click', e=>{
        if(motion.zoom){
          motion.zoom(viewer,stage,full,'is-enlarged',e.clientX,e.clientY,full.naturalWidth);
          return;
        }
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
    stage.appendChild(full);motion.turn(full,dir);
    selectFrame?.(group,index);
    window.SlideCache?.preview(group,index,true);
    if(full.tagName==='VIDEO' && !reduceMotion.matches)full.play().catch(()=>{});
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
  function dismiss(e){
    navigation?.cancel();
    motion.close(viewer,mediaOf(group[index]),stage.firstElementChild,e);
  }
  function makeViewer() {
    viewer=document.createElement('dialog'); viewer.className='portfolio-viewer';
    stage=document.createElement('div');stage.className='portfolio-viewer-stage';
    caption=document.createElement('div');caption.className='portfolio-viewer-caption';
    prev=button('prev','上一张'); next=button('next','下一张'); close=button('close','关闭预览');
    viewer.append(stage,caption,prev,next,close);document.body.append(viewer);
    bindEdgeNavigation(viewer);
    selectFrame=motion.filmstrip?.(viewer,(delta,animate)=>{
      navigation?.cancel();
      if(delta)turn(delta,animate?Math.sign(delta):0);
    });
    prev.onclick=e=>turn(-1,e.detail?-1:0);next.onclick=e=>turn(1,e.detail?1:0);close.onclick=dismiss;
    viewer.addEventListener('click',e=>{if(e.target===viewer||e.target===stage)dismiss(e);});
    viewer.addEventListener('keydown',e=>{
      if (e.key==='Tab') viewer.classList.add('keyboard-nav');
      if (e.key==='Escape') { e.preventDefault(); viewer.close(); return; }
      const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      if(dx&&group.length>1){e.preventDefault();turn(dx);}
    });
    motion.viewerDrag(viewer,stage,()=>stage.firstElementChild,
      ()=>group.length>1 && !stage.classList.contains('is-enlarged'),()=>true,dir=>turn(dir,dir));
    viewer.addEventListener('close',()=>{
      stage.querySelector('video')?.pause();stage.replaceChildren();group=[];
      navigation?.cancel();window.SlideCache?.clear();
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
    motion.open(viewer,mediaOf(item),stage.firstElementChild,keyboard);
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
