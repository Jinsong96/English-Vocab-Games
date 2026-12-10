(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const game = $('game');
  const api = window.OrbitWords;
  const starPositions = [[140,33],[167,70],[189,90],[241,121],[134,117],[227,60]];
  const edges = [[0,1],[1,2],[2,3],[2,4],[2,5]];
  const palettes = [[.79,.90,1.02],[.88,.81,1.02],[.95,.94,.84],[.66,.94,1.0]];
  const state = { level:'A1', screen:'intro', group:[], round:[], index:0, answers:[], missed:[], choices:[], answered:false, mode:'normal', streak:0, bestStreak:0, hints:new Set(), heard:new Set(), outcome:null };
  let seed = 4391;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const noiseTable = Float32Array.from({length:4096},random);
  function noise(x,y,z){
    const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z);
    let u=x-ix,v=y-iy,w=z-iz;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
    const t=(ix*71+iy*191+iz*443)&4095;
    const a=noiseTable[t]*(1-u)+noiseTable[(t+71)&4095]*u;
    const b=noiseTable[(t+191)&4095]*(1-u)+noiseTable[(t+262)&4095]*u;
    const c=noiseTable[(t+443)&4095]*(1-u)+noiseTable[(t+514)&4095]*u;
    const d=noiseTable[(t+634)&4095]*(1-u)+noiseTable[(t+705)&4095]*u;
    return (a*(1-v)+b*v)*(1-w)+(c*(1-v)+d*v)*w;
  }
  function world(canvas,kind=0){
    const ctx=canvas.getContext('2d'),n=canvas.width,c=n/2,r=n*.36;
    ctx.clearRect(0,0,n,n);
    const clr=palettes[kind],glow=ctx.createRadialGradient(c,c,r*.85,c,c,r*1.35);
    glow.addColorStop(0,'rgba(180,213,239,.1)');glow.addColorStop(.54,'rgba(160,200,233,.045)');glow.addColorStop(1,'rgba(135,184,226,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,n,n);
    const d=Math.ceil(r)*2+4, start=Math.floor(c-d/2),surface=ctx.getImageData(start,start,d,d),pix=surface.data,salt=kind*13+4;
    for(let y=0;y<d;y++)for(let x=0;x<d;x++){
      const px=(start+x+.5-c)/r,py=(start+y+.5-c)/r,dd=px*px+py*py;if(dd>=1) continue;
      const pz=Math.sqrt(1-dd),u=px*3.8+salt,v=py*3.8+18,w=pz*3.8+9;
      const coarse=noise(u,v,w), mid=noise(u*3.3,v*3.3,w*3.3), grain=noise(u*12.6,v*12.6,w*12.6);
      const stripe=Math.abs(noise(u*2+coarse*2.2,v*2,w*1.6)-.49);
      const albedo=.53+coarse*.22+mid*.19+grain*.11+Math.max(0,.14-stripe)*.85;
      const light=Math.max(0,-px*.71-py*.48+pz*.39+(mid-.5)*.085);
      const rim=Math.pow(1-pz,4.3)*(.22+Math.max(0,-px*.62-py*.56)*.8);
      const lum=(21+238*Math.pow(light,.74))*albedo + 74*rim + (grain-.5)*12;
      const k=(x+y*d)*4;pix[k]=lum*clr[0];pix[k+1]=lum*clr[1]+3;pix[k+2]=lum*clr[2]+7;pix[k+3]=Math.min(255,(1-Math.sqrt(dd))*r*255+70);
    }
    ctx.putImageData(surface,start,start);
    ctx.save();ctx.beginPath();ctx.arc(c,c,r-.5,0,Math.PI*2);ctx.clip();
    let s=7839+kind*392;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
    for(let i=0;i<Math.round(r*2.7);i++){
      const theta=rand()*Math.PI*2,rad=Math.sqrt(rand())*.995,px=Math.cos(theta)*rad,py=Math.sin(theta)*rad,pz=Math.sqrt(1-rad*rad);
      const light=Math.max(0,-px*.7-py*.45+pz*.4),rr=r*(.002+.031*Math.pow(rand(),5));
      ctx.save();ctx.translate(c+px*r,c+py*r);ctx.rotate(theta);ctx.scale(Math.max(.15,pz),1);
      const crater=ctx.createRadialGradient(-rr*.22,-rr*.26,rr*.06,0,0,rr);crater.addColorStop(0,`rgba(20,30,40,${.07+light*.17})`);crater.addColorStop(.7,`rgba(24,35,45,${.04+light*.12})`);crater.addColorStop(.83,`rgba(218,229,233,${.04+light*.16})`);crater.addColorStop(1,'rgba(200,220,234,0)');ctx.fillStyle=crater;ctx.fillRect(-rr,-rr,rr*2,rr*2);ctx.restore();
    }
    ctx.restore();
  }
  function sky(){
    const canvas=$('sky'),w=Math.round(innerWidth),h=Math.round(innerHeight),dpr=Math.min(devicePixelRatio||1,1.6);canvas.width=w*dpr;canvas.height=h*dpr;
    const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.fillStyle='#080c15';ctx.fillRect(0,0,w,h);
    const map=document.createElement('canvas');map.width=230;map.height=Math.max(100,Math.round(230*h/w));const mc=map.getContext('2d'),im=mc.createImageData(map.width,map.height);
    for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++){
      const a=x/map.width,b=y/map.height,f=noise(a*5+3,b*5+4,7)*.55+noise(a*12,b*10,10)*.28+noise(a*31,b*28,12)*.17;
      const m=Math.exp(-Math.pow((a-.74+(b-.45)*.48+(f-.5)*.39)/.29,2))*Math.max(0,f-.19)*23;
      const j=(x+y*map.width)*4;im.data[j]=7+m*.7;im.data[j+1]=11+m*.88;im.data[j+2]=18+m*1.18;im.data[j+3]=255;
    }mc.putImageData(im,0,0);ctx.drawImage(map,0,0,w,h);
    let s=99831;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};const count=Math.min(1250,Math.max(220,w*h/550));
    for(let i=0;i<count;i++){
      const x=rand()*w,y=rand()*h,r=rand(),a=.16+.55*Math.pow(r,3),size=.26+Math.pow(r,7)*.97;
      ctx.fillStyle=`rgba(205,224,241,${a})`;ctx.beginPath();ctx.arc(x,y,size,0,Math.PI*2);ctx.fill();
      if(r>.988){const g=ctx.createRadialGradient(x,y,0,x,y,7);g.addColorStop(0,'rgba(210,235,255,.22)');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-7,y-7,14,14);ctx.fillStyle='rgba(220,240,255,.32)';ctx.fillRect(x-3,y-.35,6,.7);ctx.fillRect(x-.35,y-3,.7,6);}
    }
  }
  const smallWorlds=palettes.slice(1).map((_,i)=>{const c=document.createElement('canvas');c.width=c.height=230;world(c,i+1);return c;});
  world(document.querySelector('.hero-world'));sky();let resizeFrame=0;addEventListener('resize',()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(sky);});
  const levels=api?.levels||['A1','A2','B1','B2'];
  for(const level of levels){const b=document.createElement('button');b.type='button';b.textContent=level;b.dataset.level=level;b.setAttribute('aria-label',`${level} 词库`);b.setAttribute('aria-pressed',String(level===state.level));b.onclick=()=>{state.level=level;for(const el of $('levels').children)el.setAttribute('aria-pressed',String(el.dataset.level===level));};$('levels').append(b);}
  function show(screen){state.screen=screen;game.dataset.screen=screen;for(const s of ['intro','play','end'])$(s).hidden=s!==screen;$('restart').hidden=screen==='intro';}
  function shuffled(items){const result=items.slice();for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
  const effects=window.OrbitSound?.create('star');
  const effectsButton=$('effects-toggle');
  function syncEffects(){
    const on=Boolean(effects?.enabled);
    effectsButton.setAttribute('aria-pressed',String(on));
    effectsButton.setAttribute('title',`${on?'关闭':'开启'}游戏音效，保留单词朗读`);
    effectsButton.querySelector('use').setAttribute('href',on?'#i-music':'#i-music-off');
    effectsButton.disabled=!effects;
  }
  function unlockEffects(){if(!document.hidden)effects?.unlock();}
  function playEffect(cue){if(!document.hidden&&effects?.enabled)effects.play(cue,{streak:state.streak});}
  document.addEventListener('pointerdown',unlockEffects,{capture:true,passive:true});
  document.addEventListener('keydown',event=>{if(!event.repeat)unlockEffects();},{capture:true});
  effectsButton.addEventListener('click',()=>{
    effects.setEnabled(!effects.enabled);
    if(effects.enabled)unlockEffects();else effects.stop();
    syncEffects();
  });
  addEventListener('pageshow',syncEffects);
  addEventListener('orbit-sound-change',syncEffects);
  syncEffects();
  const audio = new Audio();
  audio.preload = 'auto';
  const listenButton = $('listen');
  const prepareMessage = '准备播放首词…';
  const firstWordDelay = 1500;
  let audioRequest = 0, firstWordTimer = 0;

  function showFirstWordWait(waiting) {
    const label = waiting ? '立即播放' : '重听';
    listenButton.querySelector('span').textContent = label;
    listenButton.setAttribute('aria-label', label);
    for (const option of $('starfield').children) option.disabled = waiting;
    if ($('hint').getAttribute('aria-pressed') !== 'true') {
      $('hint-line').textContent = waiting ? prepareMessage : '';
    }
  }

  function silence() {
    if (firstWordTimer) {
      clearTimeout(firstWordTimer);
      firstWordTimer = 0;
      showFirstWordWait(false);
    }
    audioRequest++;
    audio.pause();
    audio.onerror = null;
    audio.onended = null;
    audio.onplaying = null;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    listenButton.classList.remove('is-playing');
  }

  function prepareFirstWord() {
    showFirstWordWait(true);
    // Register playback on the Start gesture using the same element as the delayed word.
    firstWordTimer = setTimeout(listen, firstWordDelay);
    audio.src = './audio/lead-in.wav';
    audio.play()?.catch(() => {});
  }

  function announce(text){$('announce').textContent=text;}
  function listen(){
    const word = state.round[state.index];
    if (!word || document.hidden) return;
    effects?.stop();
    silence();
    if ($('hint').getAttribute('aria-pressed') !== 'true') $('hint-line').textContent = '';
    const id = audioRequest;
    let usedFallback = false;
    const started=()=>{if(id===audioRequest&&!state.answered)state.heard.add(word.en);};
    const done=()=>{if(id===audioRequest)listenButton.classList.remove('is-playing');};
    const failed=()=>{
      done();
      if(id===audioRequest&&state.screen==='play'&&!state.answered&&$('hint').getAttribute('aria-pressed')!=='true'){
        $('hint-line').textContent='可点「重听」再试，或查看拼写。';
      }
    };
    const fallback=()=>{if(id!==audioRequest||usedFallback)return;usedFallback=true;if(!('speechSynthesis'in window)||!('SpeechSynthesisUtterance'in window)){failed();return;}try{const u=new SpeechSynthesisUtterance(word.en);u.lang='en-US';u.rate=.9;u.onstart=started;u.onend=done;u.onerror=failed;window.speechSynthesis.speak(u);}catch{failed();}};
    listenButton.classList.add('is-playing');audio.onplaying=started;audio.onended=done;audio.onerror=fallback;
    try {
      const path=api.audioURL(word.en);
      if(!path){fallback();return;}
      audio.src=path;
      audio.play().catch(error=>{if(error.name==='NotAllowedError')failed();else fallback();});
    } catch {fallback();}
  }
  function options(word){const seen=new Set([word.zh]);const alternate=[];const pack=api.entries.filter(i=>i.level===state.level);for(const row of shuffled(pack)){if(row.en!==word.en&&!seen.has(row.zh)){seen.add(row.zh);alternate.push(row);if(alternate.length===2)break;}}return shuffled([word,...alternate]);}
  const svgNS = 'http://www.w3.org/2000/svg';
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const compactPoints = [[8,20],[42,24],[74,27],[143,33],[51,46],[108,7]];
  const formationTime = [640,310,40,390,530,470];
  let flight = null;

  function addShape(parent, type, attrs) {
    const shape = document.createElementNS(svgNS,type);
    for (const [key,value] of Object.entries(attrs)) shape.setAttribute(key,value);
    parent.append(shape);
    return shape;
  }

  function chartStatus() {
    return state.group.map(word => {
      const i = state.round.findIndex(row => row.en===word.en);
      const missed = state.missed.some(row => row.en===word.en);
      if (i<0) return missed ? 'miss' : 'done';
      if (state.answers[i]===undefined) return missed ? 'miss' : 'pending';
      return state.answers[i] ? 'done' : 'miss';
    });
  }

  function chart(place,status,fresh=-1,finish=false,tone='normal') {
    place.replaceChildren();
    const compact = place===$('track');
    const points = compact ? compactPoints : starPositions;
    const svg = addShape(place,'svg',{viewBox:compact?'0 0 152 54':'112 12 155 133',preserveAspectRatio:'xMidYMid meet'});
    svg.dataset.tone=tone;
    for (let [a,b] of edges) {
      const lit = status[a]==='done' && status[b]==='done';
      if ((finish && formationTime[a]>formationTime[b]) || a===fresh) [a,b]=[b,a];
      const p=points[a], q=points[b];
      const draw=lit && (finish || b===fresh);
      const line=addShape(svg,'path',{d:`M${p[0]} ${p[1]} L${q[0]} ${q[1]}`,stroke:lit?'#b6d4e4':'#71849455','stroke-width':lit?'.95':'.6',pathLength:'1','stroke-dasharray':lit?'none':'.06 .07',fill:'none',class:draw?'chart-draw':''});
      if (finish && draw) line.style.setProperty('--delay',`${Math.max(0,formationTime[b]-210)}ms`);
    }
    points.forEach(([x,y],i)=>{
      const lit=status[i]==='done';
      const col=status[i]==='miss'?'#e4bda1':'#e4f4ff';
      const node=addShape(svg,'g',{'data-node':i,'data-lit':String(lit),class:finish&&lit?'forming':''});
      if(finish&&lit) node.style.setProperty('--delay',`${formationTime[i]}ms`);
      if(i===fresh&&lit&&!motionPreference.matches) arrival(node,x,y,tone);
      if(lit){
        addShape(node,'circle',{cx:x,cy:y,r:5.8,fill:col,opacity:'.09'});
        addShape(node,'path',{d:`M${x-5} ${y}h10M${x} ${y-5}v10`,stroke:col,'stroke-width':'.5',opacity:'.7'});
      }
      addShape(node,'circle',{class:'node-core',cx:x,cy:y,r:lit?'2.4':'1.6',fill:lit?col:(status[i]==='miss'?'#bf9478':'#64717c')});
    });
    if(finish && status.every(result=>result==='done') && !motionPreference.matches)finishScan(svg);
  }

  function arrival(node,x,y,tone){
    const burst=addShape(node,'g',{class:'land-burst',transform:`translate(${x} ${y})`});
    const tier=tone==='perfect'?3:tone==='combo'?2:1;
    for(let i=0;i<tier;i++){
      const wave=addShape(burst,'circle',{r:3.8+i*.8,class:'land-wave',fill:'none','stroke-width':1.05});
      wave.style.setProperty('--lag',`${i*74}ms`);
    }
    for(let i=0;i<2+tier;i++){
      const angle=(i/(2+tier))*Math.PI*2+.32;
      const x=Math.cos(angle)*(10+tier*2),y=Math.sin(angle)*(7+tier*1.8);
      const spark=addShape(burst,'path',{d:`M${x} ${y-2.3}l.6 1.7 1.6 .6-1.6 .55-.6 1.75-.6-1.75-1.6-.55 1.6-.6Z`,class:'land-spark'});
      spark.style.setProperty('--lag',`${60+i*43}ms`);
    }
  }

  function finishScan(svg){
    const defs=addShape(svg,'defs',{});
    const mask=addShape(defs,'mask',{id:'cygnus-scan-mask',maskUnits:'userSpaceOnUse',x:110,y:10,width:160,height:140});
    for(const [a,b] of edges){
      const [x1,y1]=starPositions[a],[x2,y2]=starPositions[b];
      addShape(mask,'line',{x1,y1,x2,y2,stroke:'white','stroke-width':3,'stroke-linecap':'round'});
    }
    for(const [cx,cy] of starPositions)addShape(mask,'circle',{cx,cy,r:4.2,fill:'white'});
    const wash=addShape(defs,'linearGradient',{id:'cygnus-scan-light'});
    [[0,0],[.25,.2],[.55,1],[.63,.8],[1,0]].forEach(([offset,opacity])=>addShape(wash,'stop',{offset,'stop-color':'currentColor','stop-opacity':opacity}));
    const layer=addShape(svg,'g',{mask:'url(#cygnus-scan-mask)',class:'chart-scan'});
    addShape(layer,'rect',{x:100,y:10,width:48,height:138,fill:'url(#cygnus-scan-light)',class:'chart-sweep'});
  }

  function corona(button,tone){
    button.classList.add('collected');
    button.dataset.tone=tone;
    if(motionPreference.matches)return;
    const wrap=button.querySelector('.world-wrap');
    const svg=addShape(wrap,'svg',{viewBox:'-76 -76 152 152',class:'corona','aria-hidden':'true'});
    const tier=tone==='perfect'?3:tone==='combo'?2:1;
    const count=9+tier*5;
    for(let i=0;i<count;i++){
      const theta=i*Math.PI*2/count-.86;
      const x=Math.cos(theta),y=Math.sin(theta);
      const inner=39+(i%3)*2,outer=inner+5+tier*2.2+(i%4)*2;
      const ray=addShape(svg,'line',{x1:x*inner,y1:y*inner,x2:x*outer,y2:y*outer,class:'corona-ray',pathLength:1});
      ray.style.setProperty('--lag',`${(i%4)*21}ms`);
    }
    addShape(svg,'path',{d:'M-40 5A40.3 40.3 0 0 1 15 -37',class:'corona-rim'});
    if(tier>1)addShape(svg,'path',{d:'M-45 2A45 45 0 0 1 -4 -45',class:'corona-rim far'});
  }

  function updateTrack(fresh=-1,tone='normal'){
    const status=state.screen==='intro'?Array(6).fill('pending'):chartStatus();
    const lit=status.filter(x=>x==='done').length;
    $('progress-count').textContent=`${lit} / ${status.length}`;
    $('progress-count').setAttribute('aria-label',`天鹅座已点亮 ${lit} 颗，共 ${status.length} 颗`);
    chart($('track'),status,fresh,false,tone);
  }

  function settleFlight(commit=true) {
    if (!flight) return;
    const {frame,index,tone}=flight;
    cancelAnimationFrame(frame);
    flight=null;
    $('star-flight').replaceChildren();
    $('star-flight').setAttribute('hidden','');
    if (commit) updateTrack(index,tone);
  }

  function flyToChart(button,index,tone) {
    settleFlight(false);
    const target=$('track').querySelector(`[data-node="${index}"] .node-core`);
    if (motionPreference.matches || !target) {updateTrack(index,tone);return;}
    const source=button.querySelector('.world-wrap').getBoundingClientRect();
    const destination=target.getBoundingClientRect();
    const from={x:source.left+source.width*.42,y:source.top+source.height*.38};
    const to={x:destination.left+destination.width/2,y:destination.top+destination.height/2};
    const dx=to.x-from.x,dy=to.y-from.y;
    const bend=Math.min(100,Math.max(38,Math.abs(dy)*.24))*(from.x>innerWidth*.5?-1:1);
    const d=`M${from.x},${from.y} C${from.x+dx*.23+bend},${from.y+dy*.03} ${to.x-dx*.09+bend*.45},${to.y-dy*.30} ${to.x},${to.y}`;
    const overlay=$('star-flight');
    overlay.setAttribute('viewBox',`0 0 ${innerWidth} ${innerHeight}`);
    overlay.dataset.tone=tone;
    overlay.removeAttribute('hidden');
    const guide=addShape(overlay,'path',{class:'flight-guide',d,fill:'none',pathLength:1});
    const tail=addShape(overlay,'path',{class:'flight-tail',d,fill:'none',pathLength:1});
    const head=addShape(overlay,'g',{class:'flight-head'});
    addShape(head,'circle',{r:8,class:'flight-aura'});
    addShape(head,'path',{d:'M0 -5.4 1.1 -1.1 4 0 1.1 1 0 5.4 -1.1 1 -4 0 -1.1 -1.1Z',class:'flight-core'});
    const ticks=tone==='combo'||tone==='perfect'?[-1,1].map(()=>addShape(overlay,'circle',{r:1.65,class:'flight-spark'})):[];
    const length=guide.getTotalLength();
    const start=performance.now(),duration=tone==='perfect'?840:700;
    const active={frame:0,index,tone};flight=active;
    function step(now){
      if(flight!==active)return;
      const t=Math.min(1,Math.max(0,(now-start)/duration));
      const p=t*t*(3-2*t),point=guide.getPointAtLength(length*p);
      const span=Math.min(p,.23*(.55+Math.sin(t*Math.PI)*.45));
      guide.style.strokeDasharray=`${Math.max(.001,p)} 2`;
      guide.style.opacity=String(.34*(1-t*.55));
      tail.style.strokeDasharray=`${Math.max(.001,span)} 2`;
      tail.style.strokeDashoffset=String(-(p-span));
      head.setAttribute('transform',`translate(${point.x} ${point.y})`);
      ticks.forEach((dot,i)=>{const a=guide.getPointAtLength(length*Math.max(0,p-.047*(i+1)));dot.setAttribute('cx',a.x+(i?1:-1)*Math.sin(t*Math.PI)*4);dot.setAttribute('cy',a.y);});
      if(t<1)active.frame=requestAnimationFrame(step);else settleFlight();
    }
    step(start);
  }

  motionPreference.addEventListener('change',()=>{if(motionPreference.matches)settleFlight();});
  addEventListener('resize',()=>settleFlight());
  addEventListener('scroll',()=>settleFlight(),{passive:true});

  function startRound(words,mode){
    if(!words.length){announce('当前没有可用的词条');return;}
    unlockEffects();effects?.stop();silence();settleFlight(false);
    if(mode!=='wrong'){state.group=words.slice();state.missed=[];}
    Object.assign(state,{round:words.slice(),index:0,answers:[],mode,streak:0,bestStreak:0,hints:new Set(),heard:new Set(),outcome:null});
    const opening = state.screen === 'intro';
    show('play');question(opening);
  }
  function newGroup(){if(!api){$('start').textContent='词库载入失败';announce('词库载入失败，请重新打开页面');return;}const old=state.group.filter(w=>w.level===state.level).map(w=>w.en);startRound(api.draw(state.level,6,old),'normal');}
  function question(opening = false){
    const word=state.round[state.index];state.answered=false;state.choices=options(word);$('play-level').textContent=`${state.level}  ·  ${state.mode==='wrong'?'错词回练':'单词听辨'}  ${state.index+1} / ${state.round.length}`;$('response').hidden=true;$('hint').hidden=false;$('hint').setAttribute('aria-pressed','false');$('hint-line').textContent='';$('starfield').replaceChildren();
    state.choices.forEach((row,i)=>{const btn=document.createElement('button');btn.type='button';btn.className='answer';btn.dataset.choice=i;btn.setAttribute('aria-label',row.zh);const wrap=document.createElement('span');wrap.className='world-wrap';const c=document.createElement('canvas');c.width=c.height=230;c.setAttribute('aria-hidden','true');c.getContext('2d').drawImage(smallWorlds[i],0,0);wrap.append(c);const label=document.createElement('span');label.className='word-label';label.textContent=row.zh;const num=document.createElement('span');num.className='keynum';num.setAttribute('aria-hidden','true');num.textContent=String(i+1).padStart(2,'0');btn.append(wrap,label,num);btn.onclick=()=>answer(i);$('starfield').append(btn);});
    updateTrack();listenButton.focus({preventScroll:true});
    if (opening) prepareFirstWord();
    else listen();
  }
  function answer(i){
    if(state.screen!=='play'||state.answered||firstWordTimer||!state.choices[i])return;
    state.answered=true;
    silence();
    const word=state.round[state.index],ok=state.choices[i].en===word.en;
    const recovery=state.mode==='wrong';
    state.answers.push(ok);
    state.streak=ok?state.streak+1:0;
    state.bestStreak=Math.max(state.bestStreak,state.streak);
    if(ok && recovery)state.missed=state.missed.filter(row=>row.en!==word.en);
    if(!ok && !state.missed.some(row=>row.en===word.en))state.missed.push(word);
    window.OrbitProgress?.record('star',word.en,ok,{recovery});
    const last=state.index===state.round.length-1;
    const perfect=last && state.mode==='normal' && state.round.length===6 && state.streak===6 && !state.hints.size && state.heard.size===6;
    if(last){
      const record=window.OrbitProgress?.finish('star',state.bestStreak,{perfect,recovery});
      state.outcome={perfect,newBest:record?.newBest===true};
    }
    const tone=!ok?'miss':recovery?'recovery':perfect?'perfect':state.streak===3?'combo':'normal';
    effects?.stop();
    playEffect({normal:'hit',combo:'streak',recovery:'recover',perfect:'hit',miss:'miss'}[tone]);
    const buttons=[...$('starfield').querySelectorAll('.answer')];
    buttons.forEach((button,j)=>{
      button.disabled=true;
      button.classList.add(state.choices[j].en===word.en?'correct':(i===j?'wrong':'dim'));
    });
    const mark={miss:'再记一次',recovery:'星点已补回',perfect:'六星全连',combo:'三连点亮',normal:'已点亮'}[tone];
    $('response').hidden=false;
    $('response').dataset.correct=String(ok);
    $('response').dataset.tone=tone;
    $('result-mark').textContent=mark;
    $('result-en').textContent=word.en;
    $('result-zh').textContent=word.zh;
    $('next').querySelector('span').textContent=last?'查看星图':'下一颗';
    $('hint').hidden=true;
    $('hint-line').textContent='';
    if(ok){
      corona(buttons[i],tone);
      flyToChart(buttons[i],state.group.findIndex(row=>row.en===word.en),tone);
    }else updateTrack();
    announce(`${mark}，${word.en}，${word.zh}`);
    $('next').focus({preventScroll:true});
  }

  function next(){
    if(state.screen!=='play'||!state.answered)return;
    state.answered=false;
    silence();settleFlight();
    if(++state.index<state.round.length){question();return;}
    show('end');
    const wrong=state.missed.length,correct=state.answers.filter(Boolean).length,recovery=state.mode==='wrong';
    let title='天鹅座已点亮',summary=`本轮点亮 ${correct} / ${state.round.length} 颗星。`;
    if(state.outcome?.perfect){title='六星全连';summary='六个单词都只听发音、一次答对。天鹅座已点亮。';}
    else if(recovery){title=wrong?`还差 ${wrong} 颗星`:'天鹅座已补全';summary=`回练补亮 ${correct} / ${state.round.length} 颗星。`;}
    else if(wrong){title=`还差 ${wrong} 颗星`;summary=`六颗星中点亮 ${correct} 颗，剩下的可以再听一次。`;}
    else if(state.hints.size){summary=`六颗星全部点亮，${state.hints.size} 个词查看过拼写。`;}
    $('end-title').textContent=title;
    $('end-summary').textContent=summary;
    $('end-streak').textContent=`本轮最高连击 ${state.bestStreak}${state.outcome?.newBest?' · 个人新纪录':''}`;
    $('end').dataset.outcome=state.outcome?.perfect?'perfect':recovery?'recovery':'normal';
    $('repeat-wrong').hidden=!wrong;
    $('repeat-wrong').textContent=`复习错词 · ${wrong}`;
    $('new-group').className=wrong?'secondary':'primary';
    chart($('end-chart'),chartStatus(),-1,true,$('end').dataset.outcome);
    playEffect(state.outcome?.perfect?'perfect':recovery&&!wrong?'restored':'complete');
    (wrong?$('repeat-wrong'):$('new-group')).focus({preventScroll:true});
    announce(`${title}，${summary} ${$('end-streak').textContent}`);
  }

  $('start').onclick=newGroup;
  $('new-group').onclick=newGroup;
  $('again').onclick=()=>startRound(state.group,'replay');
  $('repeat-wrong').onclick=()=>startRound(shuffled(state.missed),'wrong');
  $('listen').onclick=listen;
  $('next').onclick=next;
  $('hint').onclick=()=>{
    const visible=$('hint').getAttribute('aria-pressed')==='true';
    if(!visible)state.hints.add(state.round[state.index].en);
    $('hint').setAttribute('aria-pressed',String(!visible));
    $('hint-line').textContent=visible?(firstWordTimer?prepareMessage:''):state.round[state.index].en;
  };
  $('restart').onclick=()=>{
    effects?.stop();silence();settleFlight(false);state.round=[];state.answers=[];state.missed=[];show('intro');updateTrack();$('start').focus({preventScroll:true});
  };
  document.addEventListener('keydown',e=>{if(e.metaKey||e.ctrlKey||e.altKey||state.screen!=='play'||e.repeat)return;if(!state.answered&&/^[123]$/.test(e.key)){e.preventDefault();answer(Number(e.key)-1);}else if(!state.answered&&e.code==='Space'&&(e.target===document.body||e.target===$('listen'))){e.preventDefault();listen();}else if(state.answered&&e.key==='Enter'&&e.target===document.body){e.preventDefault();next();}});
  function stopOnLeave() {
    const skippedOpening = Boolean(firstWordTimer);
    effects?.stop();
    silence();
    settleFlight();
    if (skippedOpening && $('hint').getAttribute('aria-pressed') !== 'true') {
      $('hint-line').textContent = '点「重听」播放首词。';
    }
  }
  addEventListener('pagehide', stopOnLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopOnLeave();
    else syncEffects();
  });
  updateTrack();
})();
