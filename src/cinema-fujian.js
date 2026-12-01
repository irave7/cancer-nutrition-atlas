/* Ordinal chapter IDs also identify the underlying hospital dossiers. */
(() => {
  'use strict';

  const ink = '#163d39', accent = '#077b68';
  const muted = '#48645d', lineColor = '#b7c8bf', faint = '#dde5de';
  const white = '#f4f5ed', mint = '#98dfbf', soft = '#b9d2ca';
  const paper='#f6f0df', charcoal='#294538', moss='#486351';
  const face = '"Brief Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
  const clip = n => Math.max(0, Math.min(1,n));
  const smooth = n => { const v = clip(n); return v*v*(3-2*v); };
  const beat = (title,caption) => ({title,caption});
  function label(c,value,x,y,size,color=ink,weight=520,align='left') {
    c.save();c.fillStyle=color;c.font=weight+' '+size+'px '+face;c.textAlign=align;
    c.textBaseline='alphabetic';c.fillText(value,x,y);c.restore();
  }
  function stroke(c,points,color,width=2) {
    c.save();c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();c.restore();
  }
  function dot(c,x,y,r,color) {
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  }
  function box(c,x,y,w,h,r,fill,border){
    c.save();c.beginPath();c.roundRect(x,y,w,h,r);
    if(fill){c.fillStyle=fill;c.fill();}
    if(border){c.strokeStyle=border;c.lineWidth=1.7;c.stroke();}c.restore();
  }
  function phase(f,threshold) {
    if(f.step<threshold)return 0;
    return f.step>threshold||f.full||f.reduced?1:smooth(f.entered);
  }
  function fade(c,alpha,draw) {
    if(alpha<=0)return;c.save();c.globalAlpha*=alpha;draw();c.restore();
  }

  const hospitals=['省肿瘤医院','协和医院','省妇产医院'];
  const openingActions=['术后营养随访研究','放化疗后手术队列','妇儿精准放疗协作'];
  const pilotQuestions=['术后复评了吗？','谁签收营养记录？','谁接出院首访？'];
  function selectedMarker(c,x,y,tone) {
    c.save();c.lineWidth=3;c.strokeStyle=tone;c.beginPath();
    c.arc(x,y,11,0,Math.PI*2);c.stroke();c.restore();
  }
  // Both bookends use the exact same hospital baselines, physical marks and
  // label origins. A proposed question replaces only its own earlier finding.
  function hospitalRegister(c,f,closing) {
    const stations=[392,625,850], positions=[2,1,0];
    const fixedLabels=[{x:916,align:'right'},{x:625,align:'center'},{x:343,align:'left'}];
    const fg=closing?white:ink, secondary=closing?soft:muted, selected=closing?mint:accent;
    label(c,'医院',55,103,34,secondary,540);
    if(closing){
      dot(c,411,93,7,soft);label(c,'公开做法',432,103,31,soft,535);
      selectedMarker(c,655,93,mint);label(c,'拟议核验',676,103,31,mint,570);
    }else{
      ['治疗中','转科','离院后'].forEach((stage,i)=>label(c,stage,stations[i],103,34,secondary,540,'center'));
    }
    for(let i=0;i<3;i++){
      const y=201+i*127, x=stations[positions[i]], on=f.step===i+1;
      const {x:captionX,align}=fixedLabels[i];
      label(c,hospitals[i],55,y+13,42,on?selected:fg,on?680:570);
      stroke(c,[[stations[0],y],[stations[2],y]],closing?'#58746b':lineColor,2);
      if(!closing){
        dot(c,x,y,on?12:8,on?selected:secondary);
        if(f.step>i)fade(c,phase(f,i+1),()=>{
          label(c,openingActions[i],captionX,y+55,37,on?selected:secondary,on?640:545,align);
        });
      }else{
        const change=phase(f,i+1);
        fade(c,1-smooth(change/.45),()=>{
          dot(c,x,y,8,secondary);
          label(c,openingActions[i],captionX,y+55,37,secondary,545,align);
        });
        fade(c,smooth((change-.4)/.6),()=>{
          selectedMarker(c,x,y,selected);
          label(c,pilotQuestions[i],captionX,y+55,37,on?selected:fg,on?640:555,align);
        });
      }
    }
  }
  const overview=(c,f)=>hospitalRegister(c,f,false);
  const recap=(c,f)=>hospitalRegister(c,f,true);

  function policyDrawing(c,f) {
    const documents=[
      ['福建居民营养计划','医院、社区、家庭','长期管理'],
      ['国家结直肠癌诊疗规范','最佳支持治疗','营养支持'],
      ['福建宫颈癌行动方案','规范诊疗配套','营养与护理']
    ];
    if(!f.step){
      for(let i=0;i<3;i++){
        const y=156+i*122;
        label(c,documents[i][0],63,y,43,ink,600);
        label(c,i===1?'国家诊疗规范':'省级行动',895,y,33,muted,510,'right');
        stroke(c,[[64,y+37],[894,y+37]],lineColor,1.5);
      }
      return;
    }
    const [doc,context,requirement]=documents[f.step-1];
    label(c,doc,65,143,42,muted,560);
    stroke(c,[[65,183],[894,183]],lineColor,2);
    if(f.step===1){
      const xs=[95,472,851], y=311;
      stroke(c,[[xs[0],y],[xs[2],y]],lineColor,3);
      stroke(c,[[xs[0],y],[xs[0]+(xs[2]-xs[0])*phase(f,1),y]],accent,4);
      ['医院','社区','家庭'].forEach((where,i)=>{
        dot(c,xs[i],y,9,accent);label(c,where,xs[i],y-42,57,ink,630,'center');
      });
      label(c,'长期营养管理',66,448,51,accent,625);
    }else{
      label(c,context,66,270,40,ink,530);
      fade(c,.5+.5*phase(f,f.step),()=>{
        label(c,requirement,58,425,105,accent,690);
        stroke(c,[[65,464],[65+requirement.length*99,464]],accent,5);
      });
    }
  }

  function followupTimeline(c,f,wide) {
    if(f.step<1)return;
    const settled=f.step>1||f.reduced||f.full||f.manual;
    const sec=settled?4.95:f.progress*4.95;
    const y=wide?393:f.compact?612:487,baseline=wide?456:f.compact?679:537;
    const xs=wide?[19,556,1360]:[73,393,873];
    const arrival=[.36,.88,1.51],months=['1 个月','3 个月','6 个月'];
    const leg=(start,end)=>smooth((sec-start)/(end-start));
    const x=xs[0]+(xs[1]-xs[0])*leg(.55,.88)+(xs[2]-xs[1])*leg(1.06,1.51);
    stroke(c,[[xs[0],y],[xs[2],y]],'#59756f',2);
    fade(c,leg(.26,.38),()=>{
      stroke(c,[[xs[0],y],[x,y]],mint,4);
      dot(c,x,y,6.5,mint);
    });
    xs.forEach((px,i)=>fade(c,leg(arrival[i]-.055,arrival[i]+.13),()=>{
      dot(c,px,y,6.5,mint);
      label(c,months[i],px,baseline,wide?40:f.compact?43:35,white,560,['left','center','right'][i]);
    }));
  }
  function cohort(c,f) {
    const wide=f.width>=1200,result=f.step>=2;
    const selected=1-clip(f.control??0),reveal=phase(f,2);
    if(wide){
      const amount=result?'68':'205',size=211;
      label(c,amount,8,242,size,white,655);
      c.save();c.font='655 '+size+'px '+face;
      const units=28+c.measureText(amount).width;c.restore();
      label(c,'人',units,238,47,soft,550);
      if(result){
        label(c,'总队列 205 人',18,317,37,soft,530);
        label(c,'占比 33.2%',275,317,37,mint,600);
      }else label(c,'结直肠癌根治术后入组',18,317,38,soft,530);
    }else{
      label(c,result?'68':'205',54,173,150,white,640);
      label(c,'人',result?257:358,170,38,soft,550);
      if(result){
        label(c,'占入组患者的 33.2%',878,154,38,mint,600,'right');
        label(c,'总队列 205 人',878,205,f.compact?44:32,soft,525,'right');
      }else label(c,'结直肠癌根治术后入组',878,153,40,soft,520,'right');
    }
    // The camera starts on member 104 of the one cohort, then widens around
    // that fixed point. All 205 keep their positions through the result cue.
    const voice=document.querySelector('#voice-track');
    const autoplay=document.documentElement.classList.contains('is-playing');
    const settle=f.step!==0||f.reduced||f.full||f.manual||(voice?.paused&&!autoplay);
    const pull=settle?1:smooth((f.time-.34)/1.94),zoom=Math.exp((1-pull)*Math.log(26));
    const gx=wide?525:76,gy=wide?65:256,dx=wide?41.2:39.6,dy=wide?24.3:f.compact?30.5:17.2;
    const radius=wide?8:5.5,cx=gx+10*dx,cy=gy+4*dy;
    const left=gx-22,top=gy-29,right=gx+20*dx+31,bottom=gy+9*dy+29;
    c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
    for(let i=0;i<205;i++){
      const x=cx+(Math.floor(i/10)-10)*dx*zoom,y=cy+(i%10-4)*dy*zoom;
      const r=radius*Math.sqrt(zoom);
      if(x+r<left||x-r>right||y+r<top||y-r>bottom)continue;
      dot(c,x,y,r,'#b8d2c5');
      if(result)fade(c,reveal*selected,()=>dot(c,x,y,r,'#557871'));
      if(result&&i<68){
        const turn=smooth(clip(reveal*1.42-(i/67)*.42));
        fade(c,turn*selected,()=>dot(c,x,y,r+.9,mint));
      }
    }
    c.restore();
    if(!f.step)label(c,'每点代表一名入组患者',wide?gx-9:70,wide?358:f.compact?626:497,wide?32:f.compact?42:35,soft,500);
    followupTimeline(c,f,wide);
  }

  function openFolio(c,narrow){
    const im=window.presentationAssets?.clinicalFolio;
    if(im?.complete&&im.naturalWidth){
      if(narrow){
        const sx=im.naturalWidth*.52,sy=im.naturalHeight*.025;
        const sw=im.naturalWidth*.45,sh=im.naturalHeight*.95;
        c.drawImage(im,sx,sy,sw,sh,103,28,754,808);
      }else c.drawImage(im,48,40,864,576);
      return;
    }
    if(narrow)box(c,103,28,754,808,12,paper,'#bbbea9');
    else{
      box(c,48,40,864,576,19,'#21493f');
      box(c,63,56,406,543,10,paper);box(c,488,54,408,546,10,paper);
    }
  }
  function wardTransfer(c,f) {
    const small=f.compact;
    openFolio(c,small);
    const lx=small?158:91,top=small?97:131;
    label(c,'回顾性研究',lx,top,small?44:34,moss,570);
    label(c,'198',lx-5,small?245:265,small?158:139,charcoal,615);
    label(c,'人',lx+(small?310:275),small?239:261,small?48:38,charcoal,560);
    label(c,'局部晚期直肠癌',lx,small?313:323,small?52:43,charcoal,580);
    const x=small?186:547,y=small?383:142,gap=small?118:135;
    const lineBottom=y+gap*2;
    stroke(c,[[x,y],[x,lineBottom]],'#b5b7a3',3);
    const span=phase(f,2);
    if(span>0)stroke(c,[[x,y],[x,y+gap*2*span]],'#47745b',5);
    const steps=['治疗前','放化疗','外科手术'];
    for(let i=0;i<steps.length;i++){
      const yy=y+i*gap;
      const reached=i===0?f.step>0:span>=i*.5;
      dot(c,x,yy,reached?10:7,reached?'#36664e':'#a7b19c');
      label(c,steps[i],x+31,yy+13,small?48:44,reached?charcoal:moss,reached?635:500);
    }
    if(f.step===1||f.step===2)fade(c,phase(f,1),()=>{
      label(c,'体重、体成分',x+32,y+66,small?41:34,moss,520);
    });
    if(f.step===3)fade(c,phase(f,3),()=>{
      const yy=small?744:513;
      selectedMarker(c,x,yy-13,'#497359');
      label(c,'拟核对签收人',x+32,yy,small?49:39,'#365a42',620);
    });
    if(!small)label(c,'研究流程示意',539,574,24,'#576d5b',485);
  }

  function arms(c,f) {
    if(f.step<3){
      const sites=['省妇幼保健院','五四北院区'];
      const px=[64,245],yt=[138,338],actions=['登记预康复研究','放疗协作平台'];
      stroke(c,[[106,197],[106,yt[1]-11],[209,yt[1]-11]],'#a6bbb0',4);
      for(let i=0;i<2;i++){
        const x=px[i],y=yt[i],shown=f.step>0&&(i===1||f.step===2),active=(i===1&&f.step===1)||(i===0&&f.step===2);
        label(c,sites[i],x,y,61,active?accent:ink,active?665:575);
        if(shown)fade(c,phase(f,i===1?1:2),()=>label(c,actions[i],x+2,y+66,44,active?accent:muted,545));
      }
      if(f.step===2)fade(c,phase(f,2),()=>{
        box(c,61,450,837,95,9,'#e2eee6');
        label(c,'方案包含营养、运动和心理支持',89,510,47,ink,595);
      });
      return;
    }
    const value=clip(f.control??.5);
    // Empty seats represent the recruitment target. No actual enrolment is
    // asserted by this picture, and the toggle never changes the denominator.
    label(c,'计划招募',62,81,f.compact?47:39,muted,560);
    for(let i=0;i<2;i++){
      const x=66+i*441,active=i===0?value<=.6:value>=.4,tone=active?accent:'#76988c';
      label(c,i?'对照组':'干预组',x,153,46,active?ink:muted,590);
      label(c,'42',x-4,273,115,tone,620);label(c,'人',x+158,264,43,muted,540);
      c.save();c.strokeStyle=tone;c.lineWidth=active?3.8:2.5;c.beginPath();
      for(let n=0;n<42;n++){
        const cx=x+18+(n%7)*48,cy=321+Math.floor(n/7)*30;
        c.moveTo(cx+8.7,cy);c.arc(cx,cy,8.7,0,Math.PI*2);
      }c.stroke();c.restore();
    }
    const foot=value<.4?'营养、运动及心理干预':value>.6?'按登记方案接受常规护理':'两组均接受常规护理';
    label(c,foot,66,561,f.compact?46:40,muted,535);
  }

  // Parallel treatment paths are alternative clinical situations; the shared
  // endpoint is a proposed responsibility, not an estimate of coverage.
  function treatmentRoute(c,f,cervix) {
    const s=f.step;
    const routes=cervix?[
      ['手术路径','核对辅助治疗安排'],['根治性放化疗','约定疗程复评']
    ]:[
      ['择期手术','记录进食与体重'],['部分直肠癌','放化疗后转外科']
    ];
    const edge=cervix?'居家异常反馈':'出院联系安排';
    const ys=[177,411],x=98,knee=572,merge=685,gate=850,mid=294;
    const routePath=(y)=>{
      const path=new Path2D();path.moveTo(x,y);path.lineTo(knee-32,y);
      const side=y<mid?1:-1;
      path.quadraticCurveTo(knee,y,knee+22,y+side*28);
      path.lineTo(merge-28,mid-side*20);path.quadraticCurveTo(merge-10,mid,merge+17,mid);return path;
    };
    for(let i=0;i<2;i++){
      const y=ys[i],line=routePath(y),on=s>=i+1,part=phase(f,i+1);
      c.save();c.lineCap='round';c.lineJoin='round';
      c.strokeStyle='#d5e2d8';c.lineWidth=12;c.stroke(line);
      if(on){c.lineWidth=7;c.strokeStyle=i?'#3c8075':'#117764';
        c.setLineDash([880,920]);c.lineDashOffset=880*(1-part);c.stroke(line);
      }c.restore();
      dot(c,x,y,11,on?accent:lineColor);
      label(c,routes[i][0],x,y-40,56,on?ink:muted,625);
      if(on)fade(c,part,()=>label(c,routes[i][1],x,y+68,42,muted,500));
    }
    stroke(c,[[merge+17,mid],[gate,mid]],s===3?accent:'#afc6ba',s===3?7:4);
    if(s===3){
      dot(c,gate,mid,15,accent);dot(c,gate,mid,5,'#ebf3e8');
      fade(c,phase(f,3),()=>label(c,edge,898,mid+92,43,accent,640,'right'));
    }else selectedMarker(c,gate,mid,lineColor);
  }
  const surgeryBranch=(c,f)=>treatmentRoute(c,f,false);
  const cervicalBranch=(c,f)=>treatmentRoute(c,f,true);
  const evidenceStages=[
    {id:'entry',label:'首诊入院',rows:[
      ['省肿瘤医院','入院做营养评估','1,258 例结直肠癌手术病例的回顾性研究'],
      ['协和医院','治疗前分析体成分','198 例局部晚期直肠癌研究队列'],
      ['省妇产医院','妇瘤首诊与术式判断','省妇幼院级个案，术前营养筛查待核']]},
    {id:'surgery',label:'围手术期',rows:[
      ['省肿瘤医院','外科与营养科拟定术前饮食','92 岁直肠癌患者的院方个案'],
      ['协和医院','术后并发症营养支持','特定淋巴结清扫术后乳糜腹水患者'],
      ['省妇产医院','宫颈残端癌根治术','省妇幼院级个案，术后营养记录未披露']]},
    {id:'therapy',label:'放化疗',rows:[
      ['省肿瘤医院','妇瘤团队含放疗与营养','院方公布团队组成，复评频次待核'],
      ['协和医院','先放化疗，再转手术','198 例局部晚期直肠癌研究队列'],
      ['省妇产医院','化疗预康复含营养支持','省妇幼登记方案，实施院区待核']]},
    {id:'discharge',label:'出院交接',rows:[
      ['省肿瘤医院','研究留有离院前体重记录','术后第 7 天体重缺失时取离院前末次值'],
      ['协和医院','常规营养交接待核','特定术式研究记录了并发症处理和恢复进食'],
      ['省妇产医院','出院前交代复查','省妇幼院级手术个案，营养交接待核']]},
    {id:'followup',label:'院外复评',rows:[
      ['省肿瘤医院','术后跟踪体重','205 例根治术患者，随访至术后 6 个月'],
      ['协和医院','追踪肿瘤结局','常规居家营养复评与反馈待核'],
      ['省妇产医院','淋巴水肿康复随访','五四北院区专病康复，营养随访覆盖待核']]}
  ];

  const compactEvidence={
    entry:[
      ['入院营养评估','1,258 例结直肠癌手术病例'],
      ['治疗前体成分','198 例局部晚期直肠癌'],
      ['妇瘤首诊','省妇幼个案，术前营养筛查待核']
    ],
    surgery:[
      ['术前饮食方案','92 岁直肠癌患者个案'],
      ['并发症营养支持','术后乳糜腹水的特定患者'],
      ['宫颈残端癌手术','省妇幼个案，术后营养记录待核']
    ],
    therapy:[
      ['妇瘤多学科团队','含放疗与营养，复评频次待核'],
      ['放化疗转外科','198 例局部晚期直肠癌'],
      ['化疗预康复方案','省妇幼研究登记，院区待核']
    ],
    discharge:[
      ['离院前体重','作术后第 7 天缺失值的替代'],
      ['常规营养交接待核','仅特定术后并发症有公开记录'],
      ['交代术后复查','省妇幼个案，营养交接待核']
    ],
    followup:[
      ['术后体重追踪','205 例根治术患者，术后 6 个月'],
      ['肿瘤结局追踪','常规居家营养复评待核'],
      ['淋巴水肿康复','五四北院区，营养随访范围待核']
    ]
  };

  const words=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null;
  function wrapped(c,value,x,y,maxWidth,size,color,weight,lineHeight) {
    c.font=weight+' '+size+'px '+face;
    const measure=t=>c.measureText(t).width;
    if(measure(value)<=maxWidth){
      label(c,value,x,y,size,color,weight);return;
    }
    const tokens=words?[...words.segment(value)].map(part=>part.segment):Array.from(value);
    let best=0,lowest=Infinity;
    for(let i=1;i<tokens.length;i++){
      const first=tokens.slice(0,i).join('').trim(),last=tokens.slice(i).join('').trim();
      if(!first||!last||/^[，。 、）]/u.test(last))continue;
      const a=measure(first),b=measure(last);
      if(a>maxWidth||b>maxWidth)continue;
      const cost=Math.abs(a/(a+b)-.52)-(/[，、]$/u.test(first)?.25:0);
      if(cost<lowest){lowest=cost;best=i;}
    }
    if(best){
      label(c,tokens.slice(0,best).join('').trim(),x,y,size,color,weight);
      label(c,tokens.slice(best).join('').trim(),x,y+lineHeight,size,color,weight);
      return;
    }
    let run='';
    for(const token of tokens){
      if(run&&measure(run+token)>maxWidth){label(c,run.trim(),x,y,size,color,weight);y+=lineHeight;run='';}
      run+=token;
    }
    if(run)label(c,run.trim(),x,y,size,color,weight);
  }
  function comparative(c,f) {
    const index=f.step===3&&Number.isInteger(f.stageIndex)?f.stageIndex:[0,2,4,4][f.step];
    const stage=evidenceStages[index];
    if(f.compact){
      label(c,stage.label,31,67,60,accent,640);
      const shortRows=compactEvidence[stage.id];
      for(let i=0;i<3;i++){
        const y=100+i*164;
        stroke(c,[[30,y],[928,y]],lineColor,2);
        label(c,stage.rows[i][0],31,y+65,46,muted,605);
        label(c,shortRows[i][0],314,y+65,46,ink,640);
        label(c,shortRows[i][1],31,y+130,41,muted,505);
      }
      return;
    }
    if(f.width>=1200){
      const left=35, finding=257, evidence=744, right=f.width-35;
      label(c,stage.label,left,59,51,accent,660);
      [[left,'医院'],[finding,'已披露做法'],[evidence,'证据适用范围']].forEach(([x,header])=>{
        label(c,header,x,123,29,muted,560);
      });
      for(const [i,[hospital,result,scope]] of stage.rows.entries()){
        const y=149+i*105;
        stroke(c,[[left,y],[right,y]],lineColor,1.6);
        label(c,hospital,left,y+58,38,ink,595);
        wrapped(c,result,finding,y+53,evidence-finding-34,37,ink,630,43);
        wrapped(c,scope,evidence,y+51,right-evidence,31,muted,490,38);
      }
      return;
    }
    label(c,stage.label,53,72,48,accent,660);
    for(const [i,[hospital,result,scope]] of stage.rows.entries()){
      const y=117+i*128;
      stroke(c,[[55,y],[905,y]],lineColor,1.4);
      label(c,hospital,56,y+56,35,muted,570);
      label(c,result,267,y+57,40,ink,640);
      label(c,scope,267,y+105,30,muted,485);
    }
  }
  function practices(c,f) {
    const s=f.step;
    if(s===0){
      const locations=['浙江','湖南','四川'],verbs=['进一步评估','病房交班','居家回阅'];
      for(let i=0;i<3;i++){
        const y=151+i*140;
        label(c,locations[i],65,y+17,39,muted,530);
        label(c,verbs[i],252,y+17,58,ink,640);
        stroke(c,[[65,y+50],[894,y+50]],lineColor,1.5);
      }
      return;
    }
    if(s===1){
      label(c,'49.82%',54,312,146,accent,640);
      const y=368; c.fillStyle=faint;c.fillRect(65,y,823,18);
      c.fillStyle=accent;c.fillRect(65,y,823*.4982*phase(f,1),18);
      label(c,'2,987 / 5,995 名营养风险患者',65,463,43,ink,560);
    }else if(s===2){
      [['周一','营养复筛'],['周二','护理交班']].forEach(([day,work],i)=>{
        const y=184+i*177;
        label(c,day,67,y+28,76,i?accent:ink,635);
        label(c,work,405,y+25,60,ink,560);
        stroke(c,[[66,y+66],[892,y+66]],lineColor,1.5);
      });
    }else{
      const actions=['提交日志','医生回阅','顾问反馈'],xs=[81,461,856],y=289;
      stroke(c,[[xs[0],y],[xs[2],y]],lineColor,3);
      stroke(c,[[xs[0],y],[xs[0]+(xs[2]-xs[0])*phase(f,3),y]],accent,4);
      xs.forEach((x,i)=>{dot(c,x,y,10,accent);label(c,actions[i],x,y+81,43,ink,620,['left','center','right'][i]);});
    }
  }

  function roles(c,f) {
    const s=f.step;
    if(s===3){
      const metrics=[['临床复评','完成复评人数','到期应复评人数'],['首次联系','按期有效联系人数','到期应联系人数']];
      for(let i=0;i<2;i++){
        const [kind,numerator,denominator]=metrics[i],y=147+i*202;
        label(c,kind,62,y+69,46,ink,640);
        label(c,numerator,646,y+26,40,accent,600,'center');
        stroke(c,[[404,y+54],[882,y+54]],accent,2);
        label(c,denominator,646,y+114,38,muted,530,'center');
      }
      return;
    }
    const x0=310,x1=515,x2=835,top=193,bottom=396,entry=phase(f,1),handoff=phase(f,2);
    label(c,'医助',60,top+14,58,s===1?accent:ink,630);
    label(c,'临床团队',60,bottom+14,53,s===2?accent:ink,630);
    for(const y of [top,bottom])stroke(c,[[x0,y],[x2,y]],lineColor,2.2);
    if(s===0){
      dot(c,x0,top,9,accent);dot(c,x0,bottom,9,accent);
      stroke(c,[[x0,top],[x0,bottom]],lineColor,2);
      label(c,'院方确认入组',x0+32,(top+bottom)/2+15,49,ink,600);
      return;
    }
    const stop=x0+(x1-x0)*entry;
    stroke(c,[[x0,top],[stop,top]],accent,6);
    dot(c,x0,top,8,accent);
    label(c,'名单、预约与交接',x0,top-46,43,ink,600);
    if(s===1)dot(c,stop,top,13,accent);
    if(s===2){
      const d1=clip(handoff/.48),d2=clip((handoff-.48)/.52);
      const yy=top+(bottom-top)*d1,xx=x1+(x2-x1)*d2;
      stroke(c,[[x1,top],[x1,yy]],accent,5);
      if(d2>0)stroke(c,[[x1,bottom],[xx,bottom]],accent,5);
      dot(c,xx,yy,12,accent);
      fade(c,handoff,()=>label(c,'评估、方案与异常处置',x2,bottom+76,43,ink,595,'right'));
    }
  }

  window.cinemaDeck={scenes:[
    {label:'三院总览',theme:'light',layout:'spread',draw:overview,beats:[
      beat('福建三院\n从哪里接上？','结直肠癌与宫颈癌营养管理的三条线索。'),
      {...beat('术后追踪','省肿瘤医院对结直肠癌根治术患者开展前瞻性研究。'),action:{page:3,label:'进入省肿瘤案例'}},
      {...beat('从放化疗转到手术','福建医科大学附属协和医院的研究记录了这段治疗过程。'),action:{page:4,label:'进入协和案例'}},
      {...beat('妇儿精准放疗协作','省妇产医院已参与精准放疗协作。相关营养研究由省妇幼登记。'),action:{page:5,label:'进入省妇产案例'}}]},
    {label:'政策依据',theme:'light',layout:'spread',draw:policyDrawing,beats:[
      beat('营养支持贯穿治疗','国家诊疗规范与福建政策提供三条线索。'),
      {...beat('从医院接到社区和家庭','福建居民营养计划提出长期的连续管理。'),action:{source:'fj-nutrition-plan/fj-plan-continuity',label:'查省级计划'}},
      {...beat('结直肠癌的支持治疗','第 6.5 节把营养支持列入最佳支持治疗。'),action:{source:'colorectal-guide-2025/support',label:'查第 6.5 节'}},
      {...beat('宫颈癌诊疗有营养与护理','福建行动方案列入配套措施。'),action:{source:'fj-cervical-plan-2023/treatment-support',label:'查第四部分'}}]},
    {label:'福建省肿瘤医院',theme:'dark',layout:'wide',figureWidth:1400,figureHeight:475,mobileHeight:735,draw:cohort,
      control:{label:'查看队列分组',from:'看 68 人',to:'还原 205 人',value:0,minStep:2},beats:[
      beat('根治术后，继续追踪','这项单中心前瞻性研究跟踪结直肠癌根治术患者。'),
      beat('三次术后随访','术后第 1、3、6 个月，通过复诊或电话追踪。'),
      {...beat('术后仍有营养不良','术后第 6 个月按 GLIM 标准判定。'),action:{source:'fj-cancer-crc-follow',label:'查 68／205 的口径'}},
      {...beat('能接入日常复评吗？','常规营养复评的覆盖人群与责任科室，仍需院方确认。'),action:{source:'fj-cancer-center-entry',label:'查健康管理入口'}}]},
    {label:'福建医科大学附属协和医院',theme:'light',layout:'spread',mobileHeight:865,draw:wardTransfer,beats:[
      beat('从术前开始观察','协和医院回顾了局部晚期直肠癌患者的资料。'),
      {...beat('先记录营养状况','研究分析了患者在放化疗前的体重变化和体成分。'),action:{source:'fj-union-rectal-cohort',label:'查研究人群'}},
      beat('完成放化疗，再接受手术','这个治疗顺序适用于本研究入组人群。'),
      {...beat('转外科时，谁接这份记录？','建议先与病区医生确认营养信息的签收责任。'),action:{source:'fj-union-admission',label:'查入院衔接服务'}}]},
    {label:'福建省妇产医院',theme:'light',layout:'spread',draw:arms,
      control:{label:'比较登记的两个组别',from:'干预组',to:'对照组',value:.5,minStep:3},beats:[
      beat('先看清两个层级','福建省妇产医院为省妇幼保健院五四北院区。'),
      {...beat('院区已有精准放疗协作','五四北院区参与妇儿精准放疗协作平台。'),action:{source:'mat-network',label:'查院区材料'}},
      {...beat('院级登记纳入营养支持','省妇幼登记宫颈癌化疗预康复研究，方案结合运动、营养与心理支持。'),action:{source:'mat-prehab',label:'查试验登记'}},
      {...beat('登记的是计划人数','实施院区、实际入组和研究结果仍待核实。'),action:{source:'mat-registry-cn',label:'查目标样本量'}}]},
    {label:'结直肠癌路径',theme:'light',layout:'spread',draw:surgeryBranch,beats:[
      beat('交接随实际治疗路径展开','拟议服务，以院方安排为准。'),
      beat('择期手术，从术前记录开始','登记近期进食与体重，术后由病区复核。'),
      {...beat('部分直肠癌先接受放化疗','转外科时交接最近一次评估。'),action:{source:'fj-union-rectal-cohort',label:'查协和队列'}},
      {...beat('出院时，约定下一次联系','写清联系人与复评时间。'),action:{source:'compare-discharge',label:'看三院交接'}}]},
    {label:'宫颈癌路径',theme:'light',layout:'spread',draw:cervicalBranch,beats:[
      beat('宫颈癌，先分治疗路径','拟议服务，以妇瘤团队的实际判断为准。'),
      {...beat('手术后，核对辅助治疗安排','是否衔接辅助治疗由临床团队判断。'),action:{source:'mat-surgery',label:'查院级手术个案'}},
      {...beat('根治性放化疗，按疗程复评','由治疗团队约定营养复评节点。'),action:{source:'fj-cancer-cervix-mdt',label:'查多学科材料'}},
      {...beat('离院后，变化交回责任团队','患者反映进食困难等变化，由责任医护评估。'),action:{source:'mat-rehab',label:'查康复随访范围'}}]},
    {label:'三院对照',theme:'light',layout:'wide',figureWidth:1320,figureHeight:500,mobileHeight:605,draw:comparative,
      exploreStages:evidenceStages.map(({id,label})=>({id,label,source:'compare-'+id})),beats:[
      beat('三院在哪一步有记录？','逐项对照公开资料，先看首次就诊。'),
      beat('放化疗怎么衔接？','研究队列、团队名单与登记方案，所指范围各不相同。'),
      beat('院外跟踪什么？','三院公开资料所记录的随访内容不同。'),
      {...beat('并排看三院','点选诊疗阶段，查看各院做法及材料适用范围。'),action:{source:'compare-followup',label:'并排查院外复评'}}]},
    {label:'外院参照',theme:'light',layout:'spread',draw:practices,beats:[
      beat('从外院带回三个具体动作','评估、交班与居家反馈。'),
      {...beat('浙江，追踪进一步评估','邵逸夫医院研究记录 2024 年风险者进一步评估率。'),action:{source:'zhejiang-quality',label:'查评估率分母'}},
      {...beat('湖南，把复筛排进病房日程','湖南省肿瘤医院放疗病房安排复筛与交班。'),action:{source:'hunan-radiotherapy',label:'查病房流程'}},
      {...beat('四川，把居家日志送回团队','四川省肿瘤医院公开了患者记录、团队回阅及反馈的做法。'),action:{source:'sichuan-remote-monitor',label:'查营养工作室'}}]},
    {label:'院内医助协作',theme:'light',layout:'spread',draw:roles,beats:[
      beat('从已有医助合作开始','据公司提供，三院均已启动医助合作。营养试点范围待确认。'),
      beat('医助跟进交接','院方确认入组后，医助核对名单、预约和回执。'),
      beat('临床团队完成评估','医生和营养团队制定方案，处理异常。'),
      {...beat('分别看评估和首次联系','建议按到期人数统计首次有效联系，另核实实际完成的临床复评。'),action:{source:'pilot-terms',label:'查分母与试点安排'}}]},
    {label:'公司试点判断',theme:'dark',layout:'spread',draw:recap,beats:[
      beat('三院各验证一件事','以下为公司试点建议，需由三院分别确认。'),
      {...beat('省肿瘤医院，先看术后复评','到期患者有没有完成营养复评？'),action:{source:'dossier-cancer',label:'回看省肿瘤依据'}},
      {...beat('协和医院，先看转科签收','从放化疗转外科，谁签收最近的营养记录？'),action:{source:'dossier-union',label:'回看协和依据'}},
      {...beat('省妇产医院，先看出院首访','妇瘤患者回家后，谁接首次营养随访？'),action:{source:'dossier-women',label:'回看省妇产依据'}}]}
  ]};
})();
