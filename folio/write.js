'use strict';
/* Folio's screen, part 2: the script page. Every line is a block with a kind (scene heading, action, character, ...).
   Tab changes the kind, Enter starts the next line (and picks the kind that usually comes next), typing "INT. " at the
   start of an action line makes it a scene heading. A list of scenes sits beside the page, and the page numbers come from
   the same layout the PDF uses (script.js), so what you see is what prints. */
(function () {
  const F = window.Folio, S = F.S, M = F.M, $ = F.$, esc = F.esc;
  const W = { cur: 0, els: new Map(), undo: [], lay: null, timer: 0, big: null };
  const fmt = () => F.proj().fmt;
  const av = () => fmt() === 'av';
  const blocks = () => F.proj().blocks;
  const idx = (id) => blocks().findIndex((b) => b.id === id);
  const textOf = (b) => (b.t === 'row' ? [b.v, b.a].filter(Boolean).join('\n') : b.x);
  const PH = { scene: 'INT. PLACE - DAY', action: 'What we see and hear', char: 'CHARACTER', paren: 'how it is said', dial: 'What they say', trans: 'CUT TO:', sfx: 'A sound', note: 'A note to yourself (it never prints)', sect: 'Section title' };
  const KINDS = () => S.typesOf(fmt());
  const kindLabel = (t) => (av() && t === 'sect' ? 'Section' : S.SHORT[t]);

  // ------------------------------------------------------------------ building the page
  function field(b, f, ph) {
    const v = esc(b[f] || '');
    return `<textarea data-f="${f}" rows="1" spellcheck="true" placeholder="${esc(ph)}">${v}</textarea>`;
  }
  function blockHtml(b, n) {
    const lead = `<i class="fb"></i><span class="kind">${esc(b.t === 'row' ? 'Row' : kindLabel(b.t))}</span><span class="pgn"></span>`;
    let body;
    if (b.t === 'row') body = `<span class="rn">${n}</span>${field(b, 'v', 'What we see')}${field(b, 'a', 'What we hear')}`;
    else if (b.t === 'scene' || b.t === 'sect' || b.t === 'char' || b.t === 'trans') {
      const list = b.t === 'char' ? ' list="dl-chars"' : b.t === 'scene' ? ' list="dl-scenes"' : '';
      body = `<input type="text" data-f="x"${list} autocomplete="off" spellcheck="${b.t === 'scene' ? 'false' : 'true'}" placeholder="${esc(PH[b.t])}" value="${esc(b.x)}">`;
    } else if (b.t === 'paren' || b.t === 'sfx') body = `<div class="wr">${field(b, 'x', PH[b.t])}</div>`;
    else if (b.t === 'note') body = `<span class="nl">Note (never printed)</span>${field(b, 'x', PH.note)}`;
    else body = field(b, 'x', PH[b.t] || '');
    return `<div class="blk t-${b.t}" data-id="${b.id}">${lead}${body}</div>`;
  }
  function grow(list) {
    const tas = list || [...$('page').querySelectorAll('textarea')];
    for (const t of tas) t.style.height = 'auto';
    const hs = tas.map((t) => t.scrollHeight);
    tas.forEach((t, i) => { t.style.height = hs[i] + 'px'; });
  }
  function render(keep) {
    const p = F.proj(), pg = $('page');
    pg.className = p.fmt === 'av' ? 'av' : '';
    let rows = 0;
    pg.innerHTML = (p.fmt === 'av' ? '<div class="avhead"><span></span><span>Visual: what we see</span><span>Audio: what we hear</span></div>' : '') +
      p.blocks.map((b) => blockHtml(b, b.t === 'row' ? ++rows : 0)).join('') + '<div class="endhint">' + (p.fmt === 'av' ? 'Enter in the Audio column starts a new row. Tab moves between columns.' : 'Tab changes the kind of line. Enter starts the next line.') + '</div>';
    W.els = new Map();
    pg.querySelectorAll('.blk').forEach((el) => W.els.set(+el.dataset.id, el));
    grow();
    renderKinds(); refresh(true);
    if (keep) focusBlock(keep.id, keep.f, keep.pos);
  }
  function renderKinds() {
    const p = F.proj(), cur = W.cur ? p.blocks.find((b) => b.id === W.cur) : null;
    $('kinds').innerHTML = KINDS().map((t, i) => `<button type="button" data-k="${t}" aria-pressed="${!!cur && cur.t === t}" title="Alt+${i + 1}">${esc(kindLabel(t))}</button>`).join('');
  }
  function focusBlock(id, f, pos) {
    const el = W.els.get(id); if (!el) return;
    const inp = f ? el.querySelector('[data-f="' + f + '"]') : el.querySelector('[data-f]');
    if (!inp) return;
    inp.focus({ preventScroll: true });
    const n = inp.value.length, at = pos === 'start' ? 0 : typeof pos === 'number' ? Math.min(pos, n) : n;
    try { inp.setSelectionRange(at, at); } catch (e) { /* not a text field */ }
    const sc = $('scroller'), r = inp.getBoundingClientRect(), s = sc.getBoundingClientRect();
    if (r.top < s.top + 40 || r.bottom > s.bottom - 60) sc.scrollTop += r.top - (s.top + s.height / 3);
  }

  // ------------------------------------------------------------------ numbers, page marks, scene list
  function refresh(now) {
    clearTimeout(W.timer);
    if (now) return refreshNow();
    W.timer = setTimeout(refreshNow, 450);
  }
  function refreshNow() {
    W.timer = 0;
    const p = F.proj(); if (!p || $('v-write').hidden) return;
    const opt = p.fmt === 'av' ? { cw: 40, lines: 50 } : { lines: S.LINES.letter };
    const lay = S.layout(p, opt), st = S.stats(p);
    W.lay = lay;
    let last = 0;
    for (const b of p.blocks) {
      const el = W.els.get(b.id); if (!el) continue;
      const pn = lay.pageOf[b.id], mark = el.querySelector('.pgn');
      mark.textContent = pn && pn > last && pn > 1 ? pn + '.' : '';
      if (pn && pn > last) last = pn;
    }
    const mins = st.runtime, mt = mins < 1 ? 'under a minute' : mins < 10 ? 'about ' + (Math.round(mins * 2) / 2) + ' min' : 'about ' + Math.round(mins) + ' min';
    const here = lay.pageOf[W.cur];
    $('pageInfo').textContent = (here ? 'page ' + here + ' of ' + st.pages : F.plural(st.pages, 'page')) + ' · ' + mt;
    $('dl-chars').innerHTML = S.characterNames(p.blocks).map((n) => `<option value="${esc(n)}">`).join('');
    const heads = [...new Set(p.blocks.filter((b) => b.t === 'scene' && b.x.trim()).map((b) => b.x.toUpperCase()))];
    $('dl-scenes').innerHTML = heads.map((n) => `<option value="${esc(n)}">`).join('');
    renderScenes();
  }
  function renderScenes() {
    const p = F.proj(), sc = S.scenes(p.blocks, p.fmt), ci = W.cur ? idx(W.cur) : -1;
    let curScene = 0;
    for (const s of sc) if (ci >= s.at) curScene = s.id;
    $('scTitle').textContent = p.fmt === 'av' ? 'Sections' : 'Scenes';
    $('scCount').textContent = sc.length ? String(sc.length) : '';
    $('addScene').textContent = p.fmt === 'av' ? '+ Add section' : '+ Add scene';
    $('scList').innerHTML = sc.length ? sc.map((s, i) => {
      const pn = W.lay && W.lay.pageOf[s.id];
      return `<div class="sc${s.id === curScene ? ' cur' : ''}" data-id="${s.id}" tabindex="0"><span class="n">${i + 1}</span><span class="tx">${esc((s.text || '').toUpperCase() || '(untitled)')}${pn ? `<span class="pg">page ${pn}</span>` : ''}</span><span class="acts"><button type="button" data-a="up" title="Move up" aria-label="Move up">▲</button><button type="button" data-a="down" title="Move down" aria-label="Move down">▼</button><button type="button" data-a="del" title="Delete this ${p.fmt === 'av' ? 'section' : 'scene'}" aria-label="Delete">✕</button></span></div>`;
    }).join('') : `<p class="dim" style="padding:8px 6px">No ${p.fmt === 'av' ? 'sections' : 'scenes'} yet. Press Alt+1 on a line to make a ${p.fmt === 'av' ? 'section' : 'scene heading'}.</p>`;
  }

  // ------------------------------------------------------------------ changing the script
  const snapshot = () => { W.undo.push(JSON.stringify(blocks())); if (W.undo.length > 40) W.undo.shift(); $('undo').disabled = false; };
  const changed = () => { F.save(); };
  function retype(b, t) {
    const text = textOf(b);
    return t === 'row' ? { id: b.id, t, v: text, a: '' } : { id: b.id, t, x: text };
  }
  function setType(id, t) {
    const p = F.proj(), i = idx(id);
    if (i < 0 || !KINDS().includes(t) || p.blocks[i].t === t) return;
    snapshot(); p.blocks[i] = retype(p.blocks[i], t); changed();
    render({ id, f: t === 'row' ? 'v' : 'x', pos: 'end' });
  }
  function insertAfter(id, t, text, focusField, skip) {
    const p = F.proj(), i = id ? idx(id) : p.blocks.length - 1;
    if (!skip) snapshot();
    const b = S.blank(M.newId(p), t);
    if (text) { if (t === 'row') b.v = text; else b.x = text; }
    p.blocks.splice(i + 1, 0, b); changed();
    render({ id: b.id, f: focusField || (t === 'row' ? 'v' : 'x'), pos: 'start' });
    return b;
  }
  function removeBlock(id, focusPrev) {
    const p = F.proj(), i = idx(id);
    if (i < 0 || p.blocks.length < 2) return;
    snapshot(); p.blocks.splice(i, 1); changed();
    const to = p.blocks[Math.max(0, i - 1)];
    W.cur = to.id;
    render(focusPrev ? { id: to.id, f: to.t === 'row' ? 'a' : 'x', pos: 'end' } : null);
  }
  function moveBlock(id, dir) {
    const p = F.proj(), i = idx(id), j = i + dir;
    if (i < 0 || j < 0 || j >= p.blocks.length) return;
    snapshot(); [p.blocks[i], p.blocks[j]] = [p.blocks[j], p.blocks[i]]; changed();
    render({ id, f: p.blocks[j].t === 'row' ? 'v' : 'x', pos: 'end' });
  }
  function undo() {
    const s = W.undo.pop(); if (!s) return;
    const p = F.proj();
    try { p.blocks = JSON.parse(s); } catch (e) { return; }
    if (!W.undo.length) $('undo').disabled = true;
    const heads = new Set(S.scenes(p.blocks, p.fmt).map((x) => x.id));
    p.panels.forEach((n) => { if (n.scene && !heads.has(n.scene)) n.scene = 0; });
    changed();
    const keep = p.blocks.find((b) => b.id === W.cur) || p.blocks[p.blocks.length - 1];
    W.cur = keep.id; render({ id: keep.id, f: keep.t === 'row' ? 'a' : 'x', pos: 'end' });
    F.say('Undone');
  }
  /** Enter: starts the next line, splitting the current one if the caret is in the middle of it. */
  function enter(b, inp) {
    const f = inp.dataset.f, v = inp.value, at = inp.selectionStart;
    if (b.t === 'row') {
      if (f === 'v') return focusBlock(b.id, 'a', 'end');
      if (!b.v && !b.a) return;
      return insertAfter(b.id, 'row');
    }
    if (!v.trim() && !av()) { if (b.t !== 'action') return setType(b.id, 'action'); return; }
    if (!v.trim() && av()) { if (b.t === 'note') return setType(b.id, 'row'); return; }
    const before = v.slice(0, at).replace(/\s+$/, ''), after = v.slice(at).replace(/^\s+/, '');
    const nt = S.nextType(fmt(), b.t);
    let snapped = false;
    if (before !== v) { snapshot(); snapped = true; b.x = before; }
    return insertAfter(b.id, nt, after, 'x', snapped);
  }
  function addScene() {
    const p = F.proj();
    if (p.fmt === 'av') { const s = insertAfter(0, 'sect'); insertAfter(s.id, 'row'); return; }
    const s = insertAfter(0, 'scene'); insertAfter(s.id, 'action');
    focusBlock(s.id, 'x', 'start');
  }

  // ------------------------------------------------------------------ typing
  const blockOf = (el) => { const d = el.closest('.blk'); return d ? blocks().find((b) => b.id === +d.dataset.id) : null; };
  $('page').addEventListener('input', (e) => {
    const inp = e.target, b = blockOf(inp); if (!b) return;
    const f = inp.dataset.f; if (!f) return;
    b[f] = S.clamp(inp.value, S.MAXTEXT);
    if (inp.tagName === 'TEXTAREA') { inp.style.height = 'auto'; inp.style.height = inp.scrollHeight + 'px'; }
    const det = f === 'x' ? S.autoDetect(fmt(), b.t, b.x) : null;
    if (det) { const nb = { id: b.id, t: det.t, x: det.x }; snapshot(); blocks()[idx(b.id)] = nb; changed(); render({ id: b.id, f: 'x', pos: 'end' }); return; }
    changed(); refresh();
  });
  $('page').addEventListener('focusin', (e) => {
    const d = e.target.closest('.blk'); if (!d) return;
    const id = +d.dataset.id;
    if (true) { W.cur = id; renderKinds(); const here = W.lay && W.lay.pageOf[id]; if (here) $('pageInfo').textContent = $('pageInfo').textContent.replace(/^(page \d+ of )?(\d+)( pages?)?/, (m, a, n) => 'page ' + here + ' of ' + n); renderScenes(); }
  });
  $('page').addEventListener('keydown', (e) => {
    const inp = e.target; if (!inp.dataset || !inp.dataset.f) return;
    const b = blockOf(inp); if (!b) return;
    const p = F.proj(), i = idx(b.id), f = inp.dataset.f;
    if (e.isComposing) return;
    if (e.altKey && /^[1-7]$/.test(e.key) && !e.ctrlKey && !e.metaKey) { const t = KINDS()[+e.key - 1]; if (t) { e.preventDefault(); setType(b.id, t); } return; }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); moveBlock(b.id, e.key === 'ArrowUp' ? -1 : 1); return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); enter(b, inp); return; }
    if (e.key === 'Enter' && e.shiftKey && inp.tagName === 'INPUT') { e.preventDefault(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      const dir = e.shiftKey ? -1 : 1;
      if (b.t === 'row') {
        if (dir > 0 && f === 'v') return focusBlock(b.id, 'a', 'end');
        if (dir < 0 && f === 'a') return focusBlock(b.id, 'v', 'end');
        const nx = p.blocks[i + dir];
        if (nx) return focusBlock(nx.id, nx.t === 'row' ? (dir > 0 ? 'v' : 'a') : 'x', 'end');
        if (dir > 0 && (b.v || b.a)) insertAfter(b.id, 'row');
        return;
      }
      if (av()) { const nx = p.blocks[i + dir]; if (nx) focusBlock(nx.id, nx.t === 'row' ? (dir > 0 ? 'v' : 'a') : 'x', 'end'); return; }
      setType(b.id, S.cycleType(fmt(), b.t, dir)); return;
    }
    if (e.key === 'Backspace' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const empty = b.t === 'row' ? !b.v && !b.a : !b.x;
      if (empty && inp.selectionStart === 0 && inp.selectionEnd === 0 && p.blocks.length > 1) { e.preventDefault(); removeBlock(b.id, true); }
      return;
    }
    if (e.key === 'ArrowUp' && !e.shiftKey && inp.selectionStart === 0 && inp.selectionEnd === 0) {
      if (b.t === 'row' && f === 'a') { e.preventDefault(); return focusBlock(b.id, 'v', 'start'); }
      const pv = p.blocks[i - 1]; if (pv) { e.preventDefault(); focusBlock(pv.id, pv.t === 'row' ? (f === 'a' ? 'a' : 'v') : 'x', 'end'); }
      return;
    }
    if (e.key === 'ArrowDown' && !e.shiftKey && inp.selectionStart === inp.value.length && inp.selectionEnd === inp.value.length) {
      if (b.t === 'row' && f === 'v') { e.preventDefault(); return focusBlock(b.id, 'a', 'start'); }
      const nx = p.blocks[i + 1]; if (nx) { e.preventDefault(); focusBlock(nx.id, nx.t === 'row' ? (f === 'a' ? 'a' : 'v') : 'x', 'start'); }
    }
  });
  $('page').addEventListener('paste', (e) => {
    if (av()) return;
    const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
    if (!/\n\s*\n/.test(t.replace(/\r/g, ''))) return;                       // a single paragraph pastes as ordinary text
    const r = S.parseFountain(t);
    if (r.blocks.length < 2) return;
    const b = blockOf(e.target); if (!b) return;
    e.preventDefault();
    const p = F.proj(); snapshot();
    const add = r.blocks.map((x) => S.cleanBlock({ id: M.newId(p), t: x.t, x: x.x }, p.fmt)).filter(Boolean);
    const i = idx(b.id);
    if (S.isEmpty(b)) p.blocks.splice(i, 1, ...add); else p.blocks.splice(i + 1, 0, ...add);
    changed(); render({ id: add[add.length - 1].id, f: 'x', pos: 'end' });
    F.say(`Pasted ${F.plural(add.length, 'line')} as script`);
  });

  // ------------------------------------------------------------------ the toolbar and the scene list
  $('kinds').addEventListener('mousedown', (e) => e.preventDefault());       // keep the caret where it is
  $('kinds').addEventListener('click', (e) => {
    const bt = e.target.closest('button'); if (!bt) return;
    const t = bt.dataset.k;
    if (W.cur && idx(W.cur) >= 0) setType(W.cur, t); else insertAfter(0, t);
  });
  $('undo').addEventListener('click', undo);
  $('addScene').addEventListener('click', addScene);
  $('toggleScenes').addEventListener('click', () => $('scenes').classList.toggle('show'));
  $('scList').addEventListener('click', (e) => {
    const row = e.target.closest('.sc'); if (!row) return;
    const id = +row.dataset.id, a = e.target.closest('button');
    const p = F.proj();
    if (a) {
      e.stopPropagation();
      if (a.dataset.a === 'del') {
        const s = S.scenes(p.blocks, p.fmt).find((x) => x.id === id), n = s ? s.end - s.at : 0;
        return F.confirm('Delete this ' + (p.fmt === 'av' ? 'section' : 'scene') + '?', `"${(s.text || 'Untitled').toUpperCase()}" and the ${F.plural(n - 1, 'line')} under it will be deleted. You can undo this with the Undo button.`, 'Delete', () => {
          snapshot(); p.blocks = S.deleteScene(p.blocks, p.fmt, id);
          if (!p.blocks.length) p.blocks.push(S.blank(M.newId(p), p.fmt === 'av' ? 'row' : 'action'));
          p.panels.forEach((x) => { if (x.scene === id) x.scene = 0; });
          changed(); W.cur = 0; render();
        });
      }
      snapshot(); p.blocks = S.moveScene(p.blocks, p.fmt, id, a.dataset.a === 'up' ? -1 : 1); changed(); render({ id, f: 'x', pos: 'end' }); return;
    }
    $('scenes').classList.remove('show');
    focusBlock(id, 'x', 'start');
    const el = W.els.get(id); if (el) el.scrollIntoView({ block: 'center' });
  });
  $('scList').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.classList.contains('sc')) e.target.click(); });
  window.addEventListener('keydown', (e) => {
    if (!$('v-write').hidden && e.altKey && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); }
  });

  // ------------------------------------------------------------------ importing, exporting text, keys
  function keysDialog() {
    const k = KINDS().filter((t) => t !== 'sect' || av()).map((t, i) => `<kbd>Alt+${i + 1}</kbd><span>${esc(kindLabel(t))}</span>`).join('');
    F.open(`<h2>Keyboard shortcuts</h2><div class="keys">
      ${av() ? '<kbd>Tab</kbd><span>Move between the Visual and Audio columns</span><kbd>Enter</kbd><span>In Audio: a new row. In Visual: go to Audio</span>' : '<kbd>Tab</kbd><span>Change the kind of line (Shift+Tab goes back)</span><kbd>Enter</kbd><span>Start the next line, with the kind that usually follows</span>'}
      <kbd>Shift+Enter</kbd><span>A new line inside the same block</span>
      ${k}
      <kbd>Alt+Up / Down</kbd><span>Move the line up or down</span>
      <kbd>Backspace</kbd><span>On an empty line: delete it</span>
      <kbd>Alt+Z</kbd><span>Undo the last change to lines (the Undo button does the same)</span>
      </div>
      ${av() ? '' : '<p class="hint">Type INT. or EXT. at the start of an action line and it becomes a scene heading. Start a line of dialogue with ( and it becomes a parenthetical. Paste a script that has blank lines between paragraphs and Folio sorts it into lines.</p>'}
      <div class="actions"><button type="button" class="primary" id="ok">Got it</button></div>`, (d) => d.querySelector('#ok').addEventListener('click', F.close));
  }
  $('keys').addEventListener('click', keysDialog);
  function saveFountain() {
    const p = F.proj();
    if (p.fmt === 'av') return F.say('Fountain is for screenplays. Use Export PDF for two-column scripts.', true);
    F.download(S.toFountain(p), M.fileName(p, 'script', 'fountain'), 'text/plain').then((w) => { if (w) F.say('Saved the script as plain text'); }).catch(() => F.say("Couldn't save that file.", true));
  }
  $('saveFountain').addEventListener('click', saveFountain);
  $('importScript').addEventListener('click', () => {
    if (av()) return F.say('Importing is for screenplay and audio scripts.', true);
    F.scriptTarget = 'current'; $('scriptFile').click();
  });
  function appendText(text) {
    const p = F.proj(), r = S.parseFountain(text);
    if (!r.blocks.length) return F.say('There is no script in that file.', true);
    M.saveVersion(p, 'Before importing a script'); F.draftsChanged(p);
    snapshot();
    const add = r.blocks.map((x) => S.cleanBlock({ id: M.newId(p), t: x.t, x: x.x }, p.fmt)).filter(Boolean);
    if (p.blocks.length === 1 && S.isEmpty(p.blocks[0])) p.blocks = add; else p.blocks.push(...add);
    F.save(true); render();
    F.say(`Added ${F.plural(add.length, 'line')} at the end. The script as it was is saved under Versions.`);
  }
  F.write = { render: () => { if (F.proj()) { if (W.proj !== F.proj().id) { W.proj = F.proj().id; W.cur = 0; W.undo = []; $('undo').disabled = true; } render(); } }, focusFirst: () => { const b = blocks()[0]; if (b) { W.cur = b.id; focusBlock(b.id, b.t === 'row' ? 'v' : 'x', 'end'); } }, saveFountain, appendText, setType, refresh, get cur() { return W.cur; } };
  F.views.write = { render: F.write.render };
})();
