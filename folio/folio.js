'use strict';
/* Folio's screen, part 1: the saved data, the header (projects, views, export, backup, import) and the dialogs.
   The rules are in script.js / model.js / templates.js (all tested); the PDF is made by exportpdf.js.
   Part 2 (write.js) is the script page, part 3 (views.js) is beats, storyboard, world, stats and versions.
   Saved under Store.app('folio'): 'data' (projects without their saved versions), 'drafts/<project>' (saved versions),
   'art/<project>/<panel>' (storyboard pictures), 'ui' (view and export settings). In the Windows app the Backup and Import
   buttons use its Save/Open dialogs (window.top.waypointDesktop); on the web they download and upload a file. */
(function () {
  const S = window.Script, M = window.Model, T = window.Templates;
  const $ = (id) => document.getElementById(id);
  const db = window.Store.app('folio');
  window.Theme.watch();   // follow the site theme and accent when they change in the header Themes panel
  const D = () => { try { return (window.top && window.top.waypointDesktop) || null; } catch (e) { return null; } };
  const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const F = (window.Folio = { S, M, T, $, db, esc, plural, stamp, views: {}, VIEWS: ['write', 'beats', 'board', 'world', 'stats', 'drafts'] });

  // ------------------------------------------------------------------ data
  let data = M.load(db.get('data'));
  const dirtyDrafts = new Set();
  function loadDrafts() {
    for (const p of data.projects) {
      let raw = null;
      try { raw = JSON.parse(db.get('drafts/' + p.id) || 'null'); } catch (e) { raw = null; }
      if (Array.isArray(raw)) { p.drafts = M.cleanDrafts(raw, p.fmt); p.drafts.sort((a, b) => b.at - a.at || b.id - a.id); p.drafts.forEach((d) => { if (d.id > p.nid) p.nid = d.id; }); }
    }
  }
  loadDrafts();
  F.ui = { view: 'write', paper: 'a4', sceneNumbers: false, titlePage: true, watermark: '', author: '', tpl: 'short', what: 'script' };
  try { Object.assign(F.ui, JSON.parse(db.get('ui') || '{}')); } catch (e) { /* keep defaults */ }
  if (!F.VIEWS.includes(F.ui.view)) F.ui.view = 'write';
  if (!['a4', 'letter'].includes(F.ui.paper)) F.ui.paper = 'a4';
  if (!['script', 'board', 'outline', 'full'].includes(F.ui.what)) F.ui.what = 'script';
  F.ui.watermark = typeof F.ui.watermark === 'string' ? F.ui.watermark.slice(0, 40) : '';
  F.ui.author = typeof F.ui.author === 'string' ? F.ui.author.slice(0, 120) : '';
  F.ui.tpl = T.get(F.ui.tpl) ? F.ui.tpl : 'short';
  Object.defineProperty(F, 'data', { get: () => data });
  F.proj = () => M.getProject(data, data.cur);
  F.saveUi = () => { try { db.set('ui', JSON.stringify(F.ui)); } catch (e) { /* not important */ } };

  let msgTimer = 0;
  F.say = (text, err) => {
    const m = $('msg'); m.textContent = text; m.className = 'dim' + (err ? ' err' : '');
    clearTimeout(msgTimer); if (text) msgTimer = setTimeout(() => { m.textContent = ''; }, err ? 9000 : 4500);
  };
  function saveNow() {
    clearTimeout(saveTimer); saveTimer = 0;
    try {
      db.set('data', M.serialize(data, false));
      for (const id of [...dirtyDrafts]) { const p = M.getProject(data, id); if (p) db.set('drafts/' + id, JSON.stringify(p.drafts)); dirtyDrafts.delete(id); }
      return true;
    } catch (e) { F.say("Couldn't save: this browser's storage is full or blocked. Make a Backup now.", true); return false; }
  }
  let saveTimer = 0;
  /** Saves soon (typing calls this on every key; the file is written once things go quiet). */
  F.save = (now) => { const p = F.proj(); if (p) p.updated = Date.now(); if (now) return saveNow(); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 350); return true; };
  F.draftsChanged = (p) => { dirtyDrafts.add((p || F.proj()).id); };
  const flush = () => { if (saveTimer) saveNow(); };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
  db.onChange('data', (v) => { if (document.hasFocus()) return; data = M.load(v); loadDrafts(); F.render(); });

  // ------------------------------------------------------------------ pictures (kept apart from the script)
  const artCache = new Map();
  F.art = {
    get(pid, id) { const k = pid + '/' + id; if (!artCache.has(k)) { let v = null; try { v = db.get('art/' + k); } catch (e) { v = null; } artCache.set(k, v || ''); } return artCache.get(k); },
    set(pid, id, url) {
      try { db.set('art/' + pid + '/' + id, url); } catch (e) { F.say("Couldn't keep that picture: this browser's storage is full. Make a Backup and remove pictures you do not need.", true); return false; }
      artCache.set(pid + '/' + id, url); return true;
    },
    del(pid, id) { try { db.remove('art/' + pid + '/' + id); } catch (e) { /* nothing to do */ } artCache.delete(pid + '/' + id); },
    all(p) { const o = {}; for (const n of p.panels) { const u = F.art.get(p.id, n.id); if (u) o[p.id + '/' + n.id] = u; } return o; },
  };

  // ------------------------------------------------------------------ dialogs
  const dlg = $('dlg');
  F.open = (html, wire, cls) => {
    dlg.className = cls || '';
    dlg.innerHTML = html;
    if (!dlg.open) dlg.showModal();
    const first = dlg.querySelector('[autofocus],input[type=text],input:not([type]),textarea,select'); if (first) first.focus();
    if (wire) wire(dlg);
  };
  F.close = () => { if (dlg.open) dlg.close(); };
  F.fail = (m) => { const e = dlg.querySelector('.err'); if (e) e.textContent = m; };
  dlg.addEventListener('close', () => { dlg.innerHTML = ''; dlg.className = ''; });
  F.confirm = (title, text, label, onYes) => {
    F.open(`<h2>${esc(title)}</h2><p>${esc(text)}</p><div class="actions"><button type="button" data-x="no">Cancel</button><button type="button" class="danger" data-x="yes">${esc(label)}</button></div>`, (d) => {
      d.querySelector('[data-x=no]').addEventListener('click', F.close);
      d.querySelector('[data-x=yes]').addEventListener('click', () => { F.close(); onYes(); });
    });
  };

  // ------------------------------------------------------------------ drawing the header and choosing the view
  F.render = () => {
    const has = data.projects.length > 0;
    $('noProjects').hidden = has; $('app').hidden = !has;
    for (const id of ['editProject', 'deleteProject', 'export']) $(id).disabled = !has;
    const sel = $('projects');
    sel.innerHTML = data.projects.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    if (has) sel.value = String(data.cur);
    sel.hidden = !has;
    document.querySelectorAll('#views button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.v === F.ui.view)); b.disabled = !has; });
    for (const v of F.VIEWS) { const el = $('v-' + v); el.hidden = !has || v !== F.ui.view; }
    if (has && F.views[F.ui.view]) F.views[F.ui.view].render();
    document.title = has ? F.proj().name + ' - Folio' : 'Folio';
  };
  F.setView = (v) => { F.ui.view = v; F.saveUi(); F.render(); };

  // ------------------------------------------------------------------ projects
  function startDialog() {
    let cur = T.get(F.ui.tpl) || T.list[0], fmt = 'screenplay';
    const cards = () => T.list.map((t) => `<button type="button" class="tcard" data-t="${t.id}" aria-pressed="${t.id === cur.id}"><b>${esc(t.name)}</b><span>${esc(t.length)}</span></button>`).join('');
    const detail = () => `<h3>${esc(cur.name)}</h3><p>${esc(cur.blurb)}</p>
      <div class="tags"><span>${esc(S.FORMATS[cur.id === 'blank' ? fmt : cur.fmt].label)}</span><span>${esc(cur.length)}</span><span>Picture shape ${esc(cur.aspect)}</span></div>
      ${cur.id === 'blank' ? `<label>Script format</label><div class="seg" role="radiogroup" aria-label="Script format">${['screenplay', 'audio', 'av'].map((f) => `<label><input type="radio" name="fmt" value="${f}"${f === fmt ? ' checked' : ''}><span>${esc(f === 'av' ? 'Two-column' : S.FORMATS[f].label)}</span></label>`).join('')}</div>` : `<p class="hint" style="margin:6px 0 0">You get: ${plural(cur.beats.length, 'beat')} on the beat board, ${plural(cur.blocks.length, 'sample line')}, ${plural(cur.chars.length, 'character')} and ${plural(cur.places.length, 'location')}. Overwrite what you like.</p>`}
      <ul>${cur.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
    F.open(`<h2>New project</h2>
      <div class="starter"><div class="tlist" id="tl">${cards()}</div><div class="tdetail"><div id="td">${detail()}</div>
        <div class="two"><div><label for="pn">Name</label><input id="pn" type="text" maxlength="80" autocomplete="off" placeholder="${esc(cur.name)}"></div><div><label for="pa">Author</label><input id="pa" type="text" maxlength="120" autocomplete="off" value="${esc(F.ui.author)}"></div></div>
        <div class="err" role="alert"></div></div></div>
      <div class="actions"><button type="button" class="left" id="imp" title="Read a Fountain or plain text script file into a new project">Import a script file…</button><button type="button" id="cancel">Cancel</button><button type="button" class="primary" id="go">Create project</button></div>`, (d) => {
      const pn = d.querySelector('#pn');
      const redraw = () => { d.querySelector('#tl').innerHTML = cards(); d.querySelector('#td').innerHTML = detail(); pn.placeholder = cur.name; wireFmt(); };
      const wireFmt = () => d.querySelectorAll('input[name=fmt]').forEach((r) => r.addEventListener('change', () => { fmt = r.value; })); wireFmt();
      d.querySelector('#tl').addEventListener('click', (e) => { const b = e.target.closest('.tcard'); if (!b) return; cur = T.get(b.dataset.t); redraw(); });
      d.querySelector('#cancel').addEventListener('click', F.close);
      d.querySelector('#imp').addEventListener('click', () => { F.close(); $('scriptFile').click(); });
      const go = () => {
        const author = d.querySelector('#pa').value.trim();
        if (data.projects.length >= M.LIMIT.projects) return F.fail('That is a lot of projects. Delete one first.');
        F.ui.tpl = cur.id; F.ui.author = author; F.ui.view = 'write'; F.saveUi();
        const p = M.create(data, cur.id, { name: pn.value.trim() || cur.name, author, fmt });
        F.draftsChanged(p); F.save(true); F.close(); F.render();
        F.say('Started "' + p.name + '"');
        if (F.write) F.write.focusFirst();
      };
      d.querySelector('#go').addEventListener('click', go);
      d.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input[type=text]')) { e.preventDefault(); go(); } });
    }, 'big');
  }
  function detailsDialog() {
    const p = F.proj();
    F.open(`<h2>Project details</h2>
      <label for="dn">Project name (in the project list)</label><input id="dn" type="text" maxlength="80" value="${esc(p.name)}">
      <label for="dt">Title on the title page</label><input id="dt" type="text" maxlength="200" value="${esc(p.title)}">
      <div class="two"><div><label for="da">Written by</label><input id="da" type="text" maxlength="120" value="${esc(p.author)}"></div><div><label for="dd">Draft or date</label><input id="dd" type="text" maxlength="80" value="${esc(p.draft)}" placeholder="First draft, 12 March"></div></div>
      <label for="dc">Contact (bottom of the title page)</label><textarea id="dc" rows="3" maxlength="400">${esc(p.contact)}</textarea>
      <div class="two"><div><label for="ds">Storyboard picture shape</label><select id="ds">${M.ASPECTS.map((a) => `<option${a === p.aspect ? ' selected' : ''}>${a}</option>`).join('')}</select></div><div><label>Script format</label><p style="padding:6px 0">${esc(S.FORMATS[p.fmt].label)}</p></div></div>
      <div class="err" role="alert"></div>
      <div class="actions"><button type="button" id="cancel">Cancel</button><button type="button" class="primary" id="ok">Save</button></div>`, (d) => {
      d.querySelector('#cancel').addEventListener('click', F.close);
      d.querySelector('#ok').addEventListener('click', () => {
        const name = d.querySelector('#dn').value.trim();
        if (!name) return F.fail('Give the project a name.');
        p.name = name; p.title = d.querySelector('#dt').value.trim(); p.author = d.querySelector('#da').value.trim(); p.draft = d.querySelector('#dd').value.trim();
        p.contact = d.querySelector('#dc').value.trim(); p.aspect = d.querySelector('#ds').value;
        F.save(true); F.close(); F.render();
      });
    });
  }
  function deleteDialog() {
    const p = F.proj();
    F.confirm('Delete "' + p.name + '"?', 'This deletes the script, beats, storyboard, pictures and saved versions of this project. It cannot be undone. A Backup first is a good idea.', 'Delete project', () => {
      for (const n of p.panels) F.art.del(p.id, n.id);
      try { db.remove('drafts/' + p.id); } catch (e) { /* nothing to do */ }
      M.removeProject(data, p.id); F.save(true); F.render(); F.say('Deleted "' + p.name + '"');
    });
  }

  // ------------------------------------------------------------------ exporting
  const b64ToU8 = (url) => { const bin = atob(url.slice(url.indexOf(',') + 1)), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const loadImage = (src, cors) => new Promise((res, rej) => {
    const im = new Image(); if (cors) im.crossOrigin = 'anonymous';
    const t = setTimeout(() => rej(new Error('timeout')), 6000);
    im.onload = () => { clearTimeout(t); res(im); }; im.onerror = () => { clearTimeout(t); rej(new Error('load')); }; im.src = src;
  });
  F.loadImage = loadImage;
  async function toJpegBytes(src, cors) {
    const im = await loadImage(src, cors), c = document.createElement('canvas');
    c.width = im.naturalWidth || 1; c.height = im.naturalHeight || 1;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0);
    return b64ToU8(c.toDataURL('image/jpeg', 0.88));
  }
  async function artFor(p, pn) {
    try {
      const url = F.art.get(p.id, pn.id);
      if (url) return /^data:image\/jpeg/.test(url) ? b64ToU8(url) : await toJpegBytes(url, false);
      if (pn.link) return await toJpegBytes(pn.link, true);       // works only when the picture's site allows it
    } catch (e) { /* an empty frame is printed instead */ }
    return null;
  }
  F.download = async (bytes, name, mime) => {
    const d = D();
    if (d && d.saveFile) {                       // the Windows app: a Save dialog that starts in Documents
      let bin = ''; const u = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
      for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
      return await d.saveFile(btoa(bin), name);
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return name;
  };
  async function makePdf(what, o) {
    const p = F.proj(), art = {};
    if (what === 'board' || what === 'full') for (const n of p.panels) { const u = await artFor(p, n); if (u) art[n.id] = { data: u }; }
    const kinds = what === 'board' ? ['storyboard'] : what === 'full' ? 'full' : what === 'outline' ? ['outline'] : ['script'];
    const bytes = window.ExportPDF.build(p, kinds, { paper: o.paper, sceneNumbers: o.sceneNumbers && p.fmt !== 'av', titlePage: o.titlePage, watermark: o.watermark, art });
    const label = { script: 'script', board: 'storyboard', outline: 'beats and outline', full: 'full package' }[what];
    return { bytes, name: M.fileName(p, label, 'pdf') };
  }
  F.makePdf = makePdf;
  function exportDialog() {
    const p = F.proj(), u = F.ui, av = p.fmt === 'av';
    const opt = (v, t, s) => `<label class="opt"><input type="radio" name="what" value="${v}"${u.what === v ? ' checked' : ''}><b>${t}</b><small>${s}</small></label>`;
    F.open(`<h2>Export PDF</h2>
      <div class="opts" role="radiogroup" aria-label="What to export">
        ${opt('script', 'Script', av ? 'Title page and the two-column script.' : 'Title page and the script in the standard layout (about a page a minute).')}
        ${opt('board', 'Storyboard', 'Panels with pictures, shot details and notes, six to a page.')}
        ${opt('outline', 'Beat board and outline', 'Beats by column, scenes with their page numbers, characters and locations.')}
        ${opt('full', 'Full package', 'Outline, script and storyboard in one file.')}
      </div>
      <div class="two"><div><label>Paper</label><div class="seg" role="radiogroup" aria-label="Paper"><label><input type="radio" name="paper" value="a4"${u.paper === 'a4' ? ' checked' : ''}><span>A4</span></label><label><input type="radio" name="paper" value="letter"${u.paper === 'letter' ? ' checked' : ''}><span>US Letter</span></label></div></div>
        <div><label for="wm">Watermark (optional)</label><input id="wm" type="text" maxlength="40" value="${esc(u.watermark)}" placeholder="DRAFT"></div></div>
      <label class="chk"><input type="checkbox" id="tp"${u.titlePage ? ' checked' : ''}> Title page</label>
      ${av ? '' : `<label class="chk"><input type="checkbox" id="sn"${u.sceneNumbers ? ' checked' : ''}> Scene numbers on the script</label>`}
      <p class="hint">The PDF is made on this device. Nothing is uploaded.</p>
      <div class="err" role="alert"></div>
      <div class="actions"><button type="button" class="left" id="cancel">Cancel</button>${av ? '' : '<button type="button" id="fount" title="Plain text that other script programs can open">Fountain text</button>'}<button type="button" class="primary" id="go">Create PDF</button></div>`, (d) => {
      const read = () => { u.what = d.querySelector('input[name=what]:checked').value; u.paper = d.querySelector('input[name=paper]:checked').value; u.watermark = d.querySelector('#wm').value.trim(); u.titlePage = d.querySelector('#tp').checked; if (d.querySelector('#sn')) u.sceneNumbers = d.querySelector('#sn').checked; F.saveUi(); };
      d.querySelector('#cancel').addEventListener('click', F.close);
      const f = d.querySelector('#fount'); if (f) f.addEventListener('click', () => { F.close(); F.write.saveFountain(); });
      d.querySelector('#go').addEventListener('click', async () => {
        read(); const go = d.querySelector('#go'); go.disabled = true; go.textContent = 'Making the PDF…';
        try {
          const r = await makePdf(u.what, u);
          const where = await F.download(r.bytes, r.name, 'application/pdf');
          F.close(); if (where !== null && where !== false) F.say('Saved "' + r.name + '"');
        } catch (e) { go.disabled = false; go.textContent = 'Create PDF'; F.fail("Couldn't make the PDF: " + (e && e.message ? e.message : 'something went wrong')); }
      });
    });
  }

  // ------------------------------------------------------------------ backup and import
  async function backup() {
    const text = M.makeBackup(data, Object.assign({}, ...data.projects.map((p) => F.art.all(p))));
    const name = 'Folio backup ' + stamp() + '.json', d = D();
    if (d && d.saveBackup) {
      try { const where = await d.saveBackup(text, name); if (where) F.say(`Saved a backup of ${plural(data.projects.length, 'project')}`); } catch (e) { F.say("Couldn't save the backup.", true); }
      return;
    }
    await F.download(text, name, 'application/json');
    F.say(`Downloaded a backup of ${plural(data.projects.length, 'project')}`);
  }
  function importBackup(text) {
    let r;
    try { r = M.readBackup(text); } catch (e) { return F.say(e.message, true); }
    if (!r.projects.length) return F.say('That backup has no projects in it.', true);
    const added = M.addProjects(data, r.projects);
    for (const a of added) { F.draftsChanged(a.project); for (const n of a.project.panels) { const u = r.art[a.from + '/' + n.id]; if (u) F.art.set(a.project.id, n.id, u); } }
    F.save(true); F.render();
    F.say(`Added ${plural(added.length, 'project')} from the backup` + (r.skipped ? `; left out ${plural(r.skipped, 'unreadable project')}` : ''));
  }
  function importScriptFile(text, fileName) {
    const r = S.parseFountain(text);
    if (!r.blocks.length) return F.say('There is no script in that file.', true);
    const base = (fileName || 'Imported script').replace(/\.[^.]+$/, '').slice(0, 80) || 'Imported script';
    const p = M.create(data, 'blank', { name: r.meta.title || base, fmt: 'screenplay', author: r.meta.author || F.ui.author });
    p.title = (r.meta.title || base).slice(0, 200); p.contact = (r.meta.contact || '').slice(0, 400); p.draft = (r.meta['draft date'] || r.meta.date || '').slice(0, 80);
    p.blocks = r.blocks.map((b) => S.cleanBlock({ id: M.newId(p), t: b.t, x: b.x }, 'screenplay')).filter(Boolean);
    if (!p.blocks.length) p.blocks.push(S.blank(M.newId(p), 'action'));
    F.draftsChanged(p); F.ui.view = 'write'; F.saveUi(); F.save(true); F.render();
    F.say(`Read ${plural(p.blocks.length, 'line')} into a new project`);
  }
  F.importScriptText = importScriptFile;

  // ------------------------------------------------------------------ wiring
  $('projects').addEventListener('change', () => { data.cur = +$('projects').value; F.save(true); F.render(); });
  $('newProject').addEventListener('click', startDialog); $('createFirst').addEventListener('click', startDialog);
  $('editProject').addEventListener('click', detailsDialog);
  $('deleteProject').addEventListener('click', deleteDialog);
  $('export').addEventListener('click', exportDialog);
  $('views').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) F.setView(b.dataset.v); });
  $('backup').addEventListener('click', backup);
  $('import').addEventListener('click', async () => {
    const d = D();
    if (d && d.openBackup) { try { const t = await d.openBackup(); if (t != null) importBackup(t); } catch (e) { F.say("Couldn't open that file.", true); } return; }
    $('file').click();
  });
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0]; $('file').value = '';
    if (!f) return;
    if (f.size > 60 * 1024 * 1024) return F.say('That file is too big to be a Folio backup.', true);
    try { importBackup(await f.text()); } catch (e) { F.say("Couldn't read that file.", true); }
  });
  $('scriptFile').addEventListener('change', async () => {
    const f = $('scriptFile').files[0]; $('scriptFile').value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return F.say('That file is too big to be a script.', true);
    try { const t = await f.text(); if (F.scriptTarget === 'current' && F.write) { F.scriptTarget = ''; F.write.appendText(t); } else importScriptFile(t, f.name); } catch (e) { F.say("Couldn't read that file.", true); }
  });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && dlg.open) F.close(); });
  F.startDialog = startDialog;
})();
