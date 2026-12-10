(() => {
  'use strict';

  const stormWords = [
    {en:'storm', zh:'风暴', level:'A2', example:'A storm is moving in from the sea.', translation:'一场风暴正从海上逼近。'},
    {en:'cloud', zh:'云朵', level:'A2', example:'A white cloud drifted over the hill.', translation:'一朵白云飘过山丘。'},
    {en:'winter', zh:'冬天', level:'A1', example:'The lake is quiet in winter.', translation:'这个湖在冬天很安静。'},
    {en:'freeze', zh:'结冰', level:'B1', example:'Shallow ponds can freeze overnight.', translation:'浅水池可能在一夜之间结冰。'},
    {en:'moon', zh:'月亮', level:'A2', example:'The moon rose over the water.', translation:'月亮从水面上升起。'},
    {en:'hurricane', zh:'飓风', level:'B1', example:'The hurricane is moving north.', translation:'飓风正在向北移动。'}
  ];
  const marketWords = [
    {en:'orange', zh:'橙子', level:'A1', example:'I bought an orange at the market.', translation:'我在市集买了一个橙子。'},
    {en:'bread', zh:'面包', level:'A1', example:'The bread is still warm.', translation:'面包还热着。'},
    {en:'apple', zh:'苹果', level:'A1', example:'She put an apple in her bag.', translation:'她把一个苹果放进包里。'},
    {en:'bicycle', zh:'自行车', level:'A1', example:'I went to the market by bicycle.', translation:'我骑自行车去了市集。'},
    {en:'morning', zh:'早晨', level:'A1', example:'We go to the market in the morning.', translation:'我们早上去市集。'},
    {en:'flower', zh:'花朵', level:'A1', example:'A yellow flower stood in the vase.', translation:'花瓶里插着一朵黄色的花。'}
  ];
  const coastWords = [
    {en:'ocean', zh:'海洋', level:'A2', example:'Sunlight danced on the ocean.', translation:'阳光在海面上跳动。'},
    {en:'swim', zh:'游泳', level:'A1', example:'We swim before lunch.', translation:'我们午饭前游泳。'},
    {en:'towel', zh:'毛巾', level:'A2', example:'I spread my towel on the sand.', translation:'我把毛巾铺在沙滩上。'},
    {en:'feather', zh:'羽毛', level:'B2', example:'A white feather lay on the sand.', translation:'沙滩上躺着一根白色羽毛。'},
    {en:'gentle', zh:'轻柔的', level:'B1', example:'A gentle wind came off the water.', translation:'水面吹来一阵轻柔的风。'},
    {en:'landscape', zh:'风景', level:'B2', example:'We stopped to look at the coastal landscape.', translation:'我们停下来看看海岸的风景。'}
  ];
  const themes = {
    market:{name:'晨光市集', english:'MORNING MARKET', number:'02', feature:'orange', interaction:'转卡看切面', color:'#f8f2e6', words:marketWords},
    coast:{name:'海岸假日', english:'COAST HOLIDAY', number:'03', feature:'ocean', interaction:'转卡看海浪', color:'#edf7fb', words:coastWords},
    storm:{name:'风暴特辑', english:'STORM ARCHIVE', number:'01', feature:'storm', interaction:'走进风暴', color:'#111410', words:stormWords}
  };
  const words = [...stormWords,...marketWords,...coastWords];
  const wordsByName = new Map(words.map(word => [word.en, word]));
  const settingsKey = 'lenticular-club.v1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const get = id => document.getElementById(id);
  const state = load();
  const requestedTheme = new URLSearchParams(location.search).get('theme');
  if (Object.hasOwn(themes,requestedTheme)) state.theme = requestedTheme;
  const pronunciation = new Audio();
  let screen = 'home';
  let roundEntry = 'home';
  let quiz = null;
  let theme = themes[state.theme];
  let launchWord = null;
  let lessonTouch = null;
  let openerVersion = 0;
  let audioContext;
  let liveNotes = [];
  let rainFrame = 0;
  let activeCard = null;
  let dragStart = null;

  const arrow = get('arrow-template').innerHTML;
  const replay = get('replay-template').innerHTML;
  const announce = text => { get('announce').textContent = text; };

  function load() {
    const fresh = {cards:{}, pending:{}, pinned:{}, seen:{}, theme:'market', effects:true};
    try {
      const saved = JSON.parse(localStorage.getItem(settingsKey));
      if (!saved || typeof saved !== 'object') return fresh;
      for (const [id, deck] of Object.entries(themes)) {
        const enabled = new Set(deck.words.map(word => word.en));
        const legacy = id === 'storm' && Array.isArray(saved.pending);
        const packet = legacy ? {cards:saved.pending, correct:saved.pendingCorrect} : saved.pending?.[id];
        if (Array.isArray(packet?.cards) && packet.cards.length === 3 &&
            new Set(packet.cards).size === 3 && packet.cards.every(name => enabled.has(name))) {
          fresh.pending[id] = {cards:packet.cards, correct:Math.max(0,Math.min(6,Number(packet.correct) || 0))};
        }
        const pinned = typeof saved.pinned === 'string' ? saved.pinned : saved.pinned?.[id];
        if (enabled.has(pinned) && saved.cards?.[pinned]) fresh.pinned[id] = pinned;
      }
      for (const {en} of words) {
        if (saved.cards?.[en]) fresh.cards[en] = {foil:saved.cards[en].foil === true};
        if (saved.seen?.[en] === true) fresh.seen[en] = true;
      }
      if (Object.hasOwn(themes,saved.theme)) fresh.theme = saved.theme;
      fresh.effects = saved.effects !== false;
      return fresh;
    } catch {
      return fresh;
    }
  }

  function save() {
    try {
      localStorage.setItem(settingsKey, JSON.stringify(state));
    } catch {
      // The current session can keep playing when storage is unavailable.
    }
  }

  function shuffle(list) {
    const result = [...list];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function muteNotes() {
    const now = audioContext.currentTime;
    for (const note of liveNotes) {
      note.gain.cancelScheduledValues(now);
      note.gain.setTargetAtTime(.0001, now, .012);
    }
    liveNotes = [];
  }

  const cues = {
    correct:[[554,0,.14],[740,.065,.20]],
    wrong:[[260,0,.12],[220,.07,.14]],
    tear:[[296,0,.17],[442,.08,.29],[660,.16,.33],[880,.27,.45]],
    light:[[440,0,.25],[554,.08,.32],[660,.17,.42],[880,.25,.6]],
    flip:[[466,0,.09],[620,.05,.13]],
    paper:[[392,.065,.19],[523,.13,.25],[659,.22,.34]],
    surf:[[330,.018,.28],[494,.11,.3],[659,.22,.43]]
  };

  function playCue(name) {
    if (!state.effects) return;
    if (name === 'tear' && state.theme === 'market') name = 'paper';
    if (name === 'tear' && state.theme === 'coast') name = 'surf';
    const AudioEngine = window.AudioContext || window.webkitAudioContext;
    if (!AudioEngine) return;
    try {
      audioContext ??= new AudioEngine();
      if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
      muteNotes();
      const now = audioContext.currentTime;
      if (name === 'tear' || name === 'paper' || name === 'surf') foilRip(now,name);
      for (const [frequency, offset, time] of cues[name]) {
        const note = audioContext.createOscillator();
        const volume = audioContext.createGain();
        note.type = name === 'tear' ? 'triangle' : 'sine';
        note.frequency.value = frequency;
        const start = now + offset;
        volume.gain.setValueAtTime(.0001, start);
        volume.gain.exponentialRampToValueAtTime(.075, start + .016);
        volume.gain.exponentialRampToValueAtTime(.0001, start + time);
        note.connect(volume).connect(audioContext.destination);
        liveNotes.push(volume);
        note.onended = () => { note.disconnect(); volume.disconnect(); liveNotes = liveNotes.filter(item => item !== volume); };
        note.start(start);
        note.stop(start + time + .03);
      }
    } catch {
      // Audio effects are optional and never block the interaction.
    }
  }

  function foilRip(now, material) {
    const surf = material === 'surf';
    const paper = material === 'paper';
    const duration = surf ? .38 : .19;
    const buffer = audioContext.createBuffer(1, Math.floor(audioContext.sampleRate * duration), audioContext.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) {
      const progress = i / samples.length;
      samples[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * progress) * (.4 + .6 * Math.random());
    }
    const rip = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const volume = audioContext.createGain();
    rip.buffer = buffer;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(surf ? 1350 : paper ? 4500 : 3300, now);
    filter.frequency.exponentialRampToValueAtTime(surf ? 390 : paper ? 1700 : 960, now + duration);
    volume.gain.value = .29;
    rip.connect(filter).connect(volume).connect(audioContext.destination);
    liveNotes.push(volume);
    rip.onended = () => {
      rip.disconnect(); filter.disconnect(); volume.disconnect();
      liveNotes = liveNotes.filter(item => item !== volume);
    };
    rip.start(now);
  }

  function say(word) {
    if (audioContext) muteNotes();
    pronunciation.pause();
    pronunciation.src = `assets/${word.en}.mp3`;
    pronunciation.play().catch(error => {
      if (error.name !== 'AbortError') announce('可以点喇叭重听单词。');
    });
  }

  function syncEffects() {
    const button = get('effects');
    button.setAttribute('aria-pressed', String(state.effects));
    button.setAttribute('aria-label', state.effects ? '关闭游戏音效' : '开启游戏音效');
    button.title = button.getAttribute('aria-label');
    button.querySelector('use').setAttribute('href', state.effects ? '#sound' : '#muted');
  }

  get('effects').addEventListener('click', () => {
    state.effects = !state.effects;
    syncEffects();
    save();
    if (state.effects) playCue('flip');
    else if (audioContext) muteNotes();
  });

  function cardFace(word) {
    const index = String(theme.words.indexOf(word) + 1).padStart(2,'0');
    return `<span class="card-surface" style="--art:url('assets/${word.en}.webp');--study:url('assets/study-${word.en}.webp')">
      <span class="card-picture"></span><span class="card-frame"></span>
      <span class="card-code">${index} · ${word.level}</span>
      <span class="card-word" lang="en">${word.en}</span>
    </span>`;
  }

  function cardButton(word, context) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'album-entry';
    button.dataset.word = word.en;
    button.innerHTML = cardFace(word) + (context === 'pack' ? '' : '<span class="card-status"></span>');
    paintCardButton(button);
    button.onclick = () => openDetail(word);
    return button;
  }

  function paintCardButton(button) {
    const name = button.dataset.word;
    const stored = state.cards[name];
    const caption = button.querySelector('.card-status');
    const label = !stored ? '待收藏' : state.pinned[state.theme] === name ? '展出中' : stored.foil ? '已点亮闪纹' : '已收藏';
    button.classList.toggle('is-locked', !stored);
    button.classList.toggle('foil', Boolean(stored?.foil));
    if (caption) caption.textContent = label;
    button.setAttribute('aria-label', name + '，' + (caption ? label : '打开词卡'));
  }

  function syncTheme() {
    document.body.dataset.theme = state.theme;
    document.querySelector('meta[name="theme-color"]').content = theme.color;
    document.title = `光栅卡社 · ${theme.name}`;
    for (const [attribute,value] of [['name', theme.name],['english', theme.english],['number', theme.number]]) {
      for (const element of document.querySelectorAll(`[data-theme-${attribute}]`)) element.textContent = value;
    }
    get('home-description').innerHTML = `先听、先看，再试着认回这 6 个词。<br>完成一轮，就拆一包${theme.name}。`;
    syncAlbum();
  }

  for (const button of document.querySelectorAll('[data-theme-option]')) {
    button.onclick = () => {
      const choice = button.dataset.themeOption;
      if (choice === state.theme) return;
      state.theme = choice;
      theme = themes[choice];
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        const url = new URL(location.href);
        url.searchParams.set('theme',choice);
        history.replaceState(null,'',url);
      }
      save();
      syncTheme();
      announce(`已切换到${theme.name}`);
    };
  }

  function syncAlbum() {
    const count = theme.words.filter(word => state.cards[word.en]).length;
    get('nav-count').textContent = Object.keys(state.cards).length;
    get('home-count').textContent = `${count} / 6`;
    const pinned = state.pinned[state.theme];
    const featured = pinned ? ` · 展出 ${pinned}` : '';
    get('album-count').textContent = `${theme.name} · 已收藏 ${count} / 6${featured}`;
    for (const id of ['preview-grid','album-grid']) {
      const grid = get(id);
      if (grid.dataset.theme !== state.theme) {
        grid.replaceChildren(...theme.words.map(word => cardButton(word,'album')));
        grid.dataset.theme = state.theme;
      } else {
        for (const card of grid.children) paintCardButton(card);
      }
    }
    for (const card of get('pulled-cards').children) paintCardButton(card);
    for (const button of document.querySelectorAll('[data-theme-option]')) {
      const id = button.dataset.themeOption;
      button.setAttribute('aria-pressed',String(state.theme === id));
      button.querySelector('.pack-ready').hidden = !state.pending[id];
    }
    const everythingSeen = theme.words.every(word => state.seen[word.en]);
    const label = state.pending[state.theme] ? '继续开包' : everythingSeen ? '复习这包词' : '认识这包词';
    for (const id of ['start','album-start']) get(id).innerHTML = label + ' ' + arrow;
  }

  function moveTo(next, focus = true) {
    if (screen !== next && screen === 'opening') openerVersion += 1;
    screen = next;
    document.body.dataset.screen = screen;
    for (const view of document.querySelectorAll('.view')) view.hidden = view.id !== screen;
    const album = document.querySelector('nav [data-nav="album"]');
    if (screen === 'album') album.setAttribute('aria-current','page');
    else album.removeAttribute('aria-current');
    const back = get('header-back');
    back.hidden = next === 'home';
    const label = next !== 'album' && roundEntry === 'album' ? '返回卡册' : '返回拆包台';
    back.setAttribute('aria-label',label);
    back.title = label;
    get('themes').hidden = next !== 'home' && next !== 'album';
    if (next !== 'learn' && next !== 'quiz') pronunciation.pause();
    if (focus) {
      window.scrollTo(0,0);
      get(`${next}-title`).focus({preventScroll:true});
    }
  }

  document.querySelectorAll('[data-nav]').forEach(button => {
    button.addEventListener('click', () => moveTo(button.dataset.nav));
  });

  get('header-back').onclick = () => {
    pronunciation.pause();
    if (audioContext) muteNotes();
    moveTo(screen === 'album' ? 'home' : roundEntry);
  };

  function start() {
    roundEntry = screen === 'album' ? 'album' : 'home';
    if (state.pending[state.theme]) {
      preparePack();
      return;
    }
    const deck = theme.words.every(word => state.seen[word.en]) && !launchWord ? shuffle(theme.words) : [...theme.words];
    if (launchWord) {
      const first = deck.indexOf(launchWord);
      [deck[0],deck[first]] = [deck[first],deck[0]];
      launchWord = null;
    }
    const groups = [deck.slice(0,3),deck.slice(3)];
    const plan = groups.flatMap((group,groupIndex) => [
      ...group.flatMap(word => state.seen[word.en] ? [] : [{type:'learn',word,groupIndex}]),
      ...shuffle(group).map((word,index) => ({type:'check',word,group,hear:groupIndex === 0 || index === 1}))
    ]);
    quiz = {plan, cursor:0, results:[], missed:[], streak:0, answered:false, review:false, introduced:new Set()};
    showStep();
  }

  get('start').onclick = start;
  get('album-start').onclick = start;

  function step() { return quiz.plan[quiz.cursor]; }

  const introductions = {
    learn:{title:'先认识单词', hint:'听发音，看词义。', action:'开始学习', icon:'#sound'},
    check:{title:'试着认回来', hint:'听音选词义，或看中文选英文。', action:'开始复习', icon:'#checkmark'}
  };

  function showStep() {
    const item = step();
    if (!quiz.introduced.has(item.type)) {
      const intro = introductions[item.type];
      get('primer').dataset.activity = item.type;
      get('primer-title').textContent = intro.title;
      get('primer-hint').textContent = intro.hint;
      get('primer-start').textContent = intro.action;
      get('primer-symbol').setAttribute('href',intro.icon);
      moveTo('primer');
      return;
    }
    if (item.type === 'learn') {
      showLearning(item);
      moveTo('learn');
      say(item.word);
    } else {
      showQuestion(item);
      moveTo('quiz');
      if (item.hear) say(item.word);
      else pronunciation.pause();
    }
  }

  get('primer-start').onclick = () => {
    if (screen !== 'primer') return;
    quiz.introduced.add(step().type);
    showStep();
  };

  function showLearning({word,groupIndex}) {
    const unseen = quiz.plan.filter(item => item.type === 'learn' && item.groupIndex === groupIndex);
    const position = unseen.findIndex(item => item.word === word);
    get('learn-title').textContent = unseen.length === 3 ? '先认识这三个词' : '认识新词';
    get('learn-count').textContent = `第 ${groupIndex + 1} / 2 组 · 新词 ${position + 1} / ${unseen.length}`;
    get('learn-progress').replaceChildren(...unseen.map((_,i) => {
      const marker = document.createElement('i');
      if (i <= position) marker.className = 'current';
      return marker;
    }));
    const picture = get('learn-picture');
    picture.src = `assets/study-${word.en}.webp`;
    picture.alt = '';
    get('learn-english').textContent = word.en;
    get('learn-chinese').textContent = word.zh;
    get('learn-sentence').textContent = word.example;
    get('learn-translation').textContent = word.translation;
    get('learn-example').open = false;
    const listen = get('learn-replay');
    listen.setAttribute('aria-label',`重听 ${word.en}`);
    listen.onclick = () => say(word);
    const previous = quiz.plan[quiz.cursor - 1];
    get('learn-back').hidden = previous?.type !== 'learn' || previous.groupIndex !== groupIndex;
    get('learn-next').innerHTML = (quiz.plan[quiz.cursor+1]?.type === 'learn' ? '下一个词' : '试着认回来') + ' ' + arrow;
  }

  function learnNext() {
    if (screen !== 'learn') return;
    state.seen[step().word.en] = true;
    save();
    syncAlbum();
    quiz.cursor += 1;
    showStep();
  }

  function learnBack() {
    if (get('learn-back').hidden || screen !== 'learn') return;
    quiz.cursor -= 1;
    showStep();
  }

  get('learn-next').onclick = learnNext;
  get('learn-back').onclick = learnBack;
  const learnCard = get('learn-card');
  learnCard.addEventListener('touchstart', event => {
    if (event.target.closest('button, details') || event.touches.length !== 1) return;
    lessonTouch = {x:event.touches[0].clientX, y:event.touches[0].clientY};
  },{passive:true});
  learnCard.addEventListener('touchend', event => {
    if (!lessonTouch) return;
    const x = event.changedTouches[0].clientX - lessonTouch.x;
    const y = event.changedTouches[0].clientY - lessonTouch.y;
    lessonTouch = null;
    if (Math.abs(x) < 48 || Math.abs(x) < Math.abs(y) * 1.35) return;
    if (x < 0) learnNext();
    else learnBack();
  },{passive:true});
  learnCard.addEventListener('touchcancel', () => { lessonTouch = null; });

  function showQuestion({word,group,hear}) {
    quiz.answered = false;
    quiz.hinted = false;
    get('quiz-title').textContent = hear ? '听声音，找词义' : '找出对应的英文';
    get('quiz-count').textContent = quiz.review ? '错词补练' : `第 ${quiz.results.length + 1} / 6 词`;
    get('quiz-description').textContent = quiz.review ? '再认一次刚才卡住的词。' : '六词完成，就能拆开这包卡。';
    get('question-mode').textContent = hear ? '英文发音' : '中文提示';
    const prompt = get('quiz-prompt');
    prompt.replaceChildren();
    if (hear) {
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'primary';
      play.innerHTML = replay + ' 再听一次';
      play.onclick = () => say(word);
      prompt.append(play);
    } else {
      prompt.textContent = word.zh;
    }
    const hint = get('study-hint');
    const hintText = get('quiz-hint');
    hint.hidden = false;
    hint.setAttribute('aria-expanded','false');
    hintText.hidden = true;
    hintText.innerHTML = `<span lang="en">${word.en}</span> · ${word.zh}`;
    hint.onclick = () => {
      quiz.hinted = true;
      hintText.hidden = false;
      hint.setAttribute('aria-expanded','true');
      say(word);
    };

    const answers = get('answers');
    answers.classList.toggle('with-images',hear);
    answers.replaceChildren(...shuffle(group).map(option => {
      const button = document.createElement('button');
      button.className = 'answer';
      button.type = 'button';
      button.lang = hear ? 'zh-CN' : 'en';
      button.dataset.word = option.en;
      button.innerHTML = hear ? `<img src="assets/study-${option.en}.webp" alt="" width="80" height="80"><span>${option.zh}</span>` : option.en;
        button.onclick = () => answer(word, option, button);
      return button;
    }));
    get('quiz-feedback').hidden = true;
    get('quiz-feedback').replaceChildren();
    get('quiz-next').hidden = true;
    get('skip-retry').hidden = !quiz.review;
    syncQuizProgress();
  }

  function syncQuizProgress() {
    get('progress-bars').replaceChildren(...theme.words.map((_, index) => {
      const marker = document.createElement('i');
      if (index < quiz.results.length) marker.className = quiz.results[index] ? 'correct' : 'missed';
      else if (index === quiz.results.length) marker.className = 'current';
      return marker;
    }));
    const streak = get('quiz-streak');
    streak.hidden = quiz.streak < 2 || quiz.review;
    streak.textContent = `${quiz.streak} 连对`;
  }

  function answer(word, picked, clicked) {
    if (quiz.answered) return;
    pronunciation.pause();
    const correct = word === picked;
    const independent = correct && !quiz.hinted;
    quiz.answered = true;
    if (!quiz.review) {
      quiz.results.push(independent);
      quiz.streak = independent ? quiz.streak + 1 : 0;
      if (!independent) quiz.missed.push({...step(),hear:!step().hear});
    }
    for (const button of get('answers').children) {
      button.disabled = true;
      if (button.dataset.word === word.en) button.dataset.result = 'correct';
    }
    if (!correct) clicked.dataset.result = 'missed';
    get('study-hint').hidden = true;
    get('quiz-hint').hidden = true;
    showFeedback(word,correct,independent);
    syncQuizProgress();
    if (correct) playCue(quiz.streak === 3 ? 'light' : 'correct');
    else say(word);

    const next = get('quiz-next');
    const end = !quiz.plan[quiz.cursor + 1];
    if (end && !quiz.review) earnPack();
    const offerReview = end && !quiz.review && quiz.missed.length > 0;
    const nextLabel = offerReview ? `补练 ${quiz.missed.length} 词` : end ? '去拆包'
      : quiz.plan[quiz.cursor + 1].type === 'learn' ? '认识下一组' : '继续';
    next.innerHTML = nextLabel + ' ' + arrow;
    get('skip-retry').hidden = !offerReview && !(quiz.review && !end);
    next.hidden = false;
    next.focus({preventScroll:true});
    if (next.getBoundingClientRect().bottom > window.innerHeight - 8) {
      next.scrollIntoView({block:'nearest'});
    }
  }

  function showFeedback(word,correct,independent) {
    const feedback = get('quiz-feedback');
    const streak = independent && !quiz.review ? quiz.streak : 0;
    const milestone = streak === 3 || streak === 6;
    const cheers = ['真厉害！','漂亮！','拿下这一词！','稳稳拿下！','又认出一个！','好记性！'];
    const title = !correct ? '再熟悉一下'
      : !independent ? '记住这一个'
      : milestone ? (streak === 6 ? '六词全中！' : '泰酷辣！')
      : cheers[(quiz.results.length - 1 + cheers.length) % cheers.length];
    const count = milestone ? `<small>${streak} 连对</small>` : '';
    feedback.dataset.outcome = independent ? 'win' : correct ? 'hinted' : 'retry';
    feedback.dataset.milestone = String(milestone);
    feedback.innerHTML = `
      <div class="feedback-mark" aria-hidden="true"><svg><use href="#${independent ? 'checkmark' : 'star'}"/></svg>
        ${independent ? '<i></i><i></i><i></i><i></i>' : ''}
      </div>
      <div class="feedback-copy">
        <strong>${title}</strong>${count}
        <p><span lang="en">${word.en}</span><span aria-hidden="true">·</span>${word.zh}</p>
      </div>
      <button type="button" class="icon-button" aria-label="听 ${word.en} 的发音">${replay}</button>`;
    feedback.querySelector('button').onclick = () => say(word);
    feedback.hidden = false;
    announce(`${title} ${word.en}，${word.zh}${milestone ? `，${streak} 连对` : ''}`);
  }

  function earnPack() {
    const missing = shuffle(theme.words.filter(word => !state.cards[word.en]));
    const collected = shuffle(theme.words.filter(word => state.cards[word.en]));
    const pool = [...missing,...collected];
    const feature = theme.feature;
    const rest = pool.filter(word => word.en !== feature);
    const pack = state.cards[feature] ? pool.slice(0,3) : [rest[0],wordsByName.get(feature),rest[1]];
    state.pending[state.theme] = {cards:pack.map(word => word.en), correct:quiz.results.filter(Boolean).length};
    save();
    syncAlbum();
  }

  get('skip-retry').onclick = preparePack;
  get('quiz-next').onclick = () => {
    if (!quiz.answered) return;
    if (quiz.plan[quiz.cursor + 1]) {
      quiz.cursor += 1;
    } else if (!quiz.review && quiz.missed.length) {
      quiz.plan = shuffle(quiz.missed);
      quiz.cursor = 0;
      quiz.review = true;
    } else {
      preparePack();
      return;
    }
    showStep();
  };

  function preparePack() {
    const pending = state.pending[state.theme];
    if (!pending) return;
    openerVersion += 1;
    get('packet-area').hidden = false;
    get('packet-area').classList.remove('torn');
    get('tear').disabled = false;
    get('open-pack').hidden = false;
    get('open-pack').disabled = false;
    get('pulled-cards').hidden = true;
    get('finish-pack').hidden = true;
    get('opening-title').textContent = theme.name;
    get('opening-note').textContent = `独立认出 ${pending.correct} / 6 · 卡包已就绪`;
    get('opening-hint').textContent = '沿封边横划，也可点按打开。';
    moveTo('opening');
  }

  function tearPack() {
    const pending = state.pending[state.theme];
    if (!pending || get('open-pack').disabled) return;
    const cards = pending.cards;
    const newCount = cards.filter(name => !state.cards[name]).length;
    for (const name of cards) state.cards[name] ??= {foil:false};
    delete state.pending[state.theme];
    save();
    syncAlbum();

    get('open-pack').disabled = true;
    get('tear').disabled = true;
    get('packet-area').classList.add('torn');
    playCue('tear');
    const version = openerVersion;
    setTimeout(() => {
      if (version !== openerVersion || screen !== 'opening') return;
      get('packet-area').hidden = true;
      get('open-pack').hidden = true;
      get('opening-title').textContent = newCount ? '卡包已拆开' : '卡包已拆开';
      get('opening-note').textContent = newCount ? `新增 ${newCount} 张 · 已存入卡册` : '整组已收藏 · 点任意一张挑战闪纹';
      const feature = theme.feature;
      const invitation = `翻开 ${feature}，${theme.interaction}。`;
      get('opening-hint').textContent = cards.includes(feature) ? invitation : '点按词卡，看看这一包。';
      const display = get('pulled-cards');
      display.replaceChildren(...cards.map(name => cardButton(wordsByName.get(name),'pack')));
      display.hidden = false;
      get('finish-pack').hidden = false;
      const card = display.querySelector(`[data-word="${feature}"]`) || display.firstElementChild;
      card.focus({preventScroll:true});
      announce(get('opening-note').textContent);
    }, reduced.matches ? 0 : 300);
  }

  get('open-pack').onclick = tearPack;
  get('tear').onclick = tearPack;
  get('finish-pack').onclick = () => moveTo('album');
  get('tear').onpointerdown = event => {
    dragStart = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  get('tear').onpointerup = event => {
    if (dragStart !== null && Math.abs(event.clientX - dragStart) > 24) tearPack();
    dragStart = null;
  };
  get('tear').onpointercancel = () => { dragStart = null; };

  const dialog = get('card-dialog');
  const detail = get('dialog-content');
  const resetRain = () => cancelAnimationFrame(rainFrame);

  get('close-card').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    resetRain();
    if (screen !== 'learn' && screen !== 'quiz') pronunciation.pause();
    activeCard = null;
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });

  function openDetail(word) {
    activeCard = word;
    renderDetail(word);
    dialog.showModal();
    playCue('flip');
  }

  function renderDetail(word) {
    resetRain();
    const stored = state.cards[word.en];
    const pinned = state.pinned[state.theme] === word.en;
    const feature = stored && word.en === theme.feature;
    const featureLabel = theme.interaction;
    const face = cardFace(word);
    detail.innerHTML = `<div class="detail-layout">
      <div class="detail-art ${stored?.foil ? 'foil' : ''}${stored ? '' : ' locked-detail'}">
        ${feature ? `<button id="feature-art" type="button" aria-label="${featureLabel}">${face}</button>` : face}
      </div>
      <div class="detail-copy">
        <h2 id="card-title" tabindex="-1"><span lang="en">${word.en}</span> <button type="button" id="detail-pronounce" class="icon-button" aria-label="播放单词发音">${replay}</button></h2>
        <p>${word.zh} · ${word.level}</p>
        <p class="example"><span lang="en">${word.example}</span><br>${word.translation}</p>
        <div class="detail-actions">
          ${!stored ? '<button class="primary" id="collect" type="button">复习后开包</button>' : ''}
          ${feature ? `<button class="primary" id="feature-button" type="button">${featureLabel}</button>` : ''}
          ${stored ? '<button class="primary" id="recall-button" type="button">回忆挑战</button>' : ''}
          ${stored ? `<button class="text-button" id="pin" type="button" aria-pressed="${pinned}">${pinned ? '取消展出' : '设为展品'}</button>` : ''}
        </div>
      </div>
    </div>`;
    get('detail-pronounce').onclick = () => say(word);

    const art = detail.querySelector('.detail-art');
    art.onpointermove = event => {
      if (reduced.matches) return;
      const box = art.getBoundingClientRect();
      art.style.setProperty('--tx', `${((event.clientX - box.left) / box.width - .5) * 14}px`);
      art.style.setProperty('--ty', `${((event.clientY - box.top) / box.height - .5) * 10}px`);
    };
    art.onpointerleave = () => {
      art.style.removeProperty('--tx');
      art.style.removeProperty('--ty');
    };

    if (!stored) get('collect').onclick = () => {
      dialog.close();
      if (!state.pending[state.theme]) launchWord = word;
      start();
    };
    else {
      get('recall-button').onclick = () => renderRecall(word);
      get('pin').onclick = () => {
        if (pinned) delete state.pinned[state.theme];
        else state.pinned[state.theme] = word.en;
        save();
        syncAlbum();
        renderDetail(word);
        get('pin').focus();
        announce(pinned ? '已取消展出' : `正在展出 ${word.en}`);
      };
      if (feature) {
        const openScene = {storm:showStorm,orange:showOrange,ocean:showOcean}[word.en];
        get('feature-button').onclick = openScene;
        get('feature-art').onclick = openScene;
      }
    }
  }

  function showStorm() {
    detail.innerHTML = `<h2 class="sr-only" id="card-title">storm · 风暴插画</h2>
      <figure class="storm-lens" style="margin:0"><canvas class="rain" aria-hidden="true"></canvas>
        <figcaption lang="en">storm</figcaption></figure>
      <button type="button" id="back-card" class="text-button">返回词卡</button>`;
    get('back-card').onclick = () => {
      renderDetail(activeCard);
      get('feature-button').focus();
    };
    get('back-card').focus();
    playCue('light');
    if (reduced.matches) return;

    const canvas = detail.querySelector('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    const drops = Array.from({length:135}, () => [Math.random(),Math.random(),.4 + Math.random(),9 + Math.random() * 20]);
    const started = performance.now();

    function rain(now) {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.clearRect(0,0,width,height);
      context.lineWidth = .75;
      context.strokeStyle = '#dce8d37a';
      context.beginPath();
      for (const [left,top,speed,length] of drops) {
        const distance = (now - started) * speed;
        const y = (top * height + distance * .55) % (height + 35) - 30;
        const x = (left * width + distance * .13) % (width + 20) - 15;
        context.moveTo(x,y);
        context.lineTo(x-5,y-length);
      }
      context.stroke();
      if (dialog.open && canvas.isConnected && !reduced.matches) rainFrame = requestAnimationFrame(rain);
    }
    rainFrame = requestAnimationFrame(rain);
  }

  function showOrange() {
    detail.innerHTML = `<div class="orange-lens">
      <h2 id="card-title" class="sr-only">orange · 转卡看切面</h2>
      <div class="orange-view" id="orange-view">
        <img class="orange-cut" src="assets/orange.webp" alt="">
        <img class="orange-whole" src="assets/study-orange.webp" alt="">
        <i class="orange-divider" aria-hidden="true"></i>
      </div>
      <div class="orange-controls">
        <label>转动卡片 <input type="range" min="0" max="100" value="0" id="orange-turn" aria-valuetext="整个橙子"></label>
        <button type="button" id="back-card" class="text-button">返回词卡</button>
      </div>
    </div>`;
    const slider = get('orange-turn');
    const view = get('orange-view');
    const setTurn = () => {
      view.style.setProperty('--cut', slider.value + '%');
      slider.setAttribute('aria-valuetext', Number(slider.value) > 50 ? '橙子切面' : '整个橙子');
    };
    slider.oninput = setTurn;
    view.onpointermove = event => {
      if (event.pointerType === 'touch' && !event.buttons) return;
      const box = view.getBoundingClientRect();
      slider.value = Math.round((event.clientX - box.left) / box.width * 100);
      setTurn();
    };
    get('back-card').onclick = () => {
      renderDetail(activeCard);
      get('feature-button').focus();
    };
    setTurn();
    slider.focus();
    playCue('flip');
  }

  function showOcean() {
    detail.innerHTML = `<div class="tide-lens">
      <h2 id="card-title" class="sr-only">ocean · 转卡看海浪</h2>
      <div class="tide-scene" id="tide-scene">
        <div class="tide-cast" aria-hidden="true"></div>
        <div class="tide-glass">
          <div class="tide-surface"><canvas width="540" height="390" aria-hidden="true"></canvas></div>
          <div class="tide-reflection" aria-hidden="true"></div>
          <span lang="en">ocean</span>
        </div>
      </div>
      <div class="tide-controls">
        <label>转动卡片 <input id="tide-turn" type="range" min="-100" max="100" value="0"></label>
        <button type="button" id="back-card" class="text-button">返回词卡</button>
      </div>
    </div>`;
    get('back-card').onclick = () => {
      renderDetail(activeCard);
      get('feature-button').focus();
    };
    window.ClubTide?.attach(get('tide-scene'),get('tide-turn'));
    get('tide-turn').focus({preventScroll:true});
    playCue('surf');
  }

  function renderRecall(word) {
    resetRain();
    detail.innerHTML = `<form class="recall" id="recall-form">
      <h2 id="card-title">遮图回忆</h2>
      <p>写出下面释义对应的英文单词。</p>
      <p class="prompt-word" id="recall-prompt">${word.zh}</p>
      <input aria-label="英文拼写" aria-describedby="recall-prompt" id="spell" lang="en" autocomplete="off" autocapitalize="none" spellcheck="false" required>
      <p id="recall-feedback" role="status"></p>
      <div class="recall-controls">
        <button class="primary" id="check-recall" type="submit">确认</button>
        <button class="text-button" id="recall-hint" type="button">看一眼</button>
        <button class="text-button" id="recall-back" type="button">返回词卡</button>
      </div>
    </form>`;
    let usedHint = false;
    const field = get('spell');
    const feedback = get('recall-feedback');
    get('recall-hint').onclick = () => {
      usedHint = true;
      feedback.textContent = `${word.en} · ${word.zh}`;
      say(word);
      field.focus();
    };
    get('recall-back').onclick = () => {
      renderDetail(word);
      get('recall-button').focus();
    };
    get('recall-form').onsubmit = event => {
      event.preventDefault();
      if (field.value.trim().toLowerCase() !== word.en) {
        feedback.textContent = '还差一点。再想一想，或点「看一眼」。';
        playCue('wrong');
        field.focus();
        field.select();
        return;
      }
      if (!usedHint) {
        state.cards[word.en].foil = true;
        save();
        syncAlbum();
        playCue('light');
      } else {
        playCue('correct');
      }
      field.readOnly = true;
      feedback.textContent = usedHint ? '已完成练习。下次独立拼出，即可点亮闪纹。' : '拼写正确 · 闪纹已点亮';
      feedback.className = 'recalled';
      get('recall-hint').hidden = true;
      get('check-recall').hidden = true;
      get('recall-back').focus();
    };
    field.focus();
  }

  syncEffects();
  syncTheme();
})();
