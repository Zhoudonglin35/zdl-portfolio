/* Shared motion for both portfolio viewers. Nothing intercepts scroll or wheel. */
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const enabled = () => !reduce.matches && !!Element.prototype.animate;
  const ease = 'cubic-bezier(.22,.82,.24,1)';
  const shift = px => 'translate3d('+px+'px,0,0)';
  const slides = new WeakMap();
  const active = new Map();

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
  function turn(target, direction) {
    if(!target || !direction || !enabled())return;
    const a=target.animate([{opacity:.42,transform:shift(direction*Math.min(70,innerWidth*.09))},
      {opacity:1,transform:'none'}],{duration:216,easing:ease});
    slides.set(target,a);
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
        else if(start && enabled())slides.set(target,target.animate({transform:[start,'none']},{duration:228,easing:ease}));
      });
    panel.addEventListener('close',()=>{cancel();reset(panel);});
    panel.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key.startsWith('Arrow'))cancel();});
    stage.addEventListener('click',()=>{if(!panel.classList.contains('returning'))reset(panel);},true);
  }
  reduce.addEventListener('change',()=>{
    for(const panel of active.keys()) {
      if(panel.classList.contains('returning'))panel.close();
      reset(panel);
    }
  });
  window.PortfolioMotion={drag,viewerDrag,open,close,turn,reset,enabled,shift,ease};
})();
