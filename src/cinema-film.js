/* The photographic bookends have their own camera. The analysis pages retain
   their flat plotting coordinates, including the case-specific denominators. */
(() => {
  'use strict';
  const assets=window.presentationAssets={};
  const sources=JSON.parse(document.getElementById('presentation-plates').textContent);
  const video=document.querySelector('.bj-video-scene image');
  if(video)sources.videoFollowup=video.getAttribute('href');
  for(const [name,uri] of Object.entries(sources)){
    const im=new Image();assets[name]=im;im.onload=()=>window.dispatchEvent(new Event('presentation:plate'));im.src=uri;
  }
  const cap=x=>Math.max(0,Math.min(1,x));
  const smooth=x=>{const t=cap(x);return t*t*(3-2*t)};
  const ready=im=>Boolean(im?.complete&&im.naturalWidth);
  const sans='"Brief Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  function text(c,word,x,y,size,color,weight=540,align='left'){
    c.font=weight+' '+size+'px '+sans;c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(word,x,y);
  }
  function cover(c,im,x,y,w,h,fx=.5,fy=.5){
    const k=Math.max(w/im.naturalWidth,h/im.naturalHeight),dw=im.naturalWidth*k,dh=im.naturalHeight*k;
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.drawImage(im,x+(w-dw)*fx,y+(h-dh)*fy,dw,dh);c.restore();
  }
  function shade(c,x,y,w,h,horizontal,colors){
    const grad=c.createLinearGradient(x,y,x+(horizontal?w:0),y+(horizontal?0:h));
    for(const [stop,color] of colors)grad.addColorStop(stop,color);
    c.fillStyle=grad;c.fillRect(x,y,w,h);
  }
  function crease(c,points,color,width){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function readyTime(f){return f.full||f.manual||f.reduced?10:f.time;}
  window.createEvidenceFilm=(stage,deck,scenes)=>{
    const screen=document.createElement('canvas');screen.className='kin-film';screen.setAttribute('aria-hidden','true');screen.hidden=true;stage.prepend(screen);
    const stamp=document.createElement('span');stamp.className='kin-film-credit';stamp.textContent='流程情境示意';stamp.hidden=true;stage.append(stamp);
    const c=screen.getContext('2d'),cache=new Map();
    const modeFor=(id,step)=>id===1?(deck==='national'?'meal':'register')
      :deck==='fujian'&&id===11?'return-register'
      :deck==='national'&&id===5&&step>=2?'journal'
      :deck==='national'&&id===7&&step===3?'community'
      :deck==='national'&&id===10&&step===scenes[9].beats.length-1?'proofs':'';
    function activate(mode){stage.dataset.film=mode;screen.hidden=!mode;stamp.hidden=!mode||mode==='proofs';}

    // The table and spoon use one coordinate space. When the room changes the
    // spoon never dissolves, so the viewer can follow the match at any size.
    function meal(view,f){
      if(!ready(assets.wardMeal)||!ready(assets.homeMeal)||!ready(assets.teaspoon))return false;
      const {x,y,w,h,portrait}=view,tm=readyTime(f),step=f.step;
      const camera=1+.29*(1-smooth(tm/2.55));
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      const aim=portrait?.65:.70; c.translate(x+w*aim,y+h*.62);c.scale(camera,camera);c.translate(-w*aim,-h*.62);
      // Crop onto both plates with identical aspect and an identical optical pivot.
      cover(c,assets.wardMeal,0,0,w,h,portrait?.73:.51,.54);
      const reveal=step===3?(f.manual||f.reduced||f.full?1:smooth(f.progress*2.65)):0;
      if(reveal>=.997){cover(c,assets.homeMeal,0,0,w,h,portrait?.72:.51,.54);}
      else if(reveal>.001){
        const a=w*(portrait?.60:.76),b=h*.73;
        const radius=Math.hypot(w,h)*reveal;
        c.save();c.beginPath();c.arc(a,b,radius,0,Math.PI*2);c.clip();
        cover(c,assets.homeMeal,0,0,w,h,portrait?.72:.51,.54);c.restore();
        // A grazing edge makes the reveal read as an iris on the photographic surface.
        c.save();c.beginPath();c.arc(a,b,radius,0,Math.PI*2);c.strokeStyle='rgba(228,219,184,'+(.15*Math.sin(Math.PI*reveal))+')';c.lineWidth=2;c.stroke();c.restore();
      }
      const sw=portrait?w*.45:w*.255,sh=sw*assets.teaspoon.naturalHeight/assets.teaspoon.naturalWidth;
      const px=w*(portrait?.34:.56),py=h*(portrait?.57:.56);
      c.save();c.shadowColor='rgba(10,15,12,.66)';c.shadowOffsetX=1.8;c.shadowOffsetY=3;c.shadowBlur=4;
      c.drawImage(assets.teaspoon,px,py,sw,sh);c.restore();c.restore();
      return true;
    }
    const hospitals=['省肿瘤医院','协和医院','省妇产医院'];
    const examples=['术后营养随访研究','放化疗后手术队列','妇儿精准放疗协作'];
    const questions=['术后复评了吗？','谁签收营养记录？','谁接出院首访？'];
    function recordMark(d,i,x,y,w,h,highlight){
      const ink=highlight?'#036651':'#819287';d.save();d.translate(x,y);
      if(i===0){
        for(let j=0;j<35;j++){d.beginPath();d.arc(j%7*w/8,Math.floor(j/7)*h/5,w/40,0,Math.PI*2);d.fillStyle=ink;d.fill();}
      }else if(i===1){
        crease(d,[[0,h*.73],[w*.33,h*.73],[w*.59,h*.19],[w*.95,h*.19]],ink,w*.044);
        for(const [cx,cy] of [[0,h*.73],[w*.95,h*.19]]){d.beginPath();d.arc(cx,cy,w*.072,0,Math.PI*2);d.fillStyle=ink;d.fill();}
      }else{
        d.strokeStyle=ink;d.lineWidth=w*.045;
        for(let j=0;j<3;j++){d.beginPath();d.arc(w*(.30+.19*j),h*.48,w*.215,0,Math.PI*2);d.stroke();}
      }
      d.restore();
    }
    function register(view,f,closing){
      const im=assets.clinicalReader;if(!ready(im))return false;
      const {x,y,w,h,portrait}=view;const t=readyTime(f);
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      // The printed layer and the lens use the same source frame, preserving
      // registration with the three physical tabs during the camera move.
      const coverScale=Math.max(w/1672,h/941);
      const zoom=closing?1+.075*smooth(t/2.2):1+.16*(1-smooth(t/2.35));
      const dw=1672*coverScale*zoom,dh=941*coverScale*zoom;
      const ox=x+(w-dw)*(portrait?.76:.54),oy=y+(h-dh)*.48;
      c.translate(ox,oy);c.scale(dw/1672,dh/941);c.drawImage(im,0,0,1672,941);
      // Project to the unprinted portion of the photographed page. Only this
      // surface ink is skewed; headlines, navigation and graph labels are upright.
      c.save();c.transform(1,-.067,.073,1,915,closing?219:192);
      c.globalCompositeOperation='multiply';
      text(c,closing?'三院试点建议':'三院公开材料',0,-23,48,'#193d35',655);
      crease(c,[[0,28],[463,28]],'#7e8d78',2);
      for(let i=0;i<3;i++){
        const current=f.step===i+1,seen=f.step>=i+1,yRow=105+i*168;
        const change=seen?(current?f.entered:1):0;
        recordMark(c,i,7,yRow-18,83,55,current);
        text(c,hospitals[i],122,yRow-4,38,'#153c35',630);
        let word=closing?(seen?questions[i]:examples[i]):(seen?examples[i]:'');
        c.save();c.globalAlpha=closing&&current?.52+.48*change:seen?change:1;
        if(word)text(c,word,122,yRow+53,32,current?'#075b4b':'#43574c',540);
        c.restore();crease(c,[[0,yRow+100],[460,yRow+100]],'#9ca995',1.4);
      }
      c.restore();c.restore();return true;
    }
    function closeJournal(c,view,f){
      const desk=assets.nutritionJournal,book=assets.openJournal;
      if(!ready(desk)||!ready(book))return false;
      const {x,y,w,h,portrait}=view;
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      if(!portrait){
        cover(c,desk,x,y,w,h,.5,.58);
        shade(c,x,y,w*.57,h,true,[[0,'rgba(9,28,27,.95)'],[.8,'rgba(11,29,27,.89)'],[1,'rgba(12,30,28,.67)']]);
      }
      const px=portrait?x:x+w*.435,pw=portrait?w:w*.565;
      const ph=portrait?Math.min(h,pw*.91):h;
      const py=portrait?y+(h-ph)/2:y;
      c.beginPath();c.rect(px,py,pw,ph);c.clip();
      // Hold a spread open across three successive actions. The mark that
      // crosses the gutter is the same record the clinician then reviews.
      const enter=f.manual||f.full||f.reduced?1:f.entered;
      const zoom=1+(f.step-2)*.035+.035*enter;
      const bookH=1000*book.naturalHeight/book.naturalWidth;
      const scale=Math.max(pw/1000,ph/bookH)*zoom;
      const dw=1000*scale,dh=bookH*scale;
      const focus=f.step===2?346:f.step===3?346+316*enter:662+28*enter;
      const bx=Math.min(px,Math.max(px+pw-dw,px+pw*.48-focus*scale)),by=py+(ph-dh)*.53;
      c.translate(bx,by);c.scale(scale,scale);
      c.drawImage(book,0,0,1000,bookH);
      const q=bookH/562.5;c.scale(1,q);
      const ink='#233d33',green='#145c47',pencil='#526452';
      c.globalCompositeOperation='multiply';
      // A line of print leaves the aperture as a unit, before any character
      // can appear along the edge on its own.
      function print(word,jx,jy,size,color,weight){
        c.save();c.font=weight+' '+size+'px '+sans;
        const left=bx+scale*jx,right=left+scale*c.measureText(word).width;
        c.globalAlpha*=smooth(Math.min(left-px,px+pw-right)/Math.max(9,scale*24));
        text(c,word,jx,jy,size,color,weight);c.restore();
      }
      print('康复日志',148,186,32,pencil,550);
      print('患者提交',148,284,58,ink,635);
      crease(c,[[150,331],[409,331]],'#9c9b77',2);
      const progress=f.step>2?1:enter;
      c.save();c.beginPath();c.rect(143,337,270*progress,39);c.clip();
      for(const [xx,yy,l] of [[150,347,60],[229,347,89],[332,347,51],[150,364,100],[265,364,88]]){
        c.lineCap='round';crease(c,[[xx,yy],[xx+l,yy]],'#7b8472',3);
      }c.restore();
      print('营养工作室',559,186,32,pencil,550);
      const items=['医生回阅','营养顾问反馈'];
      for(let i=0;i<items.length;i++){
        const yy=263+i*91,show=f.step>=i+3;
        const k=show?(f.step===i+3?enter:1):0;
        c.beginPath();c.arc(579,yy,12,0,Math.PI*2);c.strokeStyle=show?green:'#a19e82';c.lineWidth=2.6;c.stroke();
        if(k){c.save();c.globalAlpha=k;c.beginPath();c.arc(579,yy,7*k,0,Math.PI*2);c.fillStyle=green;c.fill();c.restore();}
        if(show){c.save();c.globalAlpha=k;print(items[i],608,yy,44,green,620);c.restore();}
        crease(c,[[561,yy+39],[871,yy+39]],'#a9a98c',1.6);
      }
      c.restore();return true;
    }
    function community(view,f){
      if(!ready(assets.neighbourhood))return false;
      const {x,y,w,h,portrait}=view;
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      const k=f.full||f.manual||f.reduced?1:f.entered,z=1.08-.08*k;
      c.translate(x+w*.67,y+h*.52);c.scale(z,z);c.translate(-w*.67,-h*.52);
      cover(c,assets.neighbourhood,0,0,w,h,.58,.56);
      if(!portrait)shade(c,0,0,w*.66,h,true,[[0,'rgba(9,28,26,.93)'],[.5,'rgba(14,32,26,.76)'],[1,'rgba(14,32,26,0)']]);
      c.restore();return true;
    }
    function sectionImage(id,step,mode){
      const key=id+'/'+step+'/'+mode;
      if(cache.has(key))return cache.get(key);
      const scene=scenes[id-1],im=document.createElement('canvas');im.width=810;im.height=480;
      const g=im.getContext('2d');g.fillStyle=scene.theme==='dark'?'#102f30':'#f7f6f0';g.fillRect(0,0,810,480);
      if(id===5 && closeJournal(g,{x:0,y:0,w:810,h:480,portrait:true},{step,full:true})){
        cache.set(key,im);return im;
      }
      const factor=Math.min(810/960,480/620);g.translate((810-960*factor)/2,(480-620*factor)/2);g.scale(factor,factor);
      scene.draw(g,{time:30,step,progress:1,entered:1,full:true,manual:true,reduced:true,compact:false,width:960,height:620,
        viewportWidth:810,viewportHeight:480,control:scene.control?.value??1,sceneTime:30},{clamp:cap,smooth});
      cache.set(key,im);return im;
    }
    function proofs(view,f){
      const {x,y,w,h,portrait}=view;
      const ids=[3,4,5],steps=[4,3,4],captions=['风险者获评估了吗？','治疗异常有人处理吗？','居家反馈有人接吗？'];
      const names=['邵逸夫医院','湖南省肿瘤医院','四川省肿瘤医院'];
      const p=f.full||f.manual||f.reduced?1:smooth(f.progress*2.5);
      const col=portrait?1:3,gap=w*(portrait?.025:.018),cw=(w-gap*(col-1))/col;
      const rowh=portrait?h/3:h,th=portrait?rowh*.88:Math.min(h*.64,cw*.60);
      for(let i=0;i<3;i++){
        const cx=portrait?x:x+i*(cw+gap),cy=portrait?y+i*rowh:y;
        const tw=portrait?w*.37:cw,ox=cx,oy=cy;
        const thumb=sectionImage(ids[i],steps[i],'evidence');
        c.save();c.globalAlpha=i===2?1:.2+.8*p;
        c.beginPath();c.rect(ox,oy,tw,th);c.clip();
        const zoom=i===2?1+.65*(1-p):1+.15*(1-p);
        c.translate(ox+tw/2,oy+th/2);c.scale(zoom,zoom);c.drawImage(thumb,-tw/2,-th/2,tw,th);c.restore();
        const tx=portrait?x+w*.41:cx,ty=portrait?cy+rowh*.30:cy+th+h*.10;
        text(c,names[i],tx,ty,portrait?Math.max(12,w*.038):Math.max(15,w*.015),'#a5c4b8',590);
        text(c,captions[i],tx,ty+(portrait?rowh*.32:h*.14),portrait?Math.max(14,w*.041):Math.max(18,w*.020),'#f4f4e8',600);
      }
    }
    function paint(mode,f){
      if(!mode)return false;
      const b=stage.getBoundingClientRect(),w=b.width,h=b.height;
      if(!w||!h)return false;
      const dpr=Math.min(devicePixelRatio||1,1.6,2000/w);
      if(screen.width!==Math.round(w*dpr)||screen.height!==Math.round(h*dpr)){screen.width=Math.round(w*dpr);screen.height=Math.round(h*dpr);}
      c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
      const portrait=h>w*1.1,short=h<485&&!portrait;
      const view=portrait?{x:0,y:h*.31,w,h:h*.48,portrait}:{x:0,y:0,w,h:mode==='meal'?h*.79:h*.93,portrait};
      if(mode==='proofs'){
        c.fillStyle='#112b2b';c.fillRect(0,0,w,h);
        proofs(portrait?{x:w*.055,y:h*.35,w:w*.89,h:h*.46,portrait}:{x:w*.065,y:h*(short?.36:.36),w:w*.87,h:h*.54,portrait},f);return true;
      }
      c.fillStyle='#102728';c.fillRect(0,0,w,h);
      const drawn=mode==='meal'?meal(view,f):mode==='journal'?closeJournal(c,view,f)
        :mode==='community'?community(view,f):register(view,f,mode==='return-register');
      if(!drawn){screen.hidden=true;return false;}screen.hidden=false;
      if(portrait){
        shade(c,0,view.y,w,view.h*.18,false,[[0,'#102728'],[1,'rgba(16,39,40,0)']]);
        shade(c,0,view.y+view.h*.85,w,view.h*.15,false,[[0,'rgba(16,39,40,0)'],[1,'#102728']]);
      }else{
        shade(c,0,0,w*.54,view.h,true,[[0,'rgba(5,24,24,.60)'],[.62,'rgba(6,25,24,.31)'],[1,'rgba(6,25,24,0)']]);
        shade(c,0,view.h*.80,w,view.h*.20,false,[[0,'rgba(16,39,40,0)'],[1,'#102728']]);
      }
      return true;
    }
    window.addEventListener('presentation:plate',()=>cache.clear());
    return {modeFor,activate,paint};
  };
})();
