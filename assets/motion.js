/* Shared motion for both portfolio viewers. Touch and precision scrolling stay native. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !reduce.matches && !!Element.prototype.animate;
  const ease = 'cubic-bezier(.22,.82,.24,1)';
  const shift = px => 'translate3d('+px+'px,0,0)';
  const slides = new Map();
  function track(target,a) {
    slides.get(target)?.cancel();
    slides.set(target,a);
    a.oncancel=a.onfinish=()=>{ if(slides.get(target)===a)slides.delete(target); };
  }
  const active = new Map();

  // Load the two optional enhancements after layout, on fine pointers only.
  // Each script is self-hosted and pinned in both SRI and the page CSP.
  const desktop=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  const vendor=new URL('vendor/',document.currentScript.src);
  const libraries={
    Lenis:['lenis-1.3.32.min.js','sha384-ZrOayB8UT90LxcVG9wP6U2p3uq/CxlrZof0fyI68OSveDOlXzyT60FjuyKgOQLGi'],
    gsap:['gsap-3.15.1.min.js','sha384-wmPg30aF2MX3bCS9zlScF1aNKFJlH2utmsHCPfHUcbt9RPy5XTT+JqxbIoxzmP2Y']
  };
  function onDesktop(name,setup) {
    let loading=false, dispose;
    function sync(){
      if(!desktop.matches){
        dispose?.();
        dispose=null;
        return;
      }
      if(dispose || loading)return;
      if(window[name]){ dispose=setup(window[name]); return; }
      loading=true;
      const [file,integrity]=libraries[name];
      const script=document.createElement('script');
      script.integrity=integrity;
      script.fetchPriority='low';
      script.src=new URL(file,vendor);
      script.onload=()=>{loading=false;if(window[name])sync();};
      script.onerror=()=>{loading=false;};
      document.head.append(script);
    }
    desktop.addEventListener('change',sync);
    requestAnimationFrame(()=>requestAnimationFrame(sync));
  }

  function wheelMotion(Lenis) {
    let precisionUntil=0;
    // WheelEvent has no device identifier. Pass through continuous pixel
    // streams, including large integer deltas in the middle of a gesture.
    function accept({event:e}){
      const d=Math.abs(e.deltaY);
      const tick=e.deltaMode===1 || (e.deltaMode===0 && d>=50 &&
        (d%100===0 || d%120===0 || (Number.isInteger(d) && Math.abs(e.wheelDeltaY)===120)));
      const now=performance.now();
      if(!tick || e.deltaX)precisionUntil=now+170;
      if(e.type!=='wheel' || !tick || now<precisionUntil || !d || e.defaultPrevented ||
         e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !e.cancelable ||
         document.fullscreenElement || document.querySelector('dialog[open]') ||
         e.target.closest?.('video,textarea,select,[contenteditable],[data-lenis-prevent]')){
        interrupt();
        return false;
      }
      return true;
    }
    // This version's autoRaf sleeps when the last scroll frame settles.
    const scroll=new Lenis({autoRaf:true,lerp:.24,syncTouch:false,virtualScroll:accept});
    function interrupt(){ if(scroll.isAnimating)scroll.reset(); }
    const controller=new AbortController();
    for(const type of ['keydown','pointerdown','pagehide','blur','hashchange','popstate',
                        'fullscreenchange','visibilitychange','portfolio-preview']){
      window.addEventListener(type,interrupt,{capture:true,passive:true,signal:controller.signal});
    }
    return ()=>{ controller.abort();scroll.destroy(); };
  }
  if(document.querySelector('#reader, .page[page-url^="project-"], .ani-full'))onDesktop('Lenis',wheelMotion);

  // Capture a pointer only once a horizontal gesture wins. A vertical gesture,
  // tap, pinch or native video control stays entirely in browser hands.
  function drag(node, allowed, move, release) {
    let press, eatClick=false;
    function end(e, cancel=false) {
      const p=press;
      if(!p || (e && p.id!==e.pointerId))return;
      press=null;
      if(!p.claimed)return;
      node.classList.remove('dragging');
      if(node.hasPointerCapture(p.id))node.releasePointerCapture(p.id);
      const velocity=!cancel && e.timeStamp-p.time<85 ? p.v : 0;
      const dx=p.last-p.x;
      const threshold=Math.min(p.width*.23,128);
      const projected=dx+velocity*135;
      const commit=!cancel && Math.abs(dx)>12 &&
        (Math.abs(projected)>threshold || (!enabled() && Math.abs(dx)>38));
      release(commit?-Math.sign(projected||dx):0,dx,velocity);
    }
    node.addEventListener('pointerdown',e=>{
      if(press)end(null,true);
      eatClick=false;
      if(!e.isPrimary || e.button!==0 || !allowed() ||
        e.target.closest('button,video[controls],a:not(.ani-art),figcaption'))return;
      press={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,time:e.timeStamp,
        v:0,width:node.clientWidth,claimed:false};
    });
    node.addEventListener('pointermove',e=>{
      const p=press;
      if(!p || p.id!==e.pointerId)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(!p.claimed) {
        if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
        if(Math.abs(dx)<Math.abs(dy)*1.3 || !allowed()){press=null;return;}
        node.setPointerCapture(p.id);
        p.claimed=true; eatClick=true;
        node.classList.add('dragging');
      }
      const dt=Math.max(1,e.timeStamp-p.time);
      const v=Math.min(3,Math.max(-3,(e.clientX-p.last)/dt));
      p.v=dt>80 ? 0 : p.v*.36+v*.64;
      p.last=e.clientX;p.time=e.timeStamp;
      if(enabled())move(dx,p.width);
    });
    node.addEventListener('pointerup',e=>end(e));
    node.addEventListener('pointercancel',e=>end(e,true));
    // Touch transfers implicit capture from the image to the rail. That child's
    // lostpointercapture bubbles and must not cancel the newly acquired drag.
    node.addEventListener('lostpointercapture',e=>{if(e.target===node)end(e,true);});
    node.addEventListener('pointerleave',()=>{if(!press?.claimed)press=null;});
    node.addEventListener('click',e=>{
      if(eatClick && e.detail){eatClick=false;e.preventDefault();e.stopImmediatePropagation();}
    },true);
    return ()=>end(null,true);
  }

  function reset(panel) {
    const animation=active.get(panel);
    if(animation){active.delete(panel);animation.cancel();}
    panel.classList.remove('in-flight','returning');
  }
  function flight(panel, source, target, back=false) {
    const from=source?.getBoundingClientRect();
    const prev=back && target?.getBoundingClientRect();
    reset(panel);
    if(!enabled() || !from?.width || !target || from.bottom<=0 || from.top>=innerHeight ||
      from.left>=innerWidth || from.right<=0 || target.closest('.is-enlarged,.is-large')) return false;
    slides.get(target)?.cancel();
    const to=target.getBoundingClientRect();
    if(!to.width || !to.height || Math.abs((from.width/from.height)/(to.width/to.height)-1)>.05) return false;
    const fit=box=>'translate3d('+(box.left-to.left+(box.width-to.width)/2)+'px,'+
      (box.top-to.top+(box.height-to.height)/2)+'px,0) scale('+(box.width/to.width)+')';
    panel.classList.add('in-flight');
    if(back)panel.classList.add('returning');
    const a=target.animate({transform:back?[fit(prev),fit(from)]:[fit(from),'none']},{
      duration:back?190:274,easing:back?'cubic-bezier(.36,.07,.25,1)':'cubic-bezier(.22,.75,.18,1)',fill:'both'
    });
    active.set(panel,a);
    a.onfinish=()=>{
      if(active.get(panel)!==a)return;
      reset(panel);
      if(back && panel.open)panel.close();
    };
    return true;
  }
  function open(panel, source, target, keyboard) {
    document.dispatchEvent(new Event('portfolio-preview'));
    if(!keyboard)flight(panel,source,target);
  }
  function close(panel, source, target, event) {
    if(panel.classList.contains('returning'))return;
    if(!event?.detail || !flight(panel,source,target,true))panel.close();
  }
  // Commit the final, natively scrollable layout first. Match the clicked
  // pixel on both sides of that change, including a rapid second click.
  function zoom(panel,stage,target,modifier,x,y,width) {
    if(panel.classList.contains('returning'))return;
    const from=target.getBoundingClientRect();
    if(!from.width || !from.height)return;
    const grow=!stage.classList.contains(modifier);
    if(grow && width!==undefined && width<=target.offsetWidth+1)return;
    const view=stage.getBoundingClientRect();
    x=x??view.left+view.width/2;
    y=y??view.top+view.height/2;
    const fx=(x-from.left)/from.width, fy=(y-from.top)/from.height;
    reset(panel);
    slides.get(target)?.cancel();
    stage.classList.toggle(modifier,grow);
    if(width!==undefined)target.style.width=grow ? width+'px' : '';
    const box=target.getBoundingClientRect();
    if(!box.width || !box.height)return;
    stage.scrollTo(stage.scrollLeft+box.left+fx*box.width-x,stage.scrollTop+box.top+fy*box.height-y);
    if(!enabled() || Math.max(from.height,box.height)>4*innerHeight)return;
    const to=target.getBoundingClientRect();
    const start='translate3d('+(from.left-to.left)+'px,'+(from.top-to.top)+'px,0) scale('+
      (from.width/to.width)+','+(from.height/to.height)+')';
    const a=target.animate([{transformOrigin:'0 0',transform:start},{transformOrigin:'0 0',transform:'none'}],
      {duration:grow?306:236,easing:'cubic-bezier(.2,.78,.22,1)'});
    track(target,a);
  }
  function turn(target, direction) {
    if(!target || !direction || !enabled())return;
    const a=target.animate([{opacity:.42,transform:shift(direction*Math.min(70,innerWidth*.09))},
      {opacity:1,transform:'none'}],{duration:216,easing:ease});
    track(target,a);
  }
  // While a preview is open, keep its original frame available for the return.
  function viewerDrag(panel,stage,getTarget,allowed,canStep,step) {
    const cancel=drag(stage,()=>panel.open && !panel.classList.contains('returning') && allowed(),
      (dx,w)=>{
        reset(panel);
        const target=getTarget();
        slides.get(target)?.cancel();
        const resistance=canStep(-Math.sign(dx)) ? .52 : .13;
        target.style.transform=shift(resistance*w*Math.tanh(dx/w));
      }, dir=>{
        const target=getTarget();
        if(!target)return;
        const start=target.style.transform;
        target.style.transform='';
        if(dir && canStep(dir))step(dir);
        else if(start && enabled())track(target,target.animate({transform:[start,'none']},{duration:228,easing:ease}));
      });
    panel.addEventListener('close',()=>{cancel();reset(panel);});
    panel.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key.startsWith('Arrow'))cancel();});
    stage.addEventListener('click',()=>{if(!panel.classList.contains('returning'))reset(panel);},true);
  }
  reduce.addEventListener('change',()=>{
    for(const a of slides.values())a.cancel();
    slides.clear();
    for(const panel of active.keys()) {
      if(panel.classList.contains('returning'))panel.close();
      reset(panel);
    }
  });
  // Keep the presentation clear until the pointer enters the lower margin.
  // Use the page's own responsive previews, never the high-res lightbox URLs.
  function filmstrip(panel,jump){
    const enabled=matchMedia('(hover:hover) and (pointer:fine) and (min-width:760px)');
    const strip=document.createElement('nav');
    strip.className='frame-strip';
    strip.setAttribute('aria-label','快速跳转画面');
    strip.hidden=true;
    panel.append(strip);
    const counter=document.createElement('span');
    counter.className='frame-count';
    counter.setAttribute('aria-hidden','true');
    const number=i=>String(i+1).padStart(2,'0');
    let group,index,tiles=[],hot=-1,watch,pictures=[];
    function reveal(){
      if(!pictures.length)return;
      for(const attach of pictures)attach();
      pictures=[];
    }
    function mark(i){
      if(i===hot)return;
      hot=i;
      tiles.forEach((tile,k)=>{
        const d=i<0 ? 10 : Math.abs(k-i);
        tile.dataset.near=Math.min(3,d);
      });
      counter.textContent=number(i<0?index:i)+' / '+number(group.length-1);
    }
    function hide(){
      strip.classList.remove('raised');
      if(group)mark(-1);
    }
    function clear(){
      hide();
      watch?.abort();
      pictures=[];
      strip.hidden=true;
      strip.replaceChildren();
      tiles=[];
      group=null;
    }
    function populate(){
      watch=new AbortController();
      strip.style.setProperty('--frames',group.length);
      tiles=group.map((item,k)=>{
        const source=item.querySelector('img,video');
        const name=item.dataset.label || source?.alt || source?.getAttribute('aria-label') || '';
        const tile=document.createElement('button');
        tile.type='button';
        tile.className='frame-tile';
        tile.setAttribute('aria-label','跳到第 '+(k+1)+' 张，'+name);
        const card=document.createElement('span');
        card.textContent=number(k);
        const img=new Image();
        img.alt='';img.draggable=false;img.fetchPriority='low';img.decoding='async';
        img.onload=()=>{if(watch && strip.contains(tile))card.replaceChildren(img);};
        function copy(){ if(source.currentSrc)img.src=source.currentSrc; }
        pictures.push(()=>{
          if(source?.tagName==='VIDEO'){
            if(source.poster)img.src=source.poster;
            tile.classList.add('film');
          }else if(source?.naturalWidth)copy();
          else source?.addEventListener('load',copy,{once:true,signal:watch.signal});
        });
        tile.append(card);
        tile.addEventListener('pointerenter',()=>mark(k));
        tile.addEventListener('focus',()=>mark(k));
        tile.addEventListener('click',e=>jump(k-index,!!e.detail));
        return tile;
      });
      strip.replaceChildren(...tiles,counter);
    }
    function select(items,i){
      if(group!==items)clear();
      group=items;index=i;
      if(!enabled.matches || items.length<2)return;
      if(!tiles.length)populate();
      strip.hidden=false;
      tiles.forEach((tile,k)=>{
        tile.tabIndex=k===i ? 0 : -1;
        tile.setAttribute('aria-current',String(k===i));
      });
      counter.textContent=number(i)+' / '+number(items.length-1);
    }
    strip.addEventListener('focusin',reveal);
    strip.addEventListener('keydown',e=>{
      const k=tiles.indexOf(e.target);
      if(k<0)return;
      const dest={ArrowLeft:k-1,ArrowRight:k+1,Home:0,End:tiles.length-1}[e.key];
      if(typeof dest!=='number')return;
      e.stopPropagation();e.preventDefault();
      tiles[Math.max(0,Math.min(tiles.length-1,dest))].focus({preventScroll:true});
    });
    strip.addEventListener('pointerleave',()=>{if(group)mark(-1);});
    strip.addEventListener('focusout',e=>{if(!strip.contains(e.relatedTarget))hide();});
    panel.addEventListener('pointermove',e=>{
      if(strip.hidden || !enabled.matches)return;
      const distance=innerHeight-e.clientY;
      const near=distance<(strip.classList.contains('raised')?135:66) &&
        Math.abs(e.clientX-innerWidth/2)<innerWidth*.43;
      if(!near || e.buttons || e.pointerType!=='mouse' || e.target.closest('video[controls]'))return hide();
      if(panel.querySelector('.is-enlarged,.is-large'))return hide();
      reveal();
      strip.classList.add('raised');
    },{passive:true});
    for(const type of ['pointerleave','pointercancel'])panel.addEventListener(type,hide);
    panel.addEventListener('close',clear);
    window.addEventListener('blur',hide);
    enabled.addEventListener('change',()=>{
      if(!group)return;
      const items=group;
      clear();
      select(items,index);
    });
    return select;
  }

  window.PortfolioMotion={filmstrip,onDesktop,zoom,drag,viewerDrag,open,close,turn,reset,enabled,shift,ease};
})();
