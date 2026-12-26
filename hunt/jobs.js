'use strict';
/* Hunt's rules: job applications, what happened to each one, where it stands, and the funnel. No screen in here, so it
   is tested (tests/hunt.test.js); hunt.js shows it.

   A job keeps a list of events, its journey. Where a job stands is never saved: it is worked out from the events and
   today's date, so an application goes idle by itself and wakes up by itself when a reply is added.

     applied    is a date on the job, not an event ('' = not applied yet)
     reply      they got back to you                 note      your own note or follow-up (not a reply)
     interview  one round, with a result: 'wait', 'pass' or 'fail'
     offer, accepted, declined                       rejected  with a reason
     withdrawn  you pulled out                       active    you put it back to active by hand */
(function () {
  const Places = typeof module !== 'undefined' && module.exports ? require('./places.js') : window.Places;
  const FORMAT = 'waypoint-hunt';
  const DEFAULT_IDLE = 60;
  const TYPES = ['reply', 'note', 'interview', 'offer', 'accepted', 'declined', 'rejected', 'withdrawn', 'active'];
  const RESULTS = ['wait', 'pass', 'fail'];
  const STATUS = {
    todo: 'Not applied yet', applied: 'Applied', interview: 'Interviewing', offer: 'Offer', accepted: 'Accepted',
    declined: 'Offer declined', idle: 'Idle', rejected: 'Rejected', withdrawn: 'Withdrawn',
  };
  /** The filter buttons over the table: which statuses each one shows, and which are on to begin with. */
  const GROUPS = [
    { id: 'todo', name: 'Not applied yet', has: ['todo'], on: true },
    { id: 'applied', name: 'Applied', has: ['applied'], on: true },
    { id: 'interview', name: 'Interviewing', has: ['interview'], on: true },
    { id: 'offer', name: 'Offers', has: ['offer', 'accepted', 'declined'], on: false },
    { id: 'idle', name: 'Idle', has: ['idle'], on: false },
    { id: 'rejected', name: 'Rejected', has: ['rejected'], on: false },
    { id: 'withdrawn', name: 'Withdrawn', has: ['withdrawn'], on: false },
  ];
  const FAILED = "Didn't pass the interview";
  const REASONS = [FAILED, 'No relocation', 'No visa sponsorship', 'Position filled or closed', 'Not enough experience', 'Salary', 'No reason given'];
  const FIELDS = { title: 200, company: 120, link: 2000, city: 80, country: 80, location: 120, salary: 80, source: 60, contact: 200, desc: 20000 };

  // ------------------------------------------------------------------ dates (YYYY-MM-DD, local days)
  const pad = (n) => String(n).padStart(2, '0');
  const utc = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
  function isDate(d) {
    if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    const x = new Date(utc(d));
    return x.getUTCFullYear() === +d.slice(0, 4) && x.getUTCMonth() + 1 === +d.slice(5, 7) && x.getUTCDate() === +d.slice(8, 10);
  }
  const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 86400000);
  const addDays = (d, n) => { const x = new Date(utc(d) + n * 86400000); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); };

  // ------------------------------------------------------------------ cleaning and saving
  const empty = () => ({ next: 1, idle: DEFAULT_IDLE, jobs: [] });
  const text = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').slice(0, max);
  const line = (v, max) => text(v, max * 2).replace(/\s+/g, ' ').trim().slice(0, max);
  const idleDays = (v) => { const n = Number(v); return Number.isInteger(n) && n >= 1 && n <= 999 ? n : null; };
  /** Only web and mail addresses become links; "example.com/job" gets https:// in front. Anything else is ''. */
  function url(v) {
    let u = typeof v === 'string' ? v.trim() : '';
    if (!u || /\s/.test(u)) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u) && /^[^/]+\.[^/]+/.test(u)) u = 'https://' + u;
    return /^(https?:\/\/[^/]|mailto:.)/i.test(u) ? u : '';
  }

  function cleanEvent(e, id) {
    if (!e || typeof e !== 'object' || !TYPES.includes(e.t) || !isDate(e.d)) return null;
    const out = { id, t: e.t, d: e.d, note: text(e.note, 4000) };
    if (e.t === 'interview') { out.name = line(e.name, 80); out.res = RESULTS.includes(e.res) ? e.res : 'wait'; if (isDate(e.said)) out.said = e.said; }
    if (e.t === 'rejected') { out.why = line(e.why, 80); if (e.auto === true) out.auto = true; }
    return out;
  }
  /** Any object -> a safe job with new ids from `data`, or null when it has neither a title nor a company. */
  function cleanJob(data, j) {
    if (!j || typeof j !== 'object') return null;
    const out = { id: 0 };
    for (const k in FIELDS) out[k] = k === 'desc' ? text(j[k], FIELDS[k]) : line(j[k], FIELDS[k]);
    if (!out.title && !out.company) return null;
    out.country = Places.tidy(out.country);
    // jobs from before there was a city and a country: take them out of the location when it names a country
    const was = j.city === undefined && j.country === undefined && Places.split(out.location);
    if (was) { out.city = line(was.city, FIELDS.city); out.country = was.country; out.location = was.rest; }
    out.applied = isDate(j.applied) ? j.applied : '';
    out.added = isDate(j.added) ? j.added : out.applied || '2000-01-01';
    out.id = data.next++;
    out.events = (Array.isArray(j.events) ? j.events : []).map((e) => cleanEvent(e, 0)).filter(Boolean);
    out.events.forEach((e) => { e.id = data.next++; });
    return out;
  }
  /** Saved text -> data. Keeps ids, so a ticket that is open stays open when another tab saves. */
  function load(raw) {
    let o = null;
    try { o = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { o = null; }
    const data = empty();
    if (!o || typeof o !== 'object') return data;
    data.idle = idleDays(o.idle) || DEFAULT_IDLE;
    const used = new Set();
    const keep = (item, was) => { if (Number.isInteger(was) && was > 0 && !used.has(was)) item.id = was; else { while (used.has(data.next)) data.next++; item.id = data.next++; } used.add(item.id); };
    for (const j of Array.isArray(o.jobs) ? o.jobs : []) {
      const c = cleanJob({ next: 1 }, j);
      if (!c) continue;
      const was = (Array.isArray(j.events) ? j.events : []).filter((e) => cleanEvent(e, 0)).map((e) => e.id);
      keep(c, j.id); c.events.forEach((e, i) => keep(e, was[i]));
      data.jobs.push(c);
    }
    data.next = Math.max(data.next, Number.isInteger(o.next) ? o.next : 1, ...[...used].map((n) => n + 1));
    return data;
  }
  const serialize = (data) => JSON.stringify(data);

  // ------------------------------------------------------------------ changing things
  const getJob = (data, id) => data.jobs.find((j) => j.id === id) || null;
  function addJob(data, fields, today) {
    const j = cleanJob(data, { ...fields, events: [], added: today });
    if (!j) throw new Error('Give the job a title or a company.');
    data.jobs.push(j);
    return j;
  }
  /** Changes one field. A title and company can't both be empty. */
  function setField(job, key, value) {
    if (key === 'applied') {
      if (value !== '' && !isDate(value)) throw new Error('Pick a real date.');
      job.applied = value; return;
    }
    if (!(key in FIELDS)) throw new Error('No such field.');
    let v = key === 'desc' ? text(value, FIELDS[key]) : line(value, FIELDS[key]);
    if (key === 'country') v = Places.tidy(v);
    if ((key === 'title' && !v && !job.company) || (key === 'company' && !v && !job.title)) throw new Error('A job needs a title or a company.');
    job[key] = v;
  }
  function removeJob(data, id) { data.jobs = data.jobs.filter((j) => j.id !== id); }

  /** Adds to the journey. Anything that happens to a job means it was applied for, so an empty date is filled in. */
  function addEvent(data, job, e) {
    const c = cleanEvent(e, 0);
    if (!c) throw new Error('Pick a real date.');
    c.id = data.next++;
    if (c.t === 'interview' && !c.name) c.name = 'Interview ' + (job.events.filter((x) => x.t === 'interview').length + 1);
    if (!job.applied && c.t !== 'note' && c.t !== 'withdrawn') job.applied = c.d;
    job.events.push(c);
    return c;
  }
  function removeEvent(job, id) {
    job.events = job.events.filter((e) => e.id !== id);
    if (!failedRound(job)) job.events = job.events.filter((e) => !e.auto);   // the rejection a failed round brought goes with it
  }
  /** Failing a round also rejects the job (that is what it nearly always means). Changing it back takes that away again. */
  function setResult(data, job, id, res, today) {
    const e = job.events.find((x) => x.id === id);
    if (!e || e.t !== 'interview' || !RESULTS.includes(res)) return;
    e.res = res;
    if (res === 'wait') delete e.said; else e.said = today;      // the day you heard, which restarts the idle clock
    job.events = job.events.filter((x) => !(x.t === 'rejected' && x.auto));
    if (res === 'fail' && !isClosed(job)) addEvent(data, job, { t: 'rejected', d: today < e.d ? e.d : today, why: FAILED, auto: true });
  }

  // ------------------------------------------------------------------ where a job stands
  /** The journey in order: by date, and by when it was added on the same day. */
  const timeline = (job) => job.events.slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.id - b.id));
  /** The last thing that settled it ('offer', 'accepted', 'declined', 'rejected', 'withdrawn'), or null while it is open.
      It goes by when it was added, not by date: whatever you logged last is what you mean. */
  function outcome(job) {
    let last = null;
    for (const e of job.events.slice().sort((a, b) => a.id - b.id)) {
      if (['offer', 'accepted', 'declined', 'rejected', 'withdrawn'].includes(e.t)) last = e;
      else if (e.t === 'active') last = null;
    }
    return last;
  }
  const isClosed = (job) => { const o = outcome(job); return !!o && o.t !== 'offer'; };
  /** The day the idle clock counts from: applying, or the last time they moved. Your own notes don't count as a reply. */
  function lastReply(job) {
    let d = job.applied;
    for (const e of job.events) { if (e.t !== 'note' && e.d > d) d = e.d; if (e.said && e.said > d) d = e.said; }
    return d;
  }
  function status(job, today, idle) {
    const o = outcome(job);
    if (o) return o.t;
    if (!job.applied) return 'todo';
    if (daysBetween(lastReply(job), today) >= idle) return 'idle';
    return job.events.some((e) => e.t === 'interview') ? 'interview' : 'applied';
  }
  /** The next interview still to come, or null. */
  function upcoming(job, today) {
    if (outcome(job)) return null;
    return timeline(job).find((e) => e.t === 'interview' && e.res === 'wait' && e.d >= today) || null;
  }

  // ------------------------------------------------------------------ the funnel
  /** How far a job got, whatever happened after: 0 not applied, 1 applied, 2 interview, 3 passed, 4 offer.
      Passed means every round so far was passed: one still waiting for a result, or one failed, is not a pass yet.
      An offer counts as having passed, even if the rounds before it were never filled in. */
  function reached(job) {
    if (!job.applied) return 0;
    if (job.events.some((e) => e.t === 'offer' || e.t === 'accepted' || e.t === 'declined')) return 4;
    const rounds = job.events.filter((e) => e.t === 'interview');
    if (!rounds.length) return 1;
    return rounds.every((e) => e.res === 'pass') ? 3 : 2;
  }
  const failedRound = (job) => job.events.some((e) => e.t === 'interview' && e.res === 'fail');

  /** The four stages, and for each one what happened to the jobs that stopped there. */
  function funnel(jobs, today, idle) {
    const got = jobs.map((j) => ({ j, at: reached(j), st: status(j, today, idle) })).filter((x) => x.at > 0);
    const NAMES = ['Applied', 'Interview landed', 'Interview passed', 'Job offer'];
    const all = got.length;
    return NAMES.map((name, i) => {
      const n = got.filter((x) => x.at >= i + 1).length, prev = i ? got.filter((x) => x.at >= i).length : null;
      const here = got.filter((x) => x.at === i + 1), why = new Map();
      const add = (k) => why.set(k, (why.get(k) || 0) + 1);
      for (const { j, st } of here) {
        const o = outcome(j);
        if (st === 'rejected') add('Rejected: ' + (failedRound(j) ? FAILED : (o && o.why) || 'No reason given'));
        else if (st === 'applied') add('Waiting for a reply');
        else if (st === 'interview') add(i === 2 ? 'Waiting to hear back' : failedRound(j) ? FAILED : 'Waiting for a result');
        else if (st === 'idle') add('Gone idle');
        else if (st === 'offer') add('Waiting for your answer');
        else add(STATUS[st]);
      }
      return {
        name, n, prev,
        ofPrev: prev ? n / prev : null, ofAll: all ? n / all : null,
        stopped: [...why].map(([label, c]) => ({ label, n: c })).sort((a, b) => b.n - a.n || (a.label < b.label ? -1 : 1)),
      };
    });
  }
  /** Round 1, 2, 3...: how many jobs got that far and how it went. */
  function rounds(jobs) {
    const out = [];
    for (const j of jobs) {
      if (!j.applied) continue;
      timeline(j).filter((e) => e.t === 'interview').forEach((e, i) => {
        const r = out[i] || (out[i] = { round: i + 1, n: 0, pass: 0, fail: 0, wait: 0 });
        r.n++; r[e.res]++;
      });
    }
    return out;
  }
  function sources(jobs) {
    const m = new Map();
    for (const j of jobs) {
      const at = reached(j); if (!at) continue;
      const k = j.source.toLowerCase(), r = m.get(k) || m.set(k, { name: j.source || 'No source', n: 0, interviews: 0, offers: 0 }).get(k);
      r.n++; if (at >= 2) r.interviews++; if (at >= 4) r.offers++;
    }
    return [...m.values()].sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1));
  }
  /** Days from applying to the first thing they did (a reply, an interview, an offer or a no), middle value. */
  function daysToReply(jobs) {
    const d = [];
    for (const j of jobs) {
      if (!j.applied) continue;
      const e = timeline(j).find((x) => ['reply', 'interview', 'offer', 'rejected'].includes(x.t) && x.d >= j.applied);
      if (e) d.push(daysBetween(j.applied, e.d));
    }
    if (!d.length) return null;
    d.sort((a, b) => a - b);
    const m = d.length >> 1;
    return { n: d.length, days: d.length % 2 ? d[m] : Math.round((d[m - 1] + d[m]) / 2) };
  }

  /** The code of the country a job is in, or '' when it has none or it isn't on the map. */
  const countryOf = (job) => Places.find(job.country);
  /** One line per country, most jobs first: { code, name, n, cities: [{ name, n }], jobs }. Jobs without one are left out. */
  function countries(jobs) {
    const by = new Map();
    for (const j of jobs) {
      const code = countryOf(j); if (!code) continue;
      if (!by.has(code)) by.set(code, { code, name: Places.name(code), n: 0, cities: [], jobs: [] });
      const c = by.get(code); c.n++; c.jobs.push(j);
      if (!j.city) continue;
      const t = c.cities.find((x) => x.name.toLowerCase() === j.city.toLowerCase());
      if (t) t.n++; else c.cities.push({ name: j.city, n: 1 });
    }
    const order = (a, b) => b.n - a.n || a.name.localeCompare(b.name);
    for (const c of by.values()) c.cities.sort(order);
    return [...by.values()].sort(order);
  }

  // ------------------------------------------------------------------ descriptions
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const anchor = (u, label) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  function inline(s) {
    const re = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)|(https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"])|\*\*([^*]+)\*\*/g;
    let out = '', last = 0, m;
    while ((m = re.exec(s))) {
      out += esc(s.slice(last, m.index));
      if (m[1] != null) { const u = url(m[2]); out += u ? anchor(u, esc(m[1])) : esc(m[0]); }
      else if (m[3] != null) out += anchor(m[3], esc(m[3]));
      else out += `<strong>${esc(m[4])}</strong>`;
      last = re.lastIndex;
    }
    return out + esc(s.slice(last));
  }
  /** Plain text with links, **bold**, # headings and - lists -> safe HTML (everything else is escaped). */
  function rich(src) {
    let out = '', list = false;
    for (const l of String(src || '').replace(/\r\n?/g, '\n').split('\n')) {
      const li = l.match(/^\s*[-*•]\s+(.*)$/), hd = l.match(/^#{1,4}\s+(.*)$/);
      if (li && !list) { out += '<ul>'; list = true; }
      if (!li && list) { out += '</ul>'; list = false; }
      if (li) out += `<li>${inline(li[1])}</li>`;
      else if (hd) out += `<h4>${inline(hd[1])}</h4>`;
      else if (l.trim()) out += `<p>${inline(l)}</p>`;
    }
    return out + (list ? '</ul>' : '');
  }

  // ------------------------------------------------------------------ files
  const backupFile = (data) => ({ format: FORMAT, version: 1, idle: data.idle, jobs: data.jobs });
  /** Adds the jobs in a backup next to the ones already here. Returns how many were added and left out. */
  function addBackup(data, raw) {
    let o;
    try { o = JSON.parse(raw); } catch (e) { throw new Error('That file is not valid JSON.'); }
    if (!o || o.format !== FORMAT || !Array.isArray(o.jobs)) throw new Error('That file is not a Hunt backup.');
    let added = 0, skipped = 0;
    for (const j of o.jobs) { const c = cleanJob(data, j); if (c) { data.jobs.push(c); added++; } else skipped++; }
    return { added, skipped };
  }

  const api = {
    FORMAT, DEFAULT_IDLE, STATUS, GROUPS, REASONS, FAILED, FIELDS, isDate, daysBetween, addDays, idleDays, url, esc, rich,
    empty, load, serialize, getJob, addJob, setField, removeJob, addEvent, removeEvent, setResult,
    timeline, outcome, lastReply, status, upcoming, reached, funnel, rounds, sources, daysToReply, countryOf, countries, backupFile, addBackup,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.Jobs = api;
})();
