'use strict';
/* Folio's data: projects, beats, characters, places, storyboard panels and saved versions, plus reading and writing
   backups. No screen in here, so it can be tested (npm test). Pictures are not in this data: each panel's picture is a
   separate saved item (key "art/<project id>/<panel id>") so that saving a script never rewrites a pile of images.
   Everything that comes from outside (storage, a backup file) goes through clean(). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./script.js'), require('./templates.js'));
  else root.Model = factory(root.Script, root.Templates);
})(typeof self !== 'undefined' ? self : this, function (S, TPL) {
  const SHOTS = ['Extreme wide', 'Wide', 'Full', 'Medium', 'Medium close-up', 'Close-up', 'Extreme close-up', 'Over the shoulder', 'Point of view', 'Insert', 'Aerial'];
  const ANGLES = ['Eye level', 'Low angle', 'High angle', 'Dutch angle', 'Overhead', 'Ground level'];
  const MOVES = ['Static', 'Pan', 'Tilt', 'Dolly in', 'Dolly out', 'Track', 'Handheld', 'Zoom in', 'Zoom out', 'Crane', 'Whip pan'];
  const ASPECTS = ['16:9', '2.39:1', '4:3', '1:1', '9:16', '4:5'];
  const COLORS = ['', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
  const LIMIT = { projects: 200, blocks: 20000, beats: 500, chars: 200, places: 200, panels: 1000, drafts: 30, lanes: 8 };

  const str = (s, n) => (typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n) : '');
  const line = (s, n) => str(s, n).replace(/\n+/g, ' ').trim();
  const posInt = (v) => (Number.isInteger(v) && v >= 1 && v <= 1e9 ? v : 0);
  const pick = (v, list, dflt) => (list.includes(v) ? v : dflt);
  const isUrl = (s) => /^https?:\/\/\S+$/i.test(s);

  function newId(p) { p.nid = (p.nid || 0) + 1; return p.nid; }

  // ------------------------------------------------------------------ cleaning
  /** Saved versions from outside. Ids are made unique within the list (a version's id is not shared with a block). */
  function cleanDrafts(list, fmt) {
    const out = [], seen = new Set();
    let top = 0;
    for (const d of (Array.isArray(list) ? list : []).slice(0, LIMIT.drafts)) {
      if (!d || typeof d !== 'object') continue;
      const blocks = [];
      for (const b of (Array.isArray(d.blocks) ? d.blocks : []).slice(0, LIMIT.blocks)) { const c = S.cleanBlock(b, fmt); if (c) blocks.push(c); }
      let id = posInt(d.id);
      if (!id || seen.has(id)) id = 0;
      if (id) { seen.add(id); if (id > top) top = id; }
      out.push({ id, name: line(d.name, 80) || 'Saved version', at: Number.isFinite(d.at) ? d.at : 0, blocks });
    }
    for (const d of out) if (!d.id) { top++; d.id = top; }
    return out;
  }
  function cleanProject(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const id = posInt(raw.id);
    if (!id) return null;
    const fmt = S.isFmt(raw.fmt) ? raw.fmt : 'screenplay';
    const used = new Set();
    let top = 0;
    const take = (v) => { const n = posInt(v); if (!n || used.has(n)) return 0; used.add(n); if (n > top) top = n; return n; };
    const fill = (items) => items.forEach((o) => { if (!o.id) { top++; o.id = top; used.add(top); } });
    const p = {
      id, name: line(raw.name, 80) || 'Untitled', tpl: typeof raw.tpl === 'string' && TPL.get(raw.tpl) ? raw.tpl : 'blank', fmt,
      kind: line(raw.kind, 60), aspect: pick(raw.aspect, ASPECTS, '16:9'),
      title: line(raw.title, 200), author: line(raw.author, 120), contact: str(raw.contact, 400), draft: line(raw.draft, 80),
      made: Number.isFinite(raw.made) ? raw.made : 0, updated: Number.isFinite(raw.updated) ? raw.updated : 0,
    };
    p.lanes = (Array.isArray(raw.lanes) ? raw.lanes : []).slice(0, LIMIT.lanes).map((l) => line(l, 60)).filter(Boolean);
    if (!p.lanes.length) p.lanes = ['Beginning', 'Middle', 'End'];
    // blocks (their ids are what scenes, panels and pages refer to)
    p.blocks = [];
    for (const b of (Array.isArray(raw.blocks) ? raw.blocks : []).slice(0, LIMIT.blocks)) {
      const c = S.cleanBlock(b, fmt);
      if (c && take(c.id)) p.blocks.push(c);
    }
    p.beats = [];
    for (const b of (Array.isArray(raw.beats) ? raw.beats : []).slice(0, LIMIT.beats)) {
      if (!b || typeof b !== 'object') continue;
      const lane = Number.isInteger(b.lane) && b.lane >= 0 && b.lane < p.lanes.length ? b.lane : 0;
      p.beats.push({ id: take(b.id), lane, t: line(b.t, 120), x: str(b.x, 2000), c: pick(b.c, COLORS, ''), done: b.done === true });
    }
    p.chars = [];
    for (const c of (Array.isArray(raw.chars) ? raw.chars : []).slice(0, LIMIT.chars)) {
      if (c && typeof c === 'object') p.chars.push({ id: take(c.id), name: line(c.name, 80), role: line(c.role, 80), x: str(c.x, 2000) });
    }
    p.places = [];
    for (const c of (Array.isArray(raw.places) ? raw.places : []).slice(0, LIMIT.places)) {
      if (c && typeof c === 'object') p.places.push({ id: take(c.id), name: line(c.name, 80), x: str(c.x, 2000) });
    }
    p.panels = [];
    for (const n of (Array.isArray(raw.panels) ? raw.panels : []).slice(0, LIMIT.panels)) {
      if (!n || typeof n !== 'object') continue;
      const dur = typeof n.dur === 'number' && n.dur >= 0 && n.dur <= 3600 ? Math.round(n.dur * 10) / 10 : '';
      p.panels.push({ id: take(n.id), scene: posInt(n.scene), shot: pick(n.shot, SHOTS, ''), angle: pick(n.angle, ANGLES, ''), move: pick(n.move, MOVES, ''), dur,
        desc: str(n.desc, 800), sound: str(n.sound, 500), notes: str(n.notes, 500), link: isUrl(n.link) ? str(n.link, 500) : '' });
    }
    p.drafts = cleanDrafts(raw.drafts, fmt);
    p.drafts.forEach((d) => { if (d.id > top) top = d.id; used.add(d.id); });
    for (const l of [p.beats, p.chars, p.places, p.panels]) fill(l);
    // a panel may only point at a scene that exists
    const heads = new Set(S.scenes(p.blocks, fmt).map((s) => s.id));
    p.panels.forEach((n) => { if (n.scene && !heads.has(n.scene)) n.scene = 0; });
    if (!p.blocks.length) { top++; p.blocks.push(S.blank(top, fmt === 'av' ? 'row' : 'action')); }
    p.nid = Math.max(top, posInt(raw.nid) || 0);
    return p;
  }

  // ------------------------------------------------------------------ the whole store
  const blankData = () => ({ v: 1, cur: 0, nid: 0, projects: [] });
  function load(text) {
    const d = blankData();
    let raw = null;
    try { raw = text ? JSON.parse(text) : null; } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return d;
    const seen = new Set();
    for (const r of (Array.isArray(raw.projects) ? raw.projects : []).slice(0, LIMIT.projects)) {
      const p = cleanProject(r);
      if (p && !seen.has(p.id)) { seen.add(p.id); d.projects.push(p); }
    }
    d.nid = Math.max(posInt(raw.nid) || 0, ...d.projects.map((p) => p.id), 0);
    d.cur = d.projects.some((p) => p.id === raw.cur) ? raw.cur : d.projects.length ? d.projects[0].id : 0;
    return d;
  }
  /** The store as text. With withDrafts false the saved versions are left out (the screen keeps them under their own keys). */
  const serialize = (d, withDrafts) => JSON.stringify({ v: 1, cur: d.cur, nid: d.nid, projects: withDrafts === false ? d.projects.map((p) => Object.assign({}, p, { drafts: [] })) : d.projects });
  const getProject = (d, id) => d.projects.find((p) => p.id === id) || null;

  /** A new project from a guided starter. opts: { name, fmt (only for the blank script), author, title }. */
  function create(d, tplId, opts) {
    opts = opts || {};
    const t = TPL.get(tplId) || TPL.get('blank');
    const fmt = t.id === 'blank' && S.isFmt(opts.fmt) ? opts.fmt : t.fmt;
    d.nid++;
    const p = { id: d.nid, name: line(opts.name, 80) || t.name, tpl: t.id, fmt, kind: t.name, aspect: t.aspect, title: line(opts.title, 200) || line(opts.name, 200) || '', author: line(opts.author, 120), contact: '', draft: '',
      lanes: t.lanes.slice(), nid: 0, blocks: [], beats: [], chars: [], places: [], panels: [], drafts: [], made: opts.now || Date.now(), updated: opts.now || Date.now() };
    const blocks = t.id === 'blank' && fmt === 'av' ? [['sect', ''], ['row', '', '']] : t.id === 'blank' && fmt === 'audio' ? [['scene', '']] : t.blocks;
    for (const b of blocks) {
      const o = b[0] === 'row' ? { id: newId(p), t: 'row', v: b[1] || '', a: b[2] || '' } : { id: newId(p), t: b[0], x: b[1] || '' };
      // an audio script has "sfx" where a screenplay has "trans"; a screenplay has no "sfx"
      const c = S.cleanBlock(o, fmt);
      if (c) p.blocks.push(c);
    }
    for (const b of t.beats) p.beats.push({ id: newId(p), lane: b[0], t: b[1], x: b[2] || '', c: '', done: false });
    for (const c of t.chars) p.chars.push({ id: newId(p), name: c[0], role: c[1] || '', x: c[2] || '' });
    for (const c of t.places) p.places.push({ id: newId(p), name: c[0], x: c[1] || '' });
    if (!p.title && opts.name) p.title = line(opts.name, 200);
    d.projects.push(p);
    d.cur = p.id;
    return p;
  }
  /** Adds projects (from a backup) under new ids. Returns [{ project, from }] so pictures can be re-keyed. */
  function addProjects(d, list) {
    const out = [];
    for (const raw of Array.isArray(list) ? list : []) {
      if (!raw || typeof raw !== 'object') continue;
      d.nid++;
      const p = cleanProject(Object.assign({}, raw, { id: d.nid }));
      if (!p) { d.nid--; continue; }
      d.projects.push(p); out.push({ project: p, from: raw.id });
      d.cur = p.id;
    }
    return out;
  }
  function removeProject(d, id) {
    const i = d.projects.findIndex((p) => p.id === id);
    if (i < 0) return null;
    const [p] = d.projects.splice(i, 1);
    if (d.cur === id) d.cur = d.projects.length ? d.projects[Math.min(i, d.projects.length - 1)].id : 0;
    return p;
  }

  // ------------------------------------------------------------------ backups
  /** art: { "<projectId>/<panelId>": "data:image/jpeg;base64,..." } */
  function makeBackup(d, art, now) {
    return JSON.stringify({ app: 'folio', v: 1, saved: new Date(now || Date.now()).toISOString(), projects: d.projects, art: art || {} });
  }
  const DATA_URL = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const MAX_ART = 2.5 * 1024 * 1024;
  function readBackup(text) {
    let raw;
    try { raw = JSON.parse(text); } catch (e) { throw new Error("That file isn't a Folio backup (it isn't readable JSON)."); }
    if (!raw || raw.app !== 'folio' || !Array.isArray(raw.projects)) throw new Error("That file isn't a Folio backup.");
    const projects = [];
    let skipped = 0;
    for (const r of raw.projects.slice(0, LIMIT.projects)) { const p = cleanProject(r); if (p) projects.push(p); else skipped++; }
    const art = {};
    const src = raw.art && typeof raw.art === 'object' ? raw.art : {};
    for (const k of Object.keys(src)) if (/^\d+\/\d+$/.test(k) && typeof src[k] === 'string' && src[k].length <= MAX_ART && DATA_URL.test(src[k])) art[k] = src[k];
    return { projects, art, skipped };
  }

  // ------------------------------------------------------------------ beats, characters, places
  function addBeat(p, lane, t) {
    if (p.beats.length >= LIMIT.beats) return null;
    const b = { id: newId(p), lane: Math.max(0, Math.min(p.lanes.length - 1, lane | 0)), t: line(t, 120) || '', x: '', c: '', done: false };
    p.beats.push(b);
    return b;
  }
  /** Puts a beat in `lane` at position `index` among that lane's beats. */
  function moveBeat(p, id, lane, index) {
    const i = p.beats.findIndex((b) => b.id === id);
    if (i < 0 || lane < 0 || lane >= p.lanes.length) return false;
    const [b] = p.beats.splice(i, 1);
    b.lane = lane;
    const others = p.beats.filter((x) => x.lane === lane);
    const at = Math.max(0, Math.min(others.length, index | 0));
    if (at >= others.length) {
      const last = others.length ? p.beats.indexOf(others[others.length - 1]) + 1 : p.beats.length;
      p.beats.splice(last, 0, b);
    } else p.beats.splice(p.beats.indexOf(others[at]), 0, b);
    return true;
  }
  function addLane(p, name) { if (p.lanes.length >= LIMIT.lanes) return false; p.lanes.push(line(name, 60) || 'New column'); return true; }
  function removeLane(p, i) {
    if (p.lanes.length <= 1 || i < 0 || i >= p.lanes.length) return false;
    p.lanes.splice(i, 1);
    p.beats.forEach((b) => { if (b.lane === i) b.lane = Math.max(0, i - 1); else if (b.lane > i) b.lane--; });
    return true;
  }
  /** Adds the characters and places the script uses that are not in the lists yet. Returns how many were added. */
  function syncWorld(p) {
    let n = 0;
    const have = new Set(p.chars.map((c) => S.cleanName(c.name))), places = new Set(p.places.map((c) => c.name.toUpperCase().trim()));
    for (const name of S.characterNames(p.blocks)) if (!have.has(name) && p.chars.length < LIMIT.chars) { p.chars.push({ id: newId(p), name, role: '', x: '' }); have.add(name); n++; }
    for (const name of S.placeNames(p.blocks)) if (!places.has(name) && p.places.length < LIMIT.places) { p.places.push({ id: newId(p), name, x: '' }); places.add(name); n++; }
    return n;
  }

  // ------------------------------------------------------------------ storyboard panels
  function addPanel(p, scene, afterId) {
    if (p.panels.length >= LIMIT.panels) return null;
    const heads = S.scenes(p.blocks, p.fmt).map((s) => s.id);
    const n = { id: newId(p), scene: heads.includes(scene) ? scene : 0, shot: '', angle: '', move: '', dur: '', desc: '', sound: '', notes: '', link: '' };
    const i = p.panels.findIndex((x) => x.id === afterId);
    if (i >= 0) p.panels.splice(i + 1, 0, n); else p.panels.push(n);
    return n;
  }
  function movePanel(p, id, dir) {
    const i = p.panels.findIndex((x) => x.id === id), j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= p.panels.length) return false;
    [p.panels[i], p.panels[j]] = [p.panels[j], p.panels[i]];
    return true;
  }
  const removePanel = (p, id) => { const i = p.panels.findIndex((x) => x.id === id); if (i < 0) return null; return p.panels.splice(i, 1)[0]; };
  /** One panel for every scene that has none yet, with the first line of action as its description. Returns the panels made. */
  function panelsFromScenes(p) {
    const made = [];
    const have = new Set(p.panels.map((x) => x.scene));
    for (const s of S.scenes(p.blocks, p.fmt)) {
      if (have.has(s.id) || p.panels.length >= LIMIT.panels) continue;
      const first = p.blocks.slice(s.at + 1, s.end).find((b) => (p.fmt === 'av' ? b.t === 'row' && b.v : b.t === 'action' && b.x));
      const n = addPanel(p, s.id);
      if (!n) break;
      n.desc = first ? (p.fmt === 'av' ? first.v : first.x).replace(/\s+/g, ' ').slice(0, 200) : '';
      made.push(n);
    }
    // keep the panels in the order of their scenes (panels with no scene stay where they are, at the end)
    const order = new Map(S.scenes(p.blocks, p.fmt).map((s, i) => [s.id, i]));
    p.panels.sort((a, b) => (order.has(a.scene) ? order.get(a.scene) : 1e9) - (order.has(b.scene) ? order.get(b.scene) : 1e9));
    return made;
  }

  // ------------------------------------------------------------------ saved versions
  function saveVersion(p, name, now) {
    if (p.drafts.length >= LIMIT.drafts) p.drafts.sort((a, b) => a.at - b.at).shift();
    const d = { id: newId(p), name: line(name, 80) || 'Saved version', at: now || Date.now(), blocks: p.blocks.map((b) => Object.assign({}, b)) };
    p.drafts.push(d);
    p.drafts.sort((a, b) => b.at - a.at || b.id - a.id);
    return d;
  }
  /** Replaces the script with a saved version. The current script is kept first as its own saved version so nothing is lost. */
  function restoreVersion(p, id, now) {
    const d = p.drafts.find((x) => x.id === id);
    if (!d) return null;
    const keep = saveVersion(p, 'Before going back to "' + d.name + '"', now);
    p.blocks = d.blocks.map((b) => Object.assign({}, b));
    const heads = new Set(S.scenes(p.blocks, p.fmt).map((s) => s.id));
    p.panels.forEach((n) => { if (n.scene && !heads.has(n.scene)) n.scene = 0; });
    return keep;
  }
  const textOf = (b) => (b.t === 'row' ? 'ROW | ' + (b.v || '').replace(/\n/g, ' / ') + ' | ' + (b.a || '').replace(/\n/g, ' / ') : S.LABEL[b.t] + ' | ' + (b.x || '').replace(/\n/g, ' / '));
  /** Line by line differences between two scripts (oldBlocks → newBlocks): [{ op:'same'|'add'|'del', text }]. */
  function diff(oldBlocks, newBlocks) {
    const a = oldBlocks.map(textOf), b = newBlocks.map(textOf);
    let lo = 0;
    while (lo < a.length && lo < b.length && a[lo] === b[lo]) lo++;
    let ea = a.length, eb = b.length;
    while (ea > lo && eb > lo && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
    const A = a.slice(lo, ea), B = b.slice(lo, eb), out = [];
    for (let i = 0; i < lo; i++) out.push({ op: 'same', text: a[i] });
    if (A.length * B.length > 4e6) {                              // too big to compare finely: show it as one swap
      A.forEach((t) => out.push({ op: 'del', text: t })); B.forEach((t) => out.push({ op: 'add', text: t }));
    } else {
      const n = A.length, m = B.length, w = m + 1, L = new Uint16Array((n + 1) * w);
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * w + j] = A[i] === B[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
      let i = 0, j = 0;
      while (i < n && j < m) {
        if (A[i] === B[j]) { out.push({ op: 'same', text: A[i] }); i++; j++; }
        else if (L[(i + 1) * w + j] >= L[i * w + j + 1]) out.push({ op: 'del', text: A[i++] });
        else out.push({ op: 'add', text: B[j++] });
      }
      while (i < n) out.push({ op: 'del', text: A[i++] });
      while (j < m) out.push({ op: 'add', text: B[j++] });
    }
    for (let i = ea; i < a.length; i++) out.push({ op: 'same', text: a[i] });
    return out;
  }

  /** The file name for an export or backup: "The Lake - script.pdf". */
  const fileName = (p, what, ext) => ((line(p.title || p.name, 60) || 'Folio').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim() || 'Folio') + ' - ' + what + '.' + ext;

  return { SHOTS, ANGLES, MOVES, ASPECTS, COLORS, LIMIT, newId, cleanProject, cleanDrafts, load, serialize, getProject, create, addProjects, removeProject, makeBackup, readBackup,
    addBeat, moveBeat, addLane, removeLane, syncWorld, addPanel, movePanel, removePanel, panelsFromScenes, saveVersion, restoreVersion, diff, fileName };
});
