(() => {
  'use strict';
  const scenes=window.cinemaDeck?.scenes;
  const slides=[...document.querySelectorAll('#slides > .slide')];
  const durations=slides.map(s=>Number(s.querySelector('.narration').dataset.duration));
  const cues=slides.map(s=>s.dataset.revealCues.split(',').map(Number));
  if (!scenes || scenes.length!==slides.length || scenes.some((s,i)=>s.beats.length!==cues[i].length)) {
    console.error('The scene script and narrated chapters do not match');return;
  }
  const deckName=document.currentScript.dataset.cinema;
  const root=document.documentElement,deck=document.querySelector('.deck'),audio=document.querySelector('#voice-track');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=x=>Math.min(1,Math.max(0,x));
  const smooth=t=>t*t*(3-2*t);
  function el(tag,cls,label) {
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(label)node.textContent=label;
    return node;
  }
  function button(cls,label) {
    const node=el('button',cls,label);node.type='button';return node;
  }
  const stage=el('section','kin-stage');stage.setAttribute('aria-label','有声演示');
  const space=el('div','kin-space'), copy=el('div','kin-copy');
  const meta=el('p','kin-meta'),title=el('h1','kin-title'),caption=el('p','kin-caption'),action=button('kin-action');
  title.tabIndex=-1; title.id='cinema-heading';stage.setAttribute('aria-labelledby',title.id);
  const art=el('div','kin-art'), canvas=el('canvas','kin-canvas');canvas.setAttribute('role','img');
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  const range=el('label','kin-range'), rangeLabel=el('strong'), rangeFrom=el('span'), rangeTo=el('span'),slider=el('input');
  slider.type='range';slider.min=0;slider.max=100;slider.step=1;
  range.append(rangeLabel,rangeFrom,slider,rangeTo);range.hidden=true;
  const choices=el('div','kin-stage-choices');choices.hidden=true;choices.setAttribute('role','group');choices.setAttribute('aria-label','并排对照三院的诊疗阶段');
  const selectedStages=new Map();
  const tools=el('div','kin-art-tools');tools.append(range,choices);
  art.append(canvas,tools);copy.append(meta,title,caption,action);space.append(copy,art);
  stage.append(space);deck.prepend(stage);
  const film=window.createEvidenceFilm(stage,deckName,scenes);
  const join=window.createEvidenceJoin?.(stage,deckName);
  const route=el('nav','kin-film-route');route.setAttribute('aria-label','查看患者的三个阶段');
  const stops=[['住院','筛查营养风险'],['治疗','提供营养支持'],['居家','接续长期管理']];
  for(const [i,[label,detail]] of stops.entries()){
    const stop=button('kin-route-stop');stop.append(el('b','',label),el('span','',detail));
    stop.setAttribute('aria-label',label+'，'+detail);
    stop.addEventListener('click',()=>seekStep(i+1));route.append(stop);
  }
  route.hidden=true;stage.append(route);
  const returns=el('nav','kin-proof-links');returns.setAttribute('aria-label','回到案例核对这三个试点问题');
  for(const [id,hospital] of [[3,'邵逸夫医院'],[4,'湖南省肿瘤医院'],[5,'四川省肿瘤医院']]){
    const link=button('');link.dataset.slide=String(id);link.title='回看'+hospital+'案例';
    link.setAttribute('aria-label',link.title);returns.append(link);
  }
  returns.hidden=true;stage.append(returns);
  let activeFilm='';
  const prefs=new Map();
  const mode=button('kin-mode','资料视图');mode.setAttribute('aria-pressed','false');
  mode.title='查看本章的完整图表、政策和案例';
  const mast=document.querySelector('.mast');
  mast.querySelector('.brand').textContent=deckName==='national'?'全国营养政策与实践':'福建三院营养实践';
  mast.querySelector('.edition').hidden=true;
  const config=document.querySelector('#slides').dataset;
  const order=config.chapterOrder.split(',').map(id=>Number(id)-1);
  const sizes=config.groupSizes.split(',').map(Number);
  const groupNav=el('nav','kin-story-nav');groupNav.setAttribute('aria-label','按主题跳转');
  let start=0;
  const groups=config.groupNames.split(',').map((name,i)=>{
    const chapters=order.slice(start,start+sizes[i]);start+=sizes[i];
    const tab=button('kin-story-link',name);tab.dataset.slide=String(chapters[0]+1);
    groupNav.append(tab);return {name,chapters,tab};
  });
  mast.querySelector('.outline').before(groupNav);mast.append(mode);
  const nav=el('div','kin-controls'),dots=el('div','kin-beats');dots.setAttribute('role','group');dots.setAttribute('aria-label','选择讲解时刻');
  const skip=button('kin-skip','下一幕');skip.title='下一幕（→）';
  const pause=button('kin-hold','暂停');pause.title='暂停本页讲解';
  pause.hidden=true;
  nav.append(dots,skip,pause);document.querySelector('.playbar nav').before(nav);
  const go=(cmd)=>document.querySelector('footer [data-cmd="'+cmd+'"]')?.click();
  let page=-1,beat=-1,ref=false,openedAt=0,modeAt=0,baseline=0,raf=0;
  let w=0,h=0,pixelScale=1,detailsOpen=false,freezeStarted=0;
  let previousFocus=null,readingPosition=null;
  const api={clamp,smooth};
  root.dataset.cinemaDeck=deckName;root.classList.add('kin-on');
  let chromeTimer=0;
  function showControls(){
    root.classList.remove('kin-idle');
    clearTimeout(chromeTimer);
    chromeTimer=setTimeout(()=>{
      if(!ref&&!dialogOpen()&&(root.classList.contains('is-playing')||root.classList.contains('is-immersive')))root.classList.add('kin-idle');
    },3200);
  }
  for(const type of ['pointermove','pointerdown','keydown'])document.addEventListener(type,showControls,{passive:true});
  const dialogOpen=()=>Boolean(document.querySelector('dialog[open]'));
  function onScreen(){return !ref&&!document.hidden&&!dialogOpen()&&page>=0;}
  function schedule() {if(!raf&&onScreen())raf=requestAnimationFrame(render);}
  function measure(){
    const r=canvas.getBoundingClientRect();
    if(r.width<2||r.height<2)return;
    pixelScale=Math.min(2,window.devicePixelRatio||1);
    w=r.width;h=r.height;
    const cw=Math.round(w*pixelScale),ch=Math.round(h*pixelScale);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
    schedule();
  }
  const original=()=>slides[page];
  function seekStep(next){
    if(next<0||next>=scenes[page].beats.length||next===beat)return;
    const direction=next>beat?'next':'prev';
    for(let i=0,count=Math.abs(next-beat);i<count;i++) original().querySelector('[data-build-'+direction+']').click();
    schedule();
  }
  function advance(d) {
    const next=beat+d;
    if(next<0&&order.indexOf(page)>0)go('prev');
    else if(next>=scenes[page].beats.length&&order.indexOf(page)<order.length-1)go('next');
    else if(next>=0&&next<scenes[page].beats.length)seekStep(next);
  }
  function showCrosswalk(){
    const rows=scenes[page]?.crosswalkRows;
    if(!rows||original().querySelector('.kin-crosswalk-reading'))return;
    const section=el('details','kin-crosswalk-reading');section.open=true;
    section.append(el('summary','','本章政策与医院实践'));
    const table=el('table'),head=table.createTHead().insertRow(),body=table.createTBody();
    for(const label of ['政策条款','医院公开实践']){
      const th=el('th','',label);th.scope='col';head.append(th);
    }
    for(const row of rows){
      const line=body.insertRow();
      for(const i of [0,2]){
        const cell=line.insertCell(),link=button('',row[i]);
        link.dataset.cmd='sources';link.dataset.sourceId=row[i+1];cell.append(link);
      }
    }
    section.append(table);original().querySelector('.slide-head').after(section);
  }
  function setMode(value) {
    if(value===ref)return;
    if(value){
      previousFocus=document.activeElement;
      readingPosition={page,beat};
      document.dispatchEvent(new CustomEvent('brief:inspect-diagram',{detail:{targets:[]}}));
      showCrosswalk();
      if(original().dataset.revealMode!=='all')original().querySelector('[data-build-all]').click();
    }
    ref=value; root.classList.toggle('kin-reference',value);
    mode.textContent=value?'返回演示':'资料视图';mode.setAttribute('aria-pressed',String(value));
    if(value){document.querySelector('#slides').scrollTop=0;mode.focus();}
    else {
      if(readingPosition?.page===page)seekStep(readingPosition.beat);
      readingPosition=null;
      refresh();measure();
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    }
  }
  mode.addEventListener('click',()=>setMode(!ref));
  skip.addEventListener('click',()=>advance(1));
  pause.addEventListener('click',()=>{
    document.dispatchEvent(new CustomEvent('brief:inspect-diagram',{detail:{targets:[],time:audio.currentTime}}));
  });
  let touch=null;
  art.addEventListener('pointerdown',e=>{if(e.target===canvas)touch={x:e.clientX,y:e.clientY,id:e.pointerId};});
  art.addEventListener('pointercancel',()=>touch=null);
  art.addEventListener('pointerup',e=>{
    if(!touch||e.pointerId!==touch.id)return;
    const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;
    if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.45)advance(dx<0?1:-1);
  });
  function inspectControl(){
    if(!audio.paused||root.classList.contains('is-playing'))document.dispatchEvent(new CustomEvent('brief:inspect-diagram',{detail:{targets:[],time:cues[page][beat]}}));
    prefs.set(page,Number(slider.value)/100);schedule();
  }
  slider.addEventListener('input',inspectControl);
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.isComposing||dialogOpen()||e.target.closest('textarea,input,select,[contenteditable=true]'))return;
    const key=e.key.toLowerCase();
    if(key==='escape'&&ref){e.preventDefault();setMode(false);return;}
    if(ref)return;
    if(['a','f','arrowright','arrowleft','z','n','o'].includes(key)){
      e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
      if(key==='a')go('auto');
      if(key==='f')go('full');
      if(key==='n'||key==='o')document.querySelector('.mast [data-cmd=index]').click();
      if(key==='z')setMode(true);
      if(key==='arrowright'||key==='arrowleft'){const dir=key==='arrowright'?1:-1;e.shiftKey?go(dir===1?'next':'prev'):advance(dir);}
    }
  },true);
  function updateDots(){
    dots.replaceChildren();
    scenes[page].beats.forEach((b,i)=>{
      const mark=button('',null);mark.title=b.title.replaceAll('\n',' ');
      mark.setAttribute('aria-label','第 '+(i+1)+' 幕 '+mark.title);
      mark.addEventListener('click',()=>seekStep(i));dots.append(mark);
    });
  }
  function chapterGallery(){
    const index=document.querySelector('#index-dialog');
    if(!index.open||index.classList.contains('kin-gallery'))return;
    index.classList.add('kin-gallery');
    const list=index.querySelector('.index-list');
    const links=[...list.querySelectorAll('[data-slide]')];
    list.replaceChildren();
    for(const group of groups){
      const section=el('section','kin-index-group'),heading=el('h3','',group.name),items=el('div','kin-index-items');
      section.append(heading,items);list.append(section);
      for(const i of group.chapters){
        const b=links.find(node=>Number(node.dataset.slide)===i+1);
        const scene=scenes[i],card=el('canvas','kin-thumb');
        const label=el('span','kin-thumbnail-caption');
        const number=el('small','',String(order.indexOf(i)+1).padStart(2,'0'));
        const name=el('b','',slides[i].dataset.name);
        const longTitle=slides[i].querySelector('h1,h2').textContent;
        card.width=336;card.height=134;card.setAttribute('aria-hidden','true');
        const d=card.getContext('2d');
        d.fillStyle=scene.theme==='dark'?'#102f30':'#f7f6f0';d.fillRect(0,0,card.width,card.height);
        const k=scene.beats.length-1;
        d.save();d.translate(64,0);d.scale(.216,.216);
        scene.draw(d,{time:durations[i],step:k,progress:1,entered:1,reduced:true,full:true,manual:true,
          compact:false,width:960,height:620,viewportWidth:336,viewportHeight:134,sceneTime:durations[i],control:scene.control?.value??1},api);
        d.restore();label.append(number,name);b.title=longTitle;b.setAttribute('aria-label',longTitle);
        b.replaceChildren(card,label);items.append(b);
      }
    }
  }
  new MutationObserver(chapterGallery).observe(document.querySelector('#index-dialog'),{attributes:true,attributeFilter:['open']});
  // Keep the clinical terms intact at projection widths, while letting short
  // phrases wrap naturally when a landscape demonstration switches to a phone.
  const titlePhrases = /(?:福建医科大学|附属协和医院|福建省|肿瘤医院|妇产医院|省妇产医院|营养不良|研究随访|如何接入|日常复评|两组各|计划\s*42\s*人|术后复评|转科签收|出院首访|临床团队|责任团队|居家日志|最近一次|下一次联系|首次联系|首次有效联系|围手术期|放化疗|营养支持|营养管理|三院|复筛结果|护理交班|第\s*6\s*个月|\d[\d,.]*%?\s*人?)/gu;
  function setTitle(value){
    const content=document.createDocumentFragment();let end=0;
    for(const word of value.matchAll(titlePhrases)){
      content.append(value.slice(end,word.index));
      content.append(el('span','kin-phrase',word[0]));end=word.index+word[0].length;
    }
    content.append(value.slice(end));title.replaceChildren(content);
  }
  function refresh(){
    const scene=scenes[page],item=scene.beats[beat],control=scene.control;
    activeFilm=film.modeFor(page+1,beat);film.activate(activeFilm);
    const tone=activeFilm?'dark':scene.theme;
    stage.dataset.tone=tone;root.dataset.kinTone=tone;root.dataset.kinFilm=activeFilm;
    stage.dataset.stock=deckName==='national'&&[8,9,11].includes(page+1)||deckName==='fujian'&&page===1?'paper'
      :tone==='dark'?'ink':'clinical';
    route.hidden=activeFilm!=='meal';
    returns.hidden=activeFilm!=='proofs';
    if(!route.hidden){
      route.style.setProperty('--journey',String(Math.max(0,beat-1)/2));
      [...route.children].forEach((stop,i)=>stop.setAttribute('aria-pressed',String(beat===i+1)));
    }
    stage.dataset.layout=scene.layout||'spread';stage.dataset.scene=String(page+1);stage.dataset.beat=String(beat);
    stage.dataset.bookend=String(page===order[0]||page===order.at(-1));
    for(const {chapters,tab} of groups)tab.classList.toggle('current-group',chapters.includes(page));
    meta.textContent=scene.label||slides[page].dataset.name;
    setTitle(item.title);caption.textContent=item.caption||'';caption.hidden=!item.caption;
    canvas.setAttribute('aria-label',[meta.textContent,title.textContent,caption.textContent].filter(Boolean).join('。'));
    delete action.dataset.cmd;delete action.dataset.slide;delete action.dataset.sourceId;
    action.hidden=!item.action;
    if(item.action){
      action.textContent=item.action.label;
      if(item.action.source){action.dataset.cmd='sources';action.dataset.sourceId=item.action.source;}
      if(item.action.page)action.dataset.slide=String(item.action.page);
    }
    [...dots.children].forEach((b,i)=>b.setAttribute('aria-current',String(i===beat)));
    const last=beat===scene.beats.length-1;skip.textContent=last?'下一章':'下一幕';skip.disabled=last&&page===order.at(-1);
    range.hidden=!control||beat<(control.minStep??0)||beat>(control.maxStep??Infinity);
    if(!range.hidden) {
      rangeLabel.textContent=control.label||'比较';rangeFrom.textContent=control.from||'';rangeTo.textContent=control.to||'';
      slider.setAttribute('aria-label',control.label||'比较');
      slider.value=String(Math.round(100*(prefs.get(page)??control.value??1)));
    }
    choices.hidden=!(scene.exploreStages&&beat===scene.beats.length-1);
    if(!choices.hidden){
      const activate=(index,inspect)=>{
        const option=scene.exploreStages[index];
        if(inspect){
          document.dispatchEvent(new CustomEvent('brief:inspect-diagram',{detail:{targets:[],time:cues[page][beat]}}));
          selectedStages.set(page,index);
        }
        action.dataset.sourceId=option.source||'compare-'+option.id;
        action.textContent='并排查'+option.label;
        [...choices.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));schedule();
      };
      if(choices.dataset.page!==String(page)){
        choices.replaceChildren();
        for(const [index,option] of scene.exploreStages.entries()){
          const btn=button('',option.label);btn.addEventListener('click',()=>activate(index,true));choices.append(btn);
        }
        choices.dataset.page=String(page);
      }
      activate(selectedStages.get(page)??scene.exploreStages.length-1,false);
    }
    tools.hidden=range.hidden&&choices.hidden;
    if(!reduced.matches&&!ref){
      copy.getAnimations().forEach(animation=>animation.cancel());
      copy.animate([{opacity:.75},{opacity:1}],{duration:170,easing:'ease-out'});
    }
    measure();
  }
  function sync(event){
    const current=event?.detail?.slide||document.querySelector('.slide.is-current');
    const index=slides.indexOf(current);
    if(index<0)return;
    const step=Number(current.dataset.reveal)||0,changed=index!==page,now=performance.now();
    if(changed){
      if(page>=0)join?.begin(page+1,index+1,canvas,stage.querySelector('.kin-film'),reduced.matches||ref);
      page=index;openedAt=now;
      updateDots();if(ref)showCrosswalk();
    }
    if(changed||step!==beat){beat=step;modeAt=now;baseline=cues[page][step];refresh();}
    else if(event?.detail?.reason==='resume'){baseline=event.detail.time;modeAt=now;}
    schedule();
  }
  document.addEventListener('brief:reveal-sync',sync);
  new ResizeObserver(measure).observe(canvas);
  document.fonts?.ready.then(()=>{schedule();});
  window.addEventListener('presentation:plate',schedule);
  function render(now) {
    raf=0;if(!onScreen()||!w||!h)return;
    const scene=scenes[page],cut=cues[page];
    const manual=original().dataset.revealMode!=='follow',full=original().dataset.revealMode==='all';
    const silent=root.classList.contains('is-playing')&&!root.classList.contains('voice-enabled');
    const audioRuns=!manual&&!audio.paused&&!audio.ended;
    const elapsedBeat=Math.max(0,(now-modeAt)/1000);
    const withinBeat=audio.currentTime>=cut[beat]&&audio.currentTime<=(cut[beat+1]??durations[page])+.01;
    const atRest=!manual&&!silent&&!audioRuns&&withinBeat&&root.classList.contains('voice-enabled')&&audio.currentTime>cut[beat]+.93;
    const time=audioRuns||atRest?audio.currentTime : silent&&!manual?Math.min(cut[beat]+elapsedBeat*durations[page]/24,cut[beat+1]??durations[page])
      :full?durations[page]:Math.min(baseline+Math.min(elapsedBeat,.93),cut[beat+1]??durations[page]);

    const fraction=clamp((time-cut[beat])/((cut[beat+1]??durations[page])-cut[beat]||1));
    const entered=full||reduced.matches?1:smooth(clamp(elapsedBeat/.92));
    const compact=matchMedia('(max-width:700px) and (orientation:portrait)').matches;
    const logicalWidth=compact?960:(scene.figureWidth??960);
    const logicalHeight=compact?(scene.mobileHeight??620):(scene.figureHeight??620);
    const frame={time,step:beat,progress:reduced.matches||full?1:fraction,entered,reduced:reduced.matches,
      full,manual,compact,width:logicalWidth,height:logicalHeight,viewportWidth:w,viewportHeight:h,
      stageIndex:selectedStages.get(page),control:prefs.get(page)??scene.control?.value??1,
      sceneTime:Math.max(0,(now-openedAt)/1000)};
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
    const scale=Math.min(w/logicalWidth,h/logicalHeight)*pixelScale;
    const dx=(canvas.width-logicalWidth*scale)/2,dy=(canvas.height-logicalHeight*scale)/2;
    ctx.save();ctx.setTransform(scale,0,0,scale,dx,dy);
    ctx.beginPath();ctx.rect(0,0,logicalWidth,logicalHeight);ctx.clip();
    const painted=activeFilm&&film.paint(activeFilm,frame);
    stage.dataset.filmReady=String(Boolean(painted));
    if(!painted)scene.draw(ctx,frame,api);
    ctx.restore();
    if(!reduced.matches&&(audioRuns||silent||elapsedBeat<1.1||activeFilm&&frame.sceneTime<2.7))schedule();
  }
  const freezeState=()=>{
    const blocked=dialogOpen()||document.hidden;
    if(blocked&&!detailsOpen){freezeStarted=performance.now();detailsOpen=true;}
    if(!blocked&&detailsOpen){const gap=performance.now()-freezeStarted;modeAt+=gap;openedAt+=gap;detailsOpen=false;schedule();}
  };
  document.querySelectorAll('dialog').forEach(d=>new MutationObserver(freezeState).observe(d,{attributes:true,attributeFilter:['open']}));
  document.addEventListener('visibilitychange',freezeState);
  reduced.addEventListener('change',()=>{schedule();});
  function syncPlaybackControls(){
    pause.hidden=audio.paused||audio.ended||root.classList.contains('is-playing');schedule();
  }
  ['playing','timeupdate','pause','seeked','ended'].forEach(type=>audio.addEventListener(type,syncPlaybackControls));
  document.addEventListener('click',syncPlaybackControls);
  sync();measure();
})();
