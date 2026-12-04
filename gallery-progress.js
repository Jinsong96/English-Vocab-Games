(() => {
  'use strict';
  const progress = window.OrbitProgress;
  const vocabulary = window.OrbitWords;
  const total = vocabulary.entries.length;
  let known = [];

  function paintWords() {
    const list = document.getElementById('word-lists');
    list.replaceChildren();
    if (!known.length) {
      const message = document.createElement('p');
      message.className = 'collection-note';
      message.textContent = '答对第一个词，它就会出现在这里。';
      list.append(message);
      return;
    }
    for (const level of vocabulary.levels) {
      const items = known.filter(word => word.level === level);
      if (!items.length) continue;
      const group = document.createElement('section');
      const heading = document.createElement('h3');
      heading.textContent = level;
      const words = document.createElement('ul');
      for (const {en, zh, recovered} of items.sort((a,b) => a.en.localeCompare(b.en, 'en'))) {
        const item = document.createElement('li');
        const term = document.createElement('b'); term.lang = 'en'; term.textContent = en;
        const meaning = document.createElement('span'); meaning.textContent = zh;
        item.append(term, meaning);
        if (recovered) {
          const note = document.createElement('small'); note.textContent = '已补回'; item.append(note);
        }
        words.append(item);
      }
      group.append(heading, words); list.append(group);
    }
  }

  function refresh() {
    known = progress.collection();
    document.getElementById('collected-count').textContent = known.length;
    document.getElementById('collection-total').textContent = total;
    document.getElementById('collection-arc').setAttribute('stroke-dasharray', `${known.length / total * 100} 100`);
    for (const mode of ['star','gravity']) {
      const stat = document.getElementById(`${mode}-record`);
      const {bestStreak, perfect} = progress.get(mode);
      stat.hidden = bestStreak === 0;
      stat.textContent = perfect ? '全连达成' : `最佳 ${bestStreak} 连`;
    }
    paintWords();
  }
  window.addEventListener('pageshow', refresh);
  window.addEventListener('storage', refresh);
  refresh();
})();
