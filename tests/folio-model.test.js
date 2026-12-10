'use strict';
/* Folio's guided starters, projects, backups, beats, panels and saved versions. Run: npm test */
const assert = require('assert');
const same = (a, b) => { try { assert.deepStrictEqual(a, b); return true; } catch (e) { return false; } };
const S = require('../folio/script.js'), T = require('../folio/templates.js'), M = require('../folio/model.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL: ' + m); } };

// --- starters
ok(T.list.length === 11, 'eleven starters');
ok(['short', 'feature', 'tv', 'animated', 'youtube', 'documentary', 'commercial', 'musicvideo', 'podcast', 'game', 'blank'].every((id) => T.get(id)), 'every kind of project asked for is there');
ok(T.get('nope') === null, 'an unknown starter is null');
for (const t of T.list) {
  ok(S.isFmt(t.fmt) && M.ASPECTS.includes(t.aspect), t.id + ': format and picture shape are known');
  ok(t.lanes.length >= 1 && t.lanes.length <= M.LIMIT.lanes && t.beats.every((b) => b[0] >= 0 && b[0] < t.lanes.length), t.id + ': beats sit in lanes that exist');
  ok(t.tips.length >= 2 && t.blurb && t.length, t.id + ': has tips, a blurb and a length');
  const allowed = S.typesOf(t.fmt);
  ok(t.blocks.every((b) => allowed.includes(b[0])), t.id + ': sample blocks are kinds this format allows');
  if (t.id !== 'blank') ok(t.blocks.length >= 4 && t.chars.length >= 1 && t.places.length >= 1 && t.beats.length >= 4, t.id + ': a real outline, sample scenes, characters and places');
}
ok(T.list.filter((t) => t.fmt === 'av').map((t) => t.id).sort().join() === 'commercial,documentary,musicvideo,youtube', 'YouTube, documentary, ad and music video use two columns');
ok(T.get('podcast').fmt === 'audio', 'podcast is audio');

// --- creating a project from each
for (const t of T.list) {
  const d = { v: 1, cur: 0, nid: 0, projects: [] };
  const p = M.create(d, t.id, { name: 'My ' + t.name });
  const ids = [].concat(p.blocks, p.beats, p.chars, p.places).map((x) => x.id);
  ok(new Set(ids).size === ids.length && ids.every((i) => i >= 1 && i <= p.nid), t.id + ': every id is unique');
  ok(p.blocks.length === t.blocks.length && p.beats.length === t.beats.length, t.id + ': nothing from the starter is lost');
  ok(same(M.cleanProject(JSON.parse(JSON.stringify(p))), p), t.id + ': a new project is already clean');
  ok(d.cur === p.id && d.projects.length === 1 && p.fmt === t.fmt, t.id + ': it becomes the current project');
  const lay = S.layout(p, p.fmt === 'av' ? { cw: 40, lines: 54 } : { lines: 58 });
  ok(lay.pages.length >= 1, t.id + ': it lays out');
}
const d0 = { v: 1, cur: 0, nid: 0, projects: [] };
ok(M.create(d0, 'blank', { fmt: 'av' }).fmt === 'av' && M.create(d0, 'blank', { fmt: 'audio' }).fmt === 'audio' && M.create(d0, 'blank', { fmt: 'bogus' }).fmt === 'screenplay', 'a blank script takes the chosen format');
ok(M.create(d0, 'short', { fmt: 'av' }).fmt === 'screenplay', 'a starter keeps its own format');
ok(M.create(d0, 'nope').tpl === 'blank', 'an unknown starter makes a blank script');
ok(M.create(d0, 'short', { name: '  The Lake  ' }).title === 'The Lake', 'the name becomes the title');

// --- loading untrusted data
ok(M.load(null).projects.length === 0 && M.load('{{').projects.length === 0 && M.load('[1]').projects.length === 0, 'nothing or junk loads as an empty store');
const d1 = { v: 1, cur: 0, nid: 0, projects: [] };
const p1 = M.create(d1, 'short', { name: 'One' }), p2 = M.create(d1, 'youtube', { name: 'Two' });
const back = M.load(M.serialize(d1));
ok(back.projects.length === 2 && back.cur === p2.id && back.nid === d1.nid, 'save and load keep everything');
ok(same(back.projects, d1.projects), 'save and load are exact');
const evil = JSON.stringify({ cur: 999, projects: [{ id: 1, name: '<b>x</b>'.repeat(100), fmt: 'weird', blocks: [{ id: 5, t: 'row', v: 'a' }, { id: 5, t: 'action', x: 'dup' }, { id: -1, t: 'action', x: 'bad' }, null, 7],
  beats: [{ id: 5, lane: 99, t: 'x' }, 'no'], panels: [{ id: 5, scene: 5, shot: 'Nonsense', dur: -5, link: 'javascript:alert(1)' }, { id: 6, scene: 77, shot: 'Wide', dur: 2.345, link: 'https://example.com/a.jpg' }], lanes: 'nope' }, { id: 1 }, { id: 'x' }, 5] });
const e = M.load(evil);
ok(e.projects.length === 1 && e.cur === 1, 'duplicate and broken projects are dropped');
const ep = e.projects[0];
ok(ep.fmt === 'screenplay' && ep.name.length === 80, 'bad format and long names are fixed');
ok(ep.blocks.length === 1 && ep.blocks[0].id === 5, 'broken blocks and duplicate ids are dropped');
const allIds = [].concat(ep.blocks, ep.beats, ep.panels).map((x) => x.id);
ok(new Set(allIds).size === allIds.length, 'every kept item gets its own id');
ok(ep.beats[0].lane === 0 && ep.lanes.length === 3, 'a beat in a lane that does not exist goes to the first; lanes fall back');
ok(ep.panels[0].shot === '' && ep.panels[0].dur === '' && ep.panels[0].link === '' && ep.panels[1].link === 'https://example.com/a.jpg' && ep.panels[1].dur === 2.3, 'panel fields are checked');
ok(ep.panels[1].scene === 0, 'a panel cannot point at a scene that does not exist');
ok(ep.nid >= Math.max(...allIds), 'new ids start above every old one');

// --- backups
const art = { [p1.id + '/' + 3]: 'data:image/jpeg;base64,/9j/4AAQ' };
const text = M.makeBackup(d1, art, 0);
const rb = M.readBackup(text);
ok(rb.projects.length === 2 && rb.skipped === 0 && Object.keys(rb.art).length === 1, 'a backup reads back');
ok(JSON.parse(text).app === 'folio', 'a backup says what it is');
for (const bad of ['', 'nope', '{}', '{"app":"other","projects":[]}', '{"app":"folio"}', '[]']) { let t = false; try { M.readBackup(bad); } catch (x) { t = /Folio backup/.test(x.message); } ok(t, 'refuses "' + bad.slice(0, 20) + '"'); }
const sneaky = JSON.parse(text); sneaky.art = { '1/2': 'javascript:alert(1)', 'x/y': 'data:image/jpeg;base64,AAAA', '1/3': 'data:image/svg+xml;base64,AAAA', '1/4': 'data:image/png;base64,iVBOR' };
ok(Object.keys(M.readBackup(JSON.stringify(sneaky)).art).join() === '1/4', 'only picture data in the right shape gets through');
const d2 = { v: 1, cur: 0, nid: 7, projects: [] };
const added = M.addProjects(d2, rb.projects);
ok(added.length === 2 && d2.projects.length === 2 && d2.projects.every((p) => p.id > 7) && new Set(d2.projects.map((p) => p.id)).size === 2, 'importing gives new project ids');
ok(added[0].from === p1.id && d2.nid === 9, 'the old id is reported so pictures can follow');
ok(M.addProjects(d2, [null, 5, 'x']).length === 0 && d2.nid === 9, 'junk in an import adds nothing');

// --- removing, naming
const d3 = { v: 1, cur: 0, nid: 0, projects: [] };
const a = M.create(d3, 'blank'), b = M.create(d3, 'blank'), c = M.create(d3, 'blank');
d3.cur = b.id; M.removeProject(d3, b.id);
ok(d3.projects.length === 2 && d3.cur === c.id, 'deleting the current project selects its neighbour');
M.removeProject(d3, c.id); M.removeProject(d3, a.id);
ok(d3.cur === 0 && M.removeProject(d3, 99) === null, 'deleting the last one leaves none selected');
ok(M.fileName({ title: 'The: Lake?', name: 'x' }, 'script', 'pdf') === 'The Lake - script.pdf' && M.fileName({ title: '', name: '' }, 'backup', 'json') === 'Folio - backup.json', 'file names are safe');

// --- beats
const pb = M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'short');
const first = pb.beats[0], last = pb.beats[pb.beats.length - 1];
ok(M.moveBeat(pb, last.id, 0, 0) && pb.beats.filter((x) => x.lane === 0)[0].id === last.id, 'a beat can move to the front of another lane');
ok(M.moveBeat(pb, first.id, 2, 99) && pb.beats.filter((x) => x.lane === 2).pop().id === first.id, 'a beat can move to the end of a lane');
ok(!M.moveBeat(pb, 99999, 0, 0) && !M.moveBeat(pb, first.id, 9, 0), 'moving a missing beat or to a missing lane does nothing');
const nb = M.addBeat(pb, 1, '  New  ');
ok(nb.t === 'New' && nb.lane === 1 && pb.beats.includes(nb), 'a beat can be added');
const before = pb.beats.length;
ok(M.removeLane(pb, 1) && pb.lanes.length === 2 && pb.beats.length === before && pb.beats.every((x) => x.lane < 2), 'removing a lane moves its beats to the lane before');
ok(M.addLane(pb, 'Extra') && pb.lanes[2] === 'Extra', 'a lane can be added');
ok(!M.removeLane(M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'blank'), 7), 'removing a lane that is not there does nothing');
const one = M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'blank'); one.lanes = ['Only'];
ok(!M.removeLane(one, 0), 'the last lane stays');

// --- characters and places from the script
const pw = M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'short');
pw.blocks.push({ id: M.newId(pw), t: 'scene', x: 'EXT. ROOF - NIGHT' }, { id: M.newId(pw), t: 'char', x: 'zed (v.o.)' }, { id: M.newId(pw), t: 'dial', x: 'hi' });
const nChars = pw.chars.length;
ok(M.syncWorld(pw) === 2 && pw.chars.length === nChars + 1 && pw.chars.some((x) => x.name === 'ZED') && pw.places.some((x) => x.name === 'ROOF'), 'new names in the script are added to the lists');
ok(M.syncWorld(pw) === 0, 'syncing twice adds nothing');

// --- panels
const pp = M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'short');
const made = M.panelsFromScenes(pp), heads = S.scenes(pp.blocks, 'screenplay');
ok(made.length === heads.length && made[0].scene === heads[0].id && /Grey light/.test(made[0].desc), 'a panel is made for each scene, with its first action');
ok(M.panelsFromScenes(pp).length === 0, 'making panels twice adds none');
const mid = M.addPanel(pp, heads[1].id, made[0].id);
ok(pp.panels[1].id === mid.id && mid.scene === heads[1].id, 'a panel goes after the one it follows');
ok(M.addPanel(pp, 424242).scene === 0, 'a panel for a scene that does not exist has no scene');
ok(M.movePanel(pp, mid.id, 1) && pp.panels[2].id === mid.id && !M.movePanel(pp, pp.panels[0].id, -1), 'panels move, but not off the ends');
ok(M.removePanel(pp, mid.id).id === mid.id && !pp.panels.some((x) => x.id === mid.id) && M.removePanel(pp, 1e6) === null, 'a panel can be removed');
const clean = M.cleanProject(JSON.parse(JSON.stringify(pp)));
ok(clean.panels.length === pp.panels.length, 'panels survive cleaning');

// --- saved versions
const pv = M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'short');
const orig = pv.blocks.map((x) => x.x).join('|');
const v1 = M.saveVersion(pv, '  First draft ', 1000);
pv.blocks[1].x = 'Changed words.';
pv.blocks.push({ id: M.newId(pv), t: 'action', x: 'A new line at the end.' });
ok(v1.name === 'First draft' && v1.blocks.length === pv.blocks.length - 1 && v1.blocks[1].x !== 'Changed words.', 'a saved version is a copy that later edits do not touch');
const df = M.diff(v1.blocks, pv.blocks);
ok(df.filter((x) => x.op === 'add').length === 2 && df.filter((x) => x.op === 'del').length === 1 && df.filter((x) => x.op === 'same').length === v1.blocks.length - 1, 'the differences are one changed line and one new line');
ok(M.diff(pv.blocks, pv.blocks).every((x) => x.op === 'same') && M.diff([], []).length === 0, 'the same script has no differences');
const keep = M.restoreVersion(pv, v1.id, 2000);
ok(pv.blocks.map((x) => x.x).join('|') === orig && keep && pv.drafts.length === 2, 'going back restores the words and keeps what was there as a new version');
ok(pv.drafts[0].at >= pv.drafts[1].at, 'versions are newest first');
ok(M.restoreVersion(pv, 9999999) === null, 'restoring a missing version does nothing');
for (let i = 0; i < 40; i++) M.saveVersion(pv, 'v' + i, 5000 + i);
ok(pv.drafts.length === M.LIMIT.drafts && pv.drafts.some((x) => x.name === 'v39') && !pv.drafts.some((x) => x.name === 'First draft'), 'only the newest 30 versions are kept');
ok(M.diff(Array.from({ length: 3000 }, (_, i) => ({ id: i + 1, t: 'action', x: 'a' + i })), Array.from({ length: 3000 }, (_, i) => ({ id: i + 1, t: 'action', x: 'b' + i }))).length === 6000, 'a huge rewrite is shown as one swap');
const pvr = M.create({ v: 1, cur: 0, nid: 0, projects: [] }, 'short');
M.panelsFromScenes(pvr); const vv = M.saveVersion(pvr, 'x', 1); pvr.blocks = pvr.blocks.filter((x) => x.t !== 'scene');
M.restoreVersion(pvr, vv.id, 2);
ok(pvr.panels.every((x) => x.scene === 0 || pvr.blocks.some((b) => b.id === x.scene)), 'panels never point at a scene that is gone');

console.log('folio model: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
