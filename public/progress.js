/* Independent, append-only markers let two game tabs save results without overwriting each other. */
(() => {
  'use strict';
  const prefix = 'ontrack.oxford-orbit.v1.';
  const memory = new Set();
  const modes = new Set(['star', 'gravity']);
  const words = new Map(window.OrbitWords.entries.map(word => [word.en, word]));
  let storage;
  try { storage = window.localStorage; } catch { /* The current page can still keep score. */ }

  function has(key) {
    if (memory.has(key)) return true;
    try { return storage?.getItem(prefix + key) === '1'; } catch { return false; }
  }

  function remember(key) {
    try {
      if (storage) { storage.setItem(prefix + key, '1'); return; }
    } catch { /* Private or full storage. */ }
    memory.add(key);
  }

  function get(mode) {
    let bestStreak = 0;
    if (modes.has(mode)) {
      for (let n = 6; n > 0; n--) {
        if (has(`${mode}.streak.${n}`)) { bestStreak = n; break; }
      }
    }
    return {bestStreak, perfect: modes.has(mode) && has(`${mode}.perfect`)};
  }

  function record(mode, en, correct, {recovery = false} = {}) {
    if (!correct || !modes.has(mode) || !words.has(en)) return;
    remember(`word.${en}`);
    if (recovery) remember(`recovered.${en}`);
  }

  function finish(mode, streak, {perfect = false, recovery = false} = {}) {
    const prior = get(mode).bestStreak;
    if (!modes.has(mode) || recovery || !Number.isInteger(streak) || streak < 0 || streak > 6) {
      return {newBest: false, bestStreak: prior};
    }
    if (perfect && streak === 6) remember(`${mode}.perfect`);
    if (streak > prior) remember(`${mode}.streak.${streak}`);
    return {newBest: streak > prior, bestStreak: Math.max(prior, streak)};
  }

  function collection() {
    return [...words.values()].filter(word => has(`word.${word.en}`)).map(word => ({
      ...word, recovered: has(`recovered.${word.en}`),
    }));
  }

  window.OrbitProgress = Object.freeze({get, record, finish, collection});
})();
