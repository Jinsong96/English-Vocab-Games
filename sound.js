(() => {
  'use strict';

  const setting = 'ontrack.oxford-orbit.sound.v1';
  let enabled = true;
  try { enabled = localStorage.getItem(setting) !== '0'; } catch { /* In-memory setting. */ }
  let context, master, resuming, pending, wasRunning = false;
  const active = new Set();

  // Notes are [start in seconds, semitones from the root, duration, velocity].
  // Correct answers start with a quick confirmation, then resolve into a softer major chord.
  const scores = {
    start:    [[0,-3,.16,.54],[.075,0,.23,.68]],
    hit:      [[0,2,.16,.78],[.074,7,.24,.89],[.191,12,.44,.78]],
    lift:     [[0,4,.16,.79],[.071,9,.25,.91],[.195,12,.47,.81]],
    streak:   [[0,4,.17,.80],[.064,7,.18,.81],[.139,9,.20,.85],
               [.239,14,.27,.87],[.389,12,.47,.89]],
    recover:  [[0,0,.17,.70],[.077,4,.19,.76],[.176,7,.28,.86],[.304,12,.39,.77]],
    miss:     [[0,-5,.17,.39]],
    complete: [[0,4,.18,.69],[.087,7,.19,.76],[.184,9,.20,.81],[.315,12,.42,.90]],
    restored: [[0,0,.18,.70],[.092,4,.20,.77],[.201,7,.22,.86],[.343,12,.47,.92]],
    perfect:  [[0,4,.17,.77],[.07,7,.18,.81],[.155,9,.21,.86],[.264,12,.26,.92],
               [.426,16,.23,.80],[.56,14,.25,.74],[.71,12,.49,.94]],
  };
  const harmony = {
    hit:      [[.074,-12,.24,.33],[.198,4,.42,.44],[.219,7,.38,.34]],
    lift:     [[.071,0,.25,.41],[.202,7,.43,.47],[.224,16,.38,.28]],
    streak:   [[.064,-5,.27,.32],[.239,7,.31,.48],[.389,0,.45,.64],
               [.408,4,.42,.46],[.433,7,.37,.36]],
    recover:  [[.176,0,.28,.42],[.309,4,.37,.42],[.332,7,.33,.33]],
    complete: [[.087,-5,.29,.42],[.315,-12,.41,.66],[.337,4,.36,.38],[.351,7,.30,.28]],
    restored: [[0,-12,.27,.44],[.201,-5,.26,.44],[.343,-12,.45,.68],[.361,4,.41,.48]],
    perfect:  [[0,-12,.30,.53],[.264,4,.32,.46],[.426,-5,.34,.49],[.56,2,.23,.32],
               [.71,-12,.48,.74],[.727,0,.46,.60],[.748,4,.41,.42],[.769,7,.37,.31]],
  };

  // The ring adds a brief upper-register ping to the brighter capture and milestone notes.
  const ringAccents = {
    hit:      [[.076,19,.14,.32],[.221,24,.25,.28]],
    lift:     [[.073,21,.15,.35],[.225,24,.27,.30]],
    streak:   [[.145,21,.19,.43],[.257,26,.21,.40],[.421,24,.32,.44]],
    recover:  [[.182,19,.19,.35],[.336,24,.22,.29]],
    complete: [[.326,19,.27,.49]],
    restored: [[.351,19,.30,.52]],
    perfect:  [[.274,24,.23,.43],[.721,24,.39,.56]],
  };

  function voice(group, wave, pitch, when, duration, volume, attack, bend = 1) {
    const osc = context.createOscillator(), env = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(pitch * bend, when);
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(pitch, when + duration * .45);
    const gain = env.gain, end = when + duration;
    gain.setValueAtTime(0, when);
    gain.linearRampToValueAtTime(volume, when + attack);
    gain.exponentialRampToValueAtTime(volume * .46, when + duration * .37);
    gain.exponentialRampToValueAtTime(.0001, end - .004);
    gain.linearRampToValueAtTime(0, end);
    osc.connect(env);
    env.connect(group.bus);

    group.sources.add(osc);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
      group.sources.delete(osc);
      if (!group.sources.size) { group.bus.disconnect(); active.delete(group); }
    };
    osc.start(when);
    osc.stop(end);
  }

  function note(group, mode, pitch, when, duration, velocity, supporting) {
    if (supporting) {
      voice(group, 'sine', pitch, when, duration, velocity * .14, .027);
    } else if (mode === 'star') {
      voice(group, 'sine', pitch, when, duration, velocity * .30, .010);
      voice(group, 'sine', pitch * 2.002, when, duration * .58, velocity * .060, .006);
      voice(group, 'sine', pitch * 3, when, duration * .38, velocity * .014, .005);
    } else {
      voice(group, 'triangle', pitch, when, duration, velocity * .28, .012);
      voice(group, 'sine', pitch * .5, when, duration * .84, velocity * .075, .016);
      voice(group, 'sine', pitch * 2, when, duration * .46, velocity * .031, .007);
    }
  }

  function render({mode, cue, streak, direction}) {
    for (const previous of active) {
      if (cue !== 'turn' || previous.cue === 'turn') release(previous);
    }
    const start = context.currentTime + .006;
    const bus = context.createGain(), group = {bus, cue, start, sources:new Set()};
    bus.connect(master);
    active.add(group);

    if (cue === 'turn') {
      // A quick ratchet click followed by the lower sound of the next tooth locking in.
      const pitch = direction < 0 ? 308 : 356;
      voice(group, 'triangle', pitch, start, .093, .123, .006, 1.34);
      voice(group, 'sine', pitch * 2.7, start, .039, .060, .004, 1.11);
      voice(group, 'sine', pitch * .63, start + .043, .085, .079, .008, 1.14);
      return;
    }
    if (cue === 'boost') {
      voice(group, 'triangle', 520, start, .224, .165, .016, .37);
      voice(group, 'sine', 1040, start + .042, .189, .11, .021, .41);
      return;
    }

    const root = mode === 'star' ? 392 : 329.63;
    const score = cue === 'hit' && streak >= 2 ? 'lift' : cue;
    const part = (line, supporting) => {
      for (const [onset, semitones, duration, velocity] of line) {
        note(group, mode, root * 2 ** (semitones / 12), start + onset, duration, velocity, supporting);
      }
    };
    const accents = mode === 'gravity' && ringAccents[score];
    if (accents) {
      bus.gain.value = 1.25;
      for (const [onset, semitones, duration, velocity] of accents) {
        voice(group, 'sine', root * 2 ** (semitones / 12), start + onset, duration, velocity * .19, .007);
      }
    }
    part(scores[score], false);
    if (harmony[score]) part(harmony[score], true);
  }

  function release(group) {
    active.delete(group);
    if (context.state === 'running' && context.currentTime > group.start) {
      const now = context.currentTime, end = now + .011;
      group.bus.gain.setValueAtTime(group.bus.gain.value, now);
      group.bus.gain.linearRampToValueAtTime(0, end);
      for (const source of group.sources) source.stop(end);
    } else {
      group.bus.disconnect();
      for (const source of group.sources) source.stop();
    }
  }

  function hush() {
    pending = null;
    for (const group of active) release(group);
  }

  function flush() {
    if (!pending || context?.state !== 'running') return;
    const event = pending; pending = null;
    if (enabled && !document.hidden && performance.now() - event.time <= 520) render(event);
  }

  function unlock() {
    if (!enabled || document.hidden) return;
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      if (!context) {
        context = new Audio(); master = context.createGain(); master.gain.value = .88; master.connect(context.destination);
        context.addEventListener('statechange', () => {
          if (context.state === 'running') { wasRunning = true; flush(); }
          else if (wasRunning) { wasRunning = false; hush(); }
        });
      }
      if (context.state === 'running') { wasRunning = true; flush(); return; }
      // A touch may gain user activation on release. Retry resume inside that gesture
      // even if an earlier pointerdown left a permission request pending.
      const attempt = context.resume();
      resuming = attempt;
      attempt.then(flush, () => { if (resuming === attempt) pending = null; })
        .finally(() => { if (resuming === attempt) resuming = null; });
    } catch { pending = null; }
  }

  function setEnabled(value, persist = true) {
    enabled = Boolean(value);
    if (!enabled) hush();
    if (persist) { try { localStorage.setItem(setting, enabled ? '1' : '0'); } catch { /* Private storage. */ } }
    window.dispatchEvent(new Event('orbit-sound-change'));
  }

  function create(mode) {
    function play(cue, {streak = 0, direction = 0} = {}) {
      if (!enabled || document.hidden ||
          (cue !== 'turn' && cue !== 'boost' && !Object.prototype.hasOwnProperty.call(scores, cue))) return;
      const event = {mode, cue, streak, direction, time:performance.now()};
      if (context?.state === 'running') { render(event); return; }
      if (navigator.userActivation?.isActive) unlock();
      if (context?.state === 'running') render(event);
      else if (resuming) pending = event; // Only the most recent gesture may sound after audio unlocks.
    }
    return Object.freeze({get enabled() { return enabled; }, unlock, play, stop:hush,
      setEnabled(value) { setEnabled(value); },
    });
  }

  window.addEventListener('storage', event => {
    if (event.key === setting || event.key === null) {
      let value;
      try { value = localStorage.getItem(setting); } catch { return; }
      setEnabled(value !== '0', false);
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); });
  window.addEventListener('pagehide', hush);
  window.OrbitSound = Object.freeze({create});
})();
