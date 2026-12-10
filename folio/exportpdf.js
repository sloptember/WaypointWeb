'use strict';
/* Folio's PDF exports: the script, the storyboard, the beat board and outline, or all of them in one file.
   Needs pdf.js (PDF) and script.js (Script). `art` is a map { panelId: { data:Uint8Array (a JPEG) } } for the storyboard pictures;
   a panel without a picture is printed as an empty frame (handy for drawing by hand).
   Paper: 'a4' or 'letter'. Everything is measured in points. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./pdf.js'), require('./script.js'));
  else root.ExportPDF = factory(root.PDF, root.Script);
})(typeof self !== 'undefined' ? self : this, function (PDF, S) {
  const PAPER = { letter: [612, 792], a4: [595.28, 841.89] };
  const ASPECT = { '16:9': 16 / 9, '2.39:1': 2.39, '4:3': 4 / 3, '1:1': 1, '9:16': 9 / 16, '4:5': 4 / 5 };
  const dims = (paper) => PAPER[paper] || PAPER.a4;
  const titleOf = (p) => (p.title && p.title.trim()) || p.name || 'Untitled';
  const upper = (s) => String(s || '').toUpperCase();

  // ------------------------------------------------------------------ the script
  const PITCH = 12;                                   // points per line, 6 lines to the inch
  function watermark(pg, text) {
    text = PDF.clean(text).replace(/\s+/g, ' ').trim();
    if (!text) return;
    const size = Math.min(96, 430 / Math.max(1, PDF.width(upper(text), 'HB', 1)));
    pg.text(pg.w / 2, pg.h / 2 + size * 0.3, upper(text), { font: 'HB', size, gray: 0.89, angle: 45, align: 'c' });
  }
  function titlePage(doc, p, o) {
    const [W, H] = dims(o.paper), pg = doc.page(W, H);
    if (o.watermark) watermark(pg, o.watermark);
    const cx = W / 2, size = 20, maxW = 400;
    const tl = PDF.wrap(upper(titleOf(p)), 'CB', size, maxW);
    let y = H * 0.36;
    for (const l of tl.slice(0, 4)) { pg.text(cx, y, l, { font: 'CB', size, align: 'c' }); y += size * 1.35; }
    y += 20;
    if (p.author && p.author.trim()) {
      pg.text(cx, y, p.fmt === 'av' ? 'by' : 'written by', { font: 'C', size: 12, align: 'c' }); y += 24;
      for (const l of PDF.wrap(p.author, 'C', 14, maxW).slice(0, 3)) { pg.text(cx, y, l, { font: 'C', size: 14, align: 'c' }); y += 20; }
    }
    const bottom = H - 90;
    if (p.contact && p.contact.trim()) {
      const cl = PDF.wrap(p.contact, 'C', 10, 230).slice(0, 6);
      cl.forEach((l, i) => pg.text(108, bottom - (cl.length - 1 - i) * 13, l, { font: 'C', size: 10 }));
    }
    if (p.draft && p.draft.trim()) {
      const dl = PDF.wrap(p.draft, 'C', 10, 200).slice(0, 3);
      dl.forEach((l, i) => pg.text(W - 108, bottom - (dl.length - 1 - i) * 13, l, { font: 'C', size: 10, align: 'r' }));
    }
  }
  function screenPages(doc, p, o) {
    const [W, H] = dims(o.paper), per = S.LINES[o.paper === 'letter' ? 'letter' : 'a4'];
    const lay = S.layoutScreen(p.blocks, { lines: per, sceneNumbers: !!o.sceneNumbers });
    const x0 = 108, y0 = (H - per * PITCH) / 2 + 6, cw = 7.2;
    lay.pages.forEach((lines, pi) => {
      const pg = doc.page(W, H);
      if (o.watermark) watermark(pg, o.watermark);
      if (pi > 0) pg.text(x0 + 60 * cw, y0 - 28, (pi + 1) + '.', { font: 'C', size: 12, align: 'r' });
      lines.forEach((l, i) => {
        if (!l.t) return;
        const y = y0 + i * PITCH + 9, x = x0 + (l.c || 0) * cw;
        pg.text(x, y, l.t, { font: l.k === 'scene' ? 'CB' : l.k === 'sfx' ? 'CI' : 'C', size: 12 });
        if (l.n) { pg.text(x0 - 14, y, String(l.n), { font: 'C', size: 12, align: 'r' }); pg.text(x0 + 60 * cw + 14, y, String(l.n), { font: 'C', size: 12 }); }
      });
    });
    return lay;
  }
  function avPages(doc, p, o) {
    const [W, H] = dims(o.paper), per = o.paper === 'letter' ? 50 : 54, size = 9.5, cw = 0.6 * size, cols = 40;
    const lay = S.layoutAV(p.blocks, { cw: cols, lines: per });
    const xL = 54, xR = xL + cols * cw + 24, y0 = 82;
    lay.pages.forEach((items, pi) => {
      const pg = doc.page(W, H);
      if (o.watermark) watermark(pg, o.watermark);
      pg.text(54, 44, titleOf(p), { font: 'C', size: 9, gray: 0.35 });
      pg.text(W - 54, 44, (pi + 1) + '.', { font: 'C', size: 10, align: 'r' });
      pg.text(xL, 70, 'VISUAL', { font: 'CB', size: 9 });
      pg.text(xR, 70, 'AUDIO', { font: 'CB', size: 9 });
      pg.line(54, 76, W - 54, 76, { gray: 0.4, w: 0.6 });
      pg.line(xR - 12, 76, xR - 12, y0 + per * PITCH, { gray: 0.8, w: 0.5 });
      let used = 0;
      for (const it of items) {
        if (it.k === 'sect') {
          pg.text(xL, y0 + (used + 1) * PITCH + 9, it.t, { font: 'CB', size: 10.5 });
          pg.line(xL, y0 + (used + 1) * PITCH + 14, W - 54, y0 + (used + 1) * PITCH + 14, { gray: 0.6, w: 0.5 });
        } else {
          it.v.forEach((l, j) => { if (l) pg.text(xL, y0 + (used + j) * PITCH + 9, l, { font: 'C', size }); });
          it.a.forEach((l, j) => { if (l) pg.text(xR, y0 + (used + j) * PITCH + 9, l, { font: 'C', size }); });
        }
        used += it.h;
      }
    });
    return lay;
  }
  /** Adds the script (title page + pages) to the document. Returns the layout, whose pageOf says where each block landed. */
  function addScript(doc, p, o) {
    if (o.titlePage !== false) titlePage(doc, p, o);
    return p.fmt === 'av' ? avPages(doc, p, o) : screenPages(doc, p, o);
  }

  // ------------------------------------------------------------------ the storyboard
  const sceneLabels = (p) => {
    const m = new Map();
    S.scenes(p.blocks, p.fmt).forEach((s, i) => m.set(s.id, 'Scene ' + (i + 1) + (s.text ? ' - ' + upper(s.text) : '')));
    return m;
  };
  function addStoryboard(doc, p, o) {
    const [pw, ph] = dims(o.paper), W = Math.max(pw, ph), H = Math.min(pw, ph);       // landscape
    const panels = (p.panels || []).slice();
    const asp = ASPECT[p.aspect] || ASPECT['16:9'], labels = sceneLabels(p);
    const mx = 36, top = 62, bot = 34, gx = 16, gy = 14, cols = 3, rows = 2;
    const cwid = (W - 2 * mx - gx * (cols - 1)) / cols, cellH = (H - top - bot - gy * (rows - 1)) / rows;
    const capLines = 6, capSize = 8, capPitch = 9.6, head = 12;
    const frameMaxH = cellH - head - capLines * capPitch - 8;
    let fw = cwid, fh = fw / asp;
    if (fh > frameMaxH) { fh = frameMaxH; fw = fh * asp; }
    const per = cols * rows, nPages = Math.max(1, Math.ceil(panels.length / per));
    for (let pi = 0; pi < nPages; pi++) {
      const pg = doc.page(W, H);
      if (o.watermark) watermark(pg, o.watermark);
      pg.text(mx, 38, titleOf(p), { font: 'HB', size: 13 });
      pg.text(mx, 52, 'Storyboard', { font: 'H', size: 9, gray: 0.4 });
      pg.text(W - mx, 38, 'Page ' + (pi + 1) + ' of ' + nPages, { font: 'H', size: 8, gray: 0.4, align: 'r' });
      pg.line(mx, 58, W - mx, 58, { gray: 0.7, w: 0.5 });
      if (!panels.length) pg.text(W / 2, H / 2, 'No panels yet.', { font: 'HI', size: 12, gray: 0.5, align: 'c' });
      for (let k = 0; k < per; k++) {
        const idx = pi * per + k, pn = panels[idx];
        if (!pn) break;
        const cx = mx + (k % cols) * (cwid + gx), cy = top + Math.floor(k / cols) * (cellH + gy);
        pg.text(cx, cy + 9, String(idx + 1), { font: 'HB', size: 10 });
        const lab = labels.get(pn.scene) || '';
        if (lab) pg.text(cx + cwid, cy + 9, PDF.fit(lab, 'H', 7, cwid - 24), { font: 'H', size: 7, gray: 0.4, align: 'r' });
        const fx = cx + (cwid - fw) / 2, fy = cy + head;
        const img = o.imgs && o.imgs.get(pn.id);
        pg.rect(fx, fy, fw, fh, { fill: 1, stroke: 0.25, w: 0.75 });
        if (img) pg.image(img, fx, fy, fw, fh);
        pg.rect(fx, fy, fw, fh, { stroke: 0.25, w: 0.75 });
        const tech = [pn.shot, pn.angle, pn.move].filter((x) => x && x !== '-').join(' / ') + (pn.dur ? '  (' + pn.dur + 's)' : '');
        const cap = [];
        if (tech) cap.push({ t: tech, f: 'HB' });
        if (pn.desc) PDF.wrap(pn.desc, 'H', capSize, cwid).forEach((l) => cap.push({ t: l, f: 'H' }));
        if (pn.sound) PDF.wrap('Audio: ' + pn.sound, 'HI', capSize, cwid).forEach((l) => cap.push({ t: l, f: 'HI' }));
        if (pn.notes) PDF.wrap('Note: ' + pn.notes, 'HI', capSize, cwid).forEach((l) => cap.push({ t: l, f: 'HI', g: 0.4 }));
        const shown = cap.slice(0, capLines);
        if (cap.length > capLines) shown[capLines - 1] = { t: PDF.fit(shown[capLines - 1].t + ' ...', shown[capLines - 1].f, capSize, cwid), f: shown[capLines - 1].f };
        shown.forEach((l, i) => pg.text(cx, fy + fh + 11 + i * capPitch, l.t, { font: l.f, size: capSize, gray: l.g || 0 }));
      }
    }
  }

  // ------------------------------------------------------------------ the beat board and outline (text that flows over pages)
  class Flow {
    constructor(doc, p, o, label) {
      this.doc = doc; this.p = p; this.o = o; this.label = label;
      [this.W, this.H] = dims(o.paper);
      this.mx = 56; this.top = 70; this.bottom = this.H - 56; this.n = 0; this.pg = null; this.y = 0;
      this.newPage();
    }
    newPage() {
      this.pg = this.doc.page(this.W, this.H); this.n++;
      if (this.o.watermark) watermark(this.pg, this.o.watermark);
      this.pg.text(this.mx, 38, titleOf(this.p), { font: 'HB', size: 10, gray: 0.3 });
      this.pg.text(this.W - this.mx, 38, this.label + ' - page ' + this.n, { font: 'H', size: 8, gray: 0.45, align: 'r' });
      this.pg.line(this.mx, 46, this.W - this.mx, 46, { gray: 0.75, w: 0.5 });
      this.y = this.top;
    }
    need(h) { if (this.y + h > this.bottom) this.newPage(); }
    space(h) { this.y += h; }
    get width() { return this.W - 2 * this.mx; }
    big(text) { this.need(40); this.pg.text(this.mx, this.y + 18, text, { font: 'HB', size: 20 }); this.y += 32; }
    heading(text, sub) {
      this.need(46); this.y += 8;
      this.pg.text(this.mx, this.y + 12, text, { font: 'HB', size: 13 });
      if (sub) this.pg.text(this.W - this.mx, this.y + 12, sub, { font: 'H', size: 9, gray: 0.45, align: 'r' });
      this.pg.line(this.mx, this.y + 18, this.W - this.mx, this.y + 18, { gray: 0.6, w: 0.6 });
      this.y += 28;
    }
    /** A block of wrapped text; keeps the first lines together with `keep` lines of what follows. */
    para(text, f, size, o) {
      o = o || {}; const ind = o.indent || 0, pitch = size * 1.35;
      const ls = PDF.wrap(text, f, size, this.width - ind);
      ls.forEach((l, i) => {
        if (i === 0 || this.y + pitch > this.bottom) this.need(pitch * Math.min(ls.length, 2));
        if (l) this.pg.text(this.mx + ind, this.y + size, l, { font: f, size, gray: o.gray || 0 });
        this.y += pitch;
      });
    }
    item(title, text, o) {
      o = o || {};
      const tl = PDF.wrap(title, 'HB', 10, this.width - 14), xl = text ? PDF.wrap(text, 'H', 9.5, this.width - 14) : [];
      this.need(tl.length * 13.5 + Math.min(xl.length, 2) * 12.8 + 6);
      this.pg.rect(this.mx, this.y + 3, 4, 4, { fill: 0.35 });
      tl.forEach((l, i) => { this.pg.text(this.mx + 14, this.y + 10 + i * 13.5, l, { font: 'HB', size: 10 }); });
      if (o.right) this.pg.text(this.W - this.mx, this.y + 10, o.right, { font: 'H', size: 9, gray: 0.45, align: 'r' });
      this.y += tl.length * 13.5;
      xl.forEach((l) => { this.need(12.8); if (l) this.pg.text(this.mx + 14, this.y + 9, l, { font: 'H', size: 9.5, gray: 0.2 }); this.y += 12.8; });
      this.y += 6;
    }
  }
  const firstWords = (text, n) => { const t = String(text || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '...' : t; };
  /** `lay` (optional) is the script layout, so scenes can say which page they are on. */
  function addOutline(doc, p, o, lay) {
    const f = new Flow(doc, p, o, 'Beats and outline');
    f.big(titleOf(p));
    const bits = [];
    if (p.author) bits.push('by ' + p.author);
    if (p.kind) bits.push(p.kind);
    if (bits.length) f.para(bits.join('  -  '), 'H', 10, { gray: 0.4 });
    const beats = p.beats || [], lanes = p.lanes && p.lanes.length ? p.lanes : [''];
    if (beats.length) {
      f.heading('Beat board', beats.length + (beats.length === 1 ? ' beat' : ' beats'));
      lanes.forEach((ln, li) => {
        const mine = beats.filter((b) => (b.lane | 0) === li);
        if (!mine.length) return;
        if (ln) { f.need(34); f.para(upper(ln), 'HB', 9, { gray: 0.45 }); f.space(2); }
        mine.forEach((b) => f.item((b.done ? '[x] ' : '') + (b.t || 'Untitled beat'), b.x));
        f.space(4);
      });
    }
    const sc = S.scenes(p.blocks, p.fmt);
    if (sc.length) {
      f.heading(p.fmt === 'av' ? 'Sections' : 'Scenes', sc.length + (lay ? ' - ' + lay.pages.length + (lay.pages.length === 1 ? ' page' : ' pages') : ''));
      sc.forEach((s, i) => {
        const inside = p.blocks.slice(s.at + 1, s.end);
        const first = p.fmt === 'av' ? inside.find((b) => b.t === 'row' && (b.v || b.a)) : inside.find((b) => b.t === 'action' && b.x);
        const sum = first ? firstWords(p.fmt === 'av' ? (first.v || first.a) : first.x, 150) : '';
        const pageNo = lay && lay.pageOf[s.id] ? 'page ' + (lay.pageOf[s.id]) : '';
        f.item((i + 1) + '.  ' + (upper(s.text) || 'UNTITLED'), sum, { right: pageNo });
      });
    }
    const chars = p.chars || [];
    if (chars.length) {
      f.heading('Characters', String(chars.length));
      chars.forEach((c) => f.item(c.name || 'Unnamed', [c.role, c.x].filter(Boolean).join(' - ')));
    }
    const places = p.places || [];
    if (places.length) {
      f.heading('Locations', String(places.length));
      places.forEach((c) => f.item(c.name || 'Unnamed', c.x));
    }
    if (!beats.length && !sc.length && !chars.length && !places.length) f.para('Nothing here yet.', 'HI', 11, { gray: 0.5 });
  }

  // ------------------------------------------------------------------ putting it together
  /** what: array of 'script' | 'storyboard' | 'outline' ('full' = all, in that order of reading: outline, script, storyboard).
      opt: { paper:'a4'|'letter', sceneNumbers, watermark, titlePage, imgs: Map(panelId -> image handle) | art: { panelId: {data} } }
      Returns Uint8Array. */
  function build(project, what, opt) {
    opt = Object.assign({ paper: 'a4' }, opt || {});
    if (!PAPER[opt.paper]) opt.paper = 'a4';
    if (typeof what === 'string') what = what === 'full' ? ['outline', 'script', 'storyboard'] : [what];
    const doc = new PDF.Doc({ title: titleOf(project), author: project.author || '', date: opt.date });
    const imgs = new Map();
    if (what.includes('storyboard') && opt.art) {
      for (const pn of project.panels || []) {
        const a = opt.art[pn.id];
        const h = a && a.data ? doc.addImage(a.data) : null;
        if (h) imgs.set(pn.id, h);
      }
    }
    opt.imgs = imgs;
    const per = opt.paper === 'letter' ? 'letter' : 'a4';
    const needLay = what.includes('outline') && project.fmt !== 'av';
    let lay = null;
    if (what.includes('script') && what.includes('outline')) {
      lay = project.fmt === 'av' ? S.layoutAV(project.blocks, { cw: 40, lines: opt.paper === 'letter' ? 50 : 54 }) : S.layoutScreen(project.blocks, { lines: S.LINES[per], sceneNumbers: !!opt.sceneNumbers });
    } else if (what.includes('outline')) {
      lay = project.fmt === 'av' ? null : (needLay ? S.layoutScreen(project.blocks, { lines: S.LINES[per] }) : null);
    }
    if (what.includes('outline')) addOutline(doc, project, opt, lay);
    if (what.includes('script')) addScript(doc, project, opt);
    if (what.includes('storyboard')) addStoryboard(doc, project, opt);
    return doc.build();
  }
  return { build, addScript, addStoryboard, addOutline, PAPER, ASPECT };
});
