// Portfolio-only prototype. No connection to a robot, microphone or camera.
(() => {
  'use strict';
  const asset = new URL('demo/', document.currentScript.src);
  const holdMs = 1000, checkMs = 860;
  const slides = {
    '09': { initial:'look', box:[96,320,1408,650.61615], h:1060 },
    '12': { initial:'locked', box:[584.3713,154.3731,929.25995,429.39737], h:828 }
  };
  const labels = {
    look: ['遥控', '观看中，Ani 已站稳。点遥控接管。'],
    drive: ['结束遥控', '遥控中。双摇杆已显示，点右侧红色按钮可急停。'],
    locked: ['长按解除', '已急停。请先确认环境安全，按住一秒解除。提前松开可取消。'],
    check: ['正在自检', '正在自检，摇杆保持锁定。'],
    ready: ['结束遥控', '急停已解除。Ani 原地等待新指令。'],
    standby: ['单击急停', '急停已解除。Ani 原地等待新指令。单击可再次急停。']
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Design coordinates within the 844 × 390 camera. Only the four glass controls move.
  // name, x, y, diameter, initial x, duration and stagger (ms)
  const controls = [
    ['direction',30,222,144,-156,500,0],
    ['rotation',670,222,144,856,500,0],
    ['paw',770,82,46,886,424,44],
    ['stop',770,146,46,850,400,0]
  ];
  // Unit-mass spring (k=340, c=28) matches the source prototype. One subtle overshoot.
  const spring = Array.from({length:33},(_,i)=>{
    const t = i/64;
    return i===32 ? 0 : Math.exp(-14*t)*(Math.cos(12*t)+14/12*Math.sin(12*t));
  });
  const frames = new Map();
  function load(mode) {
    if (!frames.has(mode)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = new URL(mode+(mode.startsWith('enter-')?'.png?v=1':'.webp?v=2'), asset).href;
      frames.set(mode, image.decode().then(() => image).catch(() => {
        frames.delete(mode);
        return null;
      }));
    }
    return frames.get(mode);
  }
  function parts() {
    return Promise.all([load('look'), ...controls.map(([name])=>load('enter-'+name))]);
  }
  function flyIn(next, layers, stop) {
    const stage = document.createElement('span');
    stage.className='ani-entry';
    stage.setAttribute('aria-hidden','true');
    stage.style.backgroundImage='url("'+layers[0].src+'")';
    const fixed=document.createElement('span');
    fixed.className='ani-toolbar';
    fixed.style.backgroundImage=next.style.backgroundImage;
    stage.append(fixed);
    next.append(stage);
    fixed.animate([{opacity:0},{opacity:1}],{duration:130,easing:'ease-out'});
    controls.forEach(([name,x,y,d,start,duration,delay],i)=>{
      const el = document.createElement('span');
      el.className='ani-fly ani-fly-'+name;
      Object.assign(el.style,{
        left:x/844*100+'%',top:y/390*100+'%',width:d/844*100+'%',height:d/390*100+'%',
        backgroundImage:'url("'+layers[i+1].src+'")'
      });
      if (name==='stop') el.addEventListener('pointerdown',e=>{
        if (e.isPrimary && e.button===0) { e.preventDefault(); stop.click(); }
      });
      stage.append(el);
      el.animate(spring.map(v=>({transform:'translate3d('+((start-x)*100/d*v)+'%,0,0)'})),
        {duration,delay,fill:'both',easing:'linear'});
    });
    // Fade to the pixel-matched static frame and free all temporary compositing layers.
    const settle=stage.animate([{opacity:1},{opacity:0}],{delay:510,duration:110,fill:'forwards'});
    settle.onfinish=()=>stage.remove();
  }
  const mounted = new Map();
  const memories = new Map();
  function stateFor(key) {
    if (!memories.has(key)) memories.set(key, { mode: slides[key].initial });
    return memories.get(key);
  }
  function change(key, mode) {
    const state = stateFor(key);
    if (state.mode === mode) return;
    state.mode = mode;
    for (const view of mounted.values()) if (view.key === key) view.show(mode);
    // A fixed delay depicts the response in this mock-up only. No previous movement is replayed.
    if (mode === 'check') setTimeout(() => {
      if (state.mode === 'check') change(key,key==='12'?'standby':'ready');
    }, checkMs);
  }
  function mount(host, key) {
    if (mounted.has(host)) return;
    const spec = slides[key], state = stateFor(key);
    const [x,y,w,h] = spec.box;
    const root = document.createElement('div');
    root.className = 'ani-demo';
    root.setAttribute('role','group');
    root.setAttribute('aria-label','手机遥控交互演示');
    root.style.cssText = 'left:'+x/16+'%;top:'+y/spec.h*100+'%;width:'+w/16+'%;height:'+h/spec.h*100+'%';
    function node(tag, name) {
      const v = document.createElement(tag);
      v.className = name;
      root.append(v);
      return v;
    }
    const picture = node('div','ani-change');
    const primary = node('button','ani-pad ani-main');
    // Draw against the visible 144 × 48 pill, independently of the larger touch target.
    const ns = 'http://www.w3.org/2000/svg';
    const ring = document.createElementNS(ns,'svg');
    ring.setAttribute('viewBox','0 0 144 48');
    ring.setAttribute('preserveAspectRatio','none');
    ring.setAttribute('class','ani-outline');
    ring.setAttribute('aria-hidden','true');
    ring.style.setProperty('--hold-ms',holdMs+'ms');
    const path = document.createElementNS(ns,'path');
    // Inset the stroke centre by exactly half its width. Its outer edge follows the pill.
    const stroke = 2.25, inset = stroke / 2, radius = 24 - inset;
    ring.setAttribute('stroke-width',stroke);
    path.setAttribute('d',`M72 ${inset}H120a${radius} ${radius} 0 0 1 0 ${2*radius}H24a${radius} ${radius} 0 0 1 0 ${-2*radius}Z`);
    path.setAttribute('pathLength','1000');
    ring.append(path.cloneNode(),path);
    root.append(ring);
    const stop = node('button','ani-pad ani-stop');
    const live = node('span','ani-announce');
    primary.type = stop.type = 'button';
    stop.setAttribute('aria-label','急停');
    live.setAttribute('role','status');
    live.setAttribute('aria-atomic','true');
    live.setAttribute('aria-live','polite');
    host.append(root);

    let watching = false, press = null, lastMode = null, paint = 0, viewTimer = 0;
    let blockReleaseClick = false, blockedKey = null;
    function warm() {
      if (watching) return;
      watching = true;
      load(state.mode);
      if(key==='09'){
        load('drive');
        load('look');
        if(!reduced.matches) parts();
      }
      load('locked');
      load('check');
      load(key==='12'?'standby':'ready');
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e=>e.isIntersecting)) { warm(); observer.disconnect(); }
    }, {rootMargin:'450px'});
    observer.observe(host);

    function cancel() {
      if (!press) return;
      clearTimeout(press.timer);
      press = null;
      root.classList.remove('is-holding');
      // Keep capture until native pointerup/cancel, so dragging off won't zoom the board.
    }
    function show(mode) {
      cancel();
      const before = lastMode;
      lastMode = mode;
      const seq = ++paint;
      root.dataset.state = mode;
      live.textContent = labels[mode][1];
      primary.setAttribute('aria-label',labels[mode][0]);
      primary.setAttribute('aria-disabled',String(mode === 'check'));
      if (mode === 'locked' && document.activeElement === stop) primary.focus({preventScroll:true});
      stop.hidden = !['drive','ready','standby'].includes(mode);
      if (!before && mode === spec.initial) return;
      warm();
      root.classList.add('is-loading');
      const entering = before==='look' && mode==='drive' && !reduced.matches;
      Promise.all([load(mode), entering ? parts() : null]).then(([image,layers]) => {
        if (seq !== paint || !root.isConnected) return;
        root.classList.remove('is-loading');
        if (!image) {
          root.classList.add('is-unavailable');
          live.textContent = '演示画面未载入，请重试。';
          return;
        }
        root.classList.remove('is-unavailable');
        const next = document.createElement('span');
        next.style.backgroundImage = 'url("'+image.src+'")';
        const animate = before && !reduced.matches && ['look','ready','standby'].includes(mode);
        picture.append(next);
        if (layers && layers.every(Boolean) && !reduced.matches) flyIn(next,layers,stop);
        if (animate)
          next.animate([{opacity:0},{opacity:1}],{duration:180, easing:'ease-out'});
        clearTimeout(viewTimer);
        const clean = () => {
          while (picture.firstChild && picture.firstChild !== next) picture.firstChild.remove();
        };
        if (animate) viewTimer = setTimeout(clean,200);
        else clean();
      });
    }
    function hold(pointer, keyboard) {
      if (press || state.mode !== 'locked' || root.classList.contains('is-unavailable')) return;
      const timer = setTimeout(() => {
        if (!press || !root.isConnected || document.hidden || state.mode !== 'locked') return cancel();
        cancel();
        change(key,'check');
      }, holdMs);
      press = {pointer,keyboard,timer};
      root.classList.add('is-holding');
    }
    // The blue control and the stop button are separate from zoom and swipe.
    for (const ev of ['click','dblclick','pointerdown','pointerup','pointermove','pointercancel','keydown','keyup']) {
      root.addEventListener(ev,e=>{
        if (!ev.startsWith('key') || e.key === ' ' || e.key === 'Enter') e.stopPropagation();
      });
    }
    root.addEventListener('contextmenu', e => e.preventDefault());
    root.addEventListener('pointerenter',warm);
    stop.addEventListener('click', e => {
      e.preventDefault();
      if (['drive','ready','standby'].includes(state.mode)) change(key,'locked');
    });
    primary.addEventListener('click',e=>{
      e.preventDefault();
      if (root.classList.contains('is-unavailable')) { show(state.mode); return; }
      // A long hold can outlast the self-check. Its release must never end the session.
      if (e.detail && blockReleaseClick) { blockReleaseClick = false; return; }
      if (state.mode === 'standby') change(key,'locked');
      else if (state.mode === 'look') change(key,'drive');
      else if (state.mode === 'drive' || state.mode === 'ready') change(key,'look');
      else if (state.mode === 'locked' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        primary.animate([{opacity:.65},{opacity:1}],{duration:160});
    });
    primary.addEventListener('pointerdown',e=>{
      if (!e.isPrimary || e.button!==0) return;
      blockReleaseClick = state.mode==='locked' || state.mode==='check';
      if (state.mode!=='locked') return;
      e.preventDefault();
      primary.setPointerCapture(e.pointerId);
      hold(e.pointerId,null);
    });
    primary.addEventListener('pointermove',e=>{
      if (!press || press.pointer!==e.pointerId) return;
      const b=primary.getBoundingClientRect();
      if (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) cancel();
    });
    for (const ev of ['pointerup','pointercancel','lostpointercapture']) {
      primary.addEventListener(ev,e=>{ if (press && e.pointerId===press.pointer) cancel(); });
    }
    primary.addEventListener('keydown',e=>{
      if (e.key!==' ' && e.key!=='Enter') return;
      if (state.mode==='locked' || state.mode==='check' || e.repeat) {
        e.preventDefault();
        if (!e.repeat) { blockedKey=e.key; hold(null,e.key); }
      }
    });
    primary.addEventListener('keyup',e=>{
      if (e.key===blockedKey) { e.preventDefault(); blockedKey=null; }
      if (e.key===press?.keyboard) cancel();
    });
    primary.addEventListener('blur',()=>{ blockedKey=null; cancel(); });
    mounted.set(host,{key,show,cancel,remove(){
      cancel(); clearTimeout(viewTimer); ++paint; observer.disconnect(); root.remove();
    }});
    show(state.mode);
  }
  const cancelAll = () => mounted.forEach(v=>v.cancel());
  window.addEventListener('blur',cancelAll);
  window.addEventListener('pagehide',cancelAll);
  document.addEventListener('visibilitychange',cancelAll);
  document.addEventListener('pointerdown',e=>{ if (!e.isPrimary) cancelAll(); },true);

  // The reader zooms from the image. Its interactive siblings are independent focus targets.
  for (const key of Object.keys(slides)) {
    const board=document.querySelector('#reader.pandora-story > #p'+key);
    if (!board) continue;
    const art=board.querySelector(':scope > img');
    for (const attr of ['role','aria-haspopup','aria-label','tabindex']) {
      if (board.hasAttribute(attr)) {
        art.setAttribute(attr,board.getAttribute(attr));
        board.removeAttribute(attr);
      }
    }
    board.tabIndex=-1;
    mount(board,key);
  }
  // Inactive metrics stay in the original artwork. Keep native zoom, pan and swipes.
  let metricSerial=0;
  function mountMetrics(host) {
    if (!host || host.querySelector('.ani-metrics')) return;
    const id='turn-metric-'+(++metricSerial);
    const items=[
      ['完成率','顺利掉头的比例'],
      ['耗时','完成掉头所需时间'],
      ['调向次数','额外修正方向的次数']
    ];
    const ring=document.createElementNS('http://www.w3.org/2000/svg','svg');
    ring.setAttribute('viewBox','0 0 656 240');
    ring.setAttribute('class','ani-metrics');
    ring.setAttribute('aria-hidden','true');
    ring.setAttribute('focusable','false');
    ring.innerHTML=`
      <defs>
        <linearGradient id="${id}-wash" x2="0" y2="1">
          <stop stop-color="#c8defc" stop-opacity=".46"/>
          <stop offset="1" stop-color="#e4efff" stop-opacity=".12"/>
        </linearGradient>
        <linearGradient id="${id}-edge" x2="0" y2="1">
          <stop stop-color="#608cd1" stop-opacity=".94"/>
          <stop offset="1" stop-color="#accaea" stop-opacity=".78"/>
        </linearGradient>
      </defs>
      ${items.map(([title,detail],i)=>`
        <g class="ani-metric" transform="translate(${120+i*208} 120)">
          <rect x="-56" y="-20" width="112" height="40" fill="#f9f9f7"/>
          <circle class="ani-ring" r="119.5" fill="url(#${id}-wash)" stroke="url(#${id}-edge)"/>
          <circle class="ani-bead" cy="-119.5" r="3" fill="#658fcd"/>
          <text class="ani-term" y="9">${title}</text>
          <text class="ani-meaning" y="28">${detail}</text>
        </g>`).join('')}`;
    host.append(ring);
    const groups=ring.querySelectorAll('.ani-metric');
    let current=null;
    function highlight(next) {
      if (current===next) return;
      current?.classList.remove('is-active');
      next?.classList.add('is-active');
      current=next;
    }
    function track(event) {
      if (event.pointerType==='touch' || event.buttons) return highlight(null);
      const box=ring.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const x=(event.clientX-box.left)*656/box.width-120;
      const y=(event.clientY-box.top)*240/box.height-120;
      // Resolve the two intersecting arcs by distance to their centres.
      const i=Math.max(0,Math.min(2,Math.round(x/208)));
      highlight(Math.hypot(x-i*208,y)<=120 ? groups[i] : null);
    }
    host.addEventListener('pointermove',track,{passive:true});
    for (const ev of ['pointerleave','pointercancel','pointerdown','wheel']) {
      host.addEventListener(ev,()=>highlight(null),{passive:true});
    }
  }
  mountMetrics(document.querySelector('#reader.pandora-story > #p-usability, #p-usability > .ani-art'));
  const stage=document.querySelector('.ani-deck .ani-stage');
  if (!stage) return;
  // Both gallery previews and zoomed reader pages create a fresh canvas on every turn.
  function update() {
    for (const [el,view] of mounted) {
      if (!el.isConnected) { view.remove(); mounted.delete(el); }
    }
    const canvas=stage.querySelector(':scope > .ani-canvas');
    const url=canvas?.querySelector(':scope > img')?.src || '';
    const match=url.match(/\/pandora\/story\/(?:hd\/)?(09|12)\.webp(?:\?|$)/);
    if (match) mount(canvas,match[1]);
    if (/\/pandora\/story\/(?:hd\/)?usability\.webp(?:\?|$)/.test(url)) mountMetrics(canvas);
  }
  new MutationObserver(update).observe(stage,{childList:true});
  update();
})();
