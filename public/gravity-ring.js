(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ns = 'http://www.w3.org/2000/svg';
  const scene = $('app'), rotor = $('rotor'), incoming = $('incoming');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const compact = window.matchMedia('(max-width:800px) and (min-height:501px)');
  const shortDial = window.matchMedia('(max-width:400px) and (min-height:501px) and (max-height:650px)');
  const dict = window.OrbitWords;
  const sound = window.OrbitSound?.create('gravity');
  const speeds = [{id:'relaxed',label:'舒缓',seconds:15},{id:'standard',label:'标准',seconds:9},
    {id:'fast',label:'快速',seconds:6},{id:'challenge',label:'挑战',seconds:4}];
  const acceleratedFlightTime=280;
  const speedKey='ontrack.oxford-orbit.gravity.speed';
  let speed=speeds[1];
  try { speed=speeds.find(option=>option.id===localStorage.getItem(speedKey)) || speed; } catch {}
  let captureTime=speed.seconds*1000, speedTrigger=null, speedOpenedAt=0;
  let level = 'A1', mode = 'home', phase = 'flight', wheel = [], deck = [], answers = [], step = 0;
  let lastGroup = [], direction = 0, ticks = 0, angle = 0, fromAngle = 0, startAngleAt = 0;
  let remaining = captureTime, flightRate = 1, lastTimestamp = 0, feedbackTime = 0, raf = 0, paused = false;
  let faceViews = [], badgeWidth = 40;
  let groupWords = [], wordStates = new Map(), recovery = false;
  let streak = 0, bestStreak = 0, previousBest = 0, hitFlight = null, roundReceipt = null;
  const mod = value => (value % 6 + 6) % 6;
  const point = (radius, degrees) => {
    const radians = (degrees - 90) * Math.PI / 180;
    return [radius * Math.cos(radians), radius * Math.sin(radians)];
  };
  const pair = p => p.map(n => n.toFixed(2)).join(' ');
  const polygon = points => 'M' + points.map(pair).join(' L') + ' Z';
  const hex = r => polygon(Array.from({length:6}, (_, i) => point(r, i * 60 + 30)));
  function svg(tag, attrs, parent) {
    const el = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key,value]) => el.setAttribute(key, value));
    if (parent) parent.append(el);
    return el;
  }
  function shuffled(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function drawFrame() {
    const frame = $('frame');
    svg('circle', {r:193.6, fill:'#0c0d0b', filter:'url(#shadow)'}, frame);
    svg('circle', {r:191.4, fill:'url(#field)',stroke:'url(#rim)','stroke-width':2.3}, frame);
    [187.5,181.8,174.7,158,151,70].forEach((r,i) => svg('circle',{r,fill:'none',stroke:['#464a40','#171a15','#777b6a','#393d33','#303329','#404438'][i],'stroke-width':i===2?.65:1},frame));
    for(let i=0;i<120;i++){
      const major = i%10===0, middle=i%5===0;
      const start=point(major?175:middle?177.5:180,i*3), end=point(184.5,i*3);
      svg('path',{d:'M'+pair(start)+' L'+pair(end),stroke:major?'#a1a593':middle?'#737966':'#525746','stroke-width':major?1.5:.85},frame);
    }
    for(let i=0;i<6;i++){
      const d=i*60, [x,y]=point(163,d+15);
      const bearing=svg('text',{class:'bearing',x,y,'text-anchor':'middle','dominant-baseline':'central',transform:'rotate('+((d+15>90&&d+15<270)?d+195:d+15)+' '+x+' '+y+')'},frame);
      bearing.textContent=String(d).padStart(3,'0');
      const a=point(148,d), b=point(224,d);
      svg('path',{class:'flight-lane',d:'M'+pair(a)+' L'+pair(b)},$('lanes'));
    }
    svg('path',{d:hex(165),fill:'#141612',stroke:'#22261e','stroke-width':3,filter:'url(#shadow)'},frame);
    svg('path',{d:hex(164),fill:'url(#field)',stroke:'url(#rim)','stroke-width':1},frame);
    svg('circle',{r:59.5,fill:'#12140f',stroke:'#474c3f','stroke-width':1},frame);
    for (let i = 0; i < 6; i++) {
      for (const [layer, radius] of [[$('charge-segments'), 170], [$('result-seal'), 24]]) {
        const a = point(radius, i * 60 - 22), b = point(radius, i * 60 + 22);
        const d = 'M' + pair(a) + ' A' + radius + ' ' + radius + ' 0 0 1 ' + pair(b);
        svg('path', {d, class:'energy-segment', 'data-slot':i}, layer);
      }
      for(let j=0;j<2;j++)svg('line',{},$('rim-sparks'));
    }
  }
  function refreshCharge() {
    let lit = 0;
    groupWords.forEach(item => {
      const state = wordStates.get(item.en);
      if (state === 'first' || state === 'recovered') lit++;
    });
    for (const segment of document.querySelectorAll('.energy-segment')) {
      const word = groupWords[Number(segment.dataset.slot)];
      segment.dataset.state = word ? wordStates.get(word.en) : 'empty';
    }
    $('charge-segments').dataset.lit = lit;
    $('circuit-lock').setAttribute('opacity',lit===6?.65:0);
    $('circuit-lock').setAttribute('stroke-dashoffset',0);
    $('dial').setAttribute('aria-label', mode === 'home' ? '六个英文词围成的可旋转引力环' : '引力环已充能 ' + lit + ' / ' + groupWords.length + ' 段');
  }
  function hideImpact() {
    hitFlight = null;
    $('capture-fx').setAttribute('visibility', 'hidden');
    $('charge-segments').querySelector('.arriving')?.classList.remove('arriving');
    if($('charge-segments').dataset.lit==='6'){
      $('circuit-lock').setAttribute('opacity',.65);$('circuit-lock').setAttribute('stroke-dashoffset',0);
    }
  }
  function drawImpact(elapsed) {
    if (!hitFlight || reduce.matches || elapsed >= 900) { hideImpact(); return; }
    const travel = Math.min(elapsed / 255, 1);
    const advance = t => hitFlight.radius * (1 - t * t);
    const head = advance(travel), tail = advance(Math.max(0, travel - .18));
    $('charge-flight').setAttribute('transform', 'rotate(' + hitFlight.degrees + ')');
    $('charge-flight').setAttribute('opacity', travel === 1 ? 0 : Math.min(1, .4 + travel * 8));
    for (const id of ['charge-glow', 'charge-tail']) {
      $(id).setAttribute('y1', -head);
      $(id).setAttribute('y2', -tail);
    }
    $('charge-spark').setAttribute('cy', -head);
    const wave = Math.max(0, Math.min(1, (elapsed - 240) / 370));
    const pulse = Math.max(0,1-Math.abs(elapsed-285)/135);
    $('core-light').setAttribute('opacity',pulse*(.31+streak*.045));
    $('core-wave').setAttribute('r',8+162*(1-Math.pow(1-wave,2)));
    $('core-wave').setAttribute('stroke-width',1.7+streak*.22);
    $('core-wave').setAttribute('opacity',wave>0&&wave<1?.9-wave*.42:0);
    const burst=Math.max(0,Math.min(1,(elapsed-500)/385));
    if(burst>0)hitFlight.segment.classList.remove('arriving');
    if(roundReceipt?.perfect){
      $('circuit-lock').setAttribute('opacity',burst>0?.85:0);
      $('circuit-lock').setAttribute('stroke-dashoffset',1-burst);
    }
    const sparks=$('rim-sparks').children;
    const count=roundReceipt?.perfect?12:Math.min(8,3+streak);
    for(let i=0;i<sparks.length;i++){
      const spark=sparks[i];
      if(i>=count || !burst || burst===1){spark.setAttribute('opacity',0);continue;}
      const d=roundReceipt?.perfect?30*i:hitFlight.slotAngle+(i-(count-1)/2)*5;
      const distance=170+burst*(12+i%3*7), length=(2.5+i%3*1.7)*(1-burst);
      const a=point(distance,d), b=point(distance+length,d+burst*.7);
      spark.setAttribute('x1',a[0]);spark.setAttribute('y1',a[1]);spark.setAttribute('x2',b[0]);spark.setAttribute('y2',b[1]);
      spark.setAttribute('opacity',Math.min(1,burst*12)*(1-burst));
    }
  }
  function buildWheel(words) {
    wheel = words.slice();
    rotor.replaceChildren();
    faceViews = wheel.map((word,index) => {
      const face=svg('g',{class:'face','data-en':word.en,'data-source':index},rotor);
      const shape=svg('g',{},face);
      /* Corners follow a hexagon's apothem. One trapezoid spans each receiving side. */
      svg('path',{class:'pad',d:'M-75 -136 L75 -136 L35 -66 L-35 -66 Z'},shape);
      svg('path',{class:'edge',d:'M-71 -133 H71 M-33 -69 H33'},shape);
      svg('path',{d:'M-9 -129 H9',fill:'none',stroke:'#8b9182','stroke-width':1.5},shape);
      const label=svg('text',{class:'dial-label','text-anchor':'middle','dominant-baseline':'central'},face);
      label.textContent=word.en;
      const w=label.getComputedTextLength(), maxWidth=94;
      if(w>maxWidth){ label.setAttribute('textLength',maxWidth); label.setAttribute('lengthAdjust','spacingAndGlyphs'); }
      return {face,shape,label};
    });
  }
  function renderAngle(deg) {
    angle=deg;
    faceViews.forEach(({face,shape,label},i)=>{
      const d=i*60+deg, [x,y]=point(103,d);
      shape.setAttribute('transform','rotate('+d+')');
      label.setAttribute('x',x.toFixed(2)); label.setAttribute('y',y.toFixed(2));
      const position=mod(i+ticks);
      face.dataset.position=position;
      face.classList.toggle('selected',position===direction);
    });
    if(mode==='game'&&wheel.length) $('aligned-word').textContent=currentFace().en;
  }
  function flightGraphic(fraction) {
    const d=direction*60, progress=reduce.matches?0:fraction;
    const movingR=reduce.matches?182:202-56*progress;
    const p=point(movingR,d), tail=point(Math.min(219,movingR+15),d);
    $('incoming-tail').setAttribute('d','M'+pair(p)+' L'+pair(tail));
    $('incoming-tail').setAttribute('class','incoming-line');
    $('incoming-marker').setAttribute('d','M0 5.5 -4.5 -3.5 0 -1.5 4.5 -3.5Z');
    $('incoming-marker').setAttribute('transform','translate('+pair(p)+') rotate('+d+')');
    const startRadius=shortDial.matches && direction%3===0?207:231;
    const labelPoint=point(startRadius-(startRadius-175)*progress,d);
    const limit=compact.matches?213:264;
    labelPoint[0]=Math.max(-limit+badgeWidth/2,Math.min(limit-badgeWidth/2,labelPoint[0]));
    $('incoming-label').setAttribute('transform','translate('+pair(labelPoint)+')');
  }
  function prepareSignal(item) {
    incoming.style.display='';
    incoming.dataset.inlet=direction;
    const text=item.zh;
    const chars=Array.from(text);
    const labelText=chars.length>8?chars.slice(0,7).join('')+'…':text;
    const badge=$('incoming-label');
    badge.querySelector('text').textContent=labelText;
    const w=Math.max(40,badge.querySelector('text').getComputedTextLength()+16);
    badgeWidth=w;
    const rect=badge.querySelector('rect');
    rect.setAttribute('x',-w/2); rect.setAttribute('width',w);
    flightGraphic(0);
  }
  function currentFace(){return wheel[mod(direction-ticks)];}
  function showScreen(which) {
    mode=which; scene.dataset.screen=which;
    $('intro').hidden=which!=='home'; $('mission').hidden=which!=='game';
    $('controls').hidden=which!=='game'; $('pause').hidden=which!=='game';
    $('results').hidden=which!=='result';
    $('foot-note').textContent=which==='game'?(matchMedia('(pointer:fine)').matches?'← → 旋转 · 空格接收 · 回车加速':'左右旋转 · 点按接收'):'每局 6 词';
  }
  function loadPreview() {
    showScreen('home');
    delete scene.dataset.verdict;
    delete scene.dataset.result;
    groupWords = []; wordStates.clear(); hideImpact(); refreshCharge();
    const sample=dict.draw(level,6,lastGroup);
    if(sample.length<6){$('start').disabled=true;return;}
    $('start').disabled=false; ticks=0; direction=1;
    buildWheel(sample);renderAngle(0);prepareSignal(sample[direction]);
  }
  function setButtons(disabled) {
    for (const id of ['left','right','catch','accelerate']) $(id).disabled=disabled;
  }
  function progress() {
    $('count').textContent=(step+1)+' / '+deck.length;
    $('steps').replaceChildren(...deck.map((_,i)=>{
      const el=document.createElement('i');
      el.className=i===step?'current':i<step?(answers[i].correct?'correct':'missed'):'';
      return el;
    }));
  }
  function showTime() {
    $('timebar').style.transform='scaleX('+Math.max(0,remaining/captureTime)+')';
    $('timer').textContent=Math.ceil(remaining/flightRate/1000)+' s';
  }
  function paintSpeed() {
    for(const id of ['home-speed','game-speed']){
      const button=$(id);
      button.querySelector('span').textContent=id==='home-speed'?'来词速度 · '+speed.label:speed.label;
      button.setAttribute('aria-label','调整来词速度，当前'+speed.label+'，每词'+speed.seconds+'秒');
    }
    for(const option of $('speed-options').children)option.setAttribute('aria-checked',String(option.dataset.speed===speed.id));
  }
  function locateSpeedMenu() {
    if(!speedTrigger)return;
    const menu=$('speed-menu'), anchor=speedTrigger.getBoundingClientRect(), box=menu.getBoundingClientRect();
    const left=Math.max(8,Math.min(innerWidth-box.width-8,anchor.right-box.width));
    const top=innerHeight-anchor.bottom>=box.height+12?anchor.bottom+4:Math.max(8,anchor.top-box.height-4);
    menu.style.left=left+'px';menu.style.top=top+'px';
  }
  function advanceFlight(elapsed) {
    remaining=Math.max(0,remaining-elapsed*flightRate);
    showTime();flightGraphic(1-remaining/captureTime);
    if(!remaining)capture();
  }
  function holdClock() {
    cancelAnimationFrame(raf);
    const elapsed=lastTimestamp?Math.max(0,performance.now()-lastTimestamp):0;
    lastTimestamp=0;
    if(phase==='flight')advanceFlight(elapsed);
    else feedbackTime=Math.max(0,feedbackTime-elapsed);
  }
  function openSpeed(button) {
    if(speedTrigger||(paused&&!button.closest('#pause-dialog')))return;
    if(mode==='game'&&!paused)holdClock();
    speedTrigger=button;speedOpenedAt=performance.now();
    button.setAttribute('aria-expanded','true');$('speed-menu').showModal();locateSpeedMenu();
    $('speed-options').querySelector('[aria-checked="true"]').focus({preventScroll:true});
  }
  function closeSpeed(restart=true) {
    if(!speedTrigger)return;
    const trigger=speedTrigger;speedTrigger=null;
    if(startAngleAt)startAngleAt+=performance.now()-speedOpenedAt;
    trigger.setAttribute('aria-expanded','false');$('speed-menu').close();
    if(restart){
      trigger.focus({preventScroll:true});
      if(mode==='game'&&!paused){lastTimestamp=performance.now();raf=requestAnimationFrame(tick);}
    }
  }
  for(const option of speeds){
    const button=document.createElement('button');button.type='button';button.className='speed-option';button.dataset.speed=option.id;
    button.setAttribute('role','menuitemradio');
    const label=document.createElement('span'),duration=document.createElement('span');
    label.textContent=option.label;duration.textContent=option.seconds+' 秒';button.append(label,duration);
    button.onclick=()=>{
      const fraction=remaining/captureTime, nextTime=option.seconds*1000;
      if(phase==='flight'&&flightRate>1)flightRate=Math.max(2,flightRate*nextTime/captureTime);
      speed=option;captureTime=nextTime;remaining=fraction*captureTime;
      try{localStorage.setItem(speedKey,option.id);}catch{}
      paintSpeed();if(mode==='game'&&phase==='flight'){showTime();flightGraphic(1-fraction);}
      closeSpeed();
    };
    $('speed-options').append(button);
  }
  for(const id of ['home-speed','game-speed'])$(id).onclick=()=>openSpeed($(id));
  const menu=$('speed-menu');
  menu.addEventListener('cancel',event=>{event.preventDefault();closeSpeed();});
  menu.addEventListener('click',event=>{
    if(event.target!==menu)return;
    const rect=menu.getBoundingClientRect();
    if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)closeSpeed();
  });
  menu.addEventListener('keydown',event=>{
    const options=Array.from($('speed-options').children), i=options.indexOf(document.activeElement);
    let to;
    if(event.key==='ArrowDown'||event.key==='ArrowRight')to=(i+1)%options.length;
    if(event.key==='ArrowUp'||event.key==='ArrowLeft')to=(i+options.length-1)%options.length;
    if(event.key==='Home')to=0;if(event.key==='End')to=options.length-1;
    if(to!==undefined){event.preventDefault();options[to].focus();}
  });
  window.addEventListener('resize',locateSpeedMenu);window.addEventListener('scroll',locateSpeedMenu,{passive:true});
  paintSpeed();
  function newSignal() {
    phase='flight';remaining=captureTime;flightRate=1;
    hideImpact();
    delete scene.dataset.verdict;
    for (const {face} of faceViews) face.classList.remove('answer-face');
    const item=deck[step], position=mod(wheel.findIndex(w=>w.en===item.en)+ticks);
    const available=[0,1,2,3,4,5].filter(d=>d!==direction&&d!==position);
    direction=available[Math.floor(Math.random()*available.length)];
    scene.dataset.phase='flight'; $('run-level').textContent=level;
    $('target').textContent=item.zh; $('target').dataset.en=item.en; $('target').classList.toggle('long',item.zh.length>7);
    $('feedback').textContent='转动词环，让匹配的英文对准琥珀色箭头。';
    setButtons(false);progress();showTime();renderAngle(ticks*60);prepareSignal(item);
  }
  function startGame(group, context, isRecovery = false) {
    cancelAnimationFrame(raf); paused=false; lastTimestamp=0; step=0; answers=[]; ticks=0; angle=0; fromAngle=0; startAngleAt=0;
    deck=shuffled(group); recovery=isRecovery; streak=0; bestStreak=0; roundReceipt=null;
    previousBest=window.OrbitProgress?.get('gravity')?.bestStreak || 0;
    if(!recovery){
      groupWords=deck.slice();
      wordStates=new Map(groupWords.map(item=>[item.en,'empty']));
    }
    showScreen('game');buildWheel(shuffled(context));refreshCharge();
    sound?.unlock();sound?.play('start',{streak:0});
    newSignal();$('catch').focus({preventScroll:true});lastTimestamp=performance.now();raf=requestAnimationFrame(tick);
  }
  function rotate(delta) {
    if(mode!=='game'||paused||speedTrigger||phase!=='flight')return;
    ticks+=delta;fromAngle=angle;startAngleAt=performance.now();
    sound?.unlock();sound?.play('turn',{direction:delta});
    if(reduce.matches){renderAngle(ticks*60);}
    else renderAngle(angle);
  }
  function accelerate() {
    if(mode!=='game'||paused||speedTrigger||phase!=='flight'||flightRate>1)return;
    const now=performance.now();
    advanceFlight(Math.max(0,now-lastTimestamp));
    lastTimestamp=now;
    if(phase!=='flight')return;
    flightRate=Math.max(2,remaining/acceleratedFlightTime);
    $('accelerate').disabled=true;
    showTime();
    sound?.play('boost');
  }
  function capture() {
    if(mode!=='game'||paused||speedTrigger||phase!=='flight')return;
    const item=deck[step], picked=currentFace(), correct=picked.en===item.en;
    phase='feedback';scene.dataset.phase='feedback';answers.push({item,correct});
    streak=correct?streak+1:0;
    const brokeRecord=!recovery && previousBest>0 && streak>previousBest && bestStreak<=previousBest;
    bestStreak=Math.max(bestStreak,streak);
    wordStates.set(item.en,correct?(recovery?'recovered':'first'):'missed');
    window.OrbitProgress?.record('gravity',item.en,correct,{recovery});
    if(answers.length===deck.length && !roundReceipt){
      const perfect=!recovery && deck.length===6 && bestStreak===6;
      const result=window.OrbitProgress?.finish('gravity',bestStreak,{perfect,recovery});
      roundReceipt={perfect,newBest:result?.newBest===true};
    }
    feedbackTime=correct?950:2400;
    startAngleAt=0;renderAngle(ticks*60);
    scene.dataset.verdict=correct?'hit':'learn';
    refreshCharge();
    if(correct){
      if(!reduce.matches){
        const slot=groupWords.findIndex(word=>word.en===item.en);
        const segment=$('charge-segments').children[slot];
        segment.classList.add('arriving');
        hitFlight={degrees:direction*60,radius:146+56*remaining/captureTime,slotAngle:slot*60,segment};
        $('capture-fx').setAttribute('visibility','visible');
        drawImpact(0);
      }
      const messages=[recovery?'已补回':'✓ 接收成功',item.en];
      if(streak===3||streak===6)messages.push(streak+' 连击');
      if(brokeRecord)messages.push('新纪录');
      $('feedback').textContent=messages.join(' · ');
    }else{
      faceViews[wheel.findIndex(word=>word.en===item.en)].face.classList.add('answer-face');
      $('feedback').textContent='接收词是 '+item.en+' · '+item.zh;
    }
    $('timer').textContent=correct?(streak>=3?streak+' 连击':'已接收'):'可在结算后补回';
    $('timebar').style.transform='scaleX(0)';
    const cue=!correct?'miss':recovery?'recover':streak===3||brokeRecord?'streak':'hit';
    setButtons(true);sound?.play(cue,{streak});
  }
  function tick(now) {
    raf=0;if(mode!=='game'||paused||speedTrigger)return;
    const dt=lastTimestamp?Math.max(0,now-lastTimestamp):0;lastTimestamp=now;
    if(phase==='flight'){
      if(startAngleAt&&angle!==ticks*60){
        const t=reduce.matches?1:Math.min(1,(now-startAngleAt)/265);
        // Travel quickly, pass the detent slightly, then settle back onto the tooth.
        const u=t-1, snap=1+2.21*u*u*u+1.21*u*u;
        renderAngle(fromAngle+(ticks*60-fromAngle)*snap);
        if(t>=1){startAngleAt=0;renderAngle(ticks*60);}
      }
      advanceFlight(dt);
    }else{
      feedbackTime-=dt;
      if(hitFlight)drawImpact(950-feedbackTime);
      if(feedbackTime<=0){
        if(step===deck.length-1){finish();return;}
        step++;newSignal();
      }
    }
    if(mode==='game'&&!paused&&!speedTrigger)raf=requestAnimationFrame(tick);
  }
  function finish() {
    if(mode!=='game'||!roundReceipt)return;
    cancelAnimationFrame(raf);showScreen('result');scene.dataset.phase='complete';
    delete scene.dataset.verdict;
    for(const {face} of faceViews)face.classList.remove('answer-face');
    hideImpact();incoming.style.display='none';
    const states=Array.from(wordStates.values());
    const first=states.filter(state=>state==='first').length;
    const recovered=states.filter(state=>state==='recovered').length;
    const pending=groupWords.length-first-recovered;
    const {perfect,newBest}=roundReceipt;
    const title=perfect?'六词全中':recovery?(pending?'本轮回练完成':'已补齐六段能量'):'本轮完成';
    scene.dataset.result=perfect?'perfect':recovery?(pending?'partial-recovery':'recovered'):'regular';
    $('result-title').textContent=title;
    $('summary').textContent='首轮接对 '+first+' / '+groupWords.length+(recovered?' · 已补回 '+recovered+' 词':'')+(pending?' · 待补 '+pending+' 词':'');
    const record=$('streak-result');
    record.hidden=recovery||!bestStreak;
    record.textContent=newBest?'个人新纪录 · '+bestStreak+' 连击':'本轮最高 '+bestStreak+' 连击';
    $('review-list').replaceChildren(...groupWords.map(item=>{
      const state=wordStates.get(item.en), done=state==='first', fixed=state==='recovered';
      const li=document.createElement('li'), mark=document.createElement('span'), en=document.createElement('b'), zh=document.createElement('span'), status=document.createElement('span');
      li.dataset.state=state;mark.className='mark';mark.textContent=done?'✓':fixed?'↻':'·';mark.setAttribute('aria-hidden','true');
      en.textContent=item.en;zh.textContent=item.zh;status.className='word-result';status.textContent=done?'首轮接对':fixed?'已补回':'待补回';
      li.append(mark,en,zh,status);return li;
    }));
    const redo=$('redo'), next=$('next');
    redo.hidden=pending===0;redo.textContent='补回 '+pending+' 个词';
    next.className=pending?'secondary':'primary';redo.className=pending?'primary':'secondary';
    next.parentElement.insertBefore(pending?redo:next,pending?next:redo);
    sound?.play(perfect?'perfect':recovery&&!pending?'restored':'complete');
    $('result-title').focus({preventScroll:true});
  }
  function pause() {
    if(mode!=='game'||paused)return;
    if(speedTrigger)closeSpeed(false);
    holdClock();paused=true;sound?.stop();
    startAngleAt=0;renderAngle(ticks*60);
    $('pause-dialog').showModal();$('continue').focus();
  }
  function resume() {
    if(!paused)return;
    paused=false;$('pause-dialog').close();lastTimestamp=0;
    if(mode==='game'){sound?.unlock();if(phase==='flight')$('catch').focus({preventScroll:true});else $('pause').focus();lastTimestamp=performance.now();raf=requestAnimationFrame(tick);}
  }
  $('pause').onclick=pause;$('continue').onclick=resume;
  $('pause-dialog').addEventListener('cancel',e=>{e.preventDefault();resume()});
  $('leave').onclick=()=>{sound?.stop();paused=false;$('pause-dialog').close();cancelAnimationFrame(raf);loadPreview();$('start').focus({preventScroll:true});};
  $('left').onclick=()=>rotate(-1);$('right').onclick=()=>rotate(1);$('catch').onclick=capture;$('accelerate').onclick=accelerate;
  function syncSound(){
    const enabled=Boolean(sound?.enabled), label=enabled?'关闭音效':'开启音效';
    $('sound').querySelector('use').setAttribute('href',enabled?'#i-sound':'#i-muted');
    $('sound').setAttribute('aria-label',label);$('sound').setAttribute('aria-pressed',String(enabled));$('sound').title=label;
  }
  $('sound').onclick=()=>{if(!sound)return;const next=!sound.enabled;sound.setEnabled(next);if(next)sound.unlock();else sound.stop();syncSound();};
  window.addEventListener('orbit-sound-change',syncSound);syncSound();
  document.addEventListener('keydown',e=>{
    if(mode!=='game'||paused||speedTrigger||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    if(e.key==='Escape'){e.preventDefault();pause();return;}
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!e.repeat)rotate(e.key==='ArrowLeft'?-1:1);return;}
    const active=document.activeElement;
    if(e.key==='Enter'&&!active.matches('a[href],button:not(#catch,#accelerate,.rotate)')){
      e.preventDefault();
      if(!e.repeat)accelerate();
      return;
    }
    if(e.code==='Space'&&!e.repeat && !['game-speed','sound','pause','accelerate'].includes(active.id)){e.preventDefault();capture();}
  });
  function onLeavePage(){sound?.stop();if(mode==='game')pause();else if(speedTrigger)closeSpeed(false);}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)onLeavePage();});
  window.addEventListener('pagehide',onLeavePage);
  document.querySelector('.back').addEventListener('click',()=>sound?.stop());
  $('start').onclick=()=>{const list=wheel.slice();lastGroup=list.map(w=>w.en);startGame(list,list);};
  $('next').onclick=()=>{const list=dict.draw(level,6,lastGroup);lastGroup=list.map(w=>w.en);startGame(list,list);};
  $('redo').onclick=()=>{const missed=groupWords.filter(item=>wordStates.get(item.en)==='missed');if(missed.length)startGame(missed,wheel.slice(),true);};
  $('settings').onclick=()=>{sound?.stop();loadPreview();$('start').focus({preventScroll:true});};
  function sizeDial() {
    $('dial').setAttribute('viewBox',shortDial.matches?'-217 -220 434 440':compact.matches?'-217 -247 434 494':'-270 -255 540 510');
    if(wheel.length&&mode!=='result'){
      buildWheel(wheel);renderAngle(angle);
      prepareSignal(mode==='home'?wheel[direction]:deck[step]);
      if(mode==='game')flightGraphic(phase==='flight'?1-remaining/captureTime:1);
      if(mode==='game' && phase==='feedback' && !answers[step].correct){
        faceViews[wheel.findIndex(word=>word.en===deck[step].en)].face.classList.add('answer-face');
      }
    }
  }
  compact.addEventListener('change',sizeDial);shortDial.addEventListener('change',sizeDial);
  reduce.addEventListener('change',()=>{
    if(!wheel.length || mode==='result')return;
    if(reduce.matches){ startAngleAt=0;renderAngle(ticks*60);hideImpact(); }
    flightGraphic(mode==='game'?1-remaining/captureTime:0);
  });
  sizeDial();drawFrame();
  if(!dict){$('start').disabled=true;$('start').textContent='词库未载入';return;}
  dict.levels.forEach(id=>{
    const label=document.createElement('label'), input=document.createElement('input'), span=document.createElement('span');
    label.className='level-option';input.name='level';input.type='radio';input.value=id;input.checked=id===level;span.textContent=id;
    input.addEventListener('change',()=>{if(input.checked){level=id;loadPreview();}});
    label.append(input,span);$('level-options').append(label);
  });
  loadPreview();
})();
