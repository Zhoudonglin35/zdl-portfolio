// A silver halftone surface behind the opening headline. No scroll animation.
(() => {
  'use strict';
  const hero = document.querySelector('[page-url="big-title"]');
  const heading = hero?.querySelector('h1');
  if (!heading) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;pointer-events:none;display:block;z-index:-1';
  hero.style.isolation = 'isolate';
  hero.prepend(canvas);

  const motion = matchMedia('(prefers-reduced-motion:no-preference) and (hover:hover) and (pointer:fine)');
  const tau = 2*Math.PI;
  const {min,max,floor}=Math;
  const clamp = x => max(0,min(1,x));
  function shade(t) { t=clamp(t); return t*t*(3-2*t); }
  let raster, pixels, scale;
  let surface, radius, side, dotSize, mobile, fade, frame=0, last=0, visible=false;
  let pitch=0, yaw=0, toPitch=0, toYaw=0, mx=0, my=0, force=0, touched=-Infinity;

  // Points sampled on tilted parallels. The tapered sampling at the poles
  // preserves the fine ribs even on a smaller screen.
  function mesh(rows) {
    const points=[];
    for (let j=0;j<rows;j++) {
      const a = Math.PI*((j+.5)/rows-.5);
      const ring = Math.cos(a), count = 4*Math.round(rows*.50*Math.sqrt(ring));
      for (let i=0;i<count;i++) {
        const t = i*tau/count;
        const lat = a+.095*ring*Math.sin(2*t+.72*a);
        const lon = t+.25*Math.sin(2*a);
        const depth = Math.cos(lat);
        points.push(depth*Math.sin(lon),Math.sin(lat),depth*Math.cos(lon));
      }
    }
    return new Float32Array(points);
  }

  function paint() {
    pixels.fill(0);
    const width=raster.width;
    const cp=Math.cos(pitch-.48), sp=Math.sin(pitch-.48);
    const cy=Math.cos(yaw), sy=Math.sin(yaw);
    const cr=Math.cos(.64+yaw*.17), sr=Math.sin(.64+yaw*.17);
    const half=side*.5;
    for (let i=0;i<surface.length;i+=3) {
      const X=surface[i], Y=surface[i+1], Z=surface[i+2];
      const u=X*cy+Z*sy, z=Z*cy-X*sy;
      const v=Y*cp-z*sp, depth=Y*sp+z*cp;
      if (depth<.045) continue;
      let x=u*cr-v*sr, y=u*sr+v*cr;
      let energy=0;
      if(force>.001) {
        const dx=x-mx, dy=y-my;
        const weight=clamp(1-(dx*dx+dy*dy)/.24);
        energy=weight*weight*force;
        x+=energy*(dx*.55-dy*.23);
        y+=energy*(dy*.55+dx*.23);
      }
      const light=clamp(x*.48-y*.75+depth*.46);
      const sheen=light*light*light*light;
      const rim=shade((depth-.045)/.32);
      const band=shade((.28-Y)*1.7);
      const intensity=(.14+.18*band+.59*sheen+.22*energy)*rim*
        (mobile ? .84 : 1-.88*shade((y-fade+.32)/.60));
      if(intensity<.036) continue;
      // Stamp softly antialiased dots into one reusable buffer. A single
      // upload avoids issuing thousands of separate path calls per frame.
      const cx=(half+x*radius)*scale-.5, cy0=(half+y*radius)*scale-.5;
      const r=dotSize*scale*(.43+.76*intensity);
      const edge=r+.50, opacity=(.105+.61*intensity)*255;
      for(let j=floor(cy0-edge)+1;j<cy0+edge;j++) {
        const dy=j-cy0;
        for(let k=floor(cx-edge)+1;k<cx+edge;k++) {
          const dx=k-cx, cover=(edge*edge-dy*dy-dx*dx)/(2*r);
          if(cover<=0) continue;
          const idx=(j*width+k)*4;
          // A highlight never stacks with its neighbours at the poles.
          const alpha=opacity*min(1,cover);
          if(pixels[idx+3]>=alpha) continue;
          pixels[idx]=197; pixels[idx+1]=208; pixels[idx+2]=220; pixels[idx+3]=alpha;
        }
      }
    }
    ctx.putImageData(raster,0,0);
  }

  function fit() {
    const box=hero.getBoundingClientRect();
    const w=box.width, h=box.height;
    const title=heading.getBoundingClientRect();
    const free=title.top-box.top;
    mobile=w<720 || h>w*.8;
    const d=mobile ? Math.min(w*.78,free*.85) : Math.min(w*.43,h*.72);
    if (d<95) {canvas.hidden=true;canvas.style.display='none';return;}
    canvas.hidden=false;
    canvas.style.display='block';
    radius=d*.5;
    side=Math.ceil(d*1.13);
    const top=mobile ? (free-side)/2 : Math.min((h-side)/2,Math.max(0,h*.018));
    const left=Math.min(w-side,(mobile ? .50 : .75)*w-side/2);
    fade=(free+title.height/3-top-side/2)/radius;
    Object.assign(canvas.style,{left:left+'px',top:top+'px',width:side+'px',height:side+'px'});
    const px=Math.min(1400,Math.ceil(side*Math.min(2,devicePixelRatio||1)));
    canvas.width=canvas.height=px;
    scale=px/side;
    raster=ctx.createImageData(px,px);
    pixels=raster.data;
    const rows=Math.round(Math.max(50,Math.min(106,d*.183)));
    dotSize=radius*Math.PI/rows*.185;
    surface=mesh(rows);
    toPitch=toYaw=pitch=yaw=force=last=0;
    touched=-Infinity;
    paint();
  }

  function tick(now) {
    frame=0;
    if (!motion.matches || !visible || document.hidden || !surface) return;
    const dt=last ? Math.min(45,now-last) : 16;
    last=now;
    const gain=1-Math.exp(-dt/122);
    pitch+=(toPitch-pitch)*gain;
    yaw+=(toYaw-yaw)*gain;
    const target=now-touched<65 ? 1 : 0;
    force+=(target-force)*(1-Math.exp(-dt/(target ? 44 : 125)));
    const moving=Math.abs(toPitch-pitch)+Math.abs(toYaw-yaw)>.0005 || force>.002 || target;
    if(!moving){pitch=toPitch; yaw=toYaw; force=last=0;}
    paint();
    if(moving) frame=requestAnimationFrame(tick);
  }

  function release() {
    touched=-Infinity;
    toPitch=toYaw=0;
    if (!frame && (force || yaw || pitch)) frame=requestAnimationFrame(tick);
  }
  function track(e) {
    if (!visible || !motion.matches || e.pointerType!=='mouse' || e.buttons || canvas.hidden) return;
    const box=canvas.getBoundingClientRect();
    if (e.clientY>box.bottom+radius*.5) return release();
    mx=(e.clientX-box.left-side/2)/radius;
    my=(e.clientY-box.top-side/2)/radius;
    toYaw=.52*(e.clientX/innerWidth-.5);
    toPitch=-.34*(e.clientY/innerHeight-.4);
    if(mx*mx+my*my<2.2) touched=performance.now();
    if(!frame) frame=requestAnimationFrame(tick);
  }
  const resize = new ResizeObserver(fit);
  resize.observe(hero);
  resize.observe(heading);
  new IntersectionObserver(([entry]) => {
    visible=entry.isIntersecting;
    release();
  }).observe(hero);
  window.addEventListener('pointermove',track,{passive:true});
  document.documentElement.addEventListener('pointerleave',release);
  window.addEventListener('blur',release);
  document.addEventListener('visibilitychange',release);
  motion.addEventListener('change',fit);
})();
