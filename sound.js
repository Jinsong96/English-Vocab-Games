(() => {
  'use strict';

  const setting = 'ontrack.oxford-orbit.sound.v1';
  let enabled = true;
  try { enabled = localStorage.getItem(setting) !== '0'; } catch { /* In-memory setting. */ }
  let context, master, noise, resuming, pending, wasRunning = false;
  let lastTurn = -Infinity;
  const active = new Set();

  // Each line is a small score in D major: onset (seconds), semitones, duration, velocity.
  // The sustained tonic at the end of the perfect cadence is deliberately longer than a regular hit.
  const scores = {
    start:    [[0,-5,.11,.63],[.09,0,.19,.78]],
    hit:      [[0,0,.22,1],[.105,7,.29,.85]],
    streak:   [[0,0,.20,1],[.09,4,.19,.76],[.18,7,.22,.88],[.295,12,.32,.88]],
    recover:  [[0,2,.28,.71],[.045,7,.28,.65],[.19,4,.31,.84],[.30,0,.40,1]],
    perfect:  [[0,0,.19,.95],[.11,4,.19,.79],[.22,7,.23,.94],[.40,9,.16,.78],
               [.51,7,.22,.80],[.65,4,.25,.72],[.76,12,.52,1]],
    miss:     [[0,-5,.13,.57],[.09,-7,.18,.49]],
    complete: [[0,7,.21,.81],[.14,4,.25,.74],[.31,0,.41,.92]],
  };
  const harmony = {
    recover:  [[0,-5,.29,.44],[.30,-12,.42,.62],[.30,4,.35,.29]],
    streak:   [[0,-12,.25,.48],[.295,4,.29,.35]],
    perfect:  [[0,-12,.28,.58],[.40,-5,.24,.48],[.76,-12,.51,.73],
               [.76,0,.46,.40],[.78,4,.43,.38],[.80,7,.40,.34]],
    complete: [[.31,-12,.41,.59],[.33,4,.32,.30]],
  };

  function voice(group, wave, pitch, when, duration, volume, attack, bend = 1) {
    const osc = context.createOscillator(), env = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(pitch * bend, when);
    if (bend !== 1) osc.frequency.exponentialRampToValueAtTime(pitch, when + duration * .45);
    const g = env.gain, end = when + duration;
    g.setValueAtTime(0, when);
    g.linearRampToValueAtTime(volume, when + attack);
    g.exponentialRampToValueAtTime(volume * .42, when + duration * .34);
    g.exponentialRampToValueAtTime(.0001, end - .004);
    g.linearRampToValueAtTime(0, end);
    osc.connect(env); env.connect(group.bus);
    schedule(group, osc, when, end, [env]);
  }

  function schedule(group, source, start, end, nodes) {
    group.sources.add(source);
    source.onended = () => {
      source.disconnect();
      nodes.forEach(node => node.disconnect());
      group.sources.delete(source);
      if (!group.sources.size) { group.bus.disconnect(); active.delete(group); }
    };
    source.start(start); source.stop(end);
  }

  function click(group, when, strength) {
    if (!noise) {
      noise = context.createBuffer(1, Math.ceil(context.sampleRate * .045), context.sampleRate);
      const samples = noise.getChannelData(0);
      let seed = 4819;
      for (let i=0; i<samples.length; i++) {
        seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
        samples[i] = seed / 2147483648 - 1;
      }
    }
    const src = context.createBufferSource(), filter = context.createBiquadFilter(), env = context.createGain();
    src.buffer = noise; filter.type = 'bandpass'; filter.frequency.value = 1250; filter.Q.value = .77;
    env.gain.setValueAtTime(0, when); env.gain.linearRampToValueAtTime(strength, when + .003);
    env.gain.exponentialRampToValueAtTime(.0001, when + .038);
    src.connect(filter); filter.connect(env); env.connect(group.bus);
    schedule(group, src, when, when + .04, [filter, env]);
  }

  function note(group, mode, pitch, when, duration, velocity, supporting = false) {
    if (supporting) {
      voice(group, 'sine', pitch, when, duration, velocity * .18, .018);
    } else if (mode === 'star') {
      voice(group, 'sine', pitch, when, duration, velocity * .32, .007);
      voice(group, 'sine', pitch * 2.005, when, duration * .68, velocity * .083, .005);
      voice(group, 'sine', pitch * 3.012, when, duration * .43, velocity * .037, .004);
    } else {
      voice(group, 'triangle', pitch, when, duration, velocity * .32, .009, 1.024);
      voice(group, 'sine', pitch * .5, when, duration * .89, velocity * .19, .010);
      voice(group, 'sine', pitch * 2, when, duration * .42, velocity * .047, .005);
    }
  }

  function render({mode, cue, streak}) {
    if (cue !== 'turn') {
      for (const previous of active) {
        if (previous.cue !== 'turn') release(previous);
      }
    }
    const start = context.currentTime + .006;
    const bus = context.createGain(), group = {bus, cue, start, sources:new Set()};
    bus.connect(master); active.add(group);
    const root = mode === 'star' ? 587.33 : 293.66;
    const part = (line, supporting = false) => {
      for (const [onset, semitones, duration, velocity] of line) {
        note(group, mode, root * 2 ** (semitones / 12), start + onset, duration, velocity, supporting);
      }
    };
    if (cue === 'turn') {
      click(group, start, .135);
      voice(group, 'sine', mode === 'star' ? 390 : 174, start, .057, .083, .003, 1.31);
      return;
    }
    if (mode === 'gravity') click(group, start, cue === 'miss' ? .08 : .16);
    part(scores[cue]);
    if (harmony[cue]) part(harmony[cue], true);
    if (cue === 'hit' && streak >= 2) part([[.053,4,.17,.47]]);
    if (cue === 'hit' && streak >= 4) part([[.105,-5,.25,.43]], true);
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
    lastTurn = -Infinity;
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
    function play(cue, {streak = 0} = {}) {
      if (!enabled || document.hidden || (cue !== 'turn' && !Object.prototype.hasOwnProperty.call(scores, cue))) return;
      const time = performance.now();
      if (cue === 'turn') { if (time - lastTurn < 75) return; lastTurn = time; }
      const event = {mode, cue, streak, time};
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
