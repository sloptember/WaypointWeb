'use strict';
/* Folio's script rules, with no screen in them so they can be tested (npm test).

   A script is a list of blocks. Which kinds of block a project may use depends on its format:
     screenplay  scene heading, action, character, parenthetical, dialogue, transition, note     (film, TV, animation, games)
     audio       scene heading, action, character, parenthetical, dialogue, sound, note          (podcasts, audio drama)
     av          section, row (a Visual column and an Audio column), note                         (YouTube, documentary, ads, music videos)
   Block: { id, t, x }  for everything except rows, which are { id, t:'row', v:<visual>, a:<audio> }.
   Notes are for the writer: they are never printed.

   Layout follows the industry standard so the page count means something: Courier 12 pt, 6 lines to the inch,
   10 characters to the inch, action 60 characters wide, dialogue 35 wide, 54 lines on a Letter page, about one
   page to the minute. Everything here counts in characters and lines, the PDF turns those into points. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Script = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const FORMATS = {
    screenplay: { label: 'Screenplay', types: ['scene', 'action', 'char', 'paren', 'dial', 'trans', 'note'] },
    audio: { label: 'Audio drama', types: ['scene', 'action', 'char', 'paren', 'dial', 'sfx', 'note'] },
    av: { label: 'Two-column (Visual | Audio)', types: ['sect', 'row', 'note'] },
  };
  const LABEL = { scene: 'Scene heading', action: 'Action', char: 'Character', paren: 'Parenthetical', dial: 'Dialogue', trans: 'Transition', sfx: 'Sound', sect: 'Section', row: 'Row', note: 'Note' };
  const SHORT = { scene: 'Scene', action: 'Action', char: 'Character', paren: 'Paren', dial: 'Dialogue', trans: 'Transition', sfx: 'Sound', sect: 'Section', row: 'Row', note: 'Note' };
  const UPPER = { scene: 1, char: 1, trans: 1, sect: 1 };
  const MAXTEXT = 6000;
  const isFmt = (f) => Object.prototype.hasOwnProperty.call(FORMATS, f);
  const typesOf = (fmt) => FORMATS[isFmt(fmt) ? fmt : 'screenplay'].types;
  const clamp = (s, n) => (typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n) : '');
  const upper = (s) => s.toUpperCase();

  // ------------------------------------------------------------------ blocks
  function cleanBlock(b, fmt) {
    if (!b || typeof b !== 'object' || !Number.isInteger(b.id) || b.id < 1 || b.id > 1e9) return null;
    const allowed = typesOf(fmt);
    let t = typeof b.t === 'string' && allowed.includes(b.t) ? b.t : null;
    if (!t) t = fmt === 'av' ? 'row' : 'action';
    if (t === 'row') return { id: b.id, t, v: clamp(b.v !== undefined ? b.v : b.x, MAXTEXT), a: clamp(b.a, MAXTEXT) };
    return { id: b.id, t, x: clamp(b.x, MAXTEXT) };
  }
  const blank = (id, t) => (t === 'row' ? { id, t, v: '', a: '' } : { id, t, x: '' });
  const isEmpty = (b) => (b.t === 'row' ? !b.v && !b.a : !b.x);
  /** What Enter at the end of a block starts: scene heading → action, character → dialogue, and so on. */
  function nextType(fmt, t) {
    if (fmt === 'av') return t === 'sect' ? 'row' : 'row';
    const m = { scene: 'action', action: 'action', char: 'dial', paren: 'dial', dial: fmt === 'audio' ? 'char' : 'action', trans: 'scene', sfx: 'action', note: 'action' };
    return m[t] || 'action';
  }
  /** Tab / Shift+Tab: the next (or previous) kind of block for this format. */
  function cycleType(fmt, t, dir) {
    const list = typesOf(fmt).filter((x) => x !== 'note').concat('note'), i = list.indexOf(t);
    return list[((i < 0 ? 0 : i) + (dir < 0 ? list.length - 1 : 1)) % list.length];
  }
  const HEAD = /^\s*(INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|I\s*\/\s*E|INT|EXT|EST)(?:\.|\s)\s*(.*)$/i;
  /** A scene heading's parts: { ie:'INT'|'EXT'|'INT/EXT', place:'KITCHEN', time:'NIGHT' }. */
  function parseHeading(text) {
    const m = HEAD.exec(String(text || ''));
    if (!m) return { ie: '', place: upper(String(text || '').trim()), time: '' };
    const k = m[1].toUpperCase().replace(/\s|\./g, ''), ie = k === 'INT' ? 'INT' : k === 'EXT' || k === 'EST' ? 'EXT' : 'INT/EXT';
    const rest = m[2].trim(), cut = rest.lastIndexOf(' - ');
    return cut > 0 ? { ie, place: upper(rest.slice(0, cut).trim()), time: upper(rest.slice(cut + 3).trim()) } : { ie, place: upper(rest), time: '' };
  }
  /** Typing "INT. " at the start of an action line makes it a scene heading; "(" at the start of dialogue makes a parenthetical.
      Returns { t, x } with the new kind and text, or null when nothing changes. */
  function autoDetect(fmt, t, text) {
    if (fmt === 'av') return null;
    if (t === 'action' && /^\s*(INT\.?\s*\/\s*EXT|EXT\.?\s*\/\s*INT|INT|EXT|EST|I\s*\/\s*E)\.\s*\S/i.test(text)) return { t: 'scene', x: text };
    if (t === 'dial' && /^\(/.test(text)) return { t: 'paren', x: text.replace(/^\(\s*/, '').replace(/\s*\)\s*$/, '') };
    return null;
  }
  const stripParens = (s) => s.replace(/^\(\s*/, '').replace(/\s*\)\s*$/, '');
  /** "MAYA (V.O.)" → "MAYA". Used to count a character's lines and to suggest names. */
  const cleanName = (t) => upper(String(t || '')).replace(/\s*\((?:V\.?O\.?|O\.?S\.?|O\.?C\.?|CONT'?D\.?|CONT’D\.?|CONT\.?)[^)]*\)/g, '').replace(/\s*\^$/, '').replace(/\s+/g, ' ').trim();

  // ------------------------------------------------------------------ scenes
  /** The scenes of a script: where each starts (index of its heading) and ends (index after its last block). */
  function scenes(blocks, fmt) {
    const head = fmt === 'av' ? 'sect' : 'scene', out = [];
    blocks.forEach((b, i) => { if (b.t === head) out.push({ id: b.id, at: i, end: blocks.length, text: b.x }); });
    out.forEach((s, i) => { if (i + 1 < out.length) s.end = out[i + 1].at; });
    return out;
  }
  /** Moves a whole scene (heading and everything under it) up or down one place. Returns a new list. */
  function moveScene(blocks, fmt, id, dir) {
    const sc = scenes(blocks, fmt), i = sc.findIndex((s) => s.id === id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= sc.length) return blocks;
    const a = sc[Math.min(i, j)], b = sc[Math.max(i, j)];
    return blocks.slice(0, a.at).concat(blocks.slice(b.at, b.end), blocks.slice(a.at, a.end), blocks.slice(b.end));
  }
  function deleteScene(blocks, fmt, id) {
    const s = scenes(blocks, fmt).find((x) => x.id === id);
    return s ? blocks.slice(0, s.at).concat(blocks.slice(s.end)) : blocks;
  }
  /** Names used as character cues, in order of first appearance. */
  function characterNames(blocks) {
    const seen = new Set(), out = [];
    for (const b of blocks) if (b.t === 'char') { const n = cleanName(b.x); if (n && !seen.has(n)) { seen.add(n); out.push(n); } }
    return out;
  }
  /** Places used in scene headings, in order of first appearance. */
  function placeNames(blocks) {
    const seen = new Set(), out = [];
    for (const b of blocks) if (b.t === 'scene') { const p = parseHeading(b.x).place; if (p && !seen.has(p)) { seen.add(p); out.push(p); } }
    return out;
  }

  // ------------------------------------------------------------------ the page: wrapping and pagination
  /** Breaks text into lines of at most `width` characters, at spaces, keeping the writer's own line breaks. */
  function wrap(text, width) {
    const out = [];
    for (const para of String(text).split('\n')) {
      if (!para.trim()) { out.push(''); continue; }
      let line = '';
      for (let w of para.split(/ +/)) {
        if (!w) continue;
        while (w.length > width) { if (line) { out.push(line); line = ''; } out.push(w.slice(0, width)); w = w.slice(width); }
        if (!line) line = w; else if (line.length + 1 + w.length <= width) line += ' ' + w; else { out.push(line); line = w; }
      }
      if (line) out.push(line);
    }
    return out.length ? out : [''];
  }
  const WIDTH = { scene: 60, action: 60, char: 38, paren: 24, dial: 35, trans: 60, sfx: 60 };
  const COL = { scene: 0, action: 0, char: 22, paren: 16, dial: 10, trans: 0, sfx: 0 };
  const BEFORE = { scene: 2, action: 1, char: 1, paren: 0, dial: 0, trans: 1, sfx: 1 };
  const LINES = { letter: 54, a4: 58 };

  function printLines(b) {
    const t = b.t;
    if (t === 'note') return null;
    if (t === 'scene') return wrap(upper(b.x), WIDTH.scene).map((x) => ({ k: t, t: x, c: 0, b: true, id: b.id }));
    if (t === 'trans') return wrap(upper(b.x), WIDTH.trans).map((x) => ({ k: t, t: x, c: WIDTH.trans - x.length, id: b.id }));
    if (t === 'char') return wrap(upper(b.x), WIDTH.char).map((x) => ({ k: t, t: x, c: COL.char, id: b.id }));
    if (t === 'paren') return wrap('(' + stripParens(b.x) + ')', WIDTH.paren).map((x) => ({ k: t, t: x, c: COL.paren, id: b.id }));
    if (t === 'sfx') return wrap('SFX: ' + b.x, WIDTH.sfx).map((x) => ({ k: t, t: x, c: 0, id: b.id }));
    return wrap(b.x, WIDTH[t] || 60).map((x) => ({ k: t, t: x, c: COL[t] || 0, id: b.id }));
  }
  /** Lays a screenplay or audio script out on pages of text lines. opt: { lines: 54, sceneNumbers: false }.
      Returns { pages:[ [ {k,t,c,b,id,n} ] ], pageOf:{ blockId: pageNumber } }.
      Rules kept: a scene heading is never alone at the bottom, a character cue is never left without dialogue, nothing is
      split leaving fewer than two lines on either page, and dialogue that has to continue shows (MORE) and NAME (CONT'D). */
  function layoutScreen(blocks, opt) {
    opt = opt || {};
    const per = opt.lines || LINES.letter, units = [];
    let n = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i], ls = printLines(b);
      if (!ls) continue;
      if (b.t === 'char') {                       // a cue and everything said under it travel together
        const lines = ls.slice(); let j = i + 1, head = ls.length, seenDial = false;
        for (; j < blocks.length && (blocks[j].t === 'paren' || blocks[j].t === 'dial' || blocks[j].t === 'note'); j++) {
          const more = printLines(blocks[j]); if (!more) continue;
          if (blocks[j].t === 'dial') seenDial = true; else if (!seenDial) head += more.length;
          lines.push(...more);
        }
        units.push({ kind: 'dial', before: BEFORE.char, lines, head, name: upper(b.x), id: b.id }); i = j - 1;
      } else {
        if (b.t === 'scene') { n++; if (opt.sceneNumbers) ls.forEach((l, k) => { if (k === 0) l.n = n; }); }
        units.push({ kind: b.t, before: BEFORE[b.t], lines: ls, id: b.id });
      }
    }
    const pages = [[]], pageOf = {};
    let used = 0;
    const cur = () => pages[pages.length - 1];
    const newPage = () => { pages.push([]); used = 0; };
    const put = (lines, before, id) => {
      if (used > 0) for (let k = 0; k < before; k++) cur().push({ k: 'blank', t: '', c: 0 });
      used += (used > 0 ? before : 0) + lines.length;
      for (const l of lines) { cur().push(l); if (l.id !== undefined && pageOf[l.id] === undefined) pageOf[l.id] = pages.length; }
    };
    for (let ui = 0; ui < units.length; ui++) {
      const u = units[ui];
      let before = used === 0 ? 0 : u.before, need = before + u.lines.length;
      if (u.kind === 'scene' && used > 0) {         // keep a heading with the first lines under it
        const nx = units[ui + 1], follow = nx ? Math.min(2, nx.lines.length) + nx.before : 0;
        if (used + need + follow > per) { newPage(); before = 0; need = u.lines.length; }
      }
      if (used + need <= per) { put(u.lines, before, u.id); continue; }
      // does not fit: split if the rules allow, otherwise start a new page
      let done = false;
      if (u.kind === 'action' && u.lines.length >= 4) {
        const room = per - used - before;
        let cut = Math.min(room, u.lines.length - 2);
        if (cut >= 2) { put(u.lines.slice(0, cut), before, u.id); newPage(); put(u.lines.slice(cut), 0); done = true; }
      } else if (u.kind === 'dial') {
        const room = per - used - before - 1;            // one line is kept for (MORE)
        const ok = (i) => i - u.head >= 2 && u.lines.length - i >= 2 && u.lines[i].k === 'dial' && u.lines[i - 1].k === 'dial';
        let cut = Math.min(room, u.lines.length - 2);
        while (cut > u.head && !ok(cut)) cut--;
        if (cut > u.head && ok(cut)) {
          put(u.lines.slice(0, cut), before, u.id);
          cur().push({ k: 'more', t: '(MORE)', c: COL.char });
          newPage();
          const nm = cleanName(u.name);
          put([{ k: 'char', t: nm + " (CONT'D)", c: COL.char, id: u.id }].concat(u.lines.slice(cut)), 0);
          done = true;
        }
      }
      if (!done) { if (used > 0) newPage(); put(u.lines, 0, u.id); }
    }
    if (pages.length > 1 && !pages[pages.length - 1].length) pages.pop();
    return { pages, pageOf };
  }

  /** The two-column layout for YouTube, documentary, ad and music video scripts.
      opt: { cw: characters per column, lines: lines per page }. Returns { pages:[ [ {k:'sect'|'row', id, v:[..], a:[..], h} ] ], pageOf }. */
  function layoutAV(blocks, opt) {
    opt = opt || {};
    const cw = opt.cw || 41, per = opt.lines || 50, pages = [[]], pageOf = {};
    let used = 0;
    const push = (item, id) => { pages[pages.length - 1].push(item); used += item.h; if (id !== undefined && pageOf[id] === undefined) pageOf[id] = pages.length; };
    for (const b of blocks) {
      if (b.t === 'note') continue;
      if (b.t === 'sect') {
        const it = { k: 'sect', id: b.id, t: upper(b.x || 'Section'), h: 3 };
        if (used + it.h + 2 > per && used > 0) { pages.push([]); used = 0; }
        push(it, b.id); continue;
      }
      let v = wrap(b.v || '', cw), a = wrap(b.a || '', cw);
      if (b.v === '' || b.v === undefined) v = [''];
      if (b.a === '' || b.a === undefined) a = [''];
      let rest = { v, a };
      for (let guard = 0; guard < 400; guard++) {
        const h = Math.max(rest.v.length, rest.a.length) + 1;
        if (used + h <= per) { push({ k: 'row', id: b.id, v: rest.v, a: rest.a, h }, b.id); break; }
        if (h <= per && used > 0) { pages.push([]); used = 0; continue; }
        const room = Math.max(1, per - used - 1);
        if (used > 0 && room < 3) { pages.push([]); used = 0; continue; }
        push({ k: 'row', id: b.id, v: rest.v.slice(0, room), a: rest.a.slice(0, room), h: Math.max(Math.min(room, rest.v.length), Math.min(room, rest.a.length), 1) + 1 }, b.id);
        rest = { v: rest.v.slice(room), a: rest.a.slice(room) };
        if (!rest.v.length && !rest.a.length) break;
        if (!rest.v.length) rest.v = ['']; if (!rest.a.length) rest.a = [''];
        pages.push([]); used = 0;
      }
    }
    if (pages.length > 1 && !pages[pages.length - 1].length) pages.pop();
    return { pages, pageOf };
  }
  const layout = (project, opt) => (project.fmt === 'av' ? layoutAV(project.blocks, opt) : layoutScreen(project.blocks, opt));

  // ------------------------------------------------------------------ numbers about a script
  const words = (s) => (String(s || '').trim() ? String(s).trim().split(/\s+/).length : 0);
  function stats(project) {
    const blocks = project.blocks, fmt = project.fmt;
    const lay = layout(project, fmt === 'av' ? { cw: 41, lines: 50 } : { lines: LINES.letter });
    const out = { pages: lay.pages.length, scenes: scenes(blocks, fmt).length, words: 0, spoken: 0, action: 0, runtime: 0, chars: [], places: [], ie: { INT: 0, EXT: 0, 'INT/EXT': 0 }, times: {}, longest: null };
    if (fmt === 'av') {
      for (const b of blocks) if (b.t === 'row') { out.words += words(b.v) + words(b.a); out.spoken += words(b.a); out.action += words(b.v); }
      out.runtime = out.spoken / 150;                     // about 150 spoken words a minute
      return out;
    }
    const by = new Map(), places = new Map();
    let who = null, cur = null, curWords = 0;
    const closeScene = () => { if (cur) { if (!out.longest || curWords > out.longest.words) out.longest = { text: cur, words: curWords }; } };
    for (const b of blocks) {
      if (b.t === 'note') continue;
      const w = words(b.x);
      out.words += w;
      if (b.t === 'scene') {
        closeScene(); cur = upper(b.x); curWords = 0;
        const h = parseHeading(b.x); if (h.ie) out.ie[h.ie]++;
        if (h.time) out.times[h.time] = (out.times[h.time] || 0) + 1;
        if (h.place) places.set(h.place, (places.get(h.place) || 0) + 1);
        who = null;
      } else curWords += w;
      if (b.t === 'char') { who = cleanName(b.x); if (who && !by.has(who)) by.set(who, { name: who, lines: 0, words: 0 }); if (who) by.get(who).lines++; }
      else if (b.t === 'dial') { out.spoken += w; if (who && by.has(who)) by.get(who).words += w; }
      else if (b.t === 'action' || b.t === 'sfx') { out.action += w; who = null; }
      else if (b.t === 'trans') who = null;
    }
    closeScene();
    out.chars = [...by.values()].sort((x, y) => y.words - x.words);
    out.places = [...places.entries()].map(([place, count]) => ({ place, count })).sort((x, y) => y.count - x.count);
    out.runtime = fmt === 'audio' ? out.spoken / 150 + out.action / 400 : lay.pages.length;
    return out;
  }

  // ------------------------------------------------------------------ Fountain (the plain-text screenplay format)
  const SCENE_LINE = /^(INT|EXT|EST|INT\.?\/EXT|EXT\.?\/INT|I\/E)[. ]/i;
  const isUpperLine = (s) => /[A-Z]/.test(s) && s === s.toUpperCase();
  /** Reads plain text written in Fountain (or just typed like a script) into blocks without ids. */
  function parseFountain(text) {
    text = String(text || '').replace(/\r\n?/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
    const lines = text.split('\n'), meta = {}, blocks = [];
    let i = 0;
    const KEY = /^(title|author|authors|credit|contact|draft date|date|notes|source)\s*:\s*(.*)$/i;
    if (KEY.test(lines[0] || '')) {                          // the title page at the top
      let last = null;
      for (; i < lines.length && lines[i].trim() !== ''; i++) {
        const m = KEY.exec(lines[i]);
        if (m) { last = m[1].toLowerCase(); meta[last] = m[2].trim(); } else if (last && /^\s+/.test(lines[i])) meta[last] += (meta[last] ? ' ' : '') + lines[i].trim();
      }
    }
    const push = (t, x) => blocks.push({ t, x: clamp(x, MAXTEXT) });
    for (; i < lines.length; i++) {
      const raw = lines[i], ln = raw.trim();
      if (!ln) continue;
      const prevBlank = i === 0 || !lines[i - 1].trim(), next = lines[i + 1] !== undefined ? lines[i + 1].trim() : '';
      if (/^\[\[[\s\S]*\]\]$/.test(ln)) { push('note', ln.slice(2, -2).trim()); continue; }
      if (ln.startsWith('.') && !ln.startsWith('..') && ln.length > 1) { push('scene', ln.slice(1).trim()); continue; }
      if (SCENE_LINE.test(ln) && prevBlank) { push('scene', ln); continue; }
      if (/^>[^<]*$/.test(ln)) { push('trans', ln.replace(/^>\s*/, '')); continue; }
      if (prevBlank && isUpperLine(ln) && /TO:$/.test(ln) && !next) { push('trans', ln); continue; }
      if (ln.startsWith('!')) { push('action', ln.slice(1)); continue; }
      const forced = ln.startsWith('@');
      if (prevBlank && next && (forced || (isUpperLine(ln.replace(/\s*\([^)]*\)\s*$/, '')) && !/^\(/.test(ln) && ln.length <= 38 && !SCENE_LINE.test(ln)))) {
        push('char', forced ? ln.slice(1) : ln);
        for (i++; i < lines.length && lines[i].trim(); i++) {
          const d = lines[i].trim();
          if (/^\(.*\)$/.test(d)) push('paren', stripParens(d));
          else { const lb = blocks[blocks.length - 1]; if (lb.t === 'dial') lb.x = clamp(lb.x + '\n' + d, MAXTEXT); else push('dial', d); }
        }
        continue;
      }
      const para = [ln];
      while (i + 1 < lines.length && lines[i + 1].trim() && !SCENE_LINE.test(lines[i + 1].trim()) && !/^\[\[/.test(lines[i + 1].trim())) { i++; para.push(lines[i].trim()); }
      push('action', para.join('\n'));
    }
    return { blocks, meta };
  }
  /** Writes a screenplay or audio script out as Fountain text. */
  function toFountain(project) {
    const out = [];
    if (project.title) out.push('Title: ' + project.title);
    if (project.author) out.push('Author: ' + project.author);
    if (project.contact) out.push('Contact: ' + project.contact.replace(/\n/g, ' '));
    if (project.draft) out.push('Draft date: ' + project.draft);
    if (out.length) out.push('');
    const L = [];
    for (const b of project.blocks) {
      if (b.t === 'scene') { const x = upper(b.x); L.push('', SCENE_LINE.test(x) ? x : '.' + x, ''); }
      else if (b.t === 'action') L.push(b.x, '');
      else if (b.t === 'char') L.push(upper(b.x));
      else if (b.t === 'paren') L.push('(' + stripParens(b.x) + ')');
      else if (b.t === 'dial') L.push(b.x, '');
      else if (b.t === 'trans') { const x = upper(b.x); L.push('', /TO:$/.test(x) ? x : '> ' + x, ''); }
      else if (b.t === 'sfx') L.push('SFX: ' + b.x, '');
      else if (b.t === 'note') L.push('[[' + b.x + ']]', '');
    }
    return (out.join('\n') + L.join('\n')).replace(/\n{3,}/g, '\n\n').replace(/^\n+/, '').replace(/\s+$/, '') + '\n';
  }

  return { FORMATS, LABEL, SHORT, UPPER, MAXTEXT, LINES, WIDTH, COL, isFmt, typesOf, clamp, cleanBlock, blank, isEmpty, nextType, cycleType, parseHeading, autoDetect,
    stripParens, cleanName, scenes, moveScene, deleteScene, characterNames, placeNames, wrap, printLines, layoutScreen, layoutAV, layout, words, stats, parseFountain, toFountain };
});
