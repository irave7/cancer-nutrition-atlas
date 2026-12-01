/* The figures use one flat plane. A cue updates the observation, not the camera. */
(() => {
  'use strict';
  const font = '"Brief Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  const day = {ink:'#163d39',soft:'#506c63',accent:'#077b68',pale:'#dcece4',rule:'#b8ccc1',sheet:'#f7f6f0'};
  const night = {ink:'#f1f3e9',soft:'#b6cfc2',accent:'#97dcb7',pale:'#254b46',rule:'#54746a',sheet:'#102f30'};
  const cap = n => Math.min(1,Math.max(0,n));
  function reveal(frame,step) {
    if (frame.step<step) return 0;
    if (frame.step>step || frame.reduced || frame.full) return 1;
    return frame.entered;
  }
  function text(c,value,x,y,size,color,weight=530,align='left') {
    c.font=weight+' '+size+'px '+font;
    c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;
    c.fillText(value,x,y);
  }
  function line(c,x1,y1,x2,y2,color,width=2) {
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
  }
  function disc(c,x,y,r,color) {
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function panel(c,x,y,w,h,color,r=12) {
    c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
  }
  function fade(c,v,draw) {
    if(v<=0)return;c.save();c.globalAlpha*=cap(v);draw();c.restore();
  }
  function arrow(c,x1,y,x2,color,width=4) {
    line(c,x1,y,x2,y,color,width);
    line(c,x2-15,y-12,x2,y,color,width);line(c,x2-15,y+12,x2,y,color,width);
  }
  function marker(c,x,y,on,p) {
    disc(c,x,y,on?12:9,on?p.accent:p.rule);
    if(on)disc(c,x,y,4,p.sheet);
  }
  function tick(c,x,y,t,color,width=4) {
    const first=cap(t*3),last=cap((t-.32)/.68);
    line(c,x,y,x+9*first,y+9*first,color,width);
    if(last)line(c,x+9,y+9,x+9+19*last,y+9-22*last,color,width);
  }

  // The policy journey has three named stops. Only the currently spoken
  // segment gains ink, so the whole route is readable even before playback.
  const journeyX=[164,478,792],journeyY=315,journeyLabels=['住院','治疗','居家'];
  function opening(c,f) {
    const xs=journeyX,verbs=['筛查营养风险','提供营养支持','持续跟进'];
    const active=f.step-1;
    line(c,xs[0],journeyY,xs[2],journeyY,night.rule,4);
    if(active>0){
      const x=xs[active-1]+(xs[active]-xs[active-1])*reveal(f,f.step);
      line(c,xs[0],315,x,315,night.accent,5);
    }
    xs.forEach((x,i)=>{
      const lit=i===active,all=active<0;
      text(c,journeyLabels[i],x,231,64,all||lit?night.ink:night.soft,610,'center');
      marker(c,x,journeyY,lit,night);
      if(lit)fade(c,reveal(f,f.step),()=>{
        text(c,verbs[i],x,396,48,night.accent,635,'center');
        if(i===2)text(c,'医院、社区、家庭',x,464,31,night.soft,525,'center');
      });
    });
  }

  const examples=[
    ['浙江','邵逸夫医院','跟踪评估率'],['湖南','湖南省肿瘤医院','每周复筛'],
    ['四川','四川省肿瘤医院','回阅居家日志'],['北京','北京世纪坛医院','每周视频回访'],
    ['浙江','兰溪市人民医院','社区接收处方']
  ];
  // A point says which practice this briefing selected for each hospital.
  // Empty cells carry no claim about the hospital's other services.
  function gallery(c,f) {
    const xs=f.compact?[457,599,741,883]:[422,574,726,878],stages=['住院','治疗','居家','社区'];
    const practiceStage=[0,1,2,2,3],active=f.step-1;
    const ys=[162,235,308,381,454];
    text(c,'医院',47,82,f.compact?42:32,day.soft,580);
    stages.forEach((stage,i)=>{
      text(c,stage,xs[i],82,f.compact?46:36,day.ink,615,'center');
      line(c,xs[i],112,xs[i],486,day.rule,1.6);
    });
    examples.forEach(([,hospital],i)=>{
      const y=ys[i],focus=i===active;
      text(c,hospital,47,y,f.compact?49:39,focus?day.accent:day.ink,focus?670:550);
      const x=xs[practiceStage[i]],focusProgress=focus?reveal(f,f.step):0;
      disc(c,x,y,9+7*focusProgress,focus?day.accent:active<0?'#86b8a9':'#a4bbaf');
      if(focusProgress)disc(c,x,y,5.7*focusProgress,day.sheet);
    });
    line(c,47,508,911,508,day.rule,2);
    const selected=examples[active];
    if(selected){
      fade(c,reveal(f,f.step),()=>{
        text(c,selected[0],48,560,f.compact?43:32,day.soft,520);
        text(c,selected[2],175,560,45,day.accent,625);
      });
    }else{
      disc(c,59,554,8,'#86b8a9');
      text(c,'本次选取的医院做法',85,554,f.compact?42:34,day.soft,510);
    }
  }
  function screening(c,f) {
    if(f.step<=1){
      const end=118+710*reveal(f,1);
      line(c,118,367,828,367,day.rule,4);
      line(c,118,367,end,367,day.accent,5);
      marker(c,118,367,true,day);marker(c,828,367,f.step===1,day);
      text(c,'入院',117,426,39,day.ink,620,'center');
      text(c,'首次筛查',820,426,39,day.ink,620,'center');
      if(f.step===1){
        text(c,'24',426,249,147,day.accent,585,'center');
        text(c,'小时内',514,277,48,day.ink,595);
      }
      return;
    }
    const earlier=f.step===4&&f.control<.5;
    const rows=earlier
      ?[['住院营养筛查','21,367 / 33,223','64.31%',.6431],['风险者进一步评估','816 / 4,306','18.94%',.1894]]
      :[['住院营养筛查','33,159 / 33,159','100%',1],['风险者进一步评估','2,987 / 5,995','49.82%',.4982]];
    text(c,earlier?'2021 年':'2024 年',50,64,32,day.soft,590);
    rows.forEach(([name,count,percent,ratio],i)=>{
      const y=177+i*210,show=reveal(f,3+i);
      text(c,name,50,y,46,day.ink,645);
      if(show>0)fade(c,show,()=>{
        text(c,percent,914,y-5,74,day.accent,620,'right');
        text(c,count+' 人',49,y+100,31,day.soft,510);
      });
      line(c,51,y+55,909,y+55,day.rule,13);
      if(show)line(c,51,y+55,51+858*ratio*show,y+55,day.accent,13);
    });
  }

  // A single weekly calendar keeps Monday and Tuesday in the normal seven-day
  // sequence. The arrow under it is conditional on persistent nutritional risk.
  function week(c,f) {
    const x=54,y=116,w=851,h=243,col=w/7;
    text(c,'放疗病房周历',x,62,38,day.soft,570);
    panel(c,x,y,w,h,'#ecf2ed',14);
    c.save();c.beginPath();c.roundRect(x,y,w,h,14);c.clip();
    for(let i=0;i<7;i++){
      const px=x+i*col,tracking=i<2&&f.step>i+1;
      if(tracking){
        c.fillStyle=i===0?'#c4e4dc':'#a8d8cb';c.fillRect(px,y,col,h);
      }
      if(i)line(c,px,y+23,px,y+h-22,'#c5d5cb',1.65);
      text(c,['一','二','三','四','五','六','日'][i],px+col/2,y+59,43,
        tracking?day.ink:'#597066',tracking?665:505,'center');
      if(i<2&&f.step>=i+2){
        fade(c,reveal(f,i+2),()=>{
          disc(c,px+col/2,y+130,12,day.accent);
          text(c,i===0?'复筛':'交班',px+col/2,y+192,38,day.ink,640,'center');
        });
      }
    }
    c.restore();
    if(f.step===0||f.step===1){
      text(c,f.step===0?'治疗中持续关注营养风险':'每周执行',x,453,49,day.ink,620);return;
    }
    const old=x+col/2,now=old+col;
    if(f.step===2){text(c,'重新筛查营养风险',x,454,50,day.ink,610);return;}
    const transfer=f.step===3?reveal(f,3):1;
    const route=[[old,y+h],[old,397],[now,397],[now,y+h+3]];
    const segments=[397-y-h,now-old,397-y-h-3];
    let remaining=segments.reduce((a,b)=>a+b,0)*transfer;
    for(let i=0;i<segments.length;i++){
      const [ax,ay]=route[i],[bx,by]=route[i+1],t=cap(remaining/segments[i]);
      line(c,ax,ay,bx,by,day.rule,2);
      if(t>0)line(c,ax,ay,ax+(bx-ax)*t,ay+(by-ay)*t,day.accent,3.4);
      if(t>0&&t<1)disc(c,ax+(bx-ax)*t,ay+(by-ay)*t,5.5,day.accent);
      remaining-=segments[i];
    }
    if(f.step===3){fade(c,reveal(f,3),()=>text(c,'护理晨会汇报复筛结果',x,488,50,day.ink,620));return;}
    text(c,'风险仍持续',x,493,45,day.ink,605);
    arrow(c,319,495,492,day.accent,4);
    if(f.step===5)fade(c,reveal(f,5),()=>text(c,'多学科查房',535,493,53,day.accent,650));
  }

  // The real-world context and the clinical explanation occupy separate
  // rectangles. The image is an illustrative setting, not hospital evidence.
  function mediaCrop(c,img,x,y,w,h,anchorX=.5,anchorY=.5){
    if(!img?.complete||!img.naturalWidth)return false;
    const ratio=Math.max(w/img.naturalWidth,h/img.naturalHeight);
    const sw=w/ratio,sh=h/ratio;
    c.save();c.beginPath();c.roundRect(x,y,w,h,14);c.clip();
    c.drawImage(img,(img.naturalWidth-sw)*anchorX,(img.naturalHeight-sh)*anchorY,sw,sh,x,y,w,h);
    c.restore();return true;
  }
  function journal(c,f){
    const mobile=Boolean(f.compact),photoY=mobile?21:72,photoH=mobile?270:400;
    const photoX=mobile?52:31,photoW=mobile?856:383;
    const image=window.presentationAssets?.nutritionJournal;
    if(!mediaCrop(c,image,photoX,photoY,photoW,photoH,.67,.73)){
      panel(c,photoX,photoY,photoW,photoH,'#dcece5',14);
      const mid=photoX+photoW/2,y=photoY+photoH*.55;
      c.save();c.strokeStyle=day.accent;c.lineWidth=4;c.lineJoin='round';c.beginPath();
      c.moveTo(mid,y+40);c.bezierCurveTo(mid-42,y+16,mid-86,y+8,mid-121,y+12);
      c.lineTo(mid-117,y-71);c.bezierCurveTo(mid-70,y-76,mid-26,y-55,mid,y-43);
      c.bezierCurveTo(mid+38,y-62,mid+64,y-72,mid+119,y-68);c.lineTo(mid+114,y+12);
      c.bezierCurveTo(mid+81,y+7,mid+47,y+19,mid,y+40);c.lineTo(mid,y-43);c.stroke();c.restore();
    }
    text(c,'居家记录情境示意',photoX,photoY+photoH+35,mobile?31:27,day.soft,490);
    const left=mobile?85:474,top=mobile?383:123,spacing=mobile?125:124;
    if(f.step<2){
      text(c,'院内',left,top+51,42,day.soft,545);
      text(c,'筛查与评估',left+113,top+51,52,day.ink,650);
      line(c,left+41,top+103,left+41,top+191,day.accent,4);
      disc(c,left+41,top+192,9,day.accent);
      text(c,'居家',left,top+259,42,day.soft,545);
      text(c,'康复日志',left+113,top+259,52,day.ink,650);
      return;
    }
    const entries=[['患者','提交日志'],['医生','回阅记录'],['营养顾问','反馈指导']];
    const current=Math.min(2,f.step-2),rail=left+8;
    line(c,rail,top+4,rail,top+2*spacing+4,day.rule,3);
    if(current>0)line(c,rail,top+4,rail,top+4+spacing*(current-1+reveal(f,f.step)),day.accent,4);
    entries.forEach(([role,verb],i)=>{
      const y=top+i*spacing,seen=i<=current;
      marker(c,rail,y+4,i===current,day);
      if(!seen)return;
      fade(c,reveal(f,i+2),()=>{
        text(c,role,rail+34,y+4,mobile?44:36,day.soft,550);
        text(c,verb,mobile?754:875,y+4,mobile?54:47,i===current?day.accent:day.ink,620,'right');
      });
    });
  }

  function studyPoints(c,f){
    const split=f.step===2?reveal(f,2):0,visible=f.step===0?0:1;
    const top=160,x=103,dx=42,dy=36;
    const groupTwo='rgb('+[151-50*split,220-86*split,183-60*split].map(Math.round).join(',')+')';
    for(let i=0;i<152;i++){
      // Four rows of nineteen fill each group with exactly 76 participants.
      const group=i>=76?1:0,local=i%76,col=local%19,row=Math.floor(local/19);
      const cx=x+col*dx,cy=top+row*dy+group*(4*dy+24*split);
      disc(c,cx,cy,visible?7:5,!visible?night.rule:group?groupTwo:night.accent);
    }
    if(f.step===0){text(c,'老年胃肠道肿瘤术后',x,top+350,50,night.ink,585);return;}
    if(f.step===1){text(c,'152 人入组',x,top+351,63,night.ink,620);return;}
    fade(c,split,()=>{
      text(c,'干预组 76 人',99,100,47,night.accent,610);
      text(c,'常规组 76 人',860,515,45,night.soft,565,'right');
      text(c,'每点 1 人',100,522,30,night.soft,490);
    });
  }
  function video(c,f) {
    const p=night;
    if(f.step<3){studyPoints(c,f);return;}
    const mobile=Boolean(f.compact),x=40,y=64,w=880,h=mobile?330:345;
    const im=window.presentationAssets?.videoFollowup;
    if(!mediaCrop(c,im,x,y,w,h,.60,.55)){
      panel(c,x,y,w,h,'#2b524e',15);
      c.save();c.strokeStyle=p.accent;c.lineWidth=4;c.beginPath();c.roundRect(376,y+50,139,h-109,14);c.stroke();
      c.beginPath();c.moveTo(516,y+h*.47);c.lineTo(562,y+h*.36);c.lineTo(562,y+h*.64);c.lineTo(516,y+h*.54);c.stroke();c.restore();
    }
    text(c,'视频回访情境示意',x,y+h+34,mobile?33:27,p.soft,490);
    const base=y+h+103;
    if(f.step===3){text(c,'出院前',x,base,40,p.soft,535);text(c,'交付家庭膳食计划',x,base+82,63,p.ink,620);return;}
    if(f.step===4){text(c,'家属记录摄食量',x,base,60,p.ink,620);text(c,'研究团队每周视频回访',x,base+81,41,p.accent,555);return;}
    ['体重','饮食日志'].forEach((label,i)=>{
      const xx=x+i*423,k=cap(reveal(f,5)*1.8-i*.61);
      c.save();c.strokeStyle=p.rule;c.lineWidth=3;c.beginPath();c.arc(xx+35,base+14,29,0,Math.PI*2);c.stroke();c.restore();
      if(k)tick(c,xx+18,base+15,k,p.accent,5);
      text(c,label,xx+90,base+13,59,p.ink,620);
    });
  }
  function township(c,f) {
    if(f.step>=4){
      const step=f.step,years=['2022','2024'],texts=['100 例病例','国家医联体通知'];
      const xs=[128,610];
      line(c,128,308,786,308,day.rule,4);
      years.forEach((yr,i)=>{
        if(i===1&&step<5)return;
        const v=i?reveal(f,5):1;
        fade(c,v,()=>{disc(c,xs[i],308,10,day.accent);text(c,yr,xs[i]-45,218,78,day.ink,595);text(c,texts[i],xs[i]-45,391,42,day.accent,590);});
      });
      return;
    }
    const x1=115,x2=845,y=328;
    text(c,'病房护士',49,154,55,day.ink,640);
    text(c,'社区医护',908,154,55,day.ink,640,'right');
    line(c,x1,y,x2,y,day.rule,4);
    const move=f.step<2?0:f.step===2?.41*reveal(f,2):.41+.59*reveal(f,3);
    const dx=x1+(x2-x1)*move;
    if(move)line(c,x1,y,dx,y,day.accent,4);
    marker(c,x1,y,f.step<3,day);marker(c,x2,y,f.step===3,day);
    if(f.step>=1){
      const v=reveal(f,1);
      for(let i=0;i<16;i++){
        const cx=752+(i%8)*18,cy=199+Math.floor(i/8)*18;
        if(i<Math.ceil(16*v))disc(c,cx,cy,5.5,day.accent);
      }
      text(c,'16 家协作机构',907,260,31,day.soft,540,'right');
    }
    if(f.step>=2){
      const bottom=459;
      line(c,dx,y+14,dx,y+43,day.accent,2.5);
      panel(c,dx-90,y+47,180,82,'#d3e8e0',8);
      text(c,'营养处方',dx,bottom-44,33,day.ink,635,'center');
      if(f.step===3){
        const ack=cap((reveal(f,3)-.72)/.28);
        fade(c,ack,()=>text(c,'社区接续',x2,534,42,day.accent,620,'center'));
      }else{
        text(c,'随患者资料交接',49,530,34,day.soft,555);
      }
    }

  }

  const outsidePolicy=[
    {topic:'院外跟进',requirement:'长期营养管理',policy:0,hospital:'四川省肿瘤医院',site:1,action:'医生回阅居家日志',evidence:1},
    {topic:'院外跟进',requirement:'长期营养管理',policy:0,hospital:'北京世纪坛医院',site:2,action:'研究团队每周视频回访',evidence:2},
    {topic:'社区接续',requirement:'医联体营养服务',policy:3,hospital:'兰溪市人民医院',site:4,action:'2022 年病例 · 处方交社区',evidence:4}
  ];
  function homePolicyRows(c,f,current) {
    const p=day;
    outsidePolicy.forEach((r,i)=>{
      const active=i===current,site=reveal(f,r.site),evidence=reveal(f,r.evidence);
      const y=81+i*260;
      if(active)line(c,20,y-12,20,y+165,p.accent,6);
      text(c,'政策',54,y,37,p.soft,555);
      text(c,f.step>=r.policy?r.requirement:r.topic,181,y,52,active?p.accent:p.ink,635);
      fade(c,site,()=>{
        text(c,'医院',54,y+83,37,p.soft,555);
        text(c,r.hospital,181,y+83,49,p.ink,625);
      });
      fade(c,evidence,()=>text(c,r.action,181,y+151,41,p.soft,535));
      line(c,54,y+206,918,y+206,p.rule,2);
    });
  }
  function arc(c,x,y,r,fraction,color,width){
    if(fraction<=0)return;
    c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();
    c.arc(x,y,r,-Math.PI/2,Math.PI*(2*fraction-.5));c.stroke();
  }
  function timeLimit(c,x,y,r,progress){
    arc(c,x,y,r,1,day.rule,r*.047);
    for(let i=0;i<24;i++){
      const angle=-Math.PI/2+i*Math.PI/12,major=i%6===0;
      const inR=r*(major?.81:.88),outR=r*.94;
      line(c,x+Math.cos(angle)*inR,y+Math.sin(angle)*inR,
        x+Math.cos(angle)*outR,y+Math.sin(angle)*outR,major?day.soft:day.rule,major?3:2);
    }
    arc(c,x,y,r,progress,day.accent,r*.052);
    const angle=-Math.PI/2+progress*Math.PI*2;
    disc(c,x+r*Math.cos(angle),y+r*Math.sin(angle),r*.047,day.accent);
    text(c,'24',x,y-r*.04,r*.81,day.ink,635,'center');
  }
  function dateLeaf(c,x,y,w,dayName){
    const h=w*.86;
    panel(c,x,y,w,h,'#daeae2',10);
    c.save();c.beginPath();c.roundRect(x,y,w,h,10);c.clip();
    c.fillStyle='#47917e';c.fillRect(x,y,w,h*.12);c.restore();
    text(c,'周'+dayName,x+w/2,y+h*.56,w*.32,day.ink,635,'center');
  }
  function insideOverview(c){
    const yc=262;
    timeLimit(c,175,yc,82,1);
    line(c,478,yc+68,478,yc-67,day.accent,11);
    line(c,439,yc-28,478,yc-67,day.accent,11);line(c,478,yc-67,517,yc-28,day.accent,11);
    text(c,'诊疗中',786,yc-5,55,day.ink,590,'center');
    line(c,684,yc+58,888,yc+58,day.accent,5);
    for(const x of [684,888])line(c,x,yc+45,x,yc+65,day.accent,4);
    [175,478,786].forEach((x,i)=>text(c,['限时首筛','提高评估率','营养支持'][i],x,437,49,day.ink,610,'center'));
  }
  function qualityTarget(c,f){
    const on=reveal(f,2),x=673;
    text(c,'国家质控目标',58,144,42,day.soft,550);
    text(c,'住院患者',56,271,74,day.ink,610);
    text(c,'营养评估率',54,391,92,day.accent,640);
    const top=414-242*on;
    line(c,x,435,x,top,day.accent,14);
    if(on>0){const arm=60*Math.min(1,on*2);line(c,x-arm,top+arm,x,top,day.accent,14);line(c,x,top,x+arm,top+arm,day.accent,14);}
  }
  function assessmentShare(c,f){
    const progress=f.step===3?0:reveal(f,4),x=480-202*progress,y=299,r=166;
    text(c,'邵逸夫医院 · 2024 年',53,61,42,day.soft,575);
    arc(c,x,y,r,1,'#d7e6dd',25);
    if(f.step===3)arc(c,x,y,r,reveal(f,3),'#94b8a8',7);
    if(progress)arc(c,x,y,r,.4982*progress,day.accent,25);
    fade(c,1-cap(progress*3),()=>{
      text(c,'5,995',x,y-11,93,day.ink,630,'center');
      text(c,'名风险者',x,y+74,45,day.soft,540,'center');
    });
    fade(c,cap((progress-.24)/.64),()=>{
      text(c,'49.82%',x,y-8,81,day.accent,660,'center');
      text(c,'获进一步评估',x,y+65,39,day.ink,550,'center');
      text(c,'2,987 人',557,190,76,day.accent,635);
      text(c,'进一步评估',557,263,41,day.soft,545);
      line(c,555,316,884,316,day.rule,3);
      text(c,'5,995 人',557,383,70,day.ink,615);
      text(c,'筛出营养风险',557,459,40,day.soft,545);
    });
  }
  function treatmentSupport(c,f){
    const p=f.step===6?reveal(f,6):0;
    fade(c,1-cap(p*2.5),()=>{
      text(c,'规范化诊疗',479,205,64,day.ink,595,'center');
      line(c,100,300,859,300,day.rule,3);
      const grow=reveal(f,5);
      line(c,480-380*grow,300,480+379*grow,300,day.accent,8);
      for(const x of [100,859])line(c,x,283,x,317,day.accent,5);
      text(c,'营养支持',479,406,90,day.accent,630,'center');
    });
    if(f.step<6)return;
    const enter=cap((p-.15)/.85);
    fade(c,enter,()=>{
      text(c,'湖南省肿瘤医院 · 放疗病房',53,61,42,day.soft,570);
      dateLeaf(c,102,177,233,'一');dateLeaf(c,627,177,233,'二');
      text(c,'复筛',218,456,64,day.ink,620,'center');
      text(c,'护理交班',742,456,64,day.ink,620,'center');
      line(c,375,282,584,282,day.rule,4);
      const end=375+209*enter;
      line(c,375,282,end,282,day.accent,5);
      disc(c,end,282,8,day.accent);
      if(enter>.75)fade(c,(enter-.75)*4,()=>arrow(c,557,282,584,day.accent,5));
    });
  }
  function policyBridge(c,f) {
    if(f.step===0){insideOverview(c);return;}
    if(f.step===1){
      timeLimit(c,480,277,173,reveal(f,1));
      text(c,'小时内',480,365,46,day.soft,550,'center');
      text(c,'自入院时刻起算',480,526,47,day.ink,590,'center');return;
    }
    if(f.step===2){qualityTarget(c,f);return;}
    if(f.step<5){assessmentShare(c,f);return;}
    treatmentSupport(c,f);
  }
  function homeBridge(c,f) {
    const active=[-1,0,1,2,2][f.step];
    if(f.compact){homePolicyRows(c,f,active);return;}
    const x=51,to=538,ys=[144,275,461];
    text(c,'国家政策',x,66,32,day.soft,590);
    text(c,'医院实践',to,66,32,day.soft,590);
    text(c,'长期营养管理',x,211,46,active===0||active===1?day.accent:day.ink,630);
    text(c,f.step>=3?'医联体营养服务':'社区接续',x,465,46,active===2?day.accent:day.ink,630);
    outsidePolicy.forEach((r,i)=>{
      fade(c,reveal(f,r.site),()=>{
        if(i<2){
          line(c,353,210,406,210,day.rule,3);
          line(c,406,210,406,ys[i],day.rule,3);
        }
        arrow(c,i<2?406:389,ys[i],501,active===i?day.accent:day.rule,3);
        text(c,r.hospital,to,ys[i],41,active===i?day.accent:day.ink,635);
        text(c,r.action,to,ys[i]+52,32,day.soft,535);
      });
    });
  }
  function queue(c,f) {
    const p=day,k=f.step;
    if(k===3||k===4){
      text(c,k===3?'医助核对':'统一口径',62,125,41,p.soft,560);
      if(k===3){
        text(c,'待办名单',60,225,78,p.ink,645);
        arrow(c,70,320,385,p.accent,4);
        text(c,'提醒责任人',61,428,72,p.accent,630);
      }else{
        text(c,'已完成评估人数',60,236,65,p.ink,625);
        line(c,62,307,837,307,p.accent,5);
        text(c,'筛出风险人数',60,393,63,p.ink,605);
        text(c,'核对试点前后差异',65,510,38,p.soft,545);
      }
      return;
    }
    if(k<3){
      text(c,'筛出营养风险',53,102,38,p.soft,550);
      text(c,'5,995 人',53,198,88,p.ink,600);
      const left=56,right=906,y=323;
      line(c,left,y,right,y,p.rule,25);
      if(k===0)return;
      const fraction=2987/5995;
      line(c,left,y,left+(right-left)*fraction*reveal(f,1),y,p.accent,25);
      const split=left+(right-left)*fraction;
      line(c,split,y-17,split,y+17,p.sheet,5);
      text(c,'2,987',52,413,65,p.accent,620);
      text(c,'已计入进一步评估',53,478,34,p.soft,520);
      text(c,'3,008',right,413,65,p.ink,620,'right');
      text(c,'未计入进一步评估',right,478,34,p.soft,520,'right');
      return;
    }
    if(k===7){
      line(c,journeyX[0],journeyY,journeyX[2],journeyY,p.accent,4);
      const checks=['风险转评估','异常转临床','出院转随访'];
      journeyX.forEach((x,i)=>{
        text(c,journeyLabels[i],x,231,64,p.ink,610,'center');
        marker(c,x,journeyY,true,p);
        fade(c,reveal(f,7),()=>text(c,checks[i],x,396,43,p.accent,625,'center'));
      });
      return;
    }
    const actions=k===5?['异常信息','医助跟踪','临床处置']:['病房交接','接收方签收','首次随访'];
    line(c,journeyX[0],journeyY,journeyX[2],journeyY,p.rule,4);
    actions.forEach((label,i)=>{
      marker(c,journeyX[i],journeyY,i===2,p);
      text(c,label,journeyX[i],241,49,p.ink,590,'center');
    });
  }
  function policyYears(c,f) {
    const p=day;
    if(f.step===0||f.step===3){
      const names=f.step===0?['诊疗支持','住院质控','长期接续']:['医院','社区','家庭'];
      const xs=[121,477,833];
      line(c,xs[0],329,xs[2],329,p.rule,4);
      xs.forEach((x,i)=>{
        marker(c,x,329,f.step===3,p);
        text(c,names[i],x,235,f.step===0?51:64,p.ink,620,'center');
      });
      if(f.step===3)text(c,'长期营养管理',479,440,43,p.accent,610,'center');
      return;
    }
    if(f.step===1){
      text(c,'肿瘤规范化诊疗',71,205,68,p.ink,630);
      line(c,71,305,865,305,p.rule,3);
      text(c,'营养支持',71,401,76,p.accent,650);
      return;
    }
    const picked=Math.min(4,Math.max(0,Math.round(f.control*4)));
    const start=79,end=874,y=298;
    text(c,'临床营养专业质控目标',start,122,44,p.ink,605);
    line(c,start,y,end,y,p.rule,4);
    for(let i=0;i<5;i++){
      const x=start+(end-start)*i/4;
      marker(c,x,y,i===picked,p);
      text(c,String(2022+i),x,375,i===picked?51:44,i===picked?p.accent:p.soft,i===picked?650:520,'center');
    }
    text(c,'提高住院患者营养评估率',start,478,45,p.ink,600);
  }
  function outlook(c,f) {
    const p=night,k=f.step;
    if(k<2){
      const blocks=[100,100,100,79],x0=74,groupW=216;
      if(k===1)text(c,'379 个示范病房',x0,115,69,p.ink,620);
      else text(c,'示范病房项目',x0,115,55,p.ink,610);
      for(let i=0;i<4;i++)for(let j=0;j<blocks[i];j++){
        const x=x0+i*groupW+(j%10)*17.5,y=208+Math.floor(j/10)*17.5;
        const n=i*100+j,lit=k===1&&n<Math.ceil(379*reveal(f,1));
        // Groups of 100 facilitate counting; they do not encode geography.
        disc(c,x,y,lit?5.5:4.1,lit?p.accent:p.rule);
      }
      text(c,'每点 1 个病房',x0,419,31,p.soft,515);
      if(k===1)fade(c,reveal(f,1),()=>{
        line(c,x0,465,897,465,p.rule,2);
        text(c,'29 个省级地区',x0,532,50,p.ink,595);
        text(c,'截至 2024 年 7 月',899,537,31,p.soft,520,'right');
      });
      return;
    }
    const items=[['院内','更多科室参与'],['院外','异常有人回应']];
    items.forEach(([where,target],i)=>{
      const y=224+i*179,active=k===i+3;
      line(c,65,y+87,891,y+87,p.rule,2);
      text(c,where,65,y,53,active?p.accent:p.soft,600);
      arrow(c,243,y,375,active?p.accent:p.rule,3);
      text(c,target,425,y,60,active?p.ink:p.soft,610);
    });
  }
  const b=(title,caption,action)=>({title,caption,...(action?{action}:{})});
  const source=(source,label='查看依据')=>({source,label});
  const page=(page,label)=>({page,label});
  const scenes=[
    {theme:'dark',layout:'spread',label:'全周期总览',draw:opening,beats:[
      b('癌症营养\n从病房到家','国家要求管哪些环节？医院已经做到哪一步？'),
      b('住院后\n先做什么？','国家临床营养科建设指南明确了首次营养筛查的时限。',page(3,'看筛查和评估')),
      b('治疗中\n如何支持？','国家癌症防治行动把营养支持纳入规范化诊疗。',page(4,'看病房如何复筛')),
      b('出院后\n谁来接续？','《国民营养计划》提出对癌症等营养相关慢性病开展长期营养管理。',page(9,'看院外接续'))]},
    {theme:'light',layout:'reverse',label:'五家医院的实践',draw:gallery,beats:[
      b('五家医院\n五种做法','从住院评估，看到谁接住出院后的记录。'),
      b('邵逸夫医院','筛出营养风险后，追踪有多少人得到进一步评估。',page(3,'进入邵逸夫案例')),
      b('湖南省肿瘤医院','放疗病房把每周复筛排入护理交班。',page(4,'进入湖南案例')),
      b('四川省肿瘤医院','患者回家后提交康复日志，由专业团队回阅。',page(5,'进入四川案例')),
      b('北京世纪坛医院','老年胃肠肿瘤术后研究中，团队每周视频回访。',page(6,'进入北京案例')),
      b('兰溪市人民医院','病房护士把患者资料和营养处方交给社区。',page(7,'进入兰溪案例'))]},
    {theme:'light',layout:'spread',label:'邵逸夫医院 · 住院筛评',control:{label:'切换研究年份',from:'2021 年',to:'2024 年',value:1,minStep:4},draw:screening,beats:[
      b('住院后\n先看风险','谁有营养风险，需要进一步评估？'),
      b('24 小时内首筛','《临床营养科建设与管理指南（试行）》以住院时刻起算。',source('clinical-department-2022','看首次筛查条款')),
      b('两项完成率','邵逸夫医院追踪筛查率和风险者进一步评估率。',source('zhejiang-quality','查看研究')),
      b('33,159 人\n完成筛查','2024 年研究统计的 33,159 名肿瘤患者均完成筛查。'),
      b('筛出风险后\n谁得到评估？','进一步评估率以筛出营养风险者为分母。可切换年份核对研究记录。',source('zhejiang-quality','核对两个分母'))]},
    {theme:'light',layout:'spread',label:'湖南省肿瘤医院 · 放疗病房',draw:week,beats:[
      b('放疗期间\n怎样复评？','癌症防治行动要求规范化诊疗做好营养支持。',source('national-cancer-plan','看行动方案第十四项')),
      b('病房的周历','湖南省肿瘤医院放疗营养示范病房的公开实践。',source('hunan-radiotherapy','看病房研究')),
      b('周一复筛','病房重新筛查营养风险。'),
      b('周二交班','护理团队在晨会汇报复筛结果。'),
      b('若风险持续','持续有风险或改善不足时，进入下一步评估。'),
      b('多学科查房\n调整方案','论文报告，本病房 NRS 2002 ≥3 分者营养评估率为 100%。',source('hunan-radiotherapy','核对病房统计范围'))]},
    {theme:'light',layout:'reverse',label:'四川省肿瘤医院 · 居家日志',mobileHeight:815,draw:journal,beats:[
      b('居家日志\n谁来回阅？','四川省肿瘤医院营养工作室将院内服务延伸到家。'),
      b('从病房开始','工作室在住院期间开展营养筛查和评估。'),
      b('患者提交日志','“营养百家”涵盖 10 个病种。画面为流程示意。',source('sichuan-remote-monitor','查工作室材料')),
      b('医生回阅日志','团队根据患者记录，了解近期康复变化。'),
      b('营养顾问\n反馈指导','公开材料介绍了分工，日志持续提交比例尚未披露。',source('sichuan-remote-monitor','查看服务范围'))]},
    {theme:'dark',layout:'spread',label:'北京世纪坛医院 · 视频回访',mobileHeight:690,draw:video,beats:[
      b('术后回家\n谁来跟进？','北京世纪坛医院的单中心随机对照研究。'),
      b('152 名患者','研究对象为接受胃肠道肿瘤手术的老年患者。',source('bj-shijitan-h2h','核对入组条件')),
      b('两组各 76 人','比较常规组与接受医院到家庭营养支持的干预组。'),
      b('出院前带走膳食计划','干预组获得家庭膳食搭配和烹饪指导。'),
      b('每周视频回访','回家后家属记录摄食量，团队通过视频随访。'),
      b('核查体重和饮食日志','同时关注并发症预警。研究评价的是整套干预。',source('bj-shijitan-h2h','查看研究方法和结局'))]},
    {theme:'light',layout:'reverse',label:'兰溪市人民医院 · 社区交接',draw:township,beats:[
      b('营养处方\n交到社区','兰溪市人民医院牵头开展县域医共体协作。'),
      b('16 家社区机构\n加入协作','社区医生与护士加入协作团队。',source('zj-lanxi-hch','查研究中的协作团队')),
      b('病房交接','患者资料随营养处方一同转交。'),
      b('社区接续','研究对象为晚期胃肠道肿瘤术后营养不良患者。'),
      b('2022 年病例','研究回顾 2022 年 1 至 8 月的 100 例病例。',source('zj-lanxi-hch','查看病例范围')),
      b('实践在先\n政策随后','国家随后提出将临床营养纳入医联体建设。',source('clinical-nutrition-2024','查医联体接续条款'))]},
    {theme:'light',layout:'spread',label:'政策与实践 · 院内',draw:policyBridge,
      crosswalkRows:[
        ['住院 24 小时内首次营养筛查','clinical-department-2022','邵逸夫医院 · 2024 年研究中 33,159 人均完成筛查，首筛时限未披露。','zhejiang-quality'],
        ['提高住院患者营养评估率','quality-2026','邵逸夫医院 · 2,987 / 5,995 名风险患者得到进一步评估，研究报告 49.82%。','zhejiang-quality'],
        ['规范化诊疗中提供营养支持','national-cancer-plan','湖南省肿瘤医院 · 放疗示范病房周一复筛，周二护理交班。','hunan-radiotherapy']
      ],beats:[
      b('院内要做什么？','住院筛查、风险评估与治疗期支持，各有政策依据。'),
      b('入院后\n24 小时内首筛','《临床营养科建设与管理指南（试行）》明确首次营养筛查时限。',source('clinical-department-2022','看筛查要求')),
      b('提高\n营养评估率','2026 年临床营养专业质控目标关注住院患者营养评估。',source('quality-2026','看质控目标')),
      b('从筛查\n看到评估','观察营养筛查结果如何转成评估记录。',page(3,'进入医院案例')),
      b('约一半\n获进一步评估','2024 年，2,987 / 5,995 人，原文报告 49.82%。',page(3,'对照该院两年数据')),
      b('诊疗中\n要有营养支持','癌症防治行动实施方案第十四项。',source('national-cancer-plan','看政策条款')),
      b('复筛结果\n进入护理交班','该放疗示范病房周一复筛，周二由护理团队交班。',page(4,'进入病房案例'))]},
    {theme:'light',layout:'spread',label:'政策与实践 · 院外',mobileHeight:860,draw:homeBridge,
      crosswalkRows:[
        ['对癌症患者开展长期营养管理','national-nutrition-plan','四川省肿瘤医院 · 患者提交康复日志，医生回阅，营养顾问反馈。','sichuan-remote-monitor'],
        ['对癌症患者开展长期营养管理','national-nutrition-plan','北京世纪坛医院 · 老年胃肠道肿瘤术后研究的干预组每周接受视频回访。','bj-shijitan-h2h'],
        ['将临床营养纳入医联体建设','clinical-nutrition-2024','兰溪市人民医院 · 2022 年病例已有病房向社区交接营养处方的记录，早于 2024 年通知。','zj-lanxi-hch']
      ],beats:[
      b('出了医院\n怎样接续？','《国民营养计划》提出癌症等营养相关慢性病的长期营养管理。',source('national-nutrition-plan','看长期营养管理条款')),
      b('四川\n回阅居家日志','患者提交，医生回阅，营养顾问反馈。',page(5,'查看日志流程')),
      b('北京\n每周视频跟进','来自老年胃肠道肿瘤术后研究的干预组。',page(6,'查看回访研究')),
      b('医联体\n接续治疗','2024 年通知提出将临床营养纳入医联体建设。',source('clinical-nutrition-2024','看医联体通知')),
      b('兰溪\n交接营养处方','当地较早的研究记录了病房向社区传递营养处方。',page(7,'查看社区交接'))]},
    {theme:'light',layout:'reverse',label:'我的判断 · 服务机会',draw:queue,beats:[
      b('先从院内做起','协助有风险的患者完成进一步营养评估。以下为试点建议。'),
      b('哪些人未计入评估？','邵逸夫医院 2024 年研究数据。具体原因需回到病区核实。',source('zhejiang-quality','核对原始统计')),
      b('核实待评原因','公开比例无法直接说明每位患者为何未计入评估。'),
      b('名单与提醒','由院方指定责任人，医助核对待办名单。'),
      b('评估率\n有变化吗？','用同一口径对比试点前后，记录实际完成时间。'),
      b('治疗异常\n谁来处理？','由医助追踪待处理事项，由临床团队决定处置。'),
      b('出院交接\n谁来签收？','确认接收团队、签收状态和首次随访安排。'),
      b('三处交接，\n值得试点吗？','核实医院需求、实施成本与付费意愿，再决定试点范围。')]},
    {theme:'light',layout:'spread',label:'收束 · 政策解读',control:{label:'翻阅年度质控目标',from:'2022 年',to:'2026 年',value:1,minStep:2,maxStep:2},draw:policyYears,beats:[
      b('营养管理\n贯穿诊疗','把癌症专项行动、住院质量改进与长期接续放在一起看。'),
      b('把营养支持\n纳入诊疗','癌症防治行动把营养支持列入规范化诊疗要求。',source('national-cancer-plan','查第十四项')),
      b('连续五年\n关注评估率','2022—2026 年国家临床营养专业质控目标持续要求改进。',source('quality-series','查五份年度文件')),
      b('回到家后\n谁来接续？','长期营养管理和医联体政策共同指向院内外衔接。',source('national-nutrition-plan','查看长期管理依据'))]},
    {theme:'dark',layout:'spread',label:'收束 · 全国展望',draw:outlook,beats:[
      b('示范病房\n走到哪里了？','观察已经开展的项目，再判断可以向哪里延伸。'),
      b('项目覆盖多广？','统计单位为项目示范病房。相应地区的医院覆盖率仍需另行核实。',source('ward-program','核对项目统计口径')),
      b('接下来\n看两个方向','以下是基于公开案例的展望。'),
      b('院内\n走进更多科室','湖北省肿瘤医院公开介绍了营养科常态参与多学科诊疗的实践。',source('hubei-practice','看湖北实践')),
      b('院外\n让异常有回应','沿一份记录核对谁收到、谁处理，以及患者何时得到反馈。',source('zj-lanxi-hch','查社区交接案例'))]}
  ];
  window.cinemaDeck={scenes};
})();
