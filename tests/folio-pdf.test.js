'use strict';
/* Folio's PDF writer and exports. Run: npm test */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const PDF = require('../folio/pdf.js'), S = require('../folio/script.js'), X = require('../folio/exportpdf.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };
const latin = (u8) => Buffer.from(u8).toString('latin1');

// --- text helpers
ok(PDF.clean('a“b” — é 中') === 'a\u0093b\u0094 \u0097 é ?', 'text is turned into WinAnsi');
ok(PDF.clean(PDF.clean('“q” …')) === PDF.clean('“q” …'), 'cleaning twice changes nothing');
ok(PDF.clean('x\u{1F600}y') === 'x?y', 'an emoji becomes one question mark');
ok(PDF.clean(null) === '' && PDF.clean(undefined) === '', 'nothing in, nothing out');
ok(PDF.width('abcd', 'C', 10) === 24, 'Courier is 0.6 em a character');
ok(PDF.width('i', 'H', 1000) === 222 && PDF.width('W', 'HB', 1000) === 944, 'Helvetica widths are used');
const w1 = PDF.wrap('one two three four five six seven', 'H', 10, 60);
ok(w1.length > 2 && w1.every((l) => PDF.width(l, 'H', 10) <= 60), 'wrapping keeps every line inside the width');
ok(PDF.wrap('a\n\nb', 'H', 10, 100).join('|') === 'a||b', 'the writer\'s own breaks are kept');
ok(PDF.wrap('supercalifragilisticexpialidocious', 'C', 10, 60).every((l) => l.length <= 10), 'a word too wide is cut');
ok(PDF.fit('short', 'H', 10, 200) === 'short' && PDF.width(PDF.fit('a very long line of text that cannot fit', 'H', 10, 80), 'H', 10) <= 80, 'fit shortens with dots');

// --- the writer
const jpg = (() => { const t = path.join(os.tmpdir(), 'folio-t.jpg'); try { cp.execFileSync('python3', ['-c', "from PIL import Image;Image.new('RGB',(40,30),(200,30,30)).save('" + t + "',quality=70)"]); return new Uint8Array(fs.readFileSync(t)); } catch (e) { return null; } })();
if (jpg) { const inf = PDF.jpegInfo(jpg); ok(inf && inf.w === 40 && inf.h === 30 && inf.n === 3, 'a JPEG is measured'); }
ok(PDF.jpegInfo(new Uint8Array([1, 2, 3, 4])) === null && PDF.jpegInfo(null) === null, 'something that is not a JPEG is refused');
const d = new PDF.Doc({ title: 'T (1)', author: 'A\\B' });
const pg = d.page(612, 792);
pg.text(100, 100, 'Hello (there) \\ “you”', { font: 'C', size: 12 }).rect(10, 10, 50, 20, { fill: 0.9, stroke: 0 }).line(0, 0, 10, 10).text(300, 400, 'DRAFT', { font: 'HB', size: 80, gray: 0.9, angle: 45, align: 'c' });
if (jpg) { const im = d.addImage(jpg); pg.image(im, 20, 40, 80, 60); }
ok(d.addImage(new Uint8Array([0, 1])) === null, 'a bad picture is skipped');
d.page(300, 300);
const bytes = d.build(), txt = latin(bytes);
ok(txt.startsWith('%PDF-1.4') && txt.trimEnd().endsWith('%%EOF'), 'the file starts and ends like a PDF');
ok((txt.match(/\/Type \/Page /g) || []).length === 2 && /\/Count 2/.test(txt), 'two pages');
ok(txt.includes('(Hello \\(there\\) \\\\ \u0093you\u0094)'), 'brackets and backslashes are escaped');
ok(/\/Title \(T \(1\)\)/.test(txt.replace(/\\\(/g, '(').replace(/\\\)/g, ')')) || txt.includes('/Title (T \\(1\\))'), 'the title is stored');
const sx = Number(/startxref\n(\d+)/.exec(txt)[1]);
ok(txt.slice(sx, sx + 4) === 'xref', 'startxref points at the table');
let good = true;
const xr = txt.slice(sx).split('\n'), cnt = Number(xr[1].split(' ')[1]);
for (let n = 1; n < cnt; n++) { const off = Number(xr[2 + n].slice(0, 10)); if (txt.slice(off, off + String(n).length + 6) !== n + ' 0 obj') good = false; }
ok(good, 'every entry in the xref table points at its object');
ok(new PDF.Doc().build().length > 100, 'an empty document still builds (one blank page)');
const haveQ = (() => { try { cp.execFileSync('qpdf', ['--version']); return true; } catch (e) { return false; } })();
if (haveQ) { const f = path.join(os.tmpdir(), 'folio-w.pdf'); fs.writeFileSync(f, bytes); let r = ''; try { r = cp.execFileSync('qpdf', ['--check', f]).toString(); } catch (e) { r = String(e.stdout || e); } ok(/No syntax or stream encoding errors/.test(r), 'qpdf finds the writer\'s file sound'); }

// --- the exports
let id = 0;
const B = (t, x) => ({ id: ++id, t, x });
const blocks = [B('scene', 'int. cafe - day'), B('action', 'Rain taps the window.'), B('char', 'maya'), B('dial', 'Are you there?'), B('scene', 'ext. lake - night'), B('action', 'Fog.')];
for (let i = 0; i < 40; i++) blocks.push(B('char', 'omar'), B('dial', 'Line ' + i + ' that is long enough to make the script run to several pages, honest.'));
const sc = S.scenes(blocks, 'screenplay');
const proj = { name: 'The Lake', title: 'The Lake', author: 'A. Writer', contact: 'a@b.com', draft: 'Draft 1', fmt: 'screenplay', kind: 'Short film', blocks, aspect: '16:9',
  beats: [{ id: 1, lane: 0, t: 'Open', x: 'Maya waits.' }], lanes: ['Act 1'], chars: [{ id: 1, name: 'MAYA', role: 'Lead', x: 'patient' }], places: [{ id: 1, name: 'CAFE', x: 'green door' }],
  panels: Array.from({ length: 7 }, (_, i) => ({ id: i + 1, scene: sc[i % 2].id, shot: 'Wide', angle: 'Low', move: 'Pan', dur: 3, desc: 'A wide look at the cafe.', sound: 'Rain', notes: 'hold' })) };
const pagesOf = (b) => (latin(b).match(/\/Type \/Page /g) || []).length;
const lay = S.layoutScreen(blocks, { lines: S.LINES.a4 });
const a4 = X.build(proj, ['script'], { paper: 'a4' });
ok(pagesOf(a4) === lay.pages.length + 1, 'script PDF: a title page plus one PDF page for each script page');
ok(/\/MediaBox \[0 0 595\.28 841\.89\]/.test(latin(a4)), 'A4 is A4');
const lt = X.build(proj, ['script'], { paper: 'letter' });
ok(/\/MediaBox \[0 0 612 792\]/.test(latin(lt)) && pagesOf(lt) >= pagesOf(a4), 'Letter is Letter (and holds fewer lines, so never fewer pages)');
ok(pagesOf(X.build(proj, 'script', { titlePage: false })) === lay.pages.length, 'the title page can be left out');
const t1 = latin(a4);
ok(t1.includes('(THE LAKE)') && t1.includes('(written by)') && t1.includes('(A. Writer)') && t1.includes('(INT. CAFE - DAY)'), 'title, author and the scene heading are on the pages');
ok(/\(2\.\)/.test(t1) && !/\(1\.\) Tj/.test(t1), 'page numbers start on page 2');
const wm = latin(X.build(proj, ['script'], { paper: 'a4', watermark: 'Confidential' }));
ok(wm.includes('(CONFIDENTIAL)') && /0\.707 0\.707 -0\.707 0\.707/.test(wm), 'a watermark is drawn on a slant');
ok(latin(X.build(proj, ['script'], { sceneNumbers: true })).includes('(1) Tj'), 'scene numbers can be printed');
const sb = X.build(proj, ['storyboard'], { paper: 'a4' });
ok(pagesOf(sb) === 2 && /\/MediaBox \[0 0 841\.89 595\.28\]/.test(latin(sb)), 'storyboard: six panels a landscape page, so seven take two');
ok(pagesOf(X.build(Object.assign({}, proj, { panels: [] }), ['storyboard'])) === 1 && latin(X.build(Object.assign({}, proj, { panels: [] }), ['storyboard'])).includes('(No panels yet.)'), 'storyboard with no panels still gives one page');
if (jpg) {
  const art = {}; proj.panels.forEach((p) => { art[p.id] = { data: jpg }; });
  const sbi = latin(X.build(proj, ['storyboard'], { paper: 'a4', art }));
  ok((sbi.match(/\/Subtype \/Image/g) || []).length === 7 && /\/Filter \/DCTDecode/.test(sbi), 'each panel picture is embedded as a JPEG');
  ok((latin(X.build(proj, ['storyboard'], { paper: 'a4', art: { 1: { data: new Uint8Array([9, 9]) } } })).match(/\/Subtype \/Image/g) || []).length === 0, 'a broken picture leaves an empty frame');
}
const ol = latin(X.build(proj, ['outline'], { paper: 'a4' }));
ok(ol.includes('(Beat board)') && ol.includes('(Open)') && ol.includes('(MAYA)') && ol.includes('(CAFE)') && ol.includes('(1. INT. CAFE - DAY)'), 'outline lists beats, scenes, characters and locations');
ok(/\(page 1\)/.test(ol), 'each scene says which page it is on');
const full = X.build(proj, 'full', { paper: 'a4' });
ok(pagesOf(full) === pagesOf(X.build(proj, ['outline'])) + pagesOf(a4) + pagesOf(sb), 'the full package is outline, script and storyboard together');
const av = Object.assign({}, proj, { fmt: 'av', blocks: [{ id: 1, t: 'sect', x: 'Intro' }, { id: 2, t: 'row', v: 'Host on camera', a: 'Welcome back!' }, { id: 3, t: 'note', x: 'never printed' }] });
const avt = latin(X.build(av, ['script']));
ok(avt.includes('(VISUAL)') && avt.includes('(AUDIO)') && avt.includes('(Host on camera)') && avt.includes('(Welcome back!)') && !avt.includes('never printed'), 'two-column script prints both columns and no notes');
ok(!latin(X.build(proj, ['script'])).includes('never'), 'sanity');
const empty = X.build({ name: '', fmt: 'screenplay', blocks: [] }, 'full', {});
ok(empty.length > 500 && latin(empty).includes('(Untitled'), 'a project with nothing in it still exports');
ok(X.build(proj, ['script'], { paper: 'nonsense' }).length > 1000, 'an unknown paper falls back to A4');
const nasty = Object.assign({}, proj, { title: '(\\)中', blocks: [B('scene', 'int. (x) \\ y - day'), B('action', 'a\u0000b\u{1F600}')] });
ok(X.build(nasty, 'full', {}).length > 500, 'odd characters in the text do not break the file');
if (haveQ) { const f = path.join(os.tmpdir(), 'folio-f.pdf'); fs.writeFileSync(f, full); let r = ''; try { r = cp.execFileSync('qpdf', ['--check', f]).toString(); } catch (e) { r = String(e.stdout || e); } ok(/No syntax or stream encoding errors/.test(r), 'qpdf finds the full package sound'); }

console.log('folio pdf: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
