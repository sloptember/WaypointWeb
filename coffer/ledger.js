'use strict';
/* Coffer's rules, with no screen in them so they can be tested (npm test): sheets, entries, monthly recurring items,
   totals, comparisons and backup files.

   Money is kept as whole minor units (paisa, cents) so adding it up never drifts: 1234.50 is stored as 123450.
   Dates are plain 'YYYY-MM-DD' text and months 'YYYY-MM', in the person's own time zone, never converted.

   Saved data (one text under the key "sheets"):
     { v:1, cur:<sheet id|null>, nextSheet:n, sheets:[ Sheet ] }
     Sheet  { id, name, cur:'PKR', open:<opening balance>, nextId, entries:[ Entry ], rec:[ Recurring ] }
     Entry  { id, d, k:'in'|'out', a, n:<what for>, c:<category>, r:<recurring id or 0>, m:<month it was made for> }
     Recurring { id, k, a, n, c, unit:'week'|'month'|'year', every:1-99, from:'YYYY-MM-DD', to:'YYYY-MM-DD'|null,
                 day:1-31 (the day of the month it started on), skip:[ 'YYYY-MM-DD' ] }
   A recurring item adds a real entry on each of its dates (every `every` weeks, months or years, counted from `from`)
   up to today. `m` on an entry is the date it was made for. Deleting one of those entries puts that date in `skip` so
   it is not made again; editing one just edits it. The first version of Coffer saved monthly items as
   { day, from:'YYYY-MM', to:'YYYY-MM' }; those are read as "every 1 month" and moved to dates when loaded. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Ledger = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const MAX = 1e12;                       // largest amount kept, in minor units
  const pad = (n) => String(n).padStart(2, '0');
  const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();          // days in month m (1-12)
  const isDate = (s) => {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number);
    return y >= 1970 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= dim(y, m);
  };
  const isMonth = (s) => typeof s === 'string' && /^\d{4}-\d{2}$/.test(s) && isDate(s + '-01');
  const monthOf = (d) => d.slice(0, 7);
  const addMonths = (mk, n) => { const [y, m] = mk.split('-').map(Number); const t = y * 12 + (m - 1) + n; return Math.floor(t / 12) + '-' + pad((t % 12) + 1); };
  const monthsBetween = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
  const dateIn = (mk, day) => { const [y, m] = mk.split('-').map(Number); return mk + '-' + pad(Math.min(day, dim(y, m))); };
  const clampStr = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '');

  /** "1,234.50" -> 123450. Returns null for anything that isn't a positive amount with at most two decimals. */
  function parseAmount(text) {
    const s = String(text == null ? '' : text).replace(/[^\d.,]/g, '').replace(/,/g, '');
    const m = /^(\d+)(?:\.(\d{0,2}))?$/.exec(s);
    if (!m) return null;
    const c = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    return c > 0 && c <= MAX ? c : null;
  }
  const cleanCur = (s) => { const c = typeof s === 'string' ? s.trim().toUpperCase() : ''; return /^[A-Z]{2,6}$/.test(c) ? c : 'PKR'; };
  /** 123450 -> "PKR 1,234.50" (no decimals for whole amounts). Negative amounts get a minus sign. */
  function money(c, cur, plus) {
    const n = Math.abs(c) / 100, whole = Math.abs(c) % 100 === 0;
    const t = new Intl.NumberFormat('en', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(n);
    return (c < 0 ? '−' : plus && c > 0 ? '+' : '') + (cur ? cur + ' ' : '') + t;
  }
  /** Short axis labels: 1.2k, 3.4M. Amounts in minor units. */
  function short(c) {
    const n = Math.abs(c) / 100, s = c < 0 ? '−' : '';
    if (n >= 1e9) return s + +(n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return s + +(n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return s + +(n / 1e3).toFixed(1) + 'k';
    return s + Math.round(n);
  }

  // ------------------------------------------------------------------ cleaning what was saved
  const KIND = (k) => (k === 'in' ? 'in' : 'out');
  const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);

  function cleanEntry(e) {
    if (!e || typeof e !== 'object' || !isDate(e.d)) return null;
    const id = int(e.id, 1, 1e9), a = int(e.a, 1, MAX);
    if (id === null || a === null) return null;
    const out = { id, d: e.d, k: KIND(e.k), a, n: clampStr(e.n, 200), c: clampStr(e.c, 30), r: 0, m: '' };
    if (int(e.r, 1, 1e9) !== null && (isDate(e.m) || isMonth(e.m))) { out.r = e.r; out.m = e.m; }
    return out;
  }
  const UNITS = ['week', 'month', 'year'];
  function cleanRec(r) {
    if (!r || typeof r !== 'object') return null;
    const id = int(r.id, 1, 1e9), a = int(r.a, 1, MAX);
    if (id === null || a === null) return null;
    const base = { id, k: KIND(r.k), a, n: clampStr(r.n, 200), c: clampStr(r.c, 30) };
    const list = (v, ok, conv) => (Array.isArray(v) ? [...new Set(v.filter(ok).map(conv))].slice(0, 6000) : []);
    if (isDate(r.from)) {
      const day = int(r.day, 1, 31) || +r.from.slice(8);
      return Object.assign(base, { unit: UNITS.includes(r.unit) ? r.unit : 'month', every: int(r.every, 1, 99) || 1, from: r.from, to: isDate(r.to) && r.to >= r.from ? r.to : null, day, skip: list(r.skip, isDate, (d) => d) });
    }
    if (isMonth(r.from)) {                 // the first version: monthly, on `day`
      const day = int(r.day, 1, 31);
      if (day === null) return null;
      return Object.assign(base, { unit: 'month', every: 1, from: dateIn(r.from, day), to: isMonth(r.to) && r.to >= r.from ? dateIn(r.to, 31) : null, day, skip: list(r.skip, isMonth, (m) => dateIn(m, day)) });
    }
    return null;
  }
  function cleanSheet(s) {
    if (!s || typeof s !== 'object') return null;
    const id = int(s.id, 1, 1e9);
    if (id === null) return null;
    const seen = new Set(), entries = [], rec = [];
    for (const e of Array.isArray(s.entries) ? s.entries : []) { const c = cleanEntry(e); if (c && !seen.has(c.id)) { seen.add(c.id); entries.push(c); } }
    const rseen = new Set();
    for (const r of Array.isArray(s.rec) ? s.rec : []) { const c = cleanRec(r); if (c && !rseen.has(c.id)) { rseen.add(c.id); rec.push(c); } }
    const ids = entries.map((e) => e.id).concat(rec.map((r) => r.id));
    const nextId = Math.max(int(s.nextId, 1, 1e9) || 1, ids.length ? Math.max(...ids) + 1 : 1);
    const open = Number.isInteger(s.open) && Math.abs(s.open) <= MAX ? s.open : 0;
    // a generated entry whose recurring item is gone is just an ordinary entry now; an old one is dated by its day
    const recById = new Map(rec.map((r) => [r.id, r]));
    for (const e of entries) {
      if (e.r && !recById.has(e.r)) { e.r = 0; e.m = ''; }
      else if (e.r && isMonth(e.m)) e.m = dateIn(e.m, recById.get(e.r).day);
    }
    return { id, name: clampStr(s.name, 60) || 'Sheet', cur: cleanCur(s.cur), open, nextId, entries, rec };
  }
  const empty = () => ({ v: 1, cur: null, nextSheet: 1, sheets: [] });

  /** Reads the saved text. Anything unreadable gives an empty set of sheets, never an error. */
  function load(text) {
    let o = null;
    try { o = JSON.parse(text); } catch (e) { return empty(); }
    if (!o || typeof o !== 'object' || !Array.isArray(o.sheets)) return empty();
    const sheets = [], seen = new Set();
    for (const s of o.sheets) { const c = cleanSheet(s); if (c && !seen.has(c.id)) { seen.add(c.id); sheets.push(c); } }
    const top = sheets.length ? Math.max(...sheets.map((s) => s.id)) + 1 : 1;
    return { v: 1, cur: sheets.some((s) => s.id === o.cur) ? o.cur : sheets.length ? sheets[0].id : null, nextSheet: Math.max(int(o.nextSheet, 1, 1e9) || 1, top), sheets };
  }
  const serialize = (data) => JSON.stringify(data);

  // ------------------------------------------------------------------ sheets
  function addSheet(data, name, cur, open) {
    const n = clampStr(name, 60);
    if (!n) throw new Error('Give the sheet a name.');
    const s = { id: data.nextSheet++, name: n, cur: cleanCur(cur), open: Number.isInteger(open) && Math.abs(open) <= MAX ? open : 0, nextId: 1, entries: [], rec: [] };
    data.sheets.push(s); data.cur = s.id;
    return s;
  }
  function removeSheet(data, id) {
    const i = data.sheets.findIndex((s) => s.id === id);
    if (i < 0) return;
    data.sheets.splice(i, 1);
    if (data.cur === id) data.cur = data.sheets.length ? data.sheets[Math.min(i, data.sheets.length - 1)].id : null;
  }
  const getSheet = (data, id) => data.sheets.find((s) => s.id === id) || null;

  // ------------------------------------------------------------------ entries
  function fields(f) {
    if (!isDate(f.d)) throw new Error('Pick a date.');
    const a = int(f.a, 1, MAX);
    if (a === null) throw new Error('Type an amount above zero.');
    return { d: f.d, k: KIND(f.k), a, n: clampStr(f.n, 200), c: clampStr(f.c, 30) };
  }
  function addEntry(sheet, f) {
    const e = Object.assign({ id: sheet.nextId++, r: 0, m: '' }, fields(f));
    sheet.entries.push(e);
    return e;
  }
  function updateEntry(sheet, id, f) {
    const e = sheet.entries.find((x) => x.id === id);
    if (!e) throw new Error('That entry is gone.');
    Object.assign(e, fields(f));
    return e;
  }
  function removeEntry(sheet, id) {
    const i = sheet.entries.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [e] = sheet.entries.splice(i, 1);
    if (e.r) { const r = sheet.rec.find((x) => x.id === e.r); if (r && !r.skip.includes(e.m)) r.skip.push(e.m); }   // do not make it again
  }

  // ------------------------------------------------------------------ recurring items
  function recFields(f) {
    const a = int(f.a, 1, MAX);
    if (a === null) throw new Error('Type an amount above zero.');
    if (!UNITS.includes(f.unit)) throw new Error('Pick how often it repeats: weeks, months or years.');
    const every = int(f.every, 1, 99);
    if (every === null) throw new Error('Repeat every 1 to 99 weeks, months or years.');
    if (!isDate(f.from)) throw new Error('Pick the date it starts.');
    if (f.to && (!isDate(f.to) || f.to < f.from)) throw new Error('The end date cannot be before the start date.');
    return { k: KIND(f.k), a, n: clampStr(f.n, 200), c: clampStr(f.c, 30), unit: f.unit, every, from: f.from, to: f.to || null, day: +f.from.slice(8) };
  }
  function addRecurring(sheet, f) {
    const r = Object.assign({ id: sheet.nextId++, skip: [] }, recFields(f));
    sheet.rec.push(r);
    return r;
  }
  function updateRecurring(sheet, id, f) {
    const r = sheet.rec.find((x) => x.id === id);
    if (!r) throw new Error('That recurring item is gone.');
    Object.assign(r, recFields(f));
    return r;
  }
  /** Stops it. Entries it already made stay, as ordinary entries. */
  function removeRecurring(sheet, id) {
    const i = sheet.rec.findIndex((x) => x.id === id);
    if (i < 0) return;
    sheet.rec.splice(i, 1);
    for (const e of sheet.entries) if (e.r === id) { e.r = 0; e.m = ''; }
  }
  const addDays = (d, n) => { const [y, m, dd] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, dd + n)); return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()); };
  /** The i-th date of a recurring item (0 is its start). A day that a month does not have (31st, 29 Feb) lands on the last day. */
  function nth(r, i) {
    if (r.unit === 'week') return addDays(r.from, 7 * r.every * i);
    if (r.unit === 'year') return dateIn(String(+r.from.slice(0, 4) + r.every * i).padStart(4, '0') + '-' + r.from.slice(5, 7), r.day);
    return dateIn(addMonths(r.from.slice(0, 7), r.every * i), r.day);
  }
  /** Every date of a recurring item up to `upTo` (or its end date, if that comes first). */
  function occurrences(r, upTo) {
    const last = r.to && r.to < upTo ? r.to : upTo, out = [];
    for (let i = 0; i < 6000; i++) { const d = nth(r, i); if (d > last) break; out.push(d); }
    return out;
  }
  /** Makes the entries that are due (every date from the start up to today). Safe to run again and again.
      Returns how many were added. */
  function materialize(sheet, today) {
    if (!isDate(today)) return 0;
    const have = new Set(sheet.entries.filter((e) => e.r).map((e) => e.r + '|' + e.m));
    let added = 0;
    for (const r of sheet.rec) {
      for (const d of occurrences(r, today)) {
        if (r.skip.includes(d) || have.has(r.id + '|' + d)) continue;
        sheet.entries.push({ id: sheet.nextId++, d, k: r.k, a: r.a, n: r.n, c: r.c, r: r.id, m: d });
        have.add(r.id + '|' + d); added++;
      }
    }
    return added;
  }
  /** How many entries saving this item would add right now (for the form to say so before it happens). */
  function pending(sheet, r, today) {
    const have = new Set(sheet.entries.filter((e) => e.r && e.r === r.id).map((e) => e.m));
    const skip = r.skip || [];
    return occurrences(r, today).filter((d) => !skip.includes(d) && !have.has(d)).length;
  }
  /** The next date it comes round (today counts), or null when it has ended. */
  function nextDue(r, today) {
    for (let i = 0; i < 6000; i++) {
      const d = nth(r, i);
      if (r.to && d > r.to) return null;
      if (d >= today && !r.skip.includes(d)) return d;
    }
    return null;
  }
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const ordinal = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
  /** "Every 2 weeks on Friday", "Every month on the 5th", "Every 5 years on 29 Feb". */
  function describe(r) {
    const n = r.every, pl = (w) => (n === 1 ? w : n + ' ' + w + 's');
    if (r.unit === 'week') return `Every ${pl('week')} on ${WEEKDAYS[new Date(r.from + 'T00:00:00Z').getUTCDay()]}`;
    if (r.unit === 'year') return `Every ${pl('year')} on ${r.day} ${MONTHS[+r.from.slice(5, 7) - 1]}`;
    return `Every ${pl('month')} on the ${ordinal(r.day)}`;
  }

  // ------------------------------------------------------------------ totals and comparisons
  const sum = (list) => { let i = 0, o = 0; for (const e of list) { if (e.k === 'in') i += e.a; else o += e.a; } return { in: i, out: o, net: i - o }; };
  /** In, out and net for entries dated from `from` to `to` (both included, either may be left out). */
  function range(sheet, from, to) {
    return sum(sheet.entries.filter((e) => (!from || e.d >= from) && (!to || e.d <= to)));
  }
  const monthTotals = (sheet, mk) => range(sheet, mk + '-01', mk + '-31');
  const yearTotals = (sheet, y) => range(sheet, y + '-01-01', y + '-12-31');
  /** Total money: the opening balance plus everything in minus everything out, up to a date (or all of it). */
  function balance(sheet, to) {
    const t = range(sheet, null, to || null);
    return sheet.open + t.net;
  }
  /** `n` months ending at `endMonth`, each with in, out, net and the balance at the end of the month. */
  function trend(sheet, endMonth, n) {
    const out = [];
    for (let i = n - 1; i >= 0; i--) {
      const m = addMonths(endMonth, -i), t = monthTotals(sheet, m);
      out.push({ m, in: t.in, out: t.out, net: t.net, bal: balance(sheet, m + '-31') });
    }
    return out;
  }
  /** The twelve months of a year, in and out and net. */
  function yearMonths(sheet, y) {
    const out = [];
    for (let m = 1; m <= 12; m++) { const k = y + '-' + pad(m), t = monthTotals(sheet, k); out.push({ m: k, in: t.in, out: t.out, net: t.net }); }
    return out;
  }
  /** Where money went (or came from): totals per category for a date range, biggest first. */
  function byCategory(sheet, from, to, kind) {
    const map = new Map();
    let total = 0;
    for (const e of sheet.entries) {
      if (e.k !== kind || (from && e.d < from) || (to && e.d > to)) continue;
      const key = e.c.toLowerCase();
      const g = map.get(key) || { c: e.c || 'Uncategorised', a: 0 };
      g.a += e.a; total += e.a; map.set(key, g);
    }
    return [...map.values()].sort((x, y) => y.a - x.a).map((g) => ({ c: g.c, a: g.a, share: total ? g.a / total : 0 }));
  }
  /** How much bigger (+) or smaller (-) `cur` is than `prev`, as a fraction. null when there is nothing to compare with. */
  const change = (cur, prev) => (prev === 0 ? null : (cur - prev) / Math.abs(prev));
  /** Every category name used or usual, for the suggestions in the entry form. */
  const DEFAULT_CATS = { in: ['Salary', 'Business', 'Gift', 'Refund', 'Other'], out: ['Food', 'Rent', 'Bills', 'Transport', 'Shopping', 'Health', 'Fun', 'Other'] };
  function categories(sheet, kind) {
    const seen = new Set(), out = [];
    for (const c of sheet.entries.filter((e) => e.k === kind).map((e) => e.c).concat(sheet.rec.filter((r) => r.k === kind).map((r) => r.c), DEFAULT_CATS[kind])) {
      if (c && !seen.has(c.toLowerCase())) { seen.add(c.toLowerCase()); out.push(c); }
    }
    return out;
  }

  // ------------------------------------------------------------------ backup and import
  const backupFile = (data) => ({ app: 'coffer', v: 1, saved: new Date().toISOString(), sheets: data.sheets });
  /** The sheets in a backup file, cleaned. Throws a sentence the person can read when it is the wrong kind of file. */
  function readBackup(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error("That file isn't a Coffer backup."); }
    if (!o || typeof o !== 'object') throw new Error("That file isn't a Coffer backup.");
    if (o.app !== 'coffer') throw new Error(o.app === 'waypoint-reference' ? 'That is an Atlas backup. Import it in Atlas.' : "That file isn't a Coffer backup.");
    if (!Array.isArray(o.sheets)) throw new Error('That backup has no sheets in it.');
    const sheets = [];
    for (const s of o.sheets) { const c = cleanSheet(s); if (c) sheets.push(c); }
    return { sheets, skipped: o.sheets.length - sheets.length };
  }
  /** Adds backup sheets next to the ones already here, never replacing any. A name that is taken gets "(imported)". */
  function addSheets(data, sheets) {
    const added = [];
    for (const s of sheets) {
      let name = s.name;
      while (data.sheets.some((x) => x.name.toLowerCase() === name.toLowerCase())) name += ' (imported)';
      const copy = JSON.parse(JSON.stringify(s));
      copy.id = data.nextSheet++; copy.name = name.slice(0, 80);
      data.sheets.push(copy); added.push(copy);
    }
    if (added.length) data.cur = added[0].id;
    return added;
  }

  return { MAX, isDate, isMonth, monthOf, addMonths, monthsBetween, dateIn, dim, parseAmount, cleanCur, money, short, empty, load, serialize,
    addSheet, removeSheet, getSheet, addEntry, updateEntry, removeEntry, addRecurring, updateRecurring, removeRecurring, materialize, pending, occurrences, describe, addDays, nextDue,
    range, monthTotals, yearTotals, balance, trend, yearMonths, byCategory, change, categories, DEFAULT_CATS, backupFile, readBackup, addSheets };
});
