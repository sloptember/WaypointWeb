'use strict';
/* One accent colour for the whole site. The Habits app owns the setting (its colour picker writes it to
   its own saved data); the shell and the Roadmaps app read it from there, so picking a colour in Habits
   recolours every screen. The shade maths is the same as habits/js/theme.js. */
(function () {
  const HABIT_KEY = 'habit-tracker-v1';
  const DEFAULT = '#9db7ff';
  const HEXRE = /^#[0-9a-f]{6}$/i;
  function hexToHsl(hex) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let h = 0, s = 0;
    if (mx !== mn) {
      const d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h *= 60;
    }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
    const to = v => Math.round((v + m) * 255).toString(16).padStart(2, '0');
    return '#' + to(r) + to(g) + to(b);
  }
  function compute(hex) {
    const [h, s, l0] = hexToHsl(HEXRE.test(hex) ? hex : DEFAULT);
    const l = Math.min(0.9, Math.max(0.45, l0));
    const main = hslToHex(h, s, l), n = parseInt(main.slice(1), 16);
    return {
      main, md: main,
      hi: hslToHex(h, s * 0.7, l * 0.66),
      mn: hslToHex(h, Math.min(1, s * 1.1), l * 0.5),
      lo: hslToHex(h, s, l + (1 - l) * 0.62),
      rgb: (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255)
    };
  }
  function read() {
    try {
      const o = JSON.parse(localStorage.getItem(HABIT_KEY) || 'null');
      const a = o && o.settings && o.settings.accent;
      return typeof a === 'string' && HEXRE.test(a) ? a.toLowerCase() : DEFAULT;
    } catch (e) { return DEFAULT; }
  }
  function apply(hex) {
    const A = compute(hex || read()), st = document.documentElement.style;
    st.setProperty('--acc', A.main); st.setProperty('--acc-rgb', A.rgb);
    st.setProperty('--mn', A.mn); st.setProperty('--hi', A.hi); st.setProperty('--md', A.md); st.setProperty('--lo', A.lo);
    return A;
  }
  /** Apply now, and again whenever another page on this site changes the habit data. */
  function watch(onChange) {
    apply();
    window.addEventListener('storage', e => { if (e.key === HABIT_KEY) { apply(); if (onChange) onChange(); } });
  }
  window.Accent = { compute, read, apply, watch, DEFAULT };
})();
