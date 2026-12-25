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

  // Only the lead photograph moves, inside the existing crop. The controls,
  // labels and the parent slide's own drag transform stay independent.
  const covers=Array.from(document.querySelectorAll('.page[page-url^="project-"],.page[page-url="pandora"]'),
    page=>page.querySelector('gallery-slideshow')).filter(Boolean);
  if(!covers.length)return;
  for(const gallery of covers)gallery.classList.add('lead-gallery');
  window.PortfolioMotion?.onDesktop?.('gsap',gsap=>{
    const controller=new AbortController();
    const options={passive:true,signal:controller.signal};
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
    return ()=>{controller.abort();reset();};
  });
})();
