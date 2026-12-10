'use strict';
/* Folio's screen, part 3: the beat board, the storyboard (with the sketch pad), characters and locations, script
   numbers, and saved versions. The rules behind them are in model.js and script.js. */
(function () {
  const F = window.Folio, S = F.S, M = F.M, $ = F.$, esc = F.esc;
  const aspectCss = (a) => String(a).replace(':', ' / ');
  const aspectNum = (a) => { const [w, h] = String(a).split(':').map(Number); return w > 0 && h > 0 ? w / h : 16 / 9; };
  const val = (v) => esc(v === undefined || v === null ? '' : v);
  const when = (t) => (t ? new Date(t).toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' }) : '');
  const growAll = (root) => {
    const tas = [...root.querySelectorAll('textarea')];
    for (const t of tas) t.style.height = 'auto';
    const hs = tas.map((t) => t.scrollHeight);
    tas.forEach((t, i) => { t.style.height = Math.max(hs[i], 0) + 'px'; });
  };
  const inView = (id) => $('v-' + id);
  const one = (list, id) => list.find((x) => x.id === id);

  // ================================================================== beat board
  const beatsEl = inView('beats');
  function renderBeats() {
    const p = F.proj(), x = beatsEl.querySelector('.lanes'), sx = x ? x.scrollLeft : 0, sy = beatsEl.scrollTop;
    const card = (b) => `<div class="beat${b.done ? ' done' : ''}" data-id="${b.id}"${b.c ? ` data-c="${b.c}"` : ''}>
        <div class="row"><span class="grab" title="Drag to move" aria-label="Drag handle" style="cursor:grab;color:var(--mut)">⠿</span><input class="bt" data-f="t" type="text" maxlength="120" placeholder="Beat title" value="${val(b.t)}"></div>
        <textarea data-f="x" rows="2" maxlength="2000" placeholder="What happens">${val(b.x)}</textarea>
        <div class="row"><button type="button" data-a="up" title="Up" aria-label="Move up">▲</button><button type="button" data-a="down" title="Down" aria-label="Move down">▼</button><button type="button" data-a="left" title="To the column on the left" aria-label="Move left">◀</button><button type="button" data-a="right" title="To the column on the right" aria-label="Move right">▶</button>
          <button type="button" class="dot${b.c ? ' on' : ' none'}" data-a="color" title="Colour (click to change)" aria-label="Colour"${b.c ? ` data-c="${b.c}"` : ''}></button>
          <label class="chk"><input type="checkbox" data-a="done"${b.done ? ' checked' : ''} style="width:auto"> done</label><button type="button" data-a="del" title="Delete this beat" aria-label="Delete beat">✕</button></div></div>`;
    beatsEl.innerHTML = `<div class="vtools"><h2>Beat board</h2><button type="button" id="addLane">+ Add column</button><span class="dim">Plan the story in cards. Drag a card by its handle, or use the arrows. Columns are acts, sequences or anything you like.</span></div>
      <div class="lanes">${p.lanes.map((ln, i) => `<section class="lane" data-lane="${i}"><header><input data-a="lname" type="text" maxlength="60" value="${val(ln)}" aria-label="Column name"><span class="count">${p.beats.filter((b) => b.lane === i).length}</span><button type="button" data-a="lrm" title="Remove this column (its beats move to the one before)" aria-label="Remove column">✕</button></header>
        ${p.beats.filter((b) => b.lane === i).map(card).join('')}<button type="button" class="addb" data-a="add">+ Add beat</button></section>`).join('')}</div>`;
    growAll(beatsEl);
    const nx = beatsEl.querySelector('.lanes'); if (nx) nx.scrollLeft = sx; beatsEl.scrollTop = sy;
  }
  let dragId = 0;
  beatsEl.addEventListener('input', (e) => {
    const p = F.proj(), el = e.target, card = el.closest('.beat');
    if (card && el.dataset.f) { const b = one(p.beats, +card.dataset.id); if (b) { b[el.dataset.f] = el.dataset.f === 't' ? el.value.replace(/\n/g, ' ').slice(0, 120) : el.value.slice(0, 2000); if (el.tagName === 'TEXTAREA') { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } F.save(); } }
    else if (el.dataset.a === 'lname') { const i = +el.closest('.lane').dataset.lane; p.lanes[i] = el.value.slice(0, 60); F.save(); }
  });
  beatsEl.addEventListener('change', (e) => {
    const el = e.target, card = el.closest('.beat');
    if (card && el.dataset.a === 'done') { const b = one(F.proj().beats, +card.dataset.id); b.done = el.checked; F.save(); card.classList.toggle('done', b.done); }
  });
  beatsEl.addEventListener('click', (e) => {
    const bt = e.target.closest('button'); if (!bt) return;
    const p = F.proj(), a = bt.dataset.a, card = bt.closest('.beat'), lane = bt.closest('.lane');
    if (bt.id === 'addLane') { if (!M.addLane(p, 'New column')) return F.say('That is the most columns there can be.', true); F.save(); return renderBeats(); }
    if (a === 'lrm') {
      const i = +lane.dataset.lane, n = p.beats.filter((b) => b.lane === i).length;
      const go = () => { M.removeLane(p, i); F.save(); renderBeats(); };
      if (p.lanes.length < 2) return F.say('There has to be at least one column.', true);
      return n ? F.confirm('Remove this column?', `Its ${F.plural(n, 'beat')} will move to the column before it.`, 'Remove column', go) : go();
    }
    if (a === 'add') { const b = M.addBeat(p, +lane.dataset.lane, ''); if (!b) return F.say('That is the most beats a project can hold.', true); F.save(); renderBeats(); const el = beatsEl.querySelector(`.beat[data-id="${b.id}"] .bt`); if (el) el.focus(); return; }
    if (!card) return;
    const b = one(p.beats, +card.dataset.id), same = p.beats.filter((x) => x.lane === b.lane), at = same.indexOf(b);
    if (a === 'del') { p.beats.splice(p.beats.indexOf(b), 1); F.save(); return renderBeats(); }
    if (a === 'color') { b.c = M.COLORS[(M.COLORS.indexOf(b.c) + 1) % M.COLORS.length]; F.save(); return renderBeats(); }
    if (a === 'up') M.moveBeat(p, b.id, b.lane, at - 1);
    else if (a === 'down') M.moveBeat(p, b.id, b.lane, at + 1);
    else if (a === 'left') M.moveBeat(p, b.id, b.lane - 1, at);
    else if (a === 'right') M.moveBeat(p, b.id, b.lane + 1, at);
    else return;
    F.save(); renderBeats();
  });
  beatsEl.addEventListener('mousedown', (e) => { const g = e.target.closest('.grab'); if (g) g.closest('.beat').draggable = true; });
  beatsEl.addEventListener('dragstart', (e) => {
    const c = e.target.closest && e.target.closest('.beat'); if (!c || !c.draggable) return;
    dragId = +c.dataset.id; c.classList.add('drag'); try { e.dataTransfer.setData('text/plain', String(dragId)); e.dataTransfer.effectAllowed = 'move'; } catch (x) { /* fine */ }
  });
  beatsEl.addEventListener('dragend', () => { dragId = 0; beatsEl.querySelectorAll('.beat').forEach((c) => { c.draggable = false; c.classList.remove('drag', 'before'); }); beatsEl.querySelectorAll('.lane.over').forEach((l) => l.classList.remove('over')); });
  beatsEl.addEventListener('dragover', (e) => {
    if (!dragId) return;
    const lane = e.target.closest('.lane'); if (!lane) return;
    e.preventDefault();
    beatsEl.querySelectorAll('.lane.over').forEach((l) => { if (l !== lane) l.classList.remove('over'); }); lane.classList.add('over');
    beatsEl.querySelectorAll('.beat.before').forEach((c) => c.classList.remove('before'));
    const t = dropTarget(lane, e.clientY); if (t.before) t.before.classList.add('before');
  });
  function dropTarget(lane, y) {
    const cards = [...lane.querySelectorAll('.beat')].filter((c) => +c.dataset.id !== dragId);
    for (let i = 0; i < cards.length; i++) { const r = cards[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return { index: i, before: cards[i] }; }
    return { index: cards.length, before: null };
  }
  beatsEl.addEventListener('drop', (e) => {
    if (!dragId) return;
    const lane = e.target.closest('.lane'); if (!lane) return;
    e.preventDefault();
    const t = dropTarget(lane, e.clientY);
    M.moveBeat(F.proj(), dragId, +lane.dataset.lane, t.index); dragId = 0; F.save(); renderBeats();
  });

  // ================================================================== storyboard
  const boardEl = inView('board');
  const sceneOptions = (p, sel) => {
    const sc = S.scenes(p.blocks, p.fmt);
    return `<option value="0">No scene</option>` + sc.map((s, i) => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${i + 1}. ${esc((s.text || 'Untitled').toUpperCase().slice(0, 40))}</option>`).join('');
  };
  const optList = (list, sel, ph) => `<option value="">${ph}</option>` + list.map((o) => `<option${o === sel ? ' selected' : ''}>${o}</option>`).join('');
  function frameHtml(p, n) {
    const url = F.art.get(p.id, n.id), src = url || n.link;
    const inner = src ? `<img alt="Panel picture" referrerpolicy="no-referrer" src="${esc(src)}">` : '<span class="none">No picture yet. Draw one, add a picture or paste a link.</span>';
    return `<div class="frame" style="aspect-ratio:${aspectCss(p.aspect)}">${inner}<div class="over"><button type="button" data-a="draw">Draw</button><button type="button" data-a="pic">Picture…</button><button type="button" data-a="link">Link</button>${src ? '<button type="button" data-a="clear">Clear</button>' : ''}</div></div>`;
  }
  function renderBoard() {
    const p = F.proj(), sy = boardEl.scrollTop;
    const secs = p.panels.reduce((a, n) => a + (+n.dur || 0), 0);
    boardEl.innerHTML = `<div class="vtools"><h2>Storyboard</h2><button type="button" id="addPanel" class="pbtn">+ Panel</button><button type="button" id="fromScenes" title="Add a panel for every scene that has none, with its first line of action">Make panels from ${p.fmt === 'av' ? 'sections' : 'scenes'}</button>
      <span class="dim">${F.plural(p.panels.length, 'panel')}${secs ? ' · ' + (Math.round(secs * 10) / 10) + ' seconds' : ''} · picture shape ${esc(p.aspect)} (change it under Details)</span></div>
      ${p.panels.length ? `<div class="grid">${p.panels.map((n, i) => `<div class="card" data-id="${n.id}"><div class="top"><span class="num">${i + 1}</span><select class="f" data-f="scene" aria-label="Scene">${sceneOptions(p, n.scene)}</select><input data-f="dur" type="number" min="0" max="3600" step="0.5" placeholder="sec" value="${val(n.dur)}" aria-label="Seconds"></div>
        ${frameHtml(p, n)}
        <div class="meta"><select data-f="shot" aria-label="Shot size">${optList(M.SHOTS, n.shot, 'Shot')}</select><select data-f="angle" aria-label="Camera angle">${optList(M.ANGLES, n.angle, 'Angle')}</select><select data-f="move" aria-label="Camera movement">${optList(M.MOVES, n.move, 'Move')}</select></div>
        <textarea data-f="desc" rows="2" maxlength="800" placeholder="What happens in this shot">${val(n.desc)}</textarea>
        <textarea data-f="sound" rows="1" maxlength="500" placeholder="Dialogue, sound or music">${val(n.sound)}</textarea>
        <textarea data-f="notes" rows="1" maxlength="500" placeholder="Notes">${val(n.notes)}</textarea>
        <div class="acts"><button type="button" data-a="left" aria-label="Move earlier" title="Move earlier">◀</button><button type="button" data-a="right" aria-label="Move later" title="Move later">▶</button><button type="button" data-a="dup">Duplicate</button><button type="button" class="rm" data-a="del">Delete</button></div></div>`).join('')}</div>`
      : `<div class="empty"><p>No panels yet.</p><p>Add one at a time, or make one for each ${p.fmt === 'av' ? 'section' : 'scene'} of the script and fill them in.</p></div>`}`;
    growAll(boardEl); boardEl.scrollTop = sy;
    boardEl.querySelectorAll('.frame img').forEach((im) => im.addEventListener('error', () => { const fr = im.parentNode; im.remove(); fr.insertAdjacentHTML('afterbegin', '<span class="none">The picture link did not load. Try Picture… to add the file itself.</span>'); }, { once: true }));
  }
  boardEl.addEventListener('click', (e) => {
    const p = F.proj();
    if (e.target.id === 'addPanel') { const n = M.addPanel(p, 0, p.panels.length ? p.panels[p.panels.length - 1].id : 0); if (!n) return F.say('That is the most panels a project can hold.', true); F.save(); renderBoard(); const c = boardEl.querySelector(`.card[data-id="${n.id}"]`); if (c) c.scrollIntoView({ block: 'center' }); return; }
    if (e.target.id === 'fromScenes') { const made = M.panelsFromScenes(p); F.save(); renderBoard(); return F.say(made.length ? `Made ${F.plural(made.length, 'panel')}` : 'Every scene already has a panel.'); }
    const bt = e.target.closest('button[data-a]'), card = e.target.closest('.card'); if (!bt || !card) return;
    const n = one(p.panels, +card.dataset.id), a = bt.dataset.a;
    if (a === 'left' || a === 'right') { M.movePanel(p, n.id, a === 'left' ? -1 : 1); F.save(); return renderBoard(); }
    if (a === 'draw') return sketchDialog(n);
    if (a === 'pic') { F.picTarget = n.id; return $('picFile').click(); }
    if (a === 'link') return linkDialog(n);
    if (a === 'clear') return F.confirm('Clear this picture?', 'The drawing or picture on this panel will be removed. The text stays.', 'Clear picture', () => { F.art.del(p.id, n.id); n.link = ''; F.save(); renderBoard(); });
    if (a === 'dup') { const c = M.addPanel(p, n.scene, n.id); if (!c) return F.say('That is the most panels a project can hold.', true); Object.assign(c, { shot: n.shot, angle: n.angle, move: n.move, dur: n.dur, desc: n.desc, sound: n.sound, notes: n.notes, link: n.link }); const u = F.art.get(p.id, n.id); if (u) F.art.set(p.id, c.id, u); F.save(); return renderBoard(); }
    if (a === 'del') return F.confirm('Delete this panel?', 'The panel and its picture will be deleted.', 'Delete panel', () => { M.removePanel(p, n.id); F.art.del(p.id, n.id); F.save(); renderBoard(); });
  });
  boardEl.addEventListener('input', (e) => {
    const el = e.target, card = el.closest('.card'), f = el.dataset.f; if (!card || !f) return;
    const n = one(F.proj().panels, +card.dataset.id); if (!n) return;
    if (f === 'dur') { const v = parseFloat(el.value); n.dur = Number.isFinite(v) && v >= 0 && v <= 3600 ? Math.round(v * 10) / 10 : ''; }
    else if (f === 'scene') n.scene = +el.value;
    else if (el.tagName === 'SELECT') n[f] = el.value;
    else { n[f] = el.value.slice(0, f === 'desc' ? 800 : 500); if (el.tagName === 'TEXTAREA') { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; } }
    F.save();
  });
  function linkDialog(n) {
    F.open(`<h2>Picture link</h2><label for="lk">Web address of a picture (https://…)</label><input id="lk" type="text" maxlength="500" value="${val(n.link)}" placeholder="https://example.com/frame.jpg">
      <p class="hint">Only the link is kept. It shows while that site allows it and you are online. A PDF can include the picture only if the site allows it too, so for pictures you must have in the PDF, use "Picture…" to add the file itself.</p>
      <div class="err" role="alert"></div><div class="actions"><button type="button" id="cancel">Cancel</button><button type="button" class="primary" id="ok">Save link</button></div>`, (d) => {
      d.querySelector('#cancel').addEventListener('click', F.close);
      const ok = () => { const v = d.querySelector('#lk').value.trim(); if (v && !/^https?:\/\/\S+$/i.test(v)) return F.fail('The link has to start with http:// or https://'); n.link = v; F.save(true); F.close(); renderBoard(); };
      d.querySelector('#ok').addEventListener('click', ok);
      d.querySelector('#lk').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    });
  }
  /** A picture file as a JPEG data URL that is not too big to keep. */
  async function fileToJpeg(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = await F.loadImage(url, false);
      for (const [max, q] of [[1280, 0.82], [1024, 0.7], [800, 0.6]]) {
        const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        const u = c.toDataURL('image/jpeg', q);
        if (u.length < 700 * 1024) return u;
      }
      throw new Error('too big');
    } finally { URL.revokeObjectURL(url); }
  }
  $('picFile').addEventListener('change', async () => {
    const f = $('picFile').files[0]; $('picFile').value = '';
    const p = F.proj(), n = p && one(p.panels, F.picTarget);
    if (!f || !n) return;
    if (!/^image\//.test(f.type)) return F.say('That is not a picture file.', true);
    if (f.size > 30 * 1024 * 1024) return F.say('That picture is too big.', true);
    try { const u = await fileToJpeg(f); if (F.art.set(p.id, n.id, u)) { n.link = ''; F.save(true); renderBoard(); } }
    catch (e) { F.say("Couldn't read that picture.", true); }
  });

  // ---- the sketch pad
  function sketchDialog(n) {
    const p = F.proj(), r = aspectNum(p.aspect), CW = r >= 1 ? 960 : Math.round(960 * r), CH = r >= 1 ? Math.round(960 / r) : 960;
    const COLORS = ['#111111', '#e5534b', '#f0883e', '#e3b341', '#57ab5a', '#539bf5', '#986ee2', '#8a8f9c'];
    F.open(`<h2>Sketch panel ${p.panels.indexOf(n) + 1}</h2><div class="pad"><div class="tb">
        <div class="seg" id="ptools" role="group" aria-label="Tool"><button type="button" data-t="pen" aria-pressed="true">Pen</button><button type="button" data-t="eraser" aria-pressed="false">Eraser</button></div>
        ${COLORS.map((c, i) => `<button type="button" class="sw${i === 0 ? ' on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('')}
        <label style="margin:0;display:inline-flex;gap:6px;align-items:center">Size <input id="sz" type="range" min="1" max="40" value="4"></label>
        <button type="button" id="un">Undo</button><button type="button" id="cl">Clear</button></div>
      <canvas id="cv" width="${CW}" height="${CH}" style="max-height:62vh;max-width:100%;width:auto"></canvas>
      <p class="hint">Draw with a mouse, finger or pen. The picture is kept on this device and used in the PDF.</p></div>
      <div class="err" role="alert"></div><div class="actions"><button type="button" id="cancel">Cancel</button><button type="button" class="primary" id="ok">Save sketch</button></div>`, (d) => {
      const cv = d.querySelector('#cv'), g = cv.getContext('2d', { willReadFrequently: true });
      g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH);
      const old = F.art.get(p.id, n.id);
      if (old) F.loadImage(old, false).then((im) => { const k = Math.min(CW / im.naturalWidth, CH / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; g.drawImage(im, (CW - w) / 2, (CH - h) / 2, w, h); }).catch(() => {});
      let tool = 'pen', color = COLORS[0], size = 4, hist = [], down = false, last = null, mid = null;
      const snap = () => { hist.push(g.getImageData(0, 0, CW, CH)); if (hist.length > 15) hist.shift(); };
      const pt = (e) => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) * (CW / b.width), y: (e.clientY - b.top) * (CH / b.height) }; };
      const style = (e) => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = tool === 'eraser' ? '#ffffff' : color; const pr = e && e.pointerType === 'pen' && e.pressure ? 0.4 + e.pressure * 1.2 : 1; g.lineWidth = (tool === 'eraser' ? size * 3 : size) * pr; };
      cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); snap(); down = true; style(e); last = mid = pt(e); g.beginPath(); g.arc(last.x, last.y, g.lineWidth / 2, 0, Math.PI * 2); g.fill(); });
      cv.addEventListener('pointermove', (e) => {
        if (!down) return; e.preventDefault(); style(e);
        for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) {
          const q = pt(ev), m = { x: (last.x + q.x) / 2, y: (last.y + q.y) / 2 };
          g.beginPath(); g.moveTo(mid.x, mid.y); g.quadraticCurveTo(last.x, last.y, m.x, m.y); g.stroke(); mid = m; last = q;
        }
      });
      const up = () => { down = false; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      d.querySelector('#ptools').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; tool = b.dataset.t; d.querySelectorAll('#ptools button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
      d.querySelectorAll('.sw').forEach((s) => s.addEventListener('click', () => { color = s.dataset.c; tool = 'pen'; d.querySelectorAll('.sw').forEach((x) => x.classList.toggle('on', x === s)); d.querySelectorAll('#ptools button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.t === 'pen'))); }));
      d.querySelector('#sz').addEventListener('input', (e) => { size = +e.target.value; });
      const undo = () => { const h = hist.pop(); if (h) g.putImageData(h, 0, 0); };
      d.querySelector('#un').addEventListener('click', undo);
      d.querySelector('#cl').addEventListener('click', () => { snap(); g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH); });
      d.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); } });
      d.querySelector('#cancel').addEventListener('click', F.close);
      d.querySelector('#ok').addEventListener('click', () => {
        const u = cv.toDataURL('image/jpeg', 0.86);
        if (F.art.set(p.id, n.id, u)) { n.link = ''; F.save(true); F.close(); renderBoard(); }
      });
    }, 'big');
  }

  // ================================================================== characters and locations
  const worldEl = inView('world');
  function renderWorld() {
    const p = F.proj(), st = S.stats(p), by = new Map(st.chars.map((c) => [c.name, c])), pl = new Map(st.places.map((c) => [c.place, c.count]));
    const chars = p.chars.map((c) => { const u = by.get(S.cleanName(c.name)); return `<div class="wcard" data-id="${c.id}" data-k="chars"><div class="r1"><input data-f="name" type="text" maxlength="80" placeholder="Name" value="${val(c.name)}"><input data-f="role" type="text" maxlength="80" placeholder="Role" value="${val(c.role)}"><button type="button" data-a="del" aria-label="Delete character">✕</button></div>
        <textarea data-f="x" rows="2" maxlength="2000" placeholder="Who are they? What do they want? What is in the way?">${val(c.x)}</textarea><span class="use">${u ? F.plural(u.lines, 'speech') + ' · ' + F.plural(u.words, 'word') : 'Not speaking in the script yet'}</span></div>`; }).join('');
    const places = p.places.map((c) => { const n = pl.get(c.name.toUpperCase().trim()) || 0; return `<div class="wcard" data-id="${c.id}" data-k="places"><div class="r1 p"><input data-f="name" type="text" maxlength="80" placeholder="Location" value="${val(c.name)}"><button type="button" data-a="del" aria-label="Delete location">✕</button></div>
        <textarea data-f="x" rows="2" maxlength="2000" placeholder="What does it look like? What happens here?">${val(c.x)}</textarea><span class="use">${n ? 'Used in ' + F.plural(n, 'scene') : 'Not in a scene heading yet'}</span></div>`; }).join('');
    const sy = worldEl.scrollTop;
    worldEl.innerHTML = `<div class="vtools"><h2>Characters and locations</h2><button type="button" id="syncWorld" title="Add the names the script uses that are not listed yet">Add from script</button><span class="dim">Notes for you. Names in the script are matched to the lists below.</span></div>
      <div class="cols2"><div><h3 class="h3">Characters (${p.chars.length})</h3>${chars}<button type="button" id="addChar" class="wide" style="width:100%">+ Add character</button></div>
      <div><h3 class="h3">Locations (${p.places.length})</h3>${places}<button type="button" id="addPlace" class="wide" style="width:100%">+ Add location</button></div></div>`;
    growAll(worldEl); worldEl.scrollTop = sy;
  }
  worldEl.addEventListener('input', (e) => {
    const el = e.target, c = el.closest('.wcard'), f = el.dataset.f; if (!c || !f) return;
    const it = one(F.proj()[c.dataset.k], +c.dataset.id); if (!it) return;
    it[f] = el.value.slice(0, f === 'x' ? 2000 : 80);
    if (el.tagName === 'TEXTAREA') { el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; }
    F.save();
  });
  worldEl.addEventListener('click', (e) => {
    const p = F.proj(), id = e.target.id;
    if (id === 'syncWorld') { const n = M.syncWorld(p); F.save(); renderWorld(); return F.say(n ? `Added ${F.plural(n, 'name')} from the script` : 'Everything in the script is already listed.'); }
    if (id === 'addChar') { if (p.chars.length >= M.LIMIT.chars) return F.say('That is the most characters a project can hold.', true); p.chars.push({ id: M.newId(p), name: '', role: '', x: '' }); F.save(); renderWorld(); const l = worldEl.querySelectorAll('[data-k=chars] [data-f=name]'); if (l.length) l[l.length - 1].focus(); return; }
    if (id === 'addPlace') { if (p.places.length >= M.LIMIT.places) return F.say('That is the most locations a project can hold.', true); p.places.push({ id: M.newId(p), name: '', x: '' }); F.save(); renderWorld(); const l = worldEl.querySelectorAll('[data-k=places] [data-f=name]'); if (l.length) l[l.length - 1].focus(); return; }
    const bt = e.target.closest('button[data-a=del]'), c = bt && bt.closest('.wcard');
    if (c) { const list = p[c.dataset.k], i = list.findIndex((x) => x.id === +c.dataset.id); if (i >= 0) { list.splice(i, 1); F.save(); renderWorld(); } }
  });

  // ================================================================== numbers
  const statsEl = inView('stats');
  function bars(rows, max, fmtv) {
    return rows.length ? `<div class="bars">${rows.map((r) => `<div class="br"><span class="nm" title="${esc(r.name)}">${esc(r.name)}</span><span class="tr"><i style="width:${max ? Math.max(2, Math.round((r.v / max) * 100)) : 0}%"></i></span><span class="v">${esc(fmtv ? fmtv(r) : r.v)}</span></div>`).join('')}</div>` : '<p class="dim">Nothing to show yet.</p>';
  }
  function renderStats() {
    const p = F.proj(), st = S.stats(p), av = p.fmt === 'av';
    const mins = st.runtime, mt = mins < 1 ? '<1 min' : (mins < 10 ? Math.round(mins * 2) / 2 : Math.round(mins)) + ' min';
    const tiles = [[st.pages, 'pages (Letter size)'], [st.scenes, av ? 'sections' : 'scenes'], [st.words.toLocaleString('en'), 'words'], [mt, 'estimated running time'], [st.spoken.toLocaleString('en'), av ? 'spoken words (Audio column)' : 'words of dialogue'], [av ? st.action.toLocaleString('en') : st.chars.length, av ? 'words of description (Visual)' : 'speaking characters']];
    let body;
    if (av) {
      const secs = S.scenes(p.blocks, 'av').map((s) => ({ name: (s.text || 'Untitled').toUpperCase(), v: p.blocks.slice(s.at + 1, s.end).reduce((a, b) => a + (b.t === 'row' ? S.words(b.a) : 0), 0) }));
      body = `<h3 class="h3">Spoken words by section</h3>${bars(secs, Math.max(0, ...secs.map((x) => x.v)), (r) => F.plural(r.v, 'word') + ' · ' + (r.v / 150 < 1 ? '<1' : Math.round(r.v / 150 * 10) / 10) + ' min')}`;
    } else {
      const total = st.chars.reduce((a, c) => a + c.words, 0), topc = st.chars.slice(0, 12);
      const ie = [['Inside (INT.)', st.ie.INT], ['Outside (EXT.)', st.ie.EXT], ['Both (INT./EXT.)', st.ie['INT/EXT']]].filter((x) => x[1]).map((x) => ({ name: x[0], v: x[1] }));
      const times = Object.entries(st.times).sort((a, b) => b[1] - a[1]).slice(0, 8).map((x) => ({ name: x[0], v: x[1] }));
      const places = st.places.slice(0, 10).map((x) => ({ name: x.place, v: x.count }));
      body = `<div class="cols2"><div><h3 class="h3">Who speaks</h3>${bars(topc.map((c) => ({ name: c.name, v: c.words, s: c })), topc[0] ? topc[0].words : 0, (r) => `${r.v} words · ${total ? Math.round((r.v / total) * 100) : 0}%`)}</div>
        <div><h3 class="h3">Where it happens</h3>${bars(places, places[0] ? places[0].v : 0, (r) => F.plural(r.v, 'scene'))}
        <h3 class="h3" style="margin-top:20px">Inside or outside</h3>${bars(ie, Math.max(0, ...ie.map((x) => x.v)), (r) => F.plural(r.v, 'scene'))}
        <h3 class="h3" style="margin-top:20px">Time of day</h3>${bars(times, times[0] ? times[0].v : 0, (r) => F.plural(r.v, 'scene'))}</div></div>
        ${st.longest ? `<h3 class="h3" style="margin-top:22px">Longest scene</h3><p>${esc(st.longest.text || 'Untitled')} <span class="dim">· ${F.plural(st.longest.words, 'word')}</span></p>` : ''}`;
    }
    statsEl.innerHTML = `<div class="vtools"><h2>Script numbers</h2><span class="dim">${p.fmt === 'screenplay' ? 'Runtime is about a minute a page. ' : p.fmt === 'audio' ? 'Runtime counts about 150 spoken words and 400 words of sound and description a minute. ' : 'Runtime counts about 150 spoken words a minute. '}It is an estimate.</span></div>
      <div class="tiles">${tiles.map((t) => `<div class="tile"><b>${esc(t[0])}</b><span>${esc(t[1])}</span></div>`).join('')}</div>${body}`;
  }

  // ================================================================== saved versions
  const draftsEl = inView('drafts');
  let compareId = 0;
  function diffHtml(p, d) {
    const rows = M.diff(d.blocks, p.blocks), out = [];
    let same = [];
    const flush = (end) => {
      if (!same.length) return;
      if (same.length <= 6) same.forEach((t) => out.push(`<div class="same">${esc(t)}</div>`));
      else { same.slice(0, 2).forEach((t) => out.push(`<div class="same">${esc(t)}</div>`)); out.push(`<div class="gap">… ${F.plural(same.length - 4, 'unchanged line')} …</div>`); same.slice(-2).forEach((t) => out.push(`<div class="same">${esc(t)}</div>`)); }
      same = []; void end;
    };
    for (const r of rows) { if (r.op === 'same') same.push(r.text); else { flush(); out.push(`<div class="${r.op}">${esc(r.text)}</div>`); } }
    flush();
    const add = rows.filter((r) => r.op === 'add').length, del = rows.filter((r) => r.op === 'del').length;
    return `<h3 class="h3" style="margin-top:20px">"${esc(d.name)}" compared with now</h3><p class="dim">${add || del ? `${F.plural(add, 'line')} added and ${F.plural(del, 'line')} removed since that version. Green is in the script now; red is in the saved version.` : 'The script is the same as this version.'}</p><div class="diff">${out.join('') || '<div class="gap">(empty)</div>'}</div>`;
  }
  function renderDrafts() {
    const p = F.proj();
    const words = (blocks) => blocks.reduce((a, b) => a + (b.t === 'row' ? S.words(b.v) + S.words(b.a) : b.t === 'note' ? 0 : S.words(b.x)), 0);
    const d = compareId ? one(p.drafts, compareId) : null;
    draftsEl.innerHTML = `<div class="vtools"><h2>Saved versions</h2><span class="dim">A saved version is a copy of the script as it is now. Compare it later, or go back to it. Going back keeps what you have as a new version first.</span></div>
      <div class="vtools"><input id="vname" type="text" maxlength="80" placeholder="Name this version (First draft, After notes…)" style="max-width:340px"><button type="button" id="saveV" class="pbtn">Save a version</button></div>
      ${p.drafts.length ? p.drafts.map((x) => `<div class="vrow" data-id="${x.id}"><span class="nm">${esc(x.name)}</span><span class="dim">${esc(when(x.at))} · ${F.plural(x.blocks.length, 'line')} · ${F.plural(words(x.blocks), 'word')}</span><button type="button" data-a="cmp">${x.id === compareId ? 'Hide changes' : 'Compare'}</button><button type="button" data-a="restore">Go back to this</button><button type="button" data-a="del" aria-label="Delete this version">✕</button></div>`).join('') : '<div class="empty">No saved versions yet.<br>Save one before a big rewrite.</div>'}
      ${d ? diffHtml(p, d) : ''}`;
  }
  draftsEl.addEventListener('click', (e) => {
    const p = F.proj();
    if (e.target.id === 'saveV') { const nm = $('vname').value.trim() || 'Version ' + (p.drafts.length + 1); M.saveVersion(p, nm); F.draftsChanged(p); F.save(true); renderDrafts(); return F.say('Saved "' + nm + '"'); }
    const bt = e.target.closest('button[data-a]'), row = e.target.closest('.vrow'); if (!bt || !row) return;
    const d = one(p.drafts, +row.dataset.id), a = bt.dataset.a;
    if (a === 'cmp') { compareId = compareId === d.id ? 0 : d.id; return renderDrafts(); }
    if (a === 'del') return F.confirm('Delete this version?', `"${d.name}" will be deleted.`, 'Delete version', () => { p.drafts.splice(p.drafts.indexOf(d), 1); if (compareId === d.id) compareId = 0; F.draftsChanged(p); F.save(true); renderDrafts(); });
    if (a === 'restore') return F.confirm('Go back to "' + d.name + '"?', 'The script becomes this version. What you have now is saved first as its own version, so nothing is lost.', 'Go back', () => { M.restoreVersion(p, d.id); F.draftsChanged(p); F.save(true); compareId = 0; renderDrafts(); F.say('Went back to "' + d.name + '"'); });
  });
  draftsEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'vname') $('v-drafts').querySelector('#saveV').click(); });

  F.views.beats = { render: renderBeats }; F.views.board = { render: renderBoard }; F.views.world = { render: renderWorld }; F.views.stats = { render: renderStats };
  F.views.drafts = { render: () => { if (compareId && !one(F.proj().drafts, compareId)) compareId = 0; renderDrafts(); } };
})();
