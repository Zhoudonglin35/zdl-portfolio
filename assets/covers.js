/* A single typographic opening. Keep the original line boxes and fit-text scale. */
(() => {
  'use strict';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const desktop=matchMedia('(hover:hover) and (pointer:fine)');
  const title=document.querySelector('h1[uses="fit-text"]');
  if(title){
    function settle(){ title.classList.add('has-settled'); }
    if(location.hash || scrollY || reduce.matches || document.hidden ||
        performance.getEntriesByType('navigation')[0]?.type==='back_forward')settle();
    window.addEventListener('scroll',settle,{once:true,passive:true});
    window.addEventListener('pagehide',settle,{once:true});
    reduce.addEventListener('change',settle,{once:true});
  }

  // The lead gallery alone responds to a deliberate mouse move. Long-form
  // pages, embedded videos, mobile and keyboard navigation are left still.
  let frame=0, host=null, x=0, y=0, scrollTime=-Infinity;
  function release(){
    cancelAnimationFrame(frame);frame=0;
    if(host)host.style.transform='';
    host=null;
  }
  function tilt(){
    frame=0;
    if(!host)return;
    const r=host.getBoundingClientRect();
    if(!r.width || !r.height || r.height>r.width || host.classList.contains('dragging'))return release();
    const norm=n=>Math.max(-1,Math.min(1,n*2-1));
    const rx=-.60*norm((y-r.top)/r.height),ry=.65*norm((x-r.left)/r.width);
    host.style.transform='perspective(1550px) rotateX('+rx+'deg) rotateY('+ry+'deg) scale(1.004)';
  }
  for(const page of document.querySelectorAll('.page[page-url^="project-"],.page[page-url="pandora"]')){
    const gallery=page.querySelector('gallery-slideshow');
    if(!gallery)continue;
    gallery.classList.add('lead-gallery');
    gallery.addEventListener('pointermove',event=>{
      if(event.pointerType!=='mouse'||event.buttons || !desktop.matches || reduce.matches ||
          performance.now()-scrollTime<150 || event.target.closest('button,video,figcaption'))return release();
      if(host && host!==gallery)release();
      host=gallery;x=event.clientX;y=event.clientY;
      if(!frame)frame=requestAnimationFrame(tilt);
    },{passive:true});
    for(const type of ['pointerleave','pointerdown','focusin','pointercancel'])gallery.addEventListener(type,release);
  }
  window.addEventListener('scroll',()=>{scrollTime=performance.now();if(host)release();},{passive:true});
  window.addEventListener('blur',release);
  reduce.addEventListener('change',release);
  desktop.addEventListener('change',release);
})();
