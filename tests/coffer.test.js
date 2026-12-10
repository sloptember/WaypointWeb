'use strict';
/* Coffer's rules: amounts, entries, recurring items, totals, comparisons, backup. Run: npm test */
const L = require('../coffer/ledger.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };

// --- amounts
ok(L.parseAmount('1,234.50') === 123450 && L.parseAmount('500') === 50000 && L.parseAmount('Rs 12.5') === 1250 && L.parseAmount('0.05') === 5, 'amounts read as minor units');
ok(L.parseAmount('') === null && L.parseAmount('0') === null && L.parseAmount('-5') === 500 && L.parseAmount('abc') === null && L.parseAmount('1.234') === null, 'empty, zero, words and 3 decimals are refused (a minus sign is just dropped)');
ok(L.parseAmount('99999999999999') === null, 'absurdly large amounts are refused');
ok(L.money(123450, 'PKR') === 'PKR 1,234.50' && L.money(50000, 'PKR') === 'PKR 500' && L.money(-250, 'USD') === '−USD 2.50' && L.money(100, 'GBP', true) === '+GBP 1', 'amounts are shown with currency, no pointless decimals, signs');
ok(L.short(250000) === '2.5k' && L.short(123400000) === '1.2M' && L.short(-5000) === '−50' && L.short(0) === '0', 'short labels for graph axes');
ok(L.cleanCur('usd') === 'USD' && L.cleanCur('') === 'PKR' && L.cleanCur('$$') === 'PKR' && L.cleanCur('toolongcode') === 'PKR', 'currency codes');

// --- dates and months
ok(L.isDate('2026-02-28') && !L.isDate('2026-02-30') && !L.isDate('2026-13-01') && !L.isDate('26-1-1') && !L.isDate(null), 'dates are checked for real');
ok(L.addMonths('2026-12', 1) === '2027-01' && L.addMonths('2026-01', -1) === '2025-12' && L.addMonths('2026-03', -15) === '2024-12', 'adding months crosses years');
ok(L.dateIn('2026-02', 31) === '2026-02-28' && L.dateIn('2024-02', 31) === '2024-02-29' && L.dateIn('2026-04', 31) === '2026-04-30' && L.dateIn('2026-04', 5) === '2026-04-05', 'day 31 falls on the last day of a short month');

// --- loading
let d = L.load(null);
ok(d.sheets.length === 0 && d.cur === null && d.nextSheet === 1, 'nothing saved: no sheets');
ok(L.load('not json').sheets.length === 0 && L.load('{"sheets":5}').sheets.length === 0, 'unreadable data starts empty');
d = L.empty();
const s = L.addSheet(d, '  Home  ', 'usd', 100000);
ok(s.name === 'Home' && s.cur === 'USD' && s.open === 100000 && d.cur === s.id && d.nextSheet === 2, 'a sheet gets a trimmed name, currency and opening balance, and becomes current');
ok(throws(() => L.addSheet(d, '   ')), 'a sheet must be named');
const s2 = L.addSheet(d, 'Shop');
ok(s2.cur === 'PKR' && s2.open === 0 && d.cur === s2.id, 'default currency is PKR, opening balance 0');
L.removeSheet(d, s2.id);
ok(d.sheets.length === 1 && d.cur === s.id, 'deleting the current sheet moves to another');
L.removeSheet(d, s.id);
ok(d.sheets.length === 0 && d.cur === null, 'sheets can be deleted down to none');

// --- entries
const h = L.addSheet(L.empty(), 'Home', 'PKR', 0);
const e1 = L.addEntry(h, { d: '2026-12-01', k: 'in', a: 5000000, n: 'Salary', c: 'Salary' });
const e2 = L.addEntry(h, { d: '2026-12-03', k: 'out', a: 150000, n: 'Groceries', c: 'Food' });
const e3 = L.addEntry(h, { d: '2026-11-10', k: 'out', a: 300000, n: 'Electricity', c: 'Bills' });
ok(e1.id === 1 && e2.id === 2 && e3.id === 3, 'entries get their own numbers');
ok(throws(() => L.addEntry(h, { d: '2026-02-30', k: 'in', a: 100 })) && throws(() => L.addEntry(h, { d: '2026-02-01', k: 'in', a: 0 })) && throws(() => L.addEntry(h, { d: '2026-02-01', k: 'in', a: 1.5 })), 'a bad date or amount is refused and nothing is added');
ok(h.entries.length === 3, 'refused entries leave no trace');
L.updateEntry(h, 2, { d: '2026-12-04', k: 'out', a: 175000, n: 'Groceries and fruit', c: 'Food' });
ok(h.entries[1].a === 175000 && h.entries[1].d === '2026-12-04', 'an entry can be edited');
ok(L.monthTotals(h, '2026-12').in === 5000000 && L.monthTotals(h, '2026-12').out === 175000 && L.monthTotals(h, '2026-12').net === 4825000, 'month totals');
ok(L.monthTotals(h, '2026-11').out === 300000 && L.monthTotals(h, '2026-10').net === 0, 'another month, and an empty month');
ok(L.balance(h) === 5000000 - 175000 - 300000 && L.balance(h, '2026-11-30') === -300000, 'total money is everything in minus everything out');
h.open = 100000;
ok(L.balance(h) === 4525000 + 100000, 'the opening balance counts in total money');
h.open = 0;
ok(L.yearTotals(h, 2026).out === 475000 && L.yearTotals(h, 2025).in === 0, 'year totals');

// --- recurring
const r1 = L.addRecurring(h, { k: 'out', a: 4500000 / 10, n: 'Rent', c: 'Rent', day: 5, from: '2026-09', to: null });
ok(throws(() => L.addRecurring(h, { k: 'out', a: 100, day: 32, from: '2026-01' })) && throws(() => L.addRecurring(h, { k: 'out', a: 100, day: 1, from: '2026-05', to: '2026-04' })) && throws(() => L.addRecurring(h, { k: 'out', a: 0, day: 1, from: '2026-01' })), 'bad recurring items are refused');
let n = L.materialize(h, '2026-12-10');
ok(n === 4, 'rent from September to December gives four real entries');
ok(L.materialize(h, '2026-12-10') === 0, 'running it again adds nothing');
const rent = h.entries.filter((e) => e.r === r1.id);
ok(rent.length === 4 && rent.map((e) => e.d).join() === '2026-09-05,2026-10-05,2026-11-05,2026-12-05' && rent.every((e) => e.a === 450000 && e.k === 'out' && e.c === 'Rent'), 'dated on the 5th of each month');
ok(L.monthTotals(h, '2026-10').out === 450000, 'they count in the totals');
ok(L.materialize(h, '2026-12-31') === 0 && L.materialize(h, '2027-01-04') === 0, 'nothing is made before its day has come');
ok(L.materialize(h, '2027-01-05') === 1 && h.entries.filter((e) => e.r === r1.id).length === 5, 'on the day it is due, the next entry appears');
L.removeEntry(h, rent[1].id);                      // delete October
ok(L.materialize(h, '2027-01-05') === 0 && !h.entries.some((e) => e.d === '2026-10-05'), 'a deleted month is skipped, not made again');
ok(r1.skip.join() === '2026-10', 'the skipped month is remembered');
const nov = h.entries.find((e) => e.d === '2026-11-05');
L.updateEntry(h, nov.id, { d: '2026-11-08', k: 'out', a: 460000, n: 'Rent (late fee)', c: 'Rent' });
ok(L.materialize(h, '2027-01-05') === 0, 'editing a made entry (even its date) does not make a duplicate');
L.updateRecurring(h, r1.id, { k: 'out', a: 500000, n: 'Rent', c: 'Rent', day: 5, from: '2026-09', to: null });
ok(h.entries.filter((e) => e.r === r1.id && e.a === 450000).length === 3 && L.materialize(h, '2027-02-05') === 1 && h.entries[h.entries.length - 1].a === 500000, 'a new amount applies to months not made yet, earlier ones stay');
const r2 = L.addRecurring(h, { k: 'in', a: 100000, n: 'Tuition', c: 'Business', day: 31, from: '2026-01', to: '2026-03' });
L.materialize(h, '2027-06-01');
const tu = h.entries.filter((e) => e.r === r2.id);
ok(tu.length === 3 && tu.map((e) => e.d).join() === '2026-01-31,2026-02-28,2026-03-31', 'a recurring item stops at its end month, day 31 lands on the last day');
ok(L.nextDue(r1, '2027-02-20') === '2027-03-05' && L.nextDue(r2, '2027-06-01') === null && L.nextDue({ day: 31, from: '2027-01', to: null, skip: [] }, '2027-02-10') === '2027-02-28', 'next due date');
L.removeRecurring(h, r1.id);
ok(h.rec.length === 1 && h.entries.filter((e) => e.r === r1.id).length === 0 && h.entries.filter((e) => e.n.startsWith('Rent')).length > 0, 'stopping a recurring item keeps what it already made, as ordinary entries');
ok(L.materialize(h, '2028-01-01') === 0, 'once stopped, rent is not made any more (the tuition item had ended already)');

// --- comparisons
const c = L.addSheet(L.empty(), 'Compare', 'PKR', 0);
const put = (d, k, a, cat) => L.addEntry(c, { d, k, a, n: '', c: cat || '' });
put('2025-12-10', 'in', 100000); put('2025-12-11', 'out', 40000, 'Food');
put('2026-11-01', 'in', 200000); put('2026-11-02', 'out', 50000, 'food');
put('2026-12-01', 'in', 300000); put('2026-12-02', 'out', 100000, 'Food'); put('2026-12-03', 'out', 30000, 'Fun'); put('2026-12-04', 'out', 20000);
const cur = L.monthTotals(c, '2026-12'), prev = L.monthTotals(c, L.addMonths('2026-12', -1)), ly = L.monthTotals(c, L.addMonths('2026-12', -12));
ok(cur.in === 300000 && cur.out === 150000 && prev.out === 50000 && ly.in === 100000 && ly.net === 60000, 'this month, last month, same month last year');
ok(Math.abs(L.change(cur.out, prev.out) - 2) < 1e-9 && L.change(5, 0) === null && L.change(0, 100) === -1, 'change as a fraction, nothing to compare with when the old one is zero');
const tr = L.trend(c, '2026-12', 13);
ok(tr.length === 13 && tr[0].m === '2025-12' && tr[12].m === '2026-12' && tr[0].in === 100000 && tr[12].bal === 360000, 'a 13 month trend ends on the chosen month');
ok(tr[12].bal === L.balance(c) && tr[5].in === 0 && tr[0].bal === 60000, 'balance at each month end');
const ym = L.yearMonths(c, 2026);
ok(ym.length === 12 && ym[10].in === 200000 && ym[11].out === 150000 && ym[0].net === 0, 'twelve months of a year');
const cats = L.byCategory(c, '2026-12-01', '2026-12-31', 'out');
ok(cats.length === 3 && cats[0].c === 'Food' && cats[0].a === 100000 && cats[1].c === 'Fun' && cats[2].c === 'Uncategorised', 'spending per category, biggest first');
ok(Math.abs(cats[0].share - 100 / 150) < 1e-9, 'with its share of the total');
ok(L.byCategory(c, null, null, 'out').find((x) => x.c === 'Food').a === 190000, 'Food and food are one category');
ok(L.categories(c, 'out')[0] === 'Food' && L.categories(c, 'out').includes('Rent') && L.categories(c, 'in').includes('Salary'), 'suggested categories: used ones first, then the usual ones');

// --- saving and loading back
const data = L.empty(); L.addSheet(data, 'A', 'USD', 500); L.addEntry(data.sheets[0], { d: '2026-05-05', k: 'in', a: 1000, n: 'x', c: 'y' });
L.addRecurring(data.sheets[0], { k: 'out', a: 10, n: 'r', c: '', day: 1, from: '2026-01' }); L.materialize(data.sheets[0], '2026-03-01');
const back = L.load(L.serialize(data));
ok(back.sheets[0].entries.length === 4 && back.sheets[0].rec.length === 1 && back.sheets[0].open === 500 && back.sheets[0].cur === 'USD' && JSON.stringify(L.load(L.serialize(back))) === JSON.stringify(back), 'saved data reads back whole, and reading it again changes nothing');
const bad = L.load(JSON.stringify({ sheets: [{ id: 1, name: 'T', cur: 'PKR', entries: [{ id: 1, d: 'x', k: 'in', a: 5 }, { id: 2, d: '2026-01-01', k: 'in', a: -5 }, { id: 3, d: '2026-01-01', k: 'in', a: 5, n: 'ok' }, { id: 3, d: '2026-01-02', k: 'in', a: 6 }, { id: 9, d: '2026-01-02', k: 'out', a: 7, r: 4, m: '2026-01' }] }] }));
ok(bad.sheets[0].entries.length === 2 && bad.sheets[0].entries[1].r === 0 && bad.sheets[0].nextId === 10, 'bad entries, repeated numbers and orphan links are cleaned; new numbers never clash');

// --- backup
const f = L.backupFile(data);
ok(f.app === 'coffer' && f.v === 1 && f.sheets.length === 1, 'backup file has its label');
let rb = L.readBackup(JSON.stringify(f));
ok(rb.sheets.length === 1 && rb.skipped === 0, 'a backup reads back');
ok(throws(() => L.readBackup('nope')) && throws(() => L.readBackup('{"app":"habits"}')) && throws(() => L.readBackup('{"app":"coffer"}')), 'wrong files are refused with a message');
let msg = ''; try { L.readBackup('{"app":"waypoint-reference","boards":[]}'); } catch (e) { msg = e.message; }
ok(/Atlas/.test(msg), 'an Atlas backup is recognised and the person is told where it belongs');
const mine = L.load(L.serialize(data));
const added = L.addSheets(mine, rb.sheets);
ok(mine.sheets.length === 2 && added[0].name === 'A (imported)' && mine.cur === added[0].id && added[0].id !== mine.sheets[0].id, 'import adds next to what is there, never replaces, renames a repeated name');
ok(L.addSheets(mine, rb.sheets)[0].name === 'A (imported) (imported)', 'a repeated import keeps adding');
added[0].entries.pop();
ok(mine.sheets[0].entries.length === 4 && added[0].entries.length === 3, 'the imported copy is its own (changing it leaves the original alone)');

console.log(`coffer: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
