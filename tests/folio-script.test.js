'use strict';
/* Folio's script rules: blocks, scenes, page layout, stats, Fountain. Run: npm test */
const S = require('../folio/script.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
let id = 0;
const B = (t, x) => ({ id: ++id, t, x });
const proj = (blocks, fmt) => ({ fmt: fmt || 'screenplay', blocks, title: 'T', author: 'A' });

// --- blocks
ok(S.cleanBlock({ id: 1, t: 'dial', x: 'hi' }, 'screenplay').t === 'dial', 'a normal block is kept');
ok(S.cleanBlock({ id: 1, t: 'row', x: 'hi' }, 'screenplay').t === 'action', 'a kind this format does not have becomes action');
ok(S.cleanBlock({ id: 1, t: 'scene', x: 'x' }, 'av').t === 'row', '...or a row in the two-column format');
ok(S.cleanBlock({ id: 1, t: 'row', v: 'a', a: 'b' }, 'av').a === 'b', 'rows keep both columns');
ok(S.cleanBlock({ id: 0, t: 'action', x: '' }, 'screenplay') === null && S.cleanBlock(null, 'screenplay') === null && S.cleanBlock({ id: 'x' }, 'screenplay') === null, 'blocks without a proper number are dropped');
ok(S.cleanBlock({ id: 3, t: 'action', x: 'a\u0000b\r\nc' }, 'screenplay').x === 'ab\nc', 'control characters are removed, line breaks tidied');
ok(S.cleanBlock({ id: 3, t: 'action', x: 'z'.repeat(9000) }, 'screenplay').x.length === S.MAXTEXT, 'a block has a size limit');
ok(S.nextType('screenplay', 'scene') === 'action' && S.nextType('screenplay', 'char') === 'dial' && S.nextType('screenplay', 'dial') === 'action' && S.nextType('screenplay', 'trans') === 'scene', 'Enter starts the usual next kind');
ok(S.nextType('audio', 'dial') === 'char' && S.nextType('av', 'sect') === 'row', 'audio drama goes dialogue → character; sections are followed by rows');
ok(S.cycleType('screenplay', 'action', 1) === 'char' && S.cycleType('screenplay', 'action', -1) === 'scene' && S.cycleType('screenplay', 'trans', 1) === 'note' && S.cycleType('screenplay', 'note', 1) === 'scene', 'Tab cycles through the kinds, notes last');

// --- headings and detection
let h = S.parseHeading('INT. MAYA\'S KITCHEN - NIGHT');
ok(h.ie === 'INT' && h.place === "MAYA'S KITCHEN" && h.time === 'NIGHT', 'a scene heading splits into inside/outside, place and time');
h = S.parseHeading('ext. old bridge - dawn');
ok(h.ie === 'EXT' && h.place === 'OLD BRIDGE' && h.time === 'DAWN', 'in any case');
ok(S.parseHeading('INT./EXT. CAR - DAY').ie === 'INT/EXT' && S.parseHeading('I/E TRUCK').ie === 'INT/EXT' && S.parseHeading('EXT. LAKE').time === '', 'both, and no time of day');
ok(S.parseHeading('THE CALL').ie === '' && S.parseHeading('THE CALL').place === 'THE CALL', 'a heading that is just a title has no inside/outside');
ok(S.autoDetect('screenplay', 'action', 'INT. HOUSE').t === 'scene' && S.autoDetect('screenplay', 'action', 'ext. road - day').t === 'scene', 'typing INT. or EXT. makes a scene heading');
ok(S.autoDetect('screenplay', 'action', 'Internet cafe') === null && S.autoDetect('screenplay', 'action', 'Extra people arrive') === null && S.autoDetect('screenplay', 'action', 'INT.') === null, 'ordinary words are left alone');
ok(S.autoDetect('screenplay', 'dial', '(softly)').t === 'paren' && S.autoDetect('screenplay', 'dial', '(softly)').x === 'softly' && S.autoDetect('screenplay', 'dial', 'Hello') === null && S.autoDetect('av', 'row', 'INT. X') === null, 'a bracket in dialogue makes a parenthetical; the two-column format has none of this');
ok(S.cleanName("maya (V.O.)") === 'MAYA' && S.cleanName("MAYA (CONT'D)") === 'MAYA' && S.cleanName('Dr. Khan  (O.S.)') === 'DR. KHAN' && S.cleanName('JOE ^') === 'JOE', 'a character cue is reduced to the name');

// --- scenes
const bl = [B('scene', 'INT. A - DAY'), B('action', 'one'), B('scene', 'EXT. B - NIGHT'), B('action', 'two'), B('char', 'X'), B('dial', 'hi'), B('scene', 'INT. C - DAY'), B('action', 'three')];
let sc = S.scenes(bl, 'screenplay');
ok(sc.length === 3 && sc[0].end === 2 && sc[1].at === 2 && sc[1].end === 6 && sc[2].end === 8, 'scenes know where they start and end');
let mv = S.moveScene(bl, 'screenplay', bl[2].id, -1);
ok(mv.map((b) => b.x).join('|') === 'EXT. B - NIGHT|two|X|hi|INT. A - DAY|one|INT. C - DAY|three', 'moving a scene up takes everything under it');
mv = S.moveScene(bl, 'screenplay', bl[0].id, 1);
ok(mv[0].x === 'EXT. B - NIGHT' && mv.length === bl.length, 'moving down works and loses nothing');
ok(S.moveScene(bl, 'screenplay', bl[0].id, -1) === bl && S.moveScene(bl, 'screenplay', bl[6].id, 1) === bl, 'the first scene cannot go up nor the last go down');
ok(S.deleteScene(bl, 'screenplay', bl[2].id).length === 4, 'deleting a scene deletes what is under it');
ok(S.characterNames(bl).join() === 'X' && S.placeNames(bl).join() === 'A,B,C', 'characters and places are listed in order of appearance');

// --- wrapping
ok(S.wrap('one two three', 7).join('|') === 'one two|three', 'text wraps at spaces');
ok(S.wrap('abcdefghij', 4).join('|') === 'abcd|efgh|ij', 'a word longer than the line is broken');
ok(S.wrap('a\n\nb', 10).join('|') === 'a||b', "the writer's own line breaks are kept");
ok(S.wrap('', 10).length === 1, 'empty text is one empty line');

// --- layout: widths and positions
let lay = S.layoutScreen([B('scene', 'int. cafe - day'), B('action', 'Rain.'), B('char', 'maya'), B('paren', 'softly'), B('dial', 'Hello there.'), B('trans', 'cut to:')]);
const L = lay.pages[0];
const find = (k) => L.find((l) => l.k === k);
ok(find('scene').t === 'INT. CAFE - DAY' && find('scene').c === 0 && find('scene').b, 'scene headings are capitals, bold, at the margin');
ok(find('char').t === 'MAYA' && find('char').c === 22, 'character names are capitals, 22 columns in');
ok(find('paren').t === '(softly)' && find('paren').c === 16, 'parentheticals are in brackets');
ok(find('dial').c === 10, 'dialogue is 10 columns in');
ok(find('trans').t === 'CUT TO:' && find('trans').c === 60 - 7, 'transitions sit at the right edge');
ok(L.filter((l) => l.k === 'blank').length >= 3 && L[0].k === 'scene', 'blank lines separate blocks, none at the top of the page');
const idx = (k) => L.findIndex((l) => l.k === k);
ok(idx('char') + 1 === idx('paren') && idx('paren') + 1 === idx('dial'), 'a cue, its parenthetical and its dialogue have no gaps');
ok(S.layoutScreen([B('note', 'secret'), B('action', 'x')]).pages[0].every((l) => l.t !== 'secret'), 'notes are never printed');
const long = S.layoutScreen([B('dial', 'word '.repeat(40))]).pages[0].filter((l) => l.k === 'dial');
ok(long.length > 1 && long.every((l) => l.t.length <= 35), 'dialogue wraps at 35 characters');
ok(S.layoutScreen([B('sfx', 'Door slam')], {}).pages[0][0].t === 'SFX: Door slam', 'sound cues print with SFX:');
const sn = S.layoutScreen([B('scene', 'INT. A - DAY'), B('action', 'x'), B('scene', 'INT. B - DAY')], { sceneNumbers: true }).pages[0].filter((l) => l.n);
ok(sn.length === 2 && sn[0].n === 1 && sn[1].n === 2, 'scene numbers when asked for');

// --- layout: pages
const many = [];
for (let i = 0; i < 40; i++) { many.push(B('scene', 'INT. PLACE ' + i + ' - DAY')); many.push(B('action', 'Something happens here. '.repeat(6))); many.push(B('char', 'ANNA')); many.push(B('dial', 'Some words to say. '.repeat(5))); }
lay = S.layoutScreen(many);
ok(lay.pages.length > 5 && lay.pages.every((p) => p.length <= 54), 'a long script fills pages of at most 54 lines');
ok(lay.pages.every((p) => p.length && p[0].k !== 'blank'), 'no page starts with a blank line');
ok(lay.pages.every((p) => { const last = p.filter((l) => l.k !== 'blank').pop(); return last.k !== 'scene' && last.k !== 'char'; }), 'a heading or a cue is never alone at the bottom of a page');
ok(many.every((b) => lay.pageOf[b.id] >= 1 && lay.pageOf[b.id] <= lay.pages.length), 'every block knows its page');
ok(lay.pageOf[many[0].id] === 1 && lay.pageOf[many[many.length - 4].id] >= lay.pages.length - 1 && lay.pageOf[many[40].id] > 1, 'and pages go up as the script goes down');
// dialogue split across pages
const fill = [B('action', Array.from({ length: 46 }, (_, i) => 'l' + i).join('\n'))];       // 46 lines
const longDial = B('dial', Array.from({ length: 10 }, (_, i) => 'line' + i + ' ' + 'w'.repeat(26)).join(' '));
const sp = S.layoutScreen(fill.concat([B('char', 'ZED'), longDial]));
const joined = sp.pages.map((p) => p.map((l) => l.t));
ok(sp.pages.length === 2 && joined[0].includes('(MORE)') && joined[1][0] === "ZED (CONT'D)", 'dialogue that has to continue shows (MORE) and the name with (CONT\'D)');
ok(sp.pages[0].filter((l) => l.k === 'dial').length >= 2 && sp.pages[1].filter((l) => l.k === 'dial').length >= 2, 'with at least two lines on each side');
const fill52 = [B('action', Array.from({ length: 52 }, (_, i) => 'l' + i).join('\n'))];
const sp2 = S.layoutScreen(fill52.concat([B('char', 'ZED'), B('dial', 'short line one. short line two.')]));
ok(sp2.pages.length === 2 && sp2.pages[1][0].t === 'ZED' && !sp2.pages[0].some((l) => l.t === '(MORE)'), 'short dialogue is not split, it moves whole to the next page');
const act = S.layoutScreen([B('action', Array.from({ length: 60 }, (_, i) => 'a' + i).join('\n'))]);
ok(act.pages.length === 2 && act.pages[0].length === 54 && act.pages[1].length === 6, 'a long action paragraph splits across pages');
ok(S.layoutScreen(many, { lines: 58 }).pages.length < lay.pages.length, 'A4 pages hold more lines');

// --- two-column layout
const av = [B('sect', 'Hook'), { id: ++id, t: 'row', v: 'Wide shot of the lake at dawn', a: 'Narrator: This is the lake.' }, { id: ++id, t: 'row', v: '', a: 'Music in.' }];
let al = S.layoutAV(av, { cw: 20, lines: 50 });
ok(al.pages.length === 1 && al.pages[0][0].k === 'sect' && al.pages[0][0].t === 'HOOK' && al.pages[0][1].v.length === 2 && al.pages[0][1].v.every((x) => x.length <= 20), 'sections are capitals; rows wrap inside their column');
const bigAv = [];
for (let i = 0; i < 60; i++) bigAv.push({ id: ++id, t: 'row', v: 'visual line number ' + i, a: 'audio words for row ' + i + ' that run on a bit longer than the picture' });
al = S.layoutAV(bigAv, { cw: 20, lines: 50 });
ok(al.pages.length > 2 && al.pages.every((p) => p.reduce((n, r) => n + r.h, 0) <= 50), 'rows fill pages of the right height');
const tall = [{ id: ++id, t: 'row', v: 'a', a: Array.from({ length: 120 }, (_, i) => 'w' + i).join('\n') }];
al = S.layoutAV(tall, { cw: 20, lines: 50 });
ok(al.pages.length >= 3 && al.pages.every((p) => p.reduce((n, r) => n + r.h, 0) <= 50), 'a row taller than a page is split over pages');
ok(S.layoutAV([], {}).pages.length === 1, 'an empty script is one empty page');

// --- stats
const sp3 = proj([B('scene', 'INT. KITCHEN - DAY'), B('action', 'Maya cooks rice.'), B('char', 'MAYA'), B('dial', 'I am hungry today.'), B('char', 'OMAR (V.O.)'), B('dial', 'Me too.'), B('char', 'MAYA (CONT\'D)'), B('dial', 'Come on.'), B('scene', 'EXT. STREET - NIGHT'), B('action', 'Cars pass by.'), B('note', 'check this')]);
const st = S.stats(sp3);
ok(st.scenes === 2 && st.pages === 1 && st.ie.INT === 1 && st.ie.EXT === 1 && st.times.DAY === 1 && st.times.NIGHT === 1, 'scenes, pages, inside/outside, day/night');
ok(st.chars.length === 2 && st.chars[0].name === 'MAYA' && st.chars[0].lines === 2 && st.chars[0].words === 6 && st.chars[1].name === 'OMAR', 'lines and words per character (V.O. and CONT\'D count for the same person)');
ok(st.spoken === 8 && st.action === 6 && st.words === 27, 'spoken words and action words are counted apart, notes never counted') ;
ok(st.places.length === 2 && st.places[0].count === 1 && st.longest.text === 'INT. KITCHEN - DAY', 'places and the longest scene');
const stAv = S.stats(proj(av, 'av'));
ok(stAv.scenes === 1 && stAv.spoken === 7 && stAv.action === 7 && Math.abs(stAv.runtime - 7 / 150) < 1e-9, 'the two-column format counts spoken words and a runtime from them');
ok(S.stats(proj([], 'screenplay')).pages === 1 && S.stats(proj([], 'screenplay')).runtime === 1, 'an empty script is one page');

// --- Fountain
const ft = S.parseFountain(`Title: The Lake
Author: A. Writer
Contact: a@b.com

INT. CAFE - DAY

Rain taps the window.
Maya waits.

MAYA
(softly)
Are you there?
Hello?

OMAR (V.O.)
Always.

CUT TO:

.THE LAKE HOUSE

> THE END

[[remember to fix this]]`);
const tt = ft.blocks.map((b) => b.t + ':' + b.x);
ok(ft.meta.title === 'The Lake' && ft.meta.author === 'A. Writer' && ft.meta.contact === 'a@b.com', 'the title page is read');
ok(tt[0] === 'scene:INT. CAFE - DAY' && tt[1] === 'action:Rain taps the window.\nMaya waits.' && tt[2] === 'char:MAYA' && tt[3] === 'paren:softly' && tt[4] === 'dial:Are you there?\nHello?', 'scenes, action, characters, parentheticals and dialogue are read');
ok(tt[5] === 'char:OMAR (V.O.)' && tt[7] === 'trans:CUT TO:' && tt[8] === 'scene:THE LAKE HOUSE' && tt[9] === 'trans:THE END' && tt[10] === 'note:remember to fix this', 'extensions, transitions, forced scenes and notes');
const plain = S.parseFountain('Just some words.\nOn two lines.\n\nINT. ROOM - DAY\n\nHe sits.');
ok(plain.blocks.length === 3 && plain.blocks[0].t === 'action' && plain.blocks[1].t === 'scene', 'plain text becomes action and scenes');
ok(S.parseFountain('').blocks.length === 0 && S.parseFountain(null).blocks.length === 0, 'nothing in, nothing out');
const out = S.toFountain({ title: 'The Lake', author: 'A. Writer', contact: '', draft: 'First draft', blocks: ft.blocks.map((b, i) => Object.assign({ id: i + 1 }, b)) });
const back = S.parseFountain(out);
ok(back.blocks.map((b) => b.t + ':' + b.x).join('\n') === tt.join('\n'), 'writing Fountain and reading it back gives the same script');
ok(/^Title: The Lake\nAuthor: A\. Writer\nDraft date: First draft\n\nINT\. CAFE - DAY/.test(out), 'the Fountain file starts with the title page');
ok(S.parseFountain('x'.repeat(50)).blocks.length === 1, 'a long line is fine');

console.log(`folio script: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
