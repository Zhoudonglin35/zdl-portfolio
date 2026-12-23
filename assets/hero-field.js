// The script is both the small page controller and its same-origin worker.
// Wait for page content and then an idle slot. Never hide the page for setup.
(() => {
  'use strict';
  if (typeof document === 'undefined') {
    startWorker();
    return;
  }
  const source = document.currentScript.src;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, {once:true});
  } else mount();

  function mount() {
    const hero=document.querySelector('[page-url="big-title"]');
    const heading=hero?.querySelector('h1');
    if(!heading) return;
    const motion=matchMedia('(prefers-reduced-motion:no-preference) and (hover:hover) and (pointer:fine)');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const idle=fn=>window.requestIdleCallback ? window.requestIdleCallback(fn,{timeout:550}) : setTimeout(fn,120);
    let visible=false,canvas,worker,still,config='',queued=false,moveFrame=0,mouse;
    const active=()=>visible && !document.hidden;
    const live=()=>active() && motion.matches && worker;
    function layer() {
      const node=document.createElement('canvas');
      node.setAttribute('aria-hidden','true');
      node.style.cssText='position:absolute;display:block;pointer-events:none;z-index:-1;opacity:0';
      hero.style.isolation='isolate';
      hero.prepend(node);
      return node;
    }
    const reveal=()=>{
      canvas.style.transition=reduced.matches?'none':'opacity .38s ease-out';
      canvas.style.opacity='.69';
    };
    function fallback() {
      // Use one modest still on browsers without offscreen drawing.
      worker?.terminate();
      worker=null;
      canvas.remove();
      canvas=layer();
      still=particleLoop(canvas);
      config='';
      schedule();
    }
    function init() {
      canvas=layer();
      if(!window.Worker || !canvas.transferControlToOffscreen) return fallback();
      try {
        worker=new Worker(source,{name:'Portfolio background'});
        worker.onerror=fallback;
        worker.onmessage=reveal;
        const offscreen=canvas.transferControlToOffscreen();
        worker.postMessage({canvas:offscreen},[offscreen]);
      } catch { fallback(); }
    }
    function fit() {
      queued=false;
      if(!active())return;
      const rect=hero.getBoundingClientRect(), title=heading.getBoundingClientRect();
      const w=rect.width,h=rect.height, free=title.top-rect.top;
      const portrait=w<720 || h>w*.8;
      const side=Math.floor(portrait?Math.min(w,free):h);
      if (side<118) {
        if(canvas)canvas.style.display='none';
        worker?.postMessage({pause:true});
        config='';
        return;
      }
      if (!canvas) init();
      const top=portrait?(free-side)/2:0;
      const left=portrait?(w-side)/2:0;
      const span=portrait?side:w;
      // Use more of the available space without increasing the pixel budget.
      const mask=portrait?'none':'linear-gradient(transparent,black 10%,black 40%,rgba(0,0,0,.55) 68%,transparent 99%)';
      Object.assign(canvas.style,{display:'block',left:left+'px',top:top+'px',
        width:span+'px',height:side+'px',maskImage:mask,webkitMaskImage:mask});
      const lite=portrait || (navigator.hardwareConcurrency||4)<4;
      const pixels=still?250000:lite?560000:1160000;
      const density=Math.min(2,Math.max(1.1,devicePixelRatio),Math.sqrt(pixels/(span*side)),2000/span);
      const width=Math.round(span*density),height=Math.round(side*density);
      const count=still?11000:lite?28000:Math.min(76000,Math.round(69000*side/700));
      const key=[width,height,count,motion.matches].join('/');
      if(config===key)return;
      config=key;
      if(still) {
        still.resize(width,height,count);
        still.draw(0,0);
        reveal();
      } else worker.postMessage({width,height,count,animate:motion.matches});
    }
    function schedule() {
      if (!active() || queued)return;
      queued=true;
      requestAnimationFrame(()=>idle(fit));
    }
    function visibility() {
      if(active())schedule();
      else {
        if(moveFrame) cancelAnimationFrame(moveFrame);
        moveFrame=0;
        worker?.postMessage({pause:true});
        config='';
      }
    }
    const resize=new ResizeObserver(schedule);
    resize.observe(hero); resize.observe(heading);
    new IntersectionObserver(([e])=>{visible=e.isIntersecting;visibility();}).observe(hero);
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pageshow',schedule);
    motion.addEventListener('change',schedule);
    function release(){ if(live())worker.postMessage({release:true}); }
    document.documentElement.addEventListener('pointerleave',release);
    window.addEventListener('blur',release);
    function send() {
      moveFrame=0;
      if (!live() || !config)return;
      const r=canvas.getBoundingClientRect(), {clientX:x,clientY:y}=mouse;
      if (y>r.bottom || !r.width) return release();
      worker.postMessage({x:(x-r.left)/r.width,y:(y-r.top)/r.height,
        azimuth:(x/innerWidth-.51)*.34,elevation:(.38-y/innerHeight)*.42});
    }
    window.addEventListener('pointermove',e=>{
      if (!live() || !config || e.pointerType!=='mouse' || e.buttons)return;
      mouse=e;
      if(!moveFrame)moveFrame=requestAnimationFrame(send);
    },{passive:true});
  }

  function startWorker() {
    let loop, timer, slow=0, last=0, yaw=0, pitch=0, targetX=0,targetY=0;
    let enabled=false, shown=false, key='';
    function schedule() {
      if(enabled && !timer)timer=setTimeout(frame,0);
    }
    function frame() {
      timer=0;
      if(!enabled)return;
      const now=performance.now(),dt=last?Math.min(70,now-last):16;
      last=now;
      const ease=1-Math.exp(-dt/161);
      yaw+=(targetX-yaw)*ease;
      pitch+=(targetY-pitch)*ease;
      loop.relax(dt);
      const moving=loop.active() || Math.abs(targetX-yaw)+Math.abs(targetY-pitch)>.00038;
      if (!moving){yaw=targetX;pitch=targetY;last=0;}
      loop.draw(yaw,pitch);
      const cost=performance.now()-now;
      slow=slow*.8+cost*.2;
      if(moving)timer=setTimeout(frame,Math.max(1,(slow>19?33:16.7)-cost));
    }
    self.onmessage=({data:m})=>{
      if (m.canvas) {loop=particleLoop(m.canvas);return;}
      if (m.pause || m.width) {
        clearTimeout(timer);timer=0;last=0;
        enabled=false;
        targetX=targetY=yaw=pitch=0;
        loop.reset();
        if(m.pause)return;
        const next=[m.width,m.height,m.count].join('/');
        if(next!==key) {
          loop.resize(m.width,m.height,m.count);
          key=next;
        }
        enabled=m.animate;
        if(enabled && !shown){yaw=-.084;pitch=.052;}
        loop.draw(yaw,pitch);
        if(!shown){shown=true;self.postMessage('ready');if(enabled)schedule();}
        return;
      }
      if(!enabled)return;
      if(m.release){targetX=targetY=0;}
      else {
        targetX=m.azimuth;targetY=m.elevation;
        loop.stir(m.x,m.y,performance.now());
      }
      schedule();
    };
  }

function particleLoop(canvas) {
  'use strict';
  const {sin,cos,PI,min,max,sqrt,abs,exp,floor}=Math, tau=2*PI;
  const ctx=canvas.getContext('2d',{alpha:false});
  const clamp=x=>min(1,max(0,x));
  let image, rgb, flux, stride, cloud, size, gain;
  // A rolling oval cross-section. Cache the surface on a small periodic
  // lattice, then distribute grains across it with continuous random UVs.
  function seed(count) {
    const U=144,V=52, step=U*3;
    const mesh=new Float32Array((U+1)*(V+1)*3);
    let j=0, state=8361;
    function rand(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;}
    for(let b=0;b<=V;b++)for(let f=0;f<=U;f++) {
      const u=tau*f/U, v=tau*b/V;
      const wave=sin(2*u+.45), twist=u-2.51+.28*sin(2*u-.7);
      const radial=.705-.032*wave-.033*cos(4*u-.44)+.014*sin(3*u-.6);
      const thick=.925+.12*sin(2*u+1.73)-.07*cos(3*u+1);
      const A=.321*cos(v)*thick, B=0.14*sin(v)*thick;
      const r=radial+A*cos(twist)-B*sin(twist);
      const h=0.23*sin(2*u-.7)+A*sin(twist)+B*cos(twist)+.045*sin(3*u+.3);
      const x=r*cos(u)*1.12, y=r*sin(u)*0.89;
      const X=x*cos(0.73)-y*sin(0.73), Y=x*sin(0.73)+y*cos(0.73);
      const Z=h+.42*X, proj=1/(1-Z*.095);
      mesh[j++]=-proj*(.85*X+0.53*h+.105*Y);
      mesh[j++]=-proj*(Y-.20*h+.12*X);
      mesh[j++]=Z;
    }
    const a=new Float32Array(12*count);
    const du=[0,0,0],dv=[0,0,0];
    for(let i=0;i<a.length;i+=12) {
      const u=rand()*U,v=rand()*V,ix=u|0,iy=v|0;
      const rx=u-ix,ry=v-iy,k=3*(iy*(U+1)+ix);
      const s=rand(), spread=.002+.032*s**3+.35*s**19;
      for(let d=0;d<3;d++) {
        const p=k+d, origin=mesh[p], dx=mesh[p+3]-origin,dy=mesh[p+step+3]-origin;
        const dxy=mesh[p+step+6]-origin-dx-dy;
        du[d]=dx+dxy*ry;
        dv[d]=dy+dxy*rx;
        a[i+d]=origin+rx*du[d]+ry*dy+(rand()+rand()-1)*spread;
      }
      const nx=du[1]*dv[2]-du[2]*dv[1],ny=du[2]*dv[0]-du[0]*dv[2],nz=du[0]*dv[1]-du[1]*dv[0];
      const inv=1/sqrt(nx*nx+ny*ny+nz*nz);
      a[i+3]=nx*inv; a[i+4]=ny*inv; a[i+5]=nz*inv;
      const l=clamp(.55+.33*cos(tau*u/U-.42)+.31*sin(2*tau*(v/V-u/U))+.17*cos(4*tau*u/U+.65));
      a[i+6]=(.235+1.04*l*l)*(.35+rand()**2*1.5)*(1-.65*s**6);
      a[i+7]=rand()>.902 ? .72+2.11*rand()**2 : 0;
      a[i+8]=rand();
      a[i+9]=rand();
      a[i+10]=rand()-.5;
      a[i+11]=rand()-.5;
    }
    return a;
  }
  // Additive luminance only. Identical channels from graphite to white.
  const tones=new Uint32Array(2048);
  for(let i=0;i<tones.length;i++){
    const gray=25+Math.round(224*(1-exp(-i/1090)));
    tones[i]=0xff000000 | (gray*0x010101);
  }
  function resize(width,height,count) {
    stride=canvas.width=width;
    canvas.height=height;
    image=ctx.createImageData(width,height);
    rgb=new Uint32Array(image.data.buffer);
    flux=new Uint32Array(width*height);
    size=sqrt(width*height)*.4155;
    gain=4*size*size/count;
    if(!cloud || cloud.length!==count*12)cloud=seed(count);
  }
  // Accumulate the wake only in the cells crossed by each stroke. The
  // particles sample this small displacement field at their projected depth.
  const N=52, xFlow=new Float32Array(N*N), yFlow=new Float32Array(N*N);
  let lastPoint=null, strength=0;
  function stir(x,y,now) {
    const prev=lastPoint;
    lastPoint={x,y,now};
    if(!prev || now-prev.now>105)return;
    const dx=x-prev.x, dy=y-prev.y, len=sqrt(dx*dx+dy*dy);
    if(len<.0001 || len>.45)return;
    const speed=min(1,len*12), radius=N*(.102+.066*speed);
    const steps=Math.ceil(len*32), amp=min(.051,len*.75)/steps;
    const ux=dx/len, uy=dy/len;
    for(let s=1;s<=steps;s++){
      const cx=(prev.x+dx*s/steps)*N,cy=(prev.y+dy*s/steps)*N;
      for(let j=max(0,floor(cy-radius));j<min(N,cy+radius);j++){
        for(let i=max(0,floor(cx-radius));i<min(N,cx+radius);i++){
          const rx=(i-cx)/radius,ry=(j-cy)/radius;
          const d=1-rx*rx-ry*ry;
          if(d<=0)continue;
          const k=j*N+i, f=amp*d*d;
          // Curled edges follow a stroke while its centre follows the hand.
          xFlow[k]=max(-.112,min(.112,xFlow[k]+f*(ux+rx*.84-ry*1.8)));
          yFlow[k]=max(-.112,min(.112,yFlow[k]+f*(uy+ry*.84+rx*1.8)));
          strength=1;
        }
      }
    }
  }
  function relax(ms) {
    if(!strength)return;
    const damping=exp(-ms/245);
    strength*=damping;
    if(strength<.002){reset();return;}
    for(let i=0;i<xFlow.length;i++) { xFlow[i]*=damping; yFlow[i]*=damping; }
  }
  function reset() {lastPoint=null; strength=0; xFlow.fill(0); yFlow.fill(0);}
  function draw(azimuth,elevation) {
    const w=stride, h=image.height, a=cloud, wide=w!==h;
    flux.fill(0);
    const ca=cos(.17+azimuth),sa=sin(.17+azimuth),ce=cos(elevation-.34),se=sin(elevation-.34);
    const scale=max(.55,size/312);
    const factor=4*14*gain, gridScale=N/w, gridY=N/h;
    for(let i=0;i<a.length;i+=12) {
      let x=a[i]*ca+a[i+2]*sa;
      let z=a[i+2]*ca-a[i]*sa;
      let y=a[i+1]*ce-z*se;
      z=z*ce+a[i+1]*se;
      const facing=(a[i+5]*ca-a[i+3]*sa)*ce+a[i+4]*se;
      const rim=1/(1+28*facing*facing);
      // Project along the long diagonal; the far end narrows towards the
      // masthead, with the near fold occupying the lower right of the hero.
      let px,py;
      if(wide) {
        const along=x*.78+y*.626, across=y*.78-x*.626;
        px=w*(.535+.429*along-.025*across);
        py=h*(.431+.306*along+.288*across*(.87+.31*along)+.026*z);
      } else {
        px=w*.5+(x*.956-y*.293)*size;
        py=h*.5+(y*.956+x*.293)*size;
      }
      let wake=0;
      if(strength>0) {
        const gx=px*gridScale, gy=py*gridY;
        if(gx>=0 && gy>=0 && gx<N-1 && gy<N-1){
          const bx=gx|0, by=gy|0, k=by*N+bx;
          if(xFlow[k] || yFlow[k] || xFlow[k+N+1] || yFlow[k+N+1]){
            const tx=gx-bx,ty=gy-by;
            const a00=(1-tx)*(1-ty),a01=tx*(1-ty),a10=(1-tx)*ty,a11=tx*ty;
            const dx=xFlow[k]*a00+xFlow[k+1]*a01+xFlow[k+N]*a10+xFlow[k+N+1]*a11;
            const dy=yFlow[k]*a00+yFlow[k+1]*a01+yFlow[k+N]*a10+yFlow[k+N+1]*a11;
            const offset=(.45+.82*a[i+9]+.32*z);
            px+=(dx+dy*a[i+10]*.9)*offset*w*.78;
            py+=(dy+dx*a[i+11]*.9)*offset*h;
            wake=min(1,(abs(dx)+abs(dy))*12);
          }
        }
      }
      if(px<8 || py<8 || px>w-9 || py>h-9)continue;
      const ix=px|0,iy=py|0, fx=px-ix,fy=py-iy,p=iy*w+ix;
      const k=a[i+6]*(1.02+.35*z+wake*.58);
      const t=k*factor*(.62+rim*7.9);
      flux[p]+=t*(1-fx)*(1-fy);
      flux[p+1]+=t*fx*(1-fy);
      flux[p+w]+=t*(1-fx)*fy;
      flux[p+w+1]+=t*fx*fy;
      if(a[i+7]>0) {
        const rad=a[i+7]*scale+.6, inv=1/(rad*rad);
        const b=min(1500,k*660+58);
        for(let j=floor(py-rad)+1;j<py+rad;j++){
          for(let q=floor(px-rad)+1;q<px+rad;q++){
            const d=((q-px)**2+(j-py)**2)*inv;
            if(d<1)flux[j*w+q]+=b*(1-d)*(1-d)*(.85+.3*a[i+8]);
          }
        }
      }
    }
    for(let j=0;j<flux.length;j++) {
      const v=flux[j];
      rgb[j]=tones[min(v,2047)];
    }
    ctx.putImageData(image,0,0);
  }
  return {draw,resize,stir,relax,reset,active:()=>strength!==0};
}

})();
