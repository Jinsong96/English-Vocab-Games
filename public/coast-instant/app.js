'use strict';

const words = {
  feather: { zh:'羽毛', area:[6,55,35,34], focus:[.25,.72], crop:.47, shape:'polygon(0% 87%,29% 42%,81% 0%,100% 0%,98% 37%,63% 68%,13% 100%,0% 100%)' },
  towel:   { zh:'毛巾', area:[52,50,47,35], focus:[.76,.68], crop:.55, shape:'polygon(0% 35%,11% 13%,65% 0%,76% 0%,100% 40%,100% 73%,26% 100%,13% 95%)' },
  ocean:   { zh:'海洋', area:[0,4,100,37], focus:[.52,.22], crop:.45 }
};
const sequence = Object.keys(words);
const key = 'coast-instant.album.v1';
const main = document.querySelector('#main');
const live = document.querySelector('#live');
const soundButton = document.querySelector('#sound');
const backButton = document.querySelector('#back');
const albumButton = document.querySelector('#album');
const icon = name => '<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const action = (id,label,symbol='') => '<button class="cta" data-do="'+id+'">'+(symbol?icon(symbol):'')+label+'</button>';
const textButton = (id,label) => '<button class="textbtn" data-do="'+id+'">'+label+'</button>';
const replayButton = label => '<button class="replay" data-do="replay">'+icon('sound')+label+'</button>';
const progress = (position,label) => '<div class="progress" aria-label="'+label+'，第 '+position+' 项，共 3 项">'+sequence.map((_,i)=>'<b aria-hidden="true" class="'+(i<position?'on':'')+'"></b>').join('')+'<span>'+position+' / 3</span></div>';
const mainFrame = (left,visual,style='') => '<div class="stage '+style+'"><div class="copy">'+left+'</div><div class="visual">'+visual+'</div></div>';
const asset = name => 'assets/'+name;
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
function readState(){
  try {const data=JSON.parse(localStorage.getItem(key));if(data && Array.isArray(data.rolls)) return data;} catch {}
  return {rolls:[],active:null,sound:true};
}
const state = readState();
let screen='home', misses=0, caption=false, capturing=false, lastTimer=0, audio=null, audioCtx=null;
let storageAvailable=true, selected=null, detailFrom='album';
const sceneImage=new Image();
sceneImage.src=asset('beach.webp');
sceneImage.addEventListener('load',drawPhotos);
function save(){
  try {
    const merged=new Map();
    for(const roll of [...readState().rolls,...state.rolls])merged.set(roll.id,roll);
    state.rolls=Array.from(merged.values());
    localStorage.setItem(key,JSON.stringify(state));
  } catch {storageAvailable=false;}
}
function shuffled(){
  const list=sequence.slice();
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
function newRoll(){
  state.active={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),index:0,phase:'study',order:state.rolls.length?shuffled():sequence.slice(),mirror:state.rolls.length%2===1,shots:[]};
  save();
}
function stopVoice(){if(audio){audio.pause();audio=null;}}
function voice(file){
  stopVoice();
  const player=new Audio(asset(file+'.mp3'));audio=player;
  player.play().catch(err=>{if(audio===player && err.name!=='AbortError')live.textContent='语音暂时无法播放，可以打开文字提示。';});
}
function unlockAudio(){
  if(!state.sound)return;
  try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});}catch{}
}
function tone(notes){
  if(!state.sound||!audioCtx)return;
  const t=audioCtx.currentTime;
  for(const [hz,offset,length,type,level] of notes){
    const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.type=type;osc.frequency.value=hz;
    gain.gain.setValueAtTime(.001,t+offset);gain.gain.exponentialRampToValueAtTime(level,t+offset+.008);gain.gain.exponentialRampToValueAtTime(.001,t+offset+length);
    osc.connect(gain);gain.connect(audioCtx.destination);osc.start(t+offset);osc.stop(t+offset+length+.02);
  }
}
function syncSound(){
  const label=state.sound?'关闭拍摄音效':'开启拍摄音效';
  soundButton.innerHTML=icon(state.sound?'sound':'mute');soundButton.title=label;soundButton.setAttribute('aria-label',label);soundButton.setAttribute('aria-pressed',String(state.sound));
}
function show(name,html){
  clearTimeout(lastTimer);capturing=false;stopVoice();screen=name;document.body.dataset.screen=name;
  main.innerHTML=html;live.textContent='';backButton.hidden=name==='home';albumButton.hidden=name!=='home';
  main.focus({preventScroll:true});window.scrollTo(0,0);drawPhotos();
}
function remember(phase){state.active.phase=phase;save();}
function home(){
  const active=state.active;
  const label=active?(active.phase==='pack'?'拆开照片包':'继续这一卷'):'开始认识单词';
  show('home','<div class="hero"><div class="copy"><h1>海岸<em>拍立得</em></h1><p>先认识三个单词，再去海边拍下它们。</p>'+action('start',label,'camera')+'</div><div class="stack" aria-hidden="true"><div class="backprint"><img src="assets/coast-scene.webp" alt=""></div><figure class="paper"><img src="assets/ocean-wave.webp" alt=""><figcaption class="caption"><em>ocean</em><small>海洋</small></figcaption></figure></div></div>');
}
function study(){
  const a=state.active,id=sequence[a.index],w=words[id];
  remember('study');
  const visual='<figure class="paper study-shot"><img src="'+asset('study-'+id+'.webp')+'" alt="'+w.zh+'"></figure>';
  show('study',mainFrame(progress(a.index+1,'认识单词')+'<h1 lang="en" class="word">'+id+'</h1><p class="study-name">'+w.zh+'</p>'+replayButton('听发音')+'<div class="study-actions">'+action('next-study',a.index===2?'准备拍摄':'下一个词')+'</div>',visual));voice(id);
}
function briefing(){
  remember('brief');
  show('brief',mainFrame('<h1>听声音，拍下来</h1><p>听一句英文，点海滩上对应的景物。</p>'+action('shoot','开始拍摄','camera'),'<div class="finder-preview"><img src="assets/beach.webp" alt="海边的取景框"><i class="corners" aria-hidden="true"></i></div>'));
}
function nextTarget(){return state.active.order[state.active.shots.length];}
function shooting(){
  const a=state.active,id=nextTarget();if(!id){pack();return;}
  remember('shoot');misses=0;caption=false;
  const hits=sequence.map(k=>{
    const w=words[k],[x,y,width,height]=w.area;
    return '<button class="hit '+(k===id?'target':'')+'" data-target="'+k+'" aria-label="'+w.zh+'" style="left:'+x+'%;top:'+y+'%;width:'+width+'%;height:'+height+'%;'+(w.shape?'clip-path:'+w.shape:'')+'"></button>';
  }).join('');
  show('shoot','<div class="shoot"><div class="shoothead"><h1>海岸取景框</h1>'+progress(a.shots.length+1,'拍摄任务')+'</div><div class="viewfinder"><div class="field '+(a.mirror?'mirror':'')+'"><img class="scene" src="assets/beach.webp" alt="海浪漫上沙滩，沙上有羽毛和毛巾">'+hits+'</div><i class="corners" aria-hidden="true"></i><i class="reticle" aria-hidden="true"></i></div><div class="shotbar">'+replayButton('再听一次')+'<button class="textbtn" data-do="hint" aria-expanded="false">'+icon('eye')+' 文字提示</button></div><p class="status" aria-live="polite"></p></div>');voice('find-'+id);
}
function snap(event,hit){
  if(capturing)return;
  const a=state.active,field=main.querySelector('.field'),view=main.querySelector('.viewfinder'),box=field.getBoundingClientRect(),target=nextTarget();
  const isKey=event.detail===0&&hit;
  const localX=isKey?words[hit].focus[0]:clamp((event.clientX-box.left)/box.width,0,1);
  const x=a.mirror&&!isKey?1-localX:localX;
  const y=isKey?words[hit].focus[1]:clamp((event.clientY-box.top)/box.height,0,1);
  if(hit!==target){
    misses++;const cursor=view.querySelector('.reticle');
    cursor.style.left=(a.mirror?1-x:x)*100+'%';cursor.style.top=y*100+'%';
    view.classList.remove('missed');void view.offsetWidth;view.classList.add('missed');
    if(misses>=2)view.classList.add('hinted');
    main.querySelector('.status').textContent=misses>=2?'找找取景框里亮起的位置。':'再听一次，换个地方试试。';voice('find-'+target);return;
  }
  capturing=true;stopVoice();a.shots.push({word:target,x,y,mirror:a.mirror});remember('success');
  tone([[190,.005,.05,'triangle',.19],[1000,.055,.052,'triangle',.085],[740,.13,.16,'sine',.065]]);
  const flash=document.createElement('i');flash.className='flash';view.append(flash);
  lastTimer=setTimeout(success,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:240);
}
function photo(shot,index,mode,source=''){
  const word=shot.word,tag=mode==='grid'?'button':'figure',info=mode==='grid'?' data-do="photo" data-source="'+source+'" data-index="'+index+'" aria-label="查看'+words[word].zh+'照片"':'';
  const tilt=mode==='tilt';
  return '<'+tag+' class="paper '+(tilt?'result-photo tilt':mode==='grid'?'':'result-photo')+'"'+info+'><div class="picture"><canvas width="540" height="474" data-word="'+word+'" data-x="'+shot.x+'" data-y="'+shot.y+'" data-mirror="'+(shot.mirror?1:0)+'" role="img" aria-label="拍到的'+words[word].zh+'"></canvas>'+(tilt||mode==='grid'?'<i class="foil" aria-hidden="true"></i>':'')+'</div><span class="caption"><em lang="en">'+word+'</em><small>'+words[word].zh+'</small></span></'+tag+'>';
}
function drawPhotos(){
  if(!sceneImage.naturalWidth)return;
  for(const canvas of main.querySelectorAll('canvas')){
    const w=words[canvas.dataset.word],iw=sceneImage.naturalWidth,ih=sceneImage.naturalHeight;
    const cw=w.crop*iw,ch=cw*canvas.height/canvas.width,px=Number(canvas.dataset.x),py=Number(canvas.dataset.y);
    const sx=clamp(px*iw-cw/2,0,iw-cw),sy=clamp(py*ih-ch/2,0,ih-ch),ctx=canvas.getContext('2d');
    ctx.save();if(canvas.dataset.mirror==='1'){ctx.translate(canvas.width,0);ctx.scale(-1,1);}
    ctx.drawImage(sceneImage,sx,sy,cw,ch,0,0,canvas.width,canvas.height);ctx.restore();
  }
}
function success(){
  const a=state.active,n=a.shots.length,shot=a.shots[n-1];
  show('success',mainFrame('<h1>'+['好眼力！','拍得漂亮！','三张集齐！'][n-1]+'</h1><p class="lead"><strong lang="en">'+shot.word+'</strong> · '+words[shot.word].zh+'</p><div class="actions">'+action('after-shot',n===3?'领取照片包':'拍下一张','camera')+'</div>',photo(shot,n-1,'single'),'success'));
}
function pack(){
  remember('pack');
  show('pack',mainFrame('<h1>照片洗好了</h1><p>拆开相纸袋，看看你的三张海岸照片。</p>'+action('open-pack','拆开照片包','album'),'<div class="packet" aria-hidden="true"><img src="assets/coast-scene.webp" alt=""><em>Coast<br>Instant</em></div>'));
}
function reveal(id){
  const roll=state.rolls.find(r=>r.id===id);
  show('reveal','<div class="album reveal"><div class="album-head"><h1>你的海岸照片</h1></div><p class="lead">点开一张，转动相纸看潮纹。</p><div class="photos">'+roll.shots.map((s,i)=>photo(s,i,'grid',id)).join('')+'</div><div class="actions">'+action('my-album','收进相册','album')+'</div></div>');
}
function openPack(){
  const a=state.active;if(!a||a.shots.length!==3)return;
  if(!state.rolls.some(roll=>roll.id===a.id))state.rolls.push({id:a.id,shots:a.shots});
  state.active=null;save();
  tone([[523,.01,.2,'sine',.09],[659,.11,.22,'sine',.08],[784,.21,.27,'sine',.075],[1047,.31,.28,'sine',.055]]);
  reveal(a.id);
}
function album(){
  const rows=state.rolls.slice().reverse().map((r,i)=>'<section><h2>第 '+(state.rolls.length-i)+' 卷</h2><div class="photos">'+r.shots.map((s,j)=>photo(s,j,'grid',r.id)).join('')+'</div></section>').join('');
  const empty='<p class="empty">拍完第一卷，三张海岸照片就会收在这里。</p>';
  show('album','<div class="album"><div class="album-head"><h1>我的相册</h1><span class="count">'+state.rolls.length*3+' 张照片</span></div>'+(rows||empty)+'<div class="actions">'+action('from-album',state.active?'继续这一卷':state.rolls.length?'再拍一卷':'去拍第一卷','camera')+'</div>'+(storageAvailable?'':'<p>此浏览器暂时无法保存相册，本次拍摄可在当前页面查看。</p>')+'</div>');
}
function detail(id,index){
  const shot=state.rolls.find(r=>r.id===id).shots[index];selected={id,index};
  show('detail',mainFrame('<h1 lang="en">'+shot.word+'</h1><p class="lead">'+words[shot.word].zh+'</p><p>左右轻划相纸，看潮纹掠过。</p><div class="actions">'+action('glint','转动相纸','wave')+replayButton('听发音')+'</div>',photo(shot,index,'tilt'),'detail'));
  const card=main.querySelector('.tilt');
  const move=e=>{if(e.pointerType==='touch'&&!card.hasPointerCapture(e.pointerId))return;const box=card.getBoundingClientRect();tilt(card,clamp((e.clientX-box.left)/box.width*2-1,-1,1),clamp((e.clientY-box.top)/box.height*2-1,-1,1));};
  card.addEventListener('pointerdown',e=>{card.setPointerCapture(e.pointerId);move(e);});card.addEventListener('pointermove',move);
  for(const type of ['pointerleave','pointerup','pointercancel'])card.addEventListener(type,()=>tilt(card,0,0));
}
function tilt(card,x,y){card.style.setProperty('--dx',x);card.style.setProperty('--dy',y);card.style.setProperty('--flow',x*28+'%');}
function start(){
  if(!state.active)newRoll();
  ({study,brief:briefing,shoot:shooting,success,pack}[state.active.phase]||study)();
}
function back(){
  if(capturing){home();return;}
  if(screen==='detail'){if(detailFrom==='reveal')reveal(selected.id);else album();return;}
  if(screen==='album'){home();return;}
  if(screen==='study'&&state.active.index>0){state.active.index--;study();return;}
  if(screen==='brief'){state.active.index=2;study();return;}
  if(screen==='shoot'&&state.active.shots.length===0){briefing();return;}
  home();
}
albumButton.addEventListener('click',album);backButton.addEventListener('click',back);
soundButton.addEventListener('click',()=>{state.sound=!state.sound;save();syncSound();if(state.sound){unlockAudio();tone([[620,.01,.13,'sine',.09]]);}});
main.addEventListener('click',event=>{
  const control=event.target.closest('[data-do]'),act=control?.dataset.do;
  unlockAudio();
  if(screen==='shoot'&&event.target.closest('.field')){snap(event,event.target.closest('.hit')?.dataset.target);return;}
  if(!act||capturing)return;
  switch(act){
    case 'start':case 'from-album':start();break;
    case 'next-study':if(state.active.index<2){state.active.index++;study();}else briefing();break;
    case 'shoot':shooting();break;
    case 'after-shot':if(state.active.shots.length===3)pack();else shooting();break;
    case 'open-pack':openPack();break;
    case 'my-album':album();break;
    case 'photo':detailFrom=screen;detail(control.dataset.source,Number(control.dataset.index));break;
    case 'replay':if(screen==='study')voice(sequence[state.active.index]);else if(screen==='shoot')voice('find-'+nextTarget());else if(screen==='detail')voice(state.rolls.find(r=>r.id===selected.id).shots[selected.index].word);break;
    case 'hint':caption=!caption;control.setAttribute('aria-expanded',String(caption));main.querySelector('.status').textContent=caption?'Find the '+nextTarget()+'.':'';break;
    case 'glint':{const card=main.querySelector('.tilt');const side=card.dataset.side==='right'?-1:1;card.dataset.side=side===1?'right':'left';tilt(card,side,.25);card.classList.remove('glint');void card.offsetWidth;card.classList.add('glint');break;}
  }
});
window.addEventListener('pagehide',stopVoice);
syncSound();home();
