'use strict';
/* Hunt's rules: the journey of a job, when it goes idle, the funnel, descriptions and files; then the real page in
   jsdom: adding a job, moving it along, the filters, Undo, delete and the funnel. Run: npm test */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const J = require('../hunt/jobs.js'), P = require('../hunt/places.js'), S = require('../hunt/world-shapes.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), `${m}: got ${JSON.stringify(a)} expected ${JSON.stringify(b)}`);
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };
const T = '2026-12-25';
const mk = (title, applied, events = [], more = {}) => { const j = J.addJob(d, { title, applied, ...more }, T); events.forEach((e) => J.addEvent(d, j, e)); return j; };
let d = J.empty();

// ---- dates and loading
ok(J.isDate('2024-02-29') && !J.isDate('2026-02-30') && !J.isDate('') && !J.isDate(null), 'only real dates');
ok(J.daysBetween('2026-02-27', '2026-03-01') === 2 && J.addDays('2026-12-31', 1) === '2027-01-01', 'day maths');
eq(J.load(null), J.empty(), 'nothing saved starts empty'); eq(J.load('{broken').jobs, [], 'unreadable data starts empty');
ok(throws(() => J.addJob(d, { title: ' ', company: '' }, T)), 'a job needs a title or a company');

// ---- going idle
const a = mk('A', '2026-10-27');                                     // 59 days before T
ok(J.status(a, T, 60) === 'applied', '59 days without a reply is still active');
ok(J.status(a, J.addDays(T, 1), 60) === 'idle', '60 days is idle');
ok(J.status(a, T, 30) === 'idle', 'the idle period can be changed');
J.addEvent(d, a, { t: 'note', d: T, note: 'I followed up' });
ok(J.status(a, J.addDays(T, 1), 60) === 'idle', 'my own note is not a reply');
J.addEvent(d, a, { t: 'active', d: J.addDays(T, 1) });
ok(J.status(a, J.addDays(T, 1), 60) === 'applied' && J.status(a, J.addDays(T, 61), 60) === 'idle', 'set active by hand: the clock starts over');
const b = mk('B', '2026-01-01', [{ t: 'interview', d: J.addDays(T, 10) }]);
ok(J.status(b, T, 60) === 'interview' && J.upcoming(b, T).name === 'Interview 1', 'an interview still to come keeps it active');
J.setResult(d, b, b.events[0].id, 'pass', J.addDays(T, 40));
ok(J.lastReply(b) === J.addDays(T, 40), 'hearing the result counts as a reply');

// ---- outcomes
const c = mk('C', '', []);
ok(J.status(c, T, 60) === 'todo' && J.reached(c) === 0, 'no date: not applied yet, and not in the funnel');
const iv = J.addEvent(d, c, { t: 'interview', d: T });
ok(c.applied === T, 'an interview means it was applied for');
J.setResult(d, c, iv.id, 'fail', T);
ok(J.status(c, T, 60) === 'rejected' && J.outcome(c).why === J.FAILED, 'not passing a round rejects the job');
J.setResult(d, c, iv.id, 'pass', T);
ok(J.status(c, T, 60) === 'interview' && c.events.length === 1, 'changing it back takes the rejection away');
J.setResult(d, c, iv.id, 'fail', T); J.removeEvent(c, iv.id);
ok(c.events.length === 0, 'removing the round takes its rejection with it');
J.addEvent(d, c, { t: 'rejected', d: T, why: 'No relocation' }); J.addEvent(d, c, { t: 'active', d: T });
ok(J.status(c, T, 60) === 'applied', 'a rejected job can be opened again');
J.addEvent(d, c, { t: 'offer', d: T }); ok(J.status(c, T, 60) === 'offer', 'offer');
J.addEvent(d, c, { t: 'declined', d: T }); ok(J.status(c, T, 60) === 'declined' && J.reached(c) === 4, 'declining still counts as an offer');

// ---- the funnel
d = J.empty();
eq(J.funnel([], T, 60).map((s) => [s.n, s.ofPrev, s.ofAll]), [[0, null, null], [0, null, null], [0, null, null], [0, null, null]], 'empty funnel divides by nothing');
mk('waiting', '2026-12-01', [], { source: 'LinkedIn' }); mk('idle', '2026-01-01', [], { source: 'linkedin' });
mk('no', '2026-12-01', [{ t: 'rejected', d: '2026-12-05', why: 'No relocation' }]);
mk('round 2 to come', '2026-12-01', [{ t: 'interview', d: '2026-12-09', res: 'pass' }, { t: 'interview', d: '2026-12-30' }]);
mk('failed round 2', '2026-12-01', [{ t: 'interview', d: '2026-12-09', res: 'pass' }, { t: 'interview', d: '2026-12-12', res: 'fail' }, { t: 'rejected', d: '2026-12-12', why: J.FAILED }]);
mk('passed, no relocation', '2026-12-01', [{ t: 'interview', d: '2026-12-11', res: 'pass' }, { t: 'rejected', d: '2026-12-13', why: 'No relocation' }]);
mk('offer', '2026-12-01', [{ t: 'interview', d: '2026-12-11' }, { t: 'offer', d: '2026-12-13' }], { source: 'Referral' });
mk('later', '');
const f = J.funnel(d.jobs, T, 60);
eq(f.map((s) => s.n), [7, 4, 2, 1], 'applied, interview, passed, offer');
ok(f[1].ofPrev === 4 / 7 && f[2].ofPrev === 0.5 && f[3].ofPrev === 0.5 && f[3].ofAll === 1 / 7, 'percentages of the stage before and of all');
ok(f.every((s, i) => s.n - (f[i + 1] ? f[i + 1].n : 0) === s.stopped.reduce((x, y) => x + y.n, 0)), 'everyone who stopped is accounted for');
eq(f[0].stopped.map((s) => s.label), ['Gone idle', 'Rejected: No relocation', 'Waiting for a reply'], 'why they stopped after applying');
eq(f[1].stopped.map((s) => s.label), ["Rejected: Didn't pass the interview", 'Waiting for a result'], 'why they stopped at the interview');
eq(f[2].stopped, [{ label: 'Rejected: No relocation', n: 1 }], 'passed but rejected for another reason');
eq(J.rounds(d.jobs), [{ round: 1, n: 4, pass: 3, fail: 0, wait: 1 }, { round: 2, n: 2, pass: 0, fail: 1, wait: 1 }], 'round by round');
eq(J.sources(d.jobs).map((s) => [s.name, s.n, s.offers]), [['No source', 4, 0], ['LinkedIn', 2, 0], ['Referral', 1, 1]], 'sources, ignoring capitals');
eq(J.daysToReply(d.jobs), { n: 5, days: 8 }, 'typical wait is the middle value');

// ---- countries and cities
ok(['usa', 'US', 'United States of America', ' the united states '].every((x) => P.find(x) === 'US') && P.find('Holland') === 'NL' && P.find('turkiye') === 'TR' && P.find('Türkiye') === 'TR' && P.find('de') === 'DE', 'ways to write a country');
ok(['', null, 'Atlantis', 'constructor', 'zz'].every((x) => P.find(x) === ''), 'unknown countries are not guessed');
ok(P.names().every((x) => P.name(P.find(x)) === x), 'every name on the map finds its own country');
eq(P.split('Berlin, Germany (hybrid)'), { city: 'Berlin', country: 'Germany', rest: 'hybrid' }, 'a line with city and country');
eq(P.split('Remote, UK'), { city: '', country: 'United Kingdom', rest: 'Remote' }, 'remote is not a city');
ok(['San Francisco, CA', 'Atlanta, Georgia', 'Berlin, hybrid', 'Remote', ''].every((x) => P.split(x) === null), 'no country named: left alone');
const old = J.load({ jobs: [{ id: 1, title: 'x', location: 'Paris, France' }, { id: 2, title: 'y', location: 'Berlin, hybrid' }, { id: 3, title: 'z', city: '', country: '', location: 'Oslo, Norway' }] }).jobs;
eq(old.map((j) => [j.city, j.country, j.location]), [['Paris', 'France', ''], ['', '', 'Berlin, hybrid'], ['', '', 'Oslo, Norway']], 'older jobs get their country from the location, once');
J.setField(old[1], 'country', 'usa'); ok(old[1].country === 'United States', 'a typed country gets its full name');
J.setField(old[2], 'country', 'Atlantis'); ok(old[2].country === 'Atlantis' && J.countryOf(old[2]) === '', 'one that is not on the map is kept as typed');
const w1 = J.load({ jobs: [['Berlin', 'Germany'], ['berlin', 'de'], ['Munich', 'Germany'], ['', 'France'], ['Rome', '']].map(([city, country], i) => ({ id: i + 1, title: 't' + i, city, country })) }).jobs;
eq(J.countries(w1).map((c) => [c.code, c.n, c.cities]), [['DE', 3, [{ name: 'Berlin', n: 2 }, { name: 'Munich', n: 1 }]], ['FR', 1, []]], 'jobs per country and city');
ok(Object.keys(S.countries).length > 200 && Object.values(S.countries).every(([n, x, y, d]) => n && x >= 0 && x <= S.w && y >= 0 && y <= S.h && /^(M\d+ \d+l[-\d ]+z)*$/.test(d)), 'the map data is whole');

// ---- descriptions and links
ok(J.url('example.com/job') === 'https://example.com/job' && J.url('javascript:alert(1)') === '' && J.url('data:text/html,x') === '' && J.url('hello') === '', 'only web and mail links');
ok(J.rich('see https://a.io/x?a=1&b=2.').includes('href="https://a.io/x?a=1&amp;b=2"'), 'addresses become links, without the full stop');
ok(J.rich('[a](https://en.wikipedia.org/wiki/A_(b))').includes('href="https://en.wikipedia.org/wiki/A_(b)"'), 'named links, brackets and all');
const bad = J.rich('<img src=x onerror=alert(1)> [x](javascript:alert(1)) [y](https://a.io/"onclick=1)');
ok(!/<img|href="javascript|"onclick/.test(bad), 'nothing typed can become code');
ok(J.rich('# T\n- a\n- b\n\n**c**') === '<h4>T</h4><ul><li>a</li><li>b</li></ul><p><strong>c</strong></p>', 'headings, lists, bold');

// ---- saving and files
eq(J.load(J.serialize(d)), d, 'saving and loading changes nothing');
const dup = J.load({ jobs: [{ id: 1, title: 'x', events: [{ id: 1, t: 'note', d: T }] }, { id: 1, title: 'y' }, { nope: 1 }, null] });
ok(new Set([dup.jobs[0].id, dup.jobs[1].id, dup.jobs[0].events[0].id]).size === 3 && dup.next > 3 && dup.jobs.length === 2, 'broken ids are repaired, junk dropped');
const before = d.jobs.length, r = J.addBackup(d, JSON.stringify(J.backupFile(d)));
ok(r.added === before && d.jobs.length === before * 2 && new Set(d.jobs.map((j) => j.id)).size === before * 2, 'import adds next to what is there, with new ids');
ok(throws(() => J.addBackup(d, '{}')) && throws(() => J.addBackup(d, 'x')), 'other files are refused');

// ---- the page
const root = path.join(__dirname, '..', 'hunt');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, s) => '<script>' + fs.readFileSync(path.join(root, s), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
const w = new JSDOM(html, { url: 'https://me.github.io/WaypointWeb/hunt/', runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(x) {
  x.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
  x.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  x.HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new x.Event('close')); };
} }).window;
const doc = w.document, q = (s) => doc.querySelector(s), rows = () => [...doc.querySelectorAll('#table tbody tr')];
const submit = () => q('#dlg form').dispatchEvent(new w.Event('submit', { cancelable: true }));
ok(/No applications yet/.test(q('#table').textContent), 'starts empty');
q('#add').click(); submit(); ok(q('#dlg').open && q('#dlg .err').textContent, 'an empty job is refused');
q('#dlg [name=title]').value = 'Data <b>Scientist</b>'; q('#dlg [name=link]').value = 'javascript:alert(1)'; submit();
ok(rows().length === 1 && !q('#table tbody b') && /Applied/.test(rows()[0].textContent), 'the job is in the table, as plain text');
rows()[0].click(); ok(!q('#ticket').hidden && !q('#ticket a'), 'the ticket opens; a script link gets no Open button');
q('#ticket [data-do=interview]').click(); q('#dlg [name=name]').value = 'Recruiter call'; submit();
ok(/Interviewing/.test(rows()[0].textContent) && q('#ticket [data-ef=name]').value === 'Recruiter call', 'interview landed');
q('#ticket [data-res=fail]').click();
ok(rows().length === 0 && /hidden by the filters/.test(q('#toast').textContent), 'rejected jobs leave the table, and the message says where it went');
q('#toast button').click(); ok(rows().length === 1 && /Interviewing/.test(rows()[0].textContent), 'Undo');
const set = (f, v) => { const el = q(`#ticket [data-f=${f}]`); el.value = v; el.dispatchEvent(new w.Event('change', { bubbles: true })); };
set('city', 'Berlin'); set('country', 'deutschland'); w.__hunt.render();
ok(rows()[0].querySelector('.c-country').textContent === 'Germany' && rows()[0].querySelector('.c-city').textContent === 'Berlin', 'city and country are in the table');
ok(q('#map .land [data-c=DE]').getAttribute('class') === 'has' && /Germany/.test(q('#map .mapside').textContent) && /Berlin/.test(q('#map .mapside').textContent), 'and on the map');
q('#map .mapside [data-c=DE]').click(); ok(rows().length === 1 && q('#chips .place'), 'a country can be picked');
q('#chips .place').click(); ok(!q('#chips .place'), 'and let go');
q('#mapbtn').click(); ok(q('#map').hidden, 'the map can be hidden'); q('#mapbtn').click(); ok(!q('#map').hidden, 'and shown');
q('#ticket [data-do=delete]').click(); ok(w.__hunt.data.jobs.length === 0 && q('#ticket').hidden, 'delete');
q('#toast button').click(); ok(w.__hunt.data.jobs.length === 1, 'and Undo brings it back');
q('#views [data-v=stats]').click();
ok(q('#funnel svg') && /100% \(1 of 1\)/.test(q('#funnel').textContent), 'the funnel draws');
eq(Object.keys(w.localStorage).filter((k) => !k.startsWith('waypoint/hunt/') && !k.startsWith('waypoint/site/')), [], 'saves only in its own namespace');

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
