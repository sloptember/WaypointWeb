'use strict';
/* A small PDF writer for Folio. No library: just the parts of PDF that scripts, storyboards and outlines need.
     - pages of any size, text in the built-in Courier and Helvetica families (so nothing has to be embedded),
     - lines, rectangles, rotated text (for a watermark) and JPEG pictures.
   Text is written in WinAnsi (Windows Latin-1): English, accents and the usual punctuation work; anything else
   becomes "?". `clean()` does that change (a picture-character such as an emoji becomes one "?"), so always wrap the cleaned text.
   Coordinates are in points (1/72 inch) measured from the TOP-left of the page, which is easier to think in. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PDF = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const FONTS = { C: 'Courier', CB: 'Courier-Bold', CI: 'Courier-Oblique', CBI: 'Courier-BoldOblique', H: 'Helvetica', HB: 'Helvetica-Bold', HI: 'Helvetica-Oblique' };
  const FONT_KEYS = Object.keys(FONTS);

  // Helvetica widths (thousandths of an em) for characters 32..126 from Adobe's metrics.
  const HW = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const HBW = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611,
    975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556,
    333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];

  const CP1252 = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C,
    0x017D: 0x8E, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C,
    0x017E: 0x9E, 0x0178: 0x9F };
  /** Text the PDF can show, one character for one (so lengths stay the same). Returns a string of code points 0..255. */
  function clean(s) {
    s = String(s === undefined || s === null ? '' : s);
    let o = '';
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c === 10 || c === 9) { o += String.fromCharCode(c); continue; }
      if (c < 32) o += ' ';
      else if (c < 127) o += s[i];
      else if (c === 127) o += ' ';
      else if (c >= 0x80 && c <= 0x9F) o += s[i];                  // already WinAnsi (so cleaning twice changes nothing)
      else if (c >= 0xA0 && c <= 0xFF) o += s[i];
      else if (CP1252[c]) o += String.fromCharCode(CP1252[c]);
      else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length && s.charCodeAt(i + 1) >= 0xDC00 && s.charCodeAt(i + 1) <= 0xDFFF) { o += '?'; i++; }   // an emoji is one "?"
      else o += '?';
    }
    return o;
  }
  /** How wide `s` is when set in `font` at `size` points. */
  function width(s, font, size) {
    s = String(s);
    if (font[0] === 'C') return s.length * 0.6 * size;
    const t = font === 'HB' ? HBW : HW;
    let w = 0;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); w += c >= 32 && c <= 126 ? t[c - 32] : 556; }
    return (w * size) / 1000;
  }
  /** Breaks text into lines no wider than maxW (points). Keeps the writer's own line breaks. */
  function wrap(text, font, size, maxW) {
    const out = [];
    for (const para of clean(text).split('\n')) {
      if (!para.trim()) { out.push(''); continue; }
      let line = '';
      for (let w of para.split(/ +/)) {
        if (!w) continue;
        while (width(w, font, size) > maxW && w.length > 1) {            // a word wider than the line is cut
          let n = w.length - 1;
          while (n > 1 && width(w.slice(0, n), font, size) > maxW) n--;
          if (line) { out.push(line); line = ''; }
          out.push(w.slice(0, n)); w = w.slice(n);
        }
        if (!line) line = w;
        else if (width(line + ' ' + w, font, size) <= maxW) line += ' ' + w;
        else { out.push(line); line = w; }
      }
      if (line) out.push(line);
    }
    return out.length ? out : [''];
  }
  /** Shortens one line with "..." so it fits in maxW. */
  function fit(s, font, size, maxW) {
    s = clean(s);
    if (width(s, font, size) <= maxW) return s;
    while (s.length > 1 && width(s + '...', font, size) > maxW) s = s.slice(0, -1);
    return s.replace(/\s+$/, '') + '...';
  }

  const esc = (s) => s.replace(/[\\()]/g, '\\$&').replace(/\r/g, '\\r');
  const num = (n) => { const v = Math.round(n * 1000) / 1000; return String(Object.is(v, -0) ? 0 : v); };
  const u8 = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
  const col = (o, key) => {                       // colour operators: gray number or [r,g,b] (0..1)
    const c = o && o[key];
    if (c === undefined || c === null) return '';
    const stroke = key === 'stroke' || key === 'line';
    if (Array.isArray(c)) return c.map(num).join(' ') + (stroke ? ' RG ' : ' rg ');
    return num(c) + (stroke ? ' G ' : ' g ');
  };

  /** Finds the size and colour kind of a JPEG file's bytes. Returns null if it does not look like a JPEG. */
  function jpegInfo(b) {
    if (!b || b.length < 4 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xFF) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
      const len = (b[i + 2] << 8) | b[i + 3];
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
        const h = (b[i + 5] << 8) | b[i + 6], w = (b[i + 7] << 8) | b[i + 8], n = b[i + 9];
        return w > 0 && h > 0 && (n === 1 || n === 3 || n === 4) ? { w, h, n } : null;
      }
      if (len < 2) return null;
      i += 2 + len;
    }
    return null;
  }

  class Page {
    constructor(doc, w, h) { this.doc = doc; this.w = w; this.h = h; this.ops = []; this.used = new Set(); }
    /** Text with its baseline at y. o: { font:'C', size:12, gray|rgb, angle (degrees, counter-clockwise), align:'l'|'r'|'c' (about x) }. */
    text(x, y, s, o) {
      o = o || {};
      const font = FONTS[o.font] ? o.font : 'C', size = o.size || 12;
      s = clean(s).replace(/[\n\t]/g, ' ');
      if (!s) return this;
      const wd = width(s, font, size);
      if (o.align === 'r') x -= wd; else if (o.align === 'c') x -= wd / 2;
      const a = ((o.angle || 0) * Math.PI) / 180, c = Math.cos(a), si = Math.sin(a);
      this.ops.push('q ' + (o.rgb ? col({ f: o.rgb }, 'f') : col({ f: o.gray === undefined ? 0 : o.gray }, 'f')) +
        'BT /' + font + ' ' + num(size) + ' Tf ' + [c, si, -si, c, x, this.h - y].map(num).join(' ') + ' Tm (' + esc(s) + ') Tj ET Q');
      return this;
    }
    line(x1, y1, x2, y2, o) {
      o = o || {};
      this.ops.push('q ' + col({ line: o.gray === undefined && !o.rgb ? 0 : (o.rgb || o.gray) }, 'line') + num(o.w === undefined ? 0.75 : o.w) + ' w ' + (o.dash ? '[' + o.dash.map(num).join(' ') + '] 0 d ' : '') +
        num(x1) + ' ' + num(this.h - y1) + ' m ' + num(x2) + ' ' + num(this.h - y2) + ' l S Q');
      return this;
    }
    /** A rectangle from its top-left corner. o: { fill, stroke (gray or [r,g,b]), w }. */
    rect(x, y, w, h, o) {
      o = o || {};
      const f = o.fill !== undefined && o.fill !== null, s = o.stroke !== undefined && o.stroke !== null;
      if (!f && !s) return this;
      this.ops.push('q ' + (f ? col(o, 'fill') : '') + (s ? col(o, 'stroke') + num(o.w === undefined ? 0.75 : o.w) + ' w ' : '') +
        num(x) + ' ' + num(this.h - y - h) + ' ' + num(w) + ' ' + num(h) + ' re ' + (f && s ? 'B' : f ? 'f' : 'S') + ' Q');
      return this;
    }
    /** A JPEG from its top-left corner, drawn w by h points. `img` is what Doc.addImage returned. */
    image(img, x, y, w, h) {
      if (!img) return this;
      this.used.add(img.index);
      this.ops.push('q ' + num(w) + ' 0 0 ' + num(h) + ' ' + num(x) + ' ' + num(this.h - y - h) + ' cm /Im' + img.index + ' Do Q');
      return this;
    }
  }

  class Doc {
    constructor(info) { this.info = info || {}; this.pages = []; this.images = []; }
    page(w, h) { const p = new Page(this, w, h); this.pages.push(p); return p; }
    /** Adds a JPEG (Uint8Array) once and returns a handle for Page.image, or null if the bytes are not a usable JPEG. */
    addImage(bytes) {
      const inf = jpegInfo(bytes);
      if (!inf) return null;
      const img = { index: this.images.length, bytes, w: inf.w, h: inf.h, n: inf.n };
      this.images.push(img);
      return img;
    }
    /** The finished file as bytes. */
    build() {
      const parts = [], offsets = [];
      let pos = 0;
      const add = (x) => { const b = typeof x === 'string' ? u8(x) : x; parts.push(b); pos += b.length; };
      const obj = (n, body, stream) => {
        offsets[n] = pos;
        add(n + ' 0 obj\n' + body + (stream ? '\nstream\n' : '\n'));
        if (stream) { add(stream); add('\nendstream\n'); }
        add('endobj\n');
      };
      const nPages = this.pages.length || 1;
      if (!this.pages.length) this.page(612, 792);
      // numbering: 1 catalog, 2 pages, 3.. fonts, then info, images, then (page, contents) pairs
      const fontNo = {}; FONT_KEYS.forEach((k, i) => { fontNo[k] = 3 + i; });
      const infoNo = 3 + FONT_KEYS.length, imgNo = (i) => infoNo + 1 + i, firstPage = infoNo + 1 + this.images.length;
      const pageNo = (i) => firstPage + i * 2;
      add('%PDF-1.4\n%âãÏÓ\n');
      obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, '<< /Type /Pages /Count ' + this.pages.length + ' /Kids [' + this.pages.map((_, i) => pageNo(i) + ' 0 R').join(' ') + '] >>');
      FONT_KEYS.forEach((k) => obj(fontNo[k], '<< /Type /Font /Subtype /Type1 /BaseFont /' + FONTS[k] + ' /Encoding /WinAnsiEncoding >>'));
      const d = this.info.date instanceof Date ? this.info.date : new Date(), p2 = (n) => String(n).padStart(2, '0');
      const stamp = 'D:' + d.getUTCFullYear() + p2(d.getUTCMonth() + 1) + p2(d.getUTCDate()) + p2(d.getUTCHours()) + p2(d.getUTCMinutes()) + p2(d.getUTCSeconds()) + 'Z';
      obj(infoNo, '<< /Title (' + esc(clean(this.info.title || 'Untitled').replace(/\n/g, ' ')) + ') /Author (' + esc(clean(this.info.author || '').replace(/\n/g, ' ')) + ') /Producer (Folio) /CreationDate (' + stamp + ') >>');
      this.images.forEach((im, i) => {
        const cs = im.n === 1 ? '/DeviceGray' : im.n === 4 ? '/DeviceCMYK /Decode [1 0 1 0 1 0 1 0]' : '/DeviceRGB';
        obj(imgNo(i), '<< /Type /XObject /Subtype /Image /Width ' + im.w + ' /Height ' + im.h + ' /ColorSpace ' + cs + ' /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.bytes.length + ' >>', im.bytes);
      });
      this.pages.forEach((pg, i) => {
        const content = u8(pg.ops.join('\n'));
        const fonts = FONT_KEYS.map((k) => '/' + k + ' ' + fontNo[k] + ' 0 R').join(' ');
        const xs = [...pg.used].sort((a, b) => a - b).map((k) => '/Im' + k + ' ' + imgNo(k) + ' 0 R').join(' ');
        obj(pageNo(i), '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(pg.w) + ' ' + num(pg.h) + '] /Resources << /Font << ' + fonts + ' >>' + (xs ? ' /XObject << ' + xs + ' >>' : '') + ' >> /Contents ' + (pageNo(i) + 1) + ' 0 R >>');
        obj(pageNo(i) + 1, '<< /Length ' + content.length + ' >>', content);
      });
      const total = firstPage + this.pages.length * 2;
      const xref = pos;
      let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
      for (let n = 1; n < total; n++) x += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
      add(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R /Info ' + infoNo + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
      const out = new Uint8Array(pos);
      let o = 0;
      for (const p of parts) { out.set(p, o); o += p.length; }
      void nPages;
      return out;
    }
  }
  return { Doc, clean, width, wrap, fit, jpegInfo, FONTS };
});
