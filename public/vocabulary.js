(() => {
  'use strict';

  // Selected headwords and levels from Oxford University Press, The Oxford 3000 by CEFR level.
  // https://www.oxfordlearnersdictionaries.com/external/pdf/wordlists/oxford-3000-5000/The_Oxford_3000_by_CEFR_level.pdf
  const wordLists = {
    A1: [
      ['apple', '苹果'], ['pencil', '铅笔'], ['school', '学校'],
      ['orange', '橙子'], ['family', '家庭'], ['window', '窗户'],
      ['flower', '花朵'], ['bread', '面包'], ['bicycle', '自行车'],
      ['yellow', '黄色的'], ['garden', '花园'], ['camera', '照相机'],
      ['sister', '姐妹'], ['river', '河流'], ['quiet', '安静的'],
      ['swim', '游泳'], ['open', '打开'], ['morning', '早晨'],
      ['umbrella', '雨伞'], ['chair', '椅子'], ['winter', '冬天'],
      ['train', '火车'], ['guitar', '吉他'], ['elephant', '大象'],
    ],
    A2: [
      ['planet', '行星'], ['moon', '月亮'], ['mirror', '镜子'],
      ['forest', '森林'], ['bridge', '桥梁'], ['cloud', '云朵'],
      ['ocean', '海洋'], ['insect', '昆虫'], ['pilot', '飞行员'],
      ['engine', '发动机'], ['factory', '工厂'], ['storm', '风暴'],
      ['pocket', '衣袋'], ['valley', '山谷'], ['castle', '城堡'],
      ['discover', '发现'], ['collect', '收集'], ['repair', '修理'],
      ['narrow', '狭窄的'], ['noisy', '嘈杂的'], ['nervous', '紧张的'],
      ['enormous', '巨大的'], ['symbol', '象征符号'], ['towel', '毛巾'],
    ],
    B1: [
      ['robot', '机器人'], ['ghost', '幽灵'], ['glove', '手套'],
      ['talent', '天赋'], ['fuel', '燃料'], ['soil', '土壤'],
      ['statue', '雕像'], ['signal', '信号'], ['bubble', '气泡'],
      ['branch', '树枝'], ['ceiling', '天花板'], ['ceremony', '典礼'],
      ['chapter', '章节'], ['dust', '灰尘'], ['hurricane', '飓风'],
      ['brave', '勇敢的'], ['grateful', '感激的'], ['gentle', '温和的'],
      ['generous', '慷慨的'], ['tent', '帐篷'], ['freeze', '结冰'],
      ['breathe', '呼吸'], ['gather', '聚集'], ['survive', '幸存'],
    ],
    B2: [
      ['satellite', '卫星'], ['solar', '太阳的'], ['universe', '宇宙'],
      ['feather', '羽毛'], ['species', '物种'], ['wealth', '财富'],
      ['capture', '捕获'], ['collapse', '坍塌'], ['launch', '发射'],
      ['landscape', '风景'], ['shelter', '庇护所'], ['courage', '勇气'],
      ['tunnel', '隧道'], ['rural', '乡村的'], ['nerve', '神经'],
      ['cable', '电缆'], ['budget', '预算'], ['citizen', '公民'],
      ['outcome', '结果'], ['preserve', '保护'], ['infection', '感染'],
      ['calculate', '计算'], ['permanent', '永久的'], ['accurate', '准确的'],
    ],
  };

  const levels = Object.freeze(Object.keys(wordLists));
  const entries = Object.freeze(levels.flatMap(level => wordLists[level].map(([en, zh]) =>
    Object.freeze({ en, zh, level })
  )));

  function shuffled(words) {
    const result = words.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function draw(level, count = 6, exclude = []) {
    const pool = entries.filter(word => word.level === level);
    const previous = new Set(exclude);
    const fresh = shuffled(pool.filter(word => !previous.has(word.en)));
    const size = Math.max(0, Math.min(pool.length, Math.floor(count)));
    if (fresh.length >= size) return fresh.slice(0, size);
    const repeated = shuffled(pool.filter(word => previous.has(word.en)));
    return shuffled([...fresh, ...repeated.slice(0, size - fresh.length)]);
  }

  window.OrbitWords = Object.freeze({ levels, entries, draw,
    audioURL: en => `audio/${encodeURIComponent(en)}.mp3`,
  });
})();
