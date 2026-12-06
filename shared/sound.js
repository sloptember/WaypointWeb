'use strict';
/* The same soft synthesized chimes as the Habits app (Web Audio, no audio files), for use outside it.
   On/off is ONE setting for the whole site: Habits' own sound switch (settings.sound in its saved data).
   Turning sound off in either app turns it off in both. Keep the tones in sync with habits/js/sound.js. */
(function () {
  const HABIT_KEY = 'habit-tracker-v1';
  let ctx = null;

  function readState() {
    try { const o = JSON.parse(localStorage.getItem(HABIT_KEY) || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; }
  }
  function enabled() { const o = readState(); return !(o && o.settings && o.settings.sound === false); }

  /** Writes the shared switch. If Habits has no saved data yet, an empty but valid one is created to hold it. */
  function setEnabled(on) {
    const o = readState() || { habits: [], log: {}, settings: {} };
    if (!Array.isArray(o.habits)) o.habits = [];
    if (!o.log || typeof o.log !== 'object') o.log = {};
    o.settings = o.settings && typeof o.settings === 'object' ? o.settings : {};
    o.settings.sound = !!on;
    try { localStorage.setItem(HABIT_KEY, JSON.stringify(o)); } catch (e) { /* storage blocked: the switch just won't stick */ }
  }

  function audio() {
    try {
      if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; ctx = new AC(); }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function tone(f, t, dur, vol) {
    const c = ctx, g = c.createGain(), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3600;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);       // ramps never target a value <= 0
    g.connect(lp); lp.connect(c.destination);
    [[1, 1], [2.01, 0.16]].forEach(([m, a]) => {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.value = f * m; og.gain.value = a;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.05);
    });
  }
  /** kind: done | undo | add | all (a node finished) | level (a whole roadmap finished) */
  function play(kind) {
    if (!enabled()) return;
    const c = audio(); if (!c) return;
    const t = c.currentTime + 0.005;
    if (kind === 'done') { tone(1318.5, t, 0.5, 0.11); tone(1975.5, t + 0.06, 0.4, 0.05); }
    else if (kind === 'all') [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.07, 0.55, 0.08));
    else if (kind === 'level') [1318.5, 1568, 1975.5, 2637].forEach((f, i) => tone(f, t + i * 0.09, 0.7, 0.085));
    else if (kind === 'undo') tone(784, t, 0.16, 0.05);
    else if (kind === 'add') tone(988, t, 0.22, 0.06);
  }
  window.Sound = { enabled, setEnabled, play, KEY: HABIT_KEY };
})();
