'use strict';
/* The look of the whole site: a preset (shared/themes.js) plus the person's own changes on top of it.
   Stored in Store.site, so the shell, Habits and Roadmaps all follow one choice:
     'theme'   the preset id (default 'dark')
     'tcustom' JSON of colours the person changed from that preset, e.g. {"bg":"#101010"}
     'accent'  the accent colour (shared with the Habits colour picker, see shared/accent.js)
   If anything differs from the preset (a colour, or the accent) the theme counts as Custom.
   Pages call Theme.apply() before the first paint and Theme.watch() to follow changes made elsewhere.
   Needs shared/store.js, shared/accent.js and shared/themes.js. */
(function () {
  const HEX = /^#[0-9a-f]{6}$/i;
  const KEYS = ['bg', 'panel', 'card', 'line', 'text', 'mut'];
  const LABELS = { bg: 'Background', panel: 'Panels', card: 'Cards', line: 'Borders', text: 'Text', mut: 'Muted text' };
  const DEFAULT_ID = 'dark';
  const list = window.THEMES.list, byId = {};
  list.forEach(p => { byId[p.id] = p; });
  const site = window.Store.site;

  // ---- colour maths -------------------------------------------------------------------------------------------
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  /** `t` of the way from colour a to colour b. */
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
  const lum = h => { const c = rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  /** WCAG contrast ratio, 1 (none) to 21 (black on white). */
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  // ---- reading the choice ---------------------------------------------------------------------------------------
  const get = id => byId[id] || byId[DEFAULT_ID];
  function readOverrides() {
    let o = null;
    try { o = JSON.parse(site.get('tcustom') || 'null'); } catch (e) { o = null; }
    const out = {};
    if (o && typeof o === 'object') for (const k of KEYS) if (typeof o[k] === 'string' && HEX.test(o[k])) out[k] = o[k].toLowerCase();
    return out;
  }
  function readAccent(p) {
    const a = site.get('accent');
    return typeof a === 'string' && HEX.test(a) ? a.toLowerCase() : p.acc;
  }
  /** The colours in use now: the preset, then the person's changes. */
  function current() {
    const p = get(site.get('theme')), o = readOverrides();
    const t = {}; for (const k of KEYS) t[k] = o[k] || p.t[k];
    return { preset: p, tokens: t, accent: readAccent(p), overrides: o };
  }
  /** True when anything differs from the chosen preset. */
  function isCustom() {
    const c = current();
    return Object.keys(c.overrides).some(k => c.overrides[k] !== c.preset.t[k]) || c.accent !== c.preset.acc.toLowerCase();
  }

  // ---- turning tokens into CSS variables --------------------------------------------------------------------------
  /** Every CSS variable for a set of six tokens (the two apps use different names for some of them). */
  function derive(t, accent) {
    const light = lum(t.bg) > 0.4;
    const fg = t.text;
    const v = {
      '--bg': t.bg, '--panel': t.panel, '--card': t.card, '--line': t.line, '--text': t.text, '--mut': t.mut,
      '--card-hover': mix(t.card, fg, 0.04),
      '--line-hi': mix(t.line, fg, 0.09),
      '--faint': mix(t.bg, fg, 0.24),        // quiet marks: ticks, grips, strike-throughs
      '--faint2': mix(t.bg, fg, 0.46),       // dim hints
      '--sub': mix(t.mut, fg, 0.3),          // small caps labels, a step brighter than muted text
      '--raise': mix(t.panel, fg, 0.06),     // slightly lifted surfaces (empty heatmap days, hover rows)
      '--raise2': mix(t.panel, fg, 0.11),
      '--sunk': mix(t.bg, fg, 0.03),         // slightly sunken surfaces (future heatmap days)
      '--grid': mix(t.bg, fg, 0.07),
      '--chart-line': t.line,                // chart gridlines
      '--chart-cross': mix(t.line, fg, 0.18), // chart crosshair
      '--scroll': mix(t.line, fg, 0.14),
      '--scroll-hi': mix(t.line, fg, 0.28),
      '--shadow': light ? '0 6px 20px rgb(30 35 60 / 12%)' : '0 6px 20px rgb(0 0 0 / 45%)',
      '--shadow-pop': light ? '0 12px 32px rgb(30 35 60 / 18%)' : '0 12px 32px rgb(0 0 0 / 50%)',
      '--red': light ? '#c2362b' : '#ff8f84',
      // roadmaps' names for the same things
      '--border': mix(t.line, fg, 0.09), '--dim': t.mut, '--track': t.line, '--field': t.bg,
      '--ink': light ? '#ffffff' : '#0b0c0f'
    };
    if (accent) v['--on-acc'] = contrast(accent, '#0b0c0f') >= contrast(accent, '#ffffff') ? '#0b0c0f' : '#ffffff';
    return v;
  }

  /** Paint the page with the chosen look. Pass `{ accent: false }` to leave the accent colour to the caller. */
  function apply(opts) {
    const c = current(), root = document.documentElement, st = root.style;
    const v = derive(c.tokens, c.accent);
    for (const k in v) st.setProperty(k, v[k]);
    const light = lum(c.tokens.bg) > 0.4;
    st.colorScheme = light ? 'light' : 'dark';
    root.dataset.scheme = light ? 'light' : 'dark';
    root.dataset.theme = c.preset.id;
    if (c.preset.opt.font) root.dataset.font = c.preset.opt.font; else delete root.dataset.font;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', c.tokens.bg);
    if (!(opts && opts.accent === false) && window.Accent) window.Accent.apply();
    return c;
  }

  /** Call onChange (or, without one, apply) whenever another page changes the theme or its colours.
      Without onChange it also applies once now; a page that gives its own onChange has already applied in its head. */
  function watch(onChange) {
    if (!onChange) apply();
    const again = () => { if (onChange) onChange(); else apply(); };
    site.onChange('theme', again);
    site.onChange('tcustom', again);
    site.onChange('accent', again);
  }

  // ---- changing the choice ------------------------------------------------------------------------------------------
  /** Pick a preset: this clears the person's changes and takes the preset's own accent. */
  function choose(id) {
    const p = get(id);
    site.set('theme', p.id);
    site.set('tcustom', '{}');
    site.set('accent', p.acc.toLowerCase());
    apply();
  }
  /** Change one colour (a token key, or 'accent'). Back to the preset's own value counts as no change. */
  function setColour(key, value) {
    if (!HEX.test(value)) return;
    value = value.toLowerCase();
    if (key === 'accent') { site.set('accent', value); apply(); return; }
    if (KEYS.indexOf(key) < 0) return;
    const c = current(), o = Object.assign({}, c.overrides);
    if (value === c.preset.t[key]) delete o[key]; else o[key] = value;
    site.set('tcustom', JSON.stringify(o));
    apply();
  }
  /** Drop every change and go back to the preset's own colours. */
  function reset() { choose(current().preset.id); }

  window.Theme = { KEYS, LABELS, list, groups: window.THEMES.groups, get, current, isCustom, apply, watch, choose, setColour, reset, derive, mix, lum, contrast, DEFAULT_ID };
})();
