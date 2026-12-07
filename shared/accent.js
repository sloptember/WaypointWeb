'use strict';
/* One accent colour for the whole site. It is a shared setting (Store.site 'accent'): the Habits colour picker
   writes it there, and the shell and Roadmaps read it, so picking a colour in Habits recolours every screen.
   Roadmaps also tints each roadmap with its own colour, using the same shades (vars()).
   The shade maths is the same as habits/js/theme.js. Needs shared/store.js. */
(function () {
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
  /** On a light page the accent must stay dark enough to read, and its "low" shade stays a visible tint. */
  const isLight = () => typeof document !== 'undefined' && document.documentElement.dataset.scheme === 'light';
  function compute(hex, light) {
    if (light === undefined) light = isLight();
    const [h, s, l0] = hexToHsl(HEXRE.test(hex) ? hex : DEFAULT);
    const l = light ? Math.min(0.55, Math.max(0.25, l0)) : Math.min(0.9, Math.max(0.45, l0));
    const main = hslToHex(h, s, l), n = parseInt(main.slice(1), 16);
    return {
      main, md: main,
      hi: hslToHex(h, s * 0.7, l * 0.66),
      mn: hslToHex(h, Math.min(1, s * 1.1), l * 0.5),
      lo: hslToHex(h, s, l + (1 - l) * (light ? 0.45 : 0.62)),
      rgb: (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255)
    };
  }
  function read() {
    const a = window.Store.site.get('accent');
    return typeof a === 'string' && HEXRE.test(a) ? a.toLowerCase() : DEFAULT;
  }
  /** The CSS variables for a colour, to set on the page or on one element (style.css re-derives the rest). */
  function vars(hex) {
    const A = compute(hex);
    return { '--acc': A.main, '--acc-rgb': A.rgb, '--mn': A.mn, '--hi': A.hi, '--md': A.md, '--lo': A.lo };
  }
  /** Colour the whole page: with `hex`, or the site accent when it is left out. */
  function apply(hex) {
    const v = vars(hex || read()), st = document.documentElement.style;
    for (const k in v) st.setProperty(k, v[k]);
    return v;
  }
  /** Apply now, and call onChange (or apply again) whenever another page changes the site accent. */
  function watch(onChange) {
    apply();
    window.Store.site.onChange('accent', () => { if (onChange) onChange(); else apply(); });
  }
  window.Accent = { compute, vars, read, apply, watch, DEFAULT };
})();
