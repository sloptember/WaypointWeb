'use strict';
/* The Reference board's rules: loading and moving old boards, which picture files may be deleted, line geometry,
   what travels with a frame. Run: npm test */
const B = require('../reference/board.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const P1 = 'a'.repeat(24) + '.png', P2 = 'b'.repeat(24) + '.jpg', P3 = 'c'.repeat(24) + '.webp';

// --- loading
let d = B.load(null, null);
ok(d.boards.length === 0 && d.cur === null && d.nextBoard === 1, 'nothing saved: no boards (the person names the first one)');
d = B.load('not json', 'also not json');
ok(d.boards.length === 0, 'unreadable data starts with no boards instead of failing');
d = B.load(JSON.stringify({ v: 2, cur: 3, boards: [] }), legacy0());
ok(d.boards.length === 0 && d.cur === null, 'a saved "no boards" stays empty (the old single board is not brought back)');

function legacy0() { return JSON.stringify({ items: [{ img: P1, x: 0, y: 0, w: 5, h: 5 }] }); }
const legacy = JSON.stringify({ v: 1, view: { x: 10, y: 20, z: 2 }, items: [{ img: P1, x: 5, y: 6, w: 100, h: 80 }, { img: '../evil.png', x: 0, y: 0, w: 9, h: 9 }, { img: P2, x: 1, y: 2, w: 50, h: 40 }] });
d = B.load(null, legacy);
ok(d.boards.length === 1 && d.boards[0].items.length === 2 && d.boards[0].items.every((i) => i.k === 'img'), 'the version 1.1 board becomes "My board" (bad picture names dropped)');
ok(d.boards[0].name === 'My board' && d.boards[0].view.z === 2 && d.boards[0].items[0].x === 5 && d.boards[0].items[0].w === 100, '...with its zoom and positions kept');
const both = B.load(JSON.stringify({ v: 2, cur: 7, boards: [{ id: 7, name: 'Mood', items: [] }] }), legacy);
ok(both.boards.length === 1 && both.boards[0].name === 'Mood', 'the new format wins over the old one');

// --- cleaning a board
const messy = { name: '  Space  ', items: [
  { id: 4, k: 'note', x: 1, y: 1, w: 200, h: 100, text: 'hello', c: 'blue' },
  { id: 4, k: 'frame', x: 0, y: 0, w: 500, h: 300, title: 'Group', c: 'nope' },
  { id: 9, k: 'img', img: P1, x: 0, y: 0, w: 10, h: 10, cap: 'cap' },
  { k: 'img', img: 'x.png' }, null, 'junk', { k: 'note', x: 'bad', y: NaN, w: -5, h: 1e9 } ],
links: [{ a: 4, b: 9, label: 'why' }, { a: 9, b: 4 }, { a: 4, b: 4 }, { a: 4, b: 999 }, null] };
const c = B.cleanBoard(messy, 3);
ok(c.name === 'Space' && c.items.length === 4, 'name is trimmed; unreadable items dropped');
ok(new Set(c.items.map((i) => i.id)).size === 4, 'duplicate ids are made unique');
ok(c.items.find((i) => i.k === 'frame').c === '' && c.items.find((i) => i.k === 'note' && i.text === 'hello').c === 'blue', 'only the eight colours are accepted');
const odd = c.items.find((i) => i.k === 'note' && i.text === '');
ok(odd.x === 0 && odd.y === 0 && odd.w === 8 && odd.h === 20000, 'bad numbers fall back or are limited');
ok(c.links.length === 1 && c.links[0].label === 'why' && c.links[0].arrow === true, 'one line per pair; self-lines and lines to nothing are dropped');
ok(c.nextId > Math.max(...c.items.map((i) => i.id)) && c.nextZ === c.items.length + 1, 'counters continue after the highest id');

// --- save and load again
ok(B.blank(5).name === 'Untitled', 'a board is never auto-numbered');
const full = { cur: 2, nextBoard: 3, boards: [c, B.blank(2, 'Second')] };
const back = B.load(B.serialize(full), null);
ok(back.boards.length === 2 && back.cur === 2 && back.boards[1].name === 'Second', 'several boards survive a save and load');
ok(back.boards[0].items.length === 4 && back.boards[0].links.length === 1, '...with their items and lines');
ok(B.load(JSON.stringify({ v: 2, cur: 99, boards: [{ id: 1, name: 'A' }] }), null).cur === 1, 'a current board that does not exist falls back to the first');

// --- which picture files may be deleted
const bA = { items: [{ img: P1 }, { k: 'note' }] }, bB = { items: [{ img: P1 }, { img: P2 }] };
ok(B.orphans([P1, P2], [bB], '').join() === '', 'pictures still on another board are kept');
ok(B.orphans([P1, P2, P3], [bA], '').join() === [P2, P3].join(), 'pictures no remaining board uses are listed');
ok(B.orphans([P2], [], 'x {"image":"local:' + P2 + '"} y').length === 0, 'a picture used by a roadmap node is kept');
ok(B.orphans([P1, P1, P1], [], '').length === 1, 'duplicates are listed once');
ok(B.orphans(['../x.png', 'zz.png', 5, null], [], '').length === 0, 'anything that is not a stored picture name is never listed');
ok(B.namesIn('local:' + P1 + ' and local:' + P2 + ' ' + P1).size === 2, 'names are found anywhere in the roadmaps text');
ok(B.orphans([P1], [{ items: [{ img: P1, k: 'img' }] }], '').length === 0, 'the same picture twice on one remaining board is kept');

// --- pictures by link (the website) next to pictures stored by the desktop app
const L1 = 'https://example.com/a/pic.jpg?x=1&y=2', L2 = 'http://images.example.org/p.png';
const lk = B.cleanBoard({ items: [
  { k: 'img', img: L1, x: 0, y: 0, w: 10, h: 10 }, { k: 'img', img: L2, x: 0, y: 0, w: 10, h: 10 }, { k: 'img', img: P1, x: 0, y: 0, w: 10, h: 10 },
  { k: 'img', img: 'javascript:alert(1)' }, { k: 'img', img: 'data:image/png;base64,AAAA' }, { k: 'img', img: 'file:///C:/x.png' },
  { k: 'img', img: 'https://exa mple.com/x.png' }, { k: 'img', img: 'https://x"onerror="1' }, { k: 'img', img: 'http://' }, { k: 'img', img: 'ftp://example.com/x.png' }] }, 1);
ok(lk.items.length === 3 && lk.items.map((i) => i.img).join() === [L1, L2, P1].join(), 'links to pictures on the web are accepted; scripts, data:, file: and other odd addresses are dropped');
ok(B.orphans([L1, L2, P1], [], '').join() === P1, 'a link is never a file to delete');
ok(B.isImg(L1) && B.isImg(P2) && !B.isImg('') && !B.isImg(null) && !B.isImg('x'.repeat(3000)), 'what counts as a picture');

// --- backup and import
const src2 = { cur: 2, nextBoard: 3, boards: [B.cleanBoard({ name: 'Mood', items: [{ id: 1, k: 'img', img: L1, x: 0, y: 0, w: 10, h: 10 }, { id: 2, k: 'img', img: P1, x: 0, y: 0, w: 10, h: 10 }, { id: 3, k: 'note', text: 'n', x: 0, y: 0, w: 50, h: 50 }], links: [{ a: 1, b: 3, label: 'x' }, { a: 2, b: 3 }] }, 1), B.blank(2, 'Second')] };
const file = B.backupFile(src2);
ok(file.app === 'waypoint-reference' && file.v === 1 && file.boards.length === 2 && typeof file.exported === 'string', 'a backup says what it is and holds every board');
let rb = B.readBackup(JSON.stringify(file), true);
ok(rb.boards.length === 2 && rb.skipped === 0 && rb.boards[0].items.length === 3 && rb.boards[0].links.length === 2, 'a backup reads back as it was (desktop: nothing left out)');
rb = B.readBackup(JSON.stringify(file), false);
ok(rb.skipped === 1 && rb.boards[0].items.length === 2 && rb.boards[0].links.length === 1 && !rb.boards[0].items.some((i) => i.img === P1), 'on the website, pictures that only exist as desktop files are left out with their lines, and counted');
const bad = (t) => { try { B.readBackup(t, true); return null; } catch (e) { return e.message; } };
ok(/not a backup/.test(bad('nope')) && /not a Reference board backup/.test(bad('{"boards":[]}')) && /not a Reference board backup/.test(bad('{"app":"waypoint-roadmaps","boards":[]}')) && /not a Reference board backup/.test(bad('null')), 'anything that is not a board backup is refused with a reason');
const evil = B.readBackup(JSON.stringify({ app: 'waypoint-reference', boards: [{ name: 'E', items: [{ k: 'img', img: 'javascript:1' }, { k: 'note', text: 'ok', c: 'zzz' }] }] }), true);
ok(evil.boards[0].items.length === 1 && evil.boards[0].items[0].c === '', 'a backup is checked like saved data: bad pictures and colours are dropped');
const mine = { cur: 1, nextBoard: 4, boards: [B.blank(1, 'Mood'), B.blank(3, 'Other')] };
const added = B.addBoards(mine, B.readBackup(JSON.stringify(file), true).boards);
ok(mine.boards.length === 4 && added.length === 2 && mine.boards[0].name === 'Mood' && mine.boards[1].name === 'Other', 'importing adds boards and replaces none');
ok(added[0].name === 'Mood (imported)' && added[1].name === 'Second' && new Set(mine.boards.map((b) => b.id)).size === 4 && mine.nextBoard === 6, 'a name already in use is marked "(imported)" and every board gets its own id');
const again = B.addBoards(mine, B.readBackup(JSON.stringify(file), true).boards);
ok(again[0].name === 'Mood (imported 2)' && new Set(mine.boards.map((b) => b.name)).size === mine.boards.length, 'importing the same file again keeps every name different');

// --- lines
const a = { x: 0, y: 0, w: 100, h: 100 }, b = { x: 300, y: 0, w: 100, h: 100 };
let e = B.linkEnds(a, b);
ok(Math.abs(e.p.x - 100) < 1e-6 && Math.abs(e.p.y - 50) < 1e-6 && Math.abs(e.q.x - 300) < 1e-6, 'a line leaves one box and meets the other at the edges facing each other');
e = B.linkEnds({ x: 0, y: 0, w: 100, h: 100 }, { x: 0, y: 300, w: 100, h: 100 });
ok(Math.abs(e.p.y - 100) < 1e-6 && Math.abs(e.q.y - 300) < 1e-6, 'also vertically');
e = B.linkEnds(a, { x: 300, y: 300, w: 100, h: 100 });
ok(e.p.x <= 100.001 && e.p.y <= 100.001 && e.q.x >= 299.99 && e.q.y >= 299.99, 'and diagonally');
ok(Number.isFinite(B.clip(a, 50, 50).x), 'a point inside the box does not break');

// --- frames carry what is inside
const frame = { id: 1, k: 'frame', x: 0, y: 0, w: 400, h: 300 };
const inside = { id: 2, k: 'img', x: 50, y: 50, w: 100, h: 100 }, partly = { id: 3, k: 'img', x: 350, y: 50, w: 200, h: 100 }, outside = { id: 4, k: 'note', x: 600, y: 0, w: 50, h: 50 };
const small = { id: 5, k: 'frame', x: 10, y: 10, w: 100, h: 100 }, big = { id: 6, k: 'frame', x: -10, y: -10, w: 900, h: 900 };
const m = B.members(frame, [frame, inside, partly, outside, small, big]).map((i) => i.id).sort();
ok(m.join() === '2,5', 'a frame carries what is inside it (by centre) and smaller frames, not others: ' + m);

console.log('reference: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
