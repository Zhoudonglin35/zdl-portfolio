/* A single typographic opening. Keep the original line boxes and fit-text scale. */
(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const title=document.querySelector('h1[uses="fit-text"]');
  if(title){
    const header=document.querySelector('.pinned-top');
    function settle(){
      title.classList.remove('intro-paused');
      title.classList.add('has-settled');
      window.removeEventListener('scroll',onScroll);
    }
    function onScroll(){
      if(scrollY<=1)return;
      window.removeEventListener('scroll',onScroll);
      // Let a small early wheel movement finish the type instead of cutting
      // it off. Never speed up the independent, reversible scroll track.
      if(scrollY>innerHeight*.35 || !title.getAnimations)return settle();
      for(const group of [title,header]){
        for(const a of group?.getAnimations({subtree:true}) || []){
          if(a.animationName==='letter-in' || a.animationName==='masthead-in' ||
             a.animationName==='line-settle')a.playbackRate=5;
        }
      }
      setTimeout(settle,370);
    }
    if(location.hash || scrollY>1 || reduce.matches ||
        performance.getEntriesByType('navigation')[0]?.type==='back_forward')settle();
    else {
      if(document.hidden){
        title.classList.add('intro-paused');
        document.addEventListener('visibilitychange',()=>title.classList.remove('intro-paused'),{once:true});
      }
      window.addEventListener('scroll',onScroll,{passive:true});
      window.addEventListener('pagehide',settle,{once:true});
      reduce.addEventListener('change',settle,{once:true});
    }
  }

  // Refract a small copy of the type only. Keep the real heading selectable,
  // and sample each baseline after the responsive fit and entrance finish.
  function glassType(gsap){
    const lines=[...title.querySelectorAll('.title-line')];
    const controller=new AbortController();
    const options={passive:true,signal:controller.signal};
    const lens=document.createElement('div');
    lens.className='type-lens';
    lens.inert=true;
    lens.setAttribute('aria-hidden','true');
    const optic=document.createElement('div'), print=document.createElement('div');
    optic.className='lens-optic';
    print.className='lens-print';
    const area=document.createElement('div');
    area.className='lens-print-area';
    area.append(print);
    optic.append(area);
    lens.append(optic);
    const replicas=lines.map(line=>{
      const cell=document.createElement('span');
      cell.textContent=line.textContent;
      print.append(cell);
      return cell;
    });
    let built=false,shown=false,radius=0,lastScroll=-Infinity;
    // The displacement tapers to zero at the rim so the letter contours
    // join exactly. One tiny lookup texture, generated on the first hover.
    function build(){
      const n=128, canvas=document.createElement('canvas');
      canvas.width=canvas.height=n;
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      const field=ctx.createImageData(n,n);
      for(let i=0;i<n*n;i++){
        const x=((i%n)+.5)*2/n-1,y=(Math.floor(i/n)+.5)*2/n-1;
        const bend=100*Math.max(0,1-(x*x+y*y)**2);
        field.data[4*i]=128-x*bend;
        field.data[4*i+1]=128-y*bend;
        field.data[4*i+3]=255;
      }
      ctx.putImageData(field,0,0);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('width','0');
      svg.setAttribute('height','0');
      svg.innerHTML='<defs><filter id="zdl-glass" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">'+
        '<feImage width="100%" height="100%" preserveAspectRatio="none" result="field"/>'+
        '<feDisplacementMap in="SourceGraphic" in2="field" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
      svg.querySelector('feImage').setAttribute('href',canvas.toDataURL());
      lens.append(svg);
      document.body.append(lens);
      built=true;
    }
    const point={x:0,y:0};
    function draw(){
      const x=point.x-radius,y=point.y-radius;
      lens.style.transform='translate3d('+x+'px,'+y+'px,0)';
      print.style.transform='translate3d('+(-x)+'px,'+(-y)+'px,0)';
    }
    const follow={duration:.21,ease:'power3.out',onUpdate:draw};
    const followX=gsap.quickTo(point,'x',follow), followY=gsap.quickTo(point,'y',follow);
    function hide(){
      if(!shown)return;
      shown=false;
      gsap.to(lens,{opacity:0,duration:.16,overwrite:true,ease:'power2.out',
        onComplete:()=>{lens.hidden=true;}});
    }
    function reset(){
      lastScroll=performance.now();
      if(!shown && (!built || lens.hidden))return;
      shown=false;
      gsap.killTweensOf(lens);
      lens.hidden=true;
    }
    function show(x,y){
      if(!built)build();
      if(!built)return;
      const type=getComputedStyle(title);
      const rects=lines.map(line=>line.getBoundingClientRect());
      radius=Math.round(Math.max(56,Math.min(102,parseFloat(type.fontSize)*.49)));
      lens.style.width=lens.style.height=radius*2+'px';
      lens.querySelector('feDisplacementMap').setAttribute('scale',radius*.68);
      for(const prop of ['fontFamily','fontSize','fontWeight','lineHeight','letterSpacing','color']){
        print.style[prop]=type[prop];
      }
      replicas.forEach((cell,i)=>{
        cell.style.left=rects[i].left+'px';
        cell.style.top=rects[i].top+'px';
        cell.style.transform=title.style.transform;
      });
      point.x=x;point.y=y;draw();
      lens.hidden=false;
      shown=true;
      gsap.fromTo(lens,{opacity:0},{opacity:1,duration:.22,ease:'power2.out',overwrite:true});
      gsap.fromTo(optic,{scale:.72},{scale:1,duration:.35,ease:'power3.out',overwrite:true});
    }
    title.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse' || e.buttons || !e.target.closest('.title-line') ||
          performance.now()-lastScroll<120 || document.querySelector('dialog[open]'))return hide();
      if(!shown){
        if(title.getAnimations?.({subtree:true}).some(a=>a.animationName==='letter-in'))return;
        show(e.clientX,e.clientY);
        return;
      }
      followX(e.clientX,point.x);
      followY(e.clientY,point.y);
    },options);
    for(const type of ['pointerdown','pointerleave','pointercancel'])title.addEventListener(type,hide,options);
    for(const type of ['scroll','resize','blur'])window.addEventListener(type,reset,options);
    document.addEventListener('portfolio-preview',reset,options);
    return ()=>{
      controller.abort();
      gsap.killTweensOf([lens,optic,point]);
      lens.remove();
    };
  }

  // Only the lead photograph moves, inside the existing crop. The controls,
  // labels and the parent slide's own drag transform stay independent.
  const covers=Array.from(document.querySelectorAll('.page[page-url^="project-"],.page[page-url="pandora"]'),
    page=>page.querySelector('gallery-slideshow')).filter(Boolean);
  if(!covers.length)return;
  for(const gallery of covers)gallery.classList.add('lead-gallery');
  window.PortfolioMotion?.onDesktop?.('gsap',gsap=>{
    const controller=new AbortController();
    const options={passive:true,signal:controller.signal};
    const disposeGlass=title ? glassType(gsap) : null;
    const settling=new Set();
    let frame=0, current, pointer, pauseUntil=0;
    function clear(image){
      gsap.killTweensOf(image);
      gsap.set(image,{clearProps:'transform'});
      settling.delete(image);
    }
    function release(){
      cancelAnimationFrame(frame);frame=0;
      if(!current)return;
      const {image}=current;
      current=null;
      settling.add(image);
      gsap.to(image,{xPercent:0,yPercent:0,scale:1,duration:.42,ease:'power3.out',
        overwrite:true,onComplete:()=>clear(image)});
    }
    function reset(){
      release();
      for(const image of settling)clear(image);
    }
    function follow(){
      frame=0;
      const {image,gallery,x,y}=pointer;
      const rect=gallery.getBoundingClientRect();
      if(!rect.height || rect.height>rect.width || gallery.classList.contains('dragging') ||
         image.closest('[hidden],[inert]'))return release();
      if(current?.image!==image){
        release();
        settling.delete(image);
        gsap.killTweensOf(image);
        const tween={duration:.44,ease:'power3.out'};
        gsap.to(image,{...tween,scale:1.018});
        current={image,x:gsap.quickTo(image,'xPercent',tween),y:gsap.quickTo(image,'yPercent',tween)};
      }
      // Less than half of the extra crop on either side, even at the corners.
      current.x((.5-(x-rect.left)/rect.width)*.8);
      current.y((.5-(y-rect.top)/rect.height)*.8);
    }
    for(const gallery of covers){
      gallery.addEventListener('pointermove',e=>{
        if(e.pointerType!=='mouse' || e.buttons || performance.now()<pauseUntil ||
           e.target.closest('button,video,figcaption'))return release();
        const image=e.target.closest('.ani-art') || e.target.closest('media-item > img');
        if(!image || image.querySelector('video'))return release();
        pointer={image,gallery,x:e.clientX,y:e.clientY};
        if(!frame)frame=requestAnimationFrame(follow);
      },options);
      for(const type of ['pointerleave','pointerdown','pointercancel','focusin','keydown']){
        gallery.addEventListener(type,release,options);
      }
    }
    window.addEventListener('scroll',()=>{pauseUntil=performance.now()+120;if(current || frame)release();},options);
    window.addEventListener('blur',reset,options);
    document.addEventListener('portfolio-preview',reset,options);
    document.addEventListener('visibilitychange',reset,options);
    return ()=>{controller.abort();reset();disposeGlass?.();};
  });
})();
