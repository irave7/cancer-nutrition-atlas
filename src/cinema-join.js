/* Two match cuts, sampled before the player redraws its existing canvases. */
(() => {
  'use strict';
  const clamp = n => Math.max(0,Math.min(1,n));
  const ease = n => {const t=clamp(n);return t*t*(3-2*t);};
  const mix = (a,b,f) => a+(b-a)*f;

  function plotRect(canvas,stage,logicalHeight,area) {
    const canvasBox=canvas.getBoundingClientRect(),stageBox=stage.getBoundingClientRect();
    const scale=Math.min(canvasBox.width/960,canvasBox.height/logicalHeight);
    return {
      x:canvasBox.left-stageBox.left+(canvasBox.width-960*scale)/2+area[0]*scale,
      y:canvasBox.top-stageBox.top+(canvasBox.height-logicalHeight*scale)/2+area[1]*scale,
      w:area[2]*scale,h:area[3]*scale
    };
  }
  function capture(surface,stage,rect) {
    if(!surface||surface.hidden||!surface.width||rect.w<2||rect.h<2)return null;
    const host=stage.getBoundingClientRect(),box=surface.getBoundingClientRect();
    if(box.width<2||box.height<2)return null;
    const rx=surface.width/box.width,ry=surface.height/box.height;
    const shot=document.createElement('canvas');
    shot.width=Math.max(1,Math.round(rect.w*rx));shot.height=Math.max(1,Math.round(rect.h*ry));
    const g=shot.getContext('2d');
    g.drawImage(surface,(rect.x+host.left-box.left)*rx,(rect.y+host.top-box.top)*ry,
      rect.w*rx,rect.h*ry,0,0,shot.width,shot.height);
    return shot;
  }
  function featherImage(shot) {
    const c=shot.getContext('2d'),w=shot.width,h=shot.height;
    c.save();c.globalCompositeOperation='destination-in';
    for(const [x,y] of [[w,0],[0,h]]) {
      const gradient=c.createLinearGradient(0,0,x,y);
      for(const [stop,a] of [[0,0],[.06,1],[.94,1],[1,0]])gradient.addColorStop(stop,'rgba(0,0,0,'+a+')');
      c.fillStyle=gradient;c.fillRect(0,0,w,h);
    }
    c.restore();
  }

  // A sheet turns about its top edge. Each narrow strip retains the actual
  // type and ink of the outgoing Monday / Tuesday calendar.
  function turnCalendar(c,shot,from,to,t) {
    const progress=ease(t),cx=mix(from.x+from.w/2,to.x+to.w/2,progress*.85);
    const hinge=mix(from.y,to.y,progress*.88),w=mix(from.w,to.w,progress*.68);
    const h=from.h,rows=32;
    c.save();c.globalAlpha=1-ease((t-.49)/.45);
    function edge(v){
      const angle=1.44*progress+.47*Math.sin(Math.PI*.50*v)*Math.sin(Math.PI*progress);
      const depth=v*Math.sin(angle);
      return {width:w*(1+.115*depth),y:hinge+v*h*Math.cos(angle)-h*.085*progress};
    }
    // The strips follow the same curve on consecutive scan lines. A half-pixel
    // overlap avoids hairline seams at fractional output DPRs.
    for(let i=0;i<rows;i++){
      const v=i/rows,a=edge(v),b=edge((i+1)/rows),dw=(a.width+b.width)/2;
      const dy=Math.min(a.y,b.y),dh=Math.max(.15,Math.abs(b.y-a.y))+.5;
      const dx=cx-dw/2;
      c.drawImage(shot,0,v*shot.height,shot.width,shot.height/rows,dx,dy,dw,dh);
      const shade=.15*Math.sin(Math.PI*progress)*v*v;
      if(shade>.002){c.fillStyle='rgba(30,65,53,'+shade+')';c.fillRect(dx,dy,dw,dh);}
    }
    c.restore();
  }
  function enterRecord(c,shot,from,to,t) {
    const p=ease(t),width=from.w*(1+.34*p),height=from.h*(1+.34*p);
    const fx=.68,fy=.43;
    const pivotX=mix(from.x+from.w*fx,to.x+to.w*fx,p*.38);
    const pivotY=mix(from.y+from.h*fy,to.y+to.h*fy,p*.38);
    c.save();c.globalAlpha=1-ease((t-.20)/.78);
    c.drawImage(shot,pivotX-width*fx,pivotY-height*fy,width,height);c.restore();
  }

  window.createEvidenceJoin=(stage,deckName)=>{
    let overlay=null,raf=0;
    function stop(){
      if(raf)cancelAnimationFrame(raf);
      raf=0;overlay?.remove();overlay=null;
    }
    document.addEventListener('pointerdown',stop,{passive:true});
    document.addEventListener('keydown',stop,{passive:true,capture:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
    window.addEventListener('resize',stop,{passive:true});
    const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
    motion.addEventListener('change',()=>{if(motion.matches)stop();});

    function begin(fromId,toId,previousArtCanvas,previousFilmCanvas,reduced) {
      stop();
      const calendar=deckName==='national'&&+fromId===4&&+toId===5;
      const record=deckName==='fujian'&&+fromId===1&&+toId===2;
      if((!calendar&&!record)||reduced||motion.matches||document.hidden||!previousArtCanvas)return;
      const bounds=stage.getBoundingClientRect(),w=bounds.width,h=bounds.height;
      if(w<2||h<2)return;
      const compact=matchMedia('(max-width:700px) and (orientation:portrait)').matches;
      const portrait=h>w*1.1;
      // This aperture stays within the photograph. Its feathered edges let
      // the new policy title be legible from the very first transition frame.
      const from=calendar?plotRect(previousArtCanvas,stage,620,[54,116,851,243])
        :portrait?{x:w*.046,y:h*.378,w:w*.908,h:h*.355}
        :{x:w*.49,y:h*.085,w:w*.466,h:h*.695};
      const shot=capture(calendar?previousArtCanvas:previousFilmCanvas,stage,from);
      if(!shot)return;
      if(record)featherImage(shot);
      const screen=document.createElement('canvas');screen.className='kin-evidence-join';
      screen.setAttribute('aria-hidden','true');
      screen.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;';
      const dpr=Math.min(2,window.devicePixelRatio||1,2048/w);
      screen.width=Math.round(w*dpr);screen.height=Math.round(h*dpr);
      const c=screen.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
      overlay=screen;stage.append(screen);
      const started=performance.now(),duration=calendar?780:820;
      c.drawImage(shot,from.x,from.y,from.w,from.h);
      function frame(now){
        if(overlay!==screen)return;
        const t=clamp((now-started)/duration);
        if(t>=1){stop();return;}
        c.clearRect(0,0,w,h);
        if(calendar){
          const to=plotRect(previousArtCanvas,stage,compact?815:620,compact?[52,21,856,270]:[31,72,383,400]);
          turnCalendar(c,shot,from,to,t);
        }else{
          const to=plotRect(previousArtCanvas,stage,620,[64,107,830,394]);
          enterRecord(c,shot,from,to,t);
        }
        raf=requestAnimationFrame(frame);
      }
      raf=requestAnimationFrame(frame);
    }
    return {begin};
  };
})();
