// Roadmaps web: data model, storage, Pulse scoring, graph layout, JSON
// import/export and a small Markdown renderer. No UI code here.
'use strict';

(function () {
  const RM = (window.RM = {});

  // This app's own saved data (shared/store.js). roadmap_web, the stand-alone version, keeps its own copy elsewhere.
  const db = window.Store.app('roadmaps');
  const STORE_KEY = db.key('data');
  const FORMAT = 'roadmap-web/v1';
  const FILE_FORMAT = 'roadmap-app/v1'; // same files as the desktop app
  const BACKUP_FORMAT = 'roadmap-web/backup';

  RM.NODE_W = 230;
  RM.NODE_H = 112;
  const H_GAP = 50;
  const V_GAP = 90;

  RM.DEFAULT_WINDOW = 30;
  RM.DEFAULT_TARGET = 80;
  RM.MAX_WINDOW = 365;

  RM.COLORS = [
    ['Violet', '#7c5cff'],
    ['Indigo', '#6366f1'],
    ['Blue', '#3b82f6'],
    ['Cyan', '#06b6d4'],
    ['Teal', '#14b8a6'],
    ['Lime', '#84cc16'],
    ['Orange', '#f97316'],
    ['Rose', '#f43f5e'],
    ['Pink', '#ec4899'],
    ['Slate', '#64748b'],
  ];
  RM.DEFAULT_COLOR = RM.COLORS[0][1];
  // Each roadmap has its own colour (its card, and every screen inside it). The rest of the site uses the
  // shared accent colour. Colours are shaded the same way as the accent (shared/accent.js).

  // ------------------------------------------------- images and labels
  // Labels are colours, not words: a fixed palette of eight. A node or task holds a list of colour ids.
  RM.LABEL_COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
  RM.MAX_LABELS = RM.LABEL_COLORS.length;
  RM.LABEL_HEX = { red: '#e5534b', orange: '#f0883e', yellow: '#e3b341', green: '#57ab5a', teal: '#2fb5b0', blue: '#539bf5', purple: '#986ee2', pink: '#e275ad' };
  RM.LABEL_SHADES = RM.LABEL_COLORS.length;

  /** An image is an http(s) link, or "local:<name>": a picture the desktop app copied into its own folder. Anything else becomes ''. */
  RM.LOCAL_IMAGE = /^local:[a-f0-9]{24}\.(png|jpg|gif|webp|bmp)$/;
  RM.isLocalImage = (u) => typeof u === 'string' && RM.LOCAL_IMAGE.test(u);
  RM.cleanImage = (u) => {
    if (typeof u !== 'string') return '';
    u = u.trim();
    if (!u || u.length > 2000) return '';
    if (RM.isLocalImage(u)) return u;
    try {
      const x = new URL(u);
      return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
    } catch (e) {
      return '';
    }
  };

  /** Older saves used words ("Python", "exam"). The same word always turns into the same colour, so nothing is lost. */
  RM.labelColor = (label) => {
    const l = String(label).trim().toLowerCase();
    if (RM.LABEL_COLORS.includes(l)) return l;
    let h = 0;
    for (const ch of l) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return RM.LABEL_COLORS[h % RM.LABEL_COLORS.length];
  };
  /** Array (or comma-separated text from an old file) -> colour ids, no repeats, in the palette's order of first use. */
  RM.cleanLabels = (v) => {
    const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : [];
    const out = [];
    for (const x of raw) {
      if (typeof x !== 'string' || !x.trim()) continue;
      const c = RM.labelColor(x);
      if (!out.includes(c)) out.push(c);
    }
    return out;
  };
  /** Kept for the chips: the palette index of a colour. */
  RM.labelShade = (label) => Math.max(0, RM.LABEL_COLORS.indexOf(RM.labelColor(label)));

  /** Every colour used in a roadmap's nodes and their tasks, in palette order. */
  RM.allLabels = (rm) => {
    const used = new Set();
    for (const n of rm.nodes) {
      (n.labels || []).forEach((l) => used.add(l));
      for (const t of n.tasks) (t.labels || []).forEach((l) => used.add(l));
    }
    return RM.LABEL_COLORS.filter((c) => used.has(c));
  };

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  RM.clamp = clamp;
  const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

  // ------------------------------------------------------------- dates
  // Days are local calendar dates written as YYYY-MM-DD, which also sort.

  const pad = (n) => String(n).padStart(2, '0');
  RM.dateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  RM.today = () => RM.dateStr(new Date());
  RM.parseDate = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  RM.addDays = (s, n) => {
    const d = RM.parseDate(s);
    d.setDate(d.getDate() + n);
    return RM.dateStr(d);
  };
  RM.isDate = (s) =>
    typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && RM.dateStr(RM.parseDate(s)) === s;

  // ------------------------------------------------------------- pulse

  /** First and last day that count. Today only counts once it is marked. */
  RM.pulseRange = (task, today) => {
    const end = task.days.includes(today) ? today : RM.addDays(today, -1);
    return [RM.addDays(end, -(task.window - 1)), end];
  };
  RM.daysDone = (task, today) => {
    const [start, end] = RM.pulseRange(task, today);
    return task.days.filter((d) => d >= start && d <= end).length;
  };
  RM.onTrack = (task, today) => RM.daysDone(task, today) * 100 >= task.target * task.window;

  /** How many days were marked, as [label, count]: all time, the last 90 and 30 days, last year and this year.
      The last days start from the same day as the score does: today only counts once it is marked. */
  RM.dayCounts = (task, today) => {
    const days = [...new Set(task.days)].filter((d) => d <= today);
    const end = days.includes(today) ? today : RM.addDays(today, -1);
    const last = (n) => days.filter((d) => d >= RM.addDays(end, -(n - 1))).length;
    const year = +today.slice(0, 4);
    const inYear = (y) => days.filter((d) => +d.slice(0, 4) === y).length;
    return [
      ['All time', days.length],
      ['Last 90 days', last(90)],
      ['Last 30 days', last(30)],
      [String(year - 1), inYear(year - 1)],
      [String(year), inYear(year)],
    ];
  };

  /** The moving average for the chart: for each day from `from` on, how many of the `n` days ending on it were marked,
      as { day, done, pct }. It starts at the first marked day. It ends today once today is marked, otherwise yesterday,
      so with n = the task's window the last point is the task's score. */
  RM.AVERAGES = [7, 30, 90];
  RM.movingAverage = (task, today, n, from) => {
    const on = new Set(task.days.filter((d) => d <= today));
    if (!on.size) return [];
    const end = on.has(today) ? today : RM.addDays(today, -1);
    const firstMark = [...on].reduce((a, b) => (a < b ? a : b));
    let day = from > firstMark ? from : firstMark;
    let done = 0;
    for (let i = 1; i < n; i++) if (on.has(RM.addDays(day, -i))) done++;
    const out = [];
    for (; day <= end; day = RM.addDays(day, 1)) {
      if (on.has(day)) done++;
      out.push({ day, done, pct: (done / n) * 100 });
      if (on.has(RM.addDays(day, -(n - 1)))) done--;
    }
    return out;
  };

  // ---------------------------------------------------------- progress

  /** {done, total, score, pulses}: each task weighs 1, a Pulse adds its fraction. */
  RM.taskProgress = (t, today) =>
    t.kind === 'pulse'
      ? { done: RM.onTrack(t, today) ? 1 : 0, total: 1, score: RM.daysDone(t, today) / t.window, pulses: 1 }
      : { done: t.done ? 1 : 0, total: 1, score: t.done ? 1 : 0, pulses: 0 };

  RM.sumProgress = (list) =>
    list.reduce(
      (a, p) => ({ done: a.done + p.done, total: a.total + p.total, score: a.score + p.score, pulses: a.pulses + p.pulses }),
      { done: 0, total: 0, score: 0, pulses: 0 }
    );
  RM.nodeProgress = (node, today) => RM.sumProgress(node.tasks.map((t) => RM.taskProgress(t, today)));
  RM.roadmapProgress = (rm, today) => RM.sumProgress(rm.nodes.map((n) => RM.nodeProgress(n, today)));

  RM.percent = (p) => {
    if (!p.total) return 0;
    const pct = Math.round((p.score / p.total) * 100);
    return p.score < p.total ? Math.min(pct, 99) : pct; // never round up to 100%
  };
  RM.status = (p) =>
    !p.total ? 'empty' : p.done >= p.total ? 'complete' : p.score <= 0 ? 'not-started' : 'in-progress';

  /** Nothing left to do today: a ticked Check, or a Pulse marked today. */
  RM.settled = (t, today) => (t.kind === 'pulse' ? t.days.includes(today) : t.done);

  /** What an expanded node shows on the map: its tasks in their own order, capped, plus how many are not shown. */
  RM.PEEK_MAX = 6;
  RM.peek = (node, today, max = RM.PEEK_MAX) => ({
    shown: node.tasks.slice(0, max),
    more: Math.max(0, node.tasks.length - max),
    left: node.tasks.filter((t) => !RM.settled(t, today)).length,
  });

  // ------------------------------------------------------------- state

  RM.newState = () => ({ format: FORMAT, nextId: 1, theme: 'system', roadmaps: [] });
  RM.nextId = (state) => state.nextId++;

  RM.load = () => {
    if (!window.Store.available()) return { state: null, error: 'Your browser blocks storage for this page, so nothing can be saved.' };
    const raw = db.get('data');
    if (!raw) return { state: null };
    try {
      const s = JSON.parse(raw);
      if (s && s.format === FORMAT && Array.isArray(s.roadmaps)) return { state: RM.normalize(s) };
    } catch (e) {
      /* fall through */
    }
    // Keep the unreadable data rather than overwriting it.
    try {
      db.set(`data.unreadable-${Date.now()}`, raw);
    } catch (e) {
      /* ignore */
    }
    return { state: null, error: 'Saved data could not be read, so a copy was set aside and the app started fresh.' };
  };
  /** Older saves have no images or labels: give every item the new fields (and clean hand-edited ones). */
  RM.normalize = (state) => {
    const fix = (o) => {
      o.image = RM.cleanImage(o.image);
      o.labels = RM.cleanLabels(o.labels);
    };
    for (const rm of state.roadmaps) {
      rm.image = ''; // a roadmap itself has no picture or labels any more: they belong to its nodes and tasks
      rm.labels = [];
      for (const n of rm.nodes || []) {
        fix(n);
        for (const t of n.tasks || []) fix(t);
      }
    }
    return state;
  };
  RM.save = (state) => db.set('data', JSON.stringify(state));
  RM.STORE_KEY = STORE_KEY;

  RM.touch = (rm) => {
    rm.updatedAt = Date.now();
  };

  RM.newTask = (state, title, kind, window, target) => ({
    id: RM.nextId(state),
    title,
    description: '',
    kind,
    done: false,
    doneAt: null,
    window: clamp(Math.round(window || RM.DEFAULT_WINDOW), 1, RM.MAX_WINDOW),
    target: clamp(Math.round(target || RM.DEFAULT_TARGET), 1, 100),
    days: [],
    image: '',
    labels: [],
  });

  RM.newNode = (state, title, pos) => ({ id: RM.nextId(state), title, description: '', image: '', labels: [], pos: pos || null, tasks: [] });

  RM.newRoadmap = (state, title, description, color) => {
    const now = Date.now();
    return {
      id: RM.nextId(state),
      title,
      description: description || '',
      color: isColor(color) ? color : RM.DEFAULT_COLOR,
      image: '',
      labels: [],
      createdAt: now,
      updatedAt: now,
      view: null,
      nodes: [],
      edges: [],
    };
  };

  // ------------------------------------------------------------ layout

  /** Would parent -> child close a loop (or link a node to itself)? */
  RM.wouldCycle = (edges, parent, child) => {
    if (parent === child) return true;
    const adj = new Map();
    for (const [p, c] of edges) {
      if (!adj.has(p)) adj.set(p, []);
      adj.get(p).push(c);
    }
    const stack = [child];
    const seen = new Set();
    while (stack.length) {
      const n = stack.pop();
      if (n === parent) return true;
      if (seen.has(n)) continue;
      seen.add(n);
      stack.push(...(adj.get(n) || []));
    }
    return false;
  };

  function topoOrder(ids, edges) {
    const indeg = new Map(ids.map((id) => [id, 0]));
    const adj = new Map();
    for (const [p, c] of edges) {
      if (!indeg.has(p) || !indeg.has(c)) continue;
      if (!adj.has(p)) adj.set(p, []);
      adj.get(p).push(c);
      indeg.set(c, indeg.get(c) + 1);
    }
    const queue = ids.filter((id) => indeg.get(id) === 0);
    const order = [];
    while (queue.length) {
      const n = queue.shift();
      order.push(n);
      for (const c of adj.get(n) || []) {
        indeg.set(c, indeg.get(c) - 1);
        if (indeg.get(c) === 0) queue.push(c);
      }
    }
    return order;
  }

  RM.hasCycle = (ids, edges) => topoOrder(ids, edges).length < ids.length;

  /** Top-down layered layout: layer = longest path from a root. Returns id -> [x, y] centres. */
  RM.autoLayout = (ids, edges) => {
    const order = topoOrder(ids, edges);
    const inOrder = new Set(order);
    for (const id of ids) if (!inOrder.has(id)) order.push(id); // nodes caught in loops
    const parents = new Map(ids.map((id) => [id, []]));
    for (const [p, c] of edges) if (parents.has(c) && parents.has(p)) parents.get(c).push(p);

    const layer = new Map();
    for (const id of order) {
      const ps = parents.get(id).filter((p) => layer.has(p));
      layer.set(id, ps.length ? Math.max(...ps.map((p) => layer.get(p))) + 1 : 0);
    }
    const layers = [];
    for (const id of order) (layers[layer.get(id)] ||= []).push(id);

    const index = new Map();
    const pos = new Map();
    layers.forEach((row, L) => {
      if (L > 0) {
        const bary = (id) => {
          const ps = parents.get(id).filter((p) => index.has(p));
          return ps.length ? ps.reduce((a, p) => a + index.get(p), 0) / ps.length : Infinity;
        };
        const keyed = row.map((id, i) => [bary(id), i, id]);
        keyed.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        row = layers[L] = keyed.map((k) => k[2]);
      }
      const width = row.length * RM.NODE_W + (row.length - 1) * H_GAP;
      row.forEach((id, i) => {
        // Spread positions so the barycentre of the next layer is comparable.
        index.set(id, i - (row.length - 1) / 2);
        pos.set(id, [-width / 2 + RM.NODE_W / 2 + i * (RM.NODE_W + H_GAP), L * (RM.NODE_H + V_GAP)]);
      });
    });
    return pos;
  };

  /** Positions for every node: manual ones where set, automatic otherwise. */
  RM.positions = (rm) => {
    const auto = RM.autoLayout(rm.nodes.map((n) => n.id), rm.edges);
    return new Map(rm.nodes.map((n) => [n.id, n.pos ? n.pos.slice() : auto.get(n.id)]));
  };

  // -------------------------------------------------------- import/export

  function fail(msg) {
    throw new Error(msg);
  }

  /** Validates a roadmap file (desktop format) and returns a new roadmap. */
  RM.roadmapFromFile = (state, file) => {
    if (!file || typeof file !== 'object') fail('This is not a roadmap file.');
    if (typeof file.format !== 'string' || !file.format.startsWith('roadmap-app/'))
      fail(`Unknown format "${file.format}". Expected a Roadmaps export.`);
    if (typeof file.title !== 'string' || !file.title.trim()) fail('The roadmap has no title.');
    const nodes = Array.isArray(file.nodes) ? file.nodes : [];
    const edges = Array.isArray(file.edges) ? file.edges : [];
    const keys = new Set();
    for (const n of nodes) {
      if (!n || typeof n.title !== 'string') fail('A node is missing its title.');
      if (keys.has(n.key)) fail(`Duplicate node key ${n.key}.`);
      keys.add(n.key);
      for (const t of Array.isArray(n.tasks) ? n.tasks : []) {
        if (!t || typeof t.title !== 'string') fail(`A task in "${n.title}" is missing its title.`);
        if (t.pulse) {
          const w = t.pulse.window ?? RM.DEFAULT_WINDOW;
          const g = t.pulse.target ?? RM.DEFAULT_TARGET;
          if (!(Number.isInteger(w) && w >= 1 && w <= RM.MAX_WINDOW && Number.isInteger(g) && g >= 1 && g <= 100))
            fail(`A pulse needs a window of 1-${RM.MAX_WINDOW} days and a target of 1-100%.`);
          for (const d of t.pulse.days || []) if (!RM.isDate(d)) fail(`"${d}" is not a valid date.`);
        }
      }
    }
    for (const e of edges) {
      if (!Array.isArray(e) || !keys.has(e[0]) || !keys.has(e[1]))
        fail(`Link ${JSON.stringify(e)} points to a missing node.`);
    }
    if (RM.hasCycle([...keys], edges)) fail('The links between nodes form a loop.');

    const rm = RM.newRoadmap(state, file.title.trim(), file.description || '', file.color);
    rm.image = '';
    rm.labels = [];
    const idOf = new Map();
    for (const n of nodes) {
      const node = RM.newNode(state, n.title, Array.isArray(n.pos) && n.pos.length === 2 ? [+n.pos[0], +n.pos[1]] : null);
      node.description = n.description || '';
      node.image = RM.cleanImage(n.image);
      node.labels = RM.cleanLabels(n.labels);
      idOf.set(n.key, node.id);
      for (const t of Array.isArray(n.tasks) ? n.tasks : []) {
        const p = t.pulse;
        const task = RM.newTask(state, t.title, p ? 'pulse' : 'check', p && p.window, p && p.target);
        task.description = t.description || '';
        task.image = RM.cleanImage(t.image);
        task.labels = RM.cleanLabels(t.labels);
        if (p) task.days = [...new Set(p.days || [])].sort();
        else if (t.done) {
          task.done = true;
          task.doneAt = Date.now();
        }
        node.tasks.push(task);
      }
      rm.nodes.push(node);
    }
    const seen = new Set();
    for (const [p, c] of edges) {
      const k = `${p}>${c}`;
      if (!seen.has(k)) rm.edges.push([idOf.get(p), idOf.get(c)]);
      seen.add(k);
    }
    return rm;
  };

  /** Desktop-compatible export of one roadmap (plus its colour). */
  RM.roadmapToFile = (rm) => {
    const key = new Map(rm.nodes.map((n, i) => [n.id, i + 1]));
    return {
      format: FILE_FORMAT,
      title: rm.title,
      description: rm.description,
      color: rm.color,
      ...(rm.image ? { image: rm.image } : {}),
      ...(rm.labels && rm.labels.length ? { labels: rm.labels.slice() } : {}),
      nodes: rm.nodes.map((n) => {
        const out = { key: key.get(n.id), title: n.title };
        if (n.description) out.description = n.description;
        if (n.image) out.image = n.image;
        if (n.labels && n.labels.length) out.labels = n.labels.slice();
        if (n.pos) out.pos = [Math.round(n.pos[0]), Math.round(n.pos[1])];
        out.tasks = n.tasks.map((t) => {
          const o = { title: t.title };
          if (t.description) o.description = t.description;
          if (t.image) o.image = t.image;
          if (t.labels && t.labels.length) o.labels = t.labels.slice();
          if (t.kind === 'pulse') o.pulse = { window: t.window, target: t.target, days: t.days.slice() };
          else if (t.done) o.done = true;
          return o;
        });
        return out;
      }),
      edges: rm.edges.map(([p, c]) => [key.get(p), key.get(c)]),
    };
  };

  RM.backupFile = (state) => ({
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    roadmaps: state.roadmaps.map(RM.roadmapToFile),
  });

  /** Accepts a roadmap file or a backup; returns new roadmaps (not yet added). */
  RM.importAny = (state, text) => {
    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      fail('This file is not valid JSON.');
    }
    if (data && data.format === BACKUP_FORMAT) {
      if (!Array.isArray(data.roadmaps)) fail('This backup has no roadmaps.');
      return data.roadmaps.map((f) => RM.roadmapFromFile(state, f));
    }
    return [RM.roadmapFromFile(state, data)];
  };

  // ---------------------------------------------------------- markdown
  // A small, safe subset: headings, lists, quotes, code, bold, italics, links.

  const esc = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  RM.esc = esc;
  const safeUrl = (u) => (/^(https?:\/\/|mailto:)/i.test(u) ? u : null);
  const link = (url, text) => {
    const u = safeUrl(url);
    return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text;
  };

  function inline(s) {
    const re =
      /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"])|\*\*([^*]+)\*\*|(?:^|(?<=\W))\*([^*\s][^*]*?)\*/g;
    let out = '';
    let last = 0;
    let m;
    while ((m = re.exec(s))) {
      out += esc(s.slice(last, m.index));
      if (m[1] != null) out += `<code>${esc(m[1])}</code>`;
      else if (m[2] != null) out += link(m[3], inline(m[2]));
      else if (m[4] != null) out += link(m[4], esc(m[4]));
      else if (m[5] != null) out += `<strong>${inline(m[5])}</strong>`;
      else out += `<em>${inline(m[6])}</em>`;
      last = re.lastIndex;
    }
    return out + esc(s.slice(last));
  }

  RM.markdown = (text) => {
    const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let para = [];
    let list = null; // 'ul' | 'ol'
    let code = null;
    const flushPara = () => {
      if (para.length) out.push(`<p>${para.map(inline).join('<br>')}</p>`);
      para = [];
    };
    const closeList = () => {
      if (list) out.push(`</${list}>`);
      list = null;
    };
    for (const line of lines) {
      if (code) {
        if (/^\s*```/.test(line)) {
          out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
          code = null;
        } else code.push(line);
        continue;
      }
      let m;
      if (/^\s*```/.test(line)) {
        flushPara();
        closeList();
        code = [];
      } else if ((m = line.match(/^(#{1,3})\s+(.*)$/))) {
        flushPara();
        closeList();
        const lvl = m[1].length + 2; // h3..h5 inside cards
        out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
      } else if ((m = line.match(/^\s*[-*+]\s+(.*)$/)) || (m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
        flushPara();
        const kind = /^\s*\d/.test(line) ? 'ol' : 'ul';
        if (list !== kind) {
          closeList();
          out.push(`<${kind}>`);
          list = kind;
        }
        out.push(`<li>${inline(m[1])}</li>`);
      } else if ((m = line.match(/^>\s?(.*)$/))) {
        flushPara();
        closeList();
        out.push(`<blockquote>${inline(m[1])}</blockquote>`);
      } else if (!line.trim()) {
        flushPara();
        closeList();
      } else {
        closeList();
        para.push(line);
      }
    }
    if (code) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
    flushPara();
    closeList();
    return out.join('');
  };

  RM.relativeTime = (ts) => {
    const s = Math.max(0, (Date.now() - ts) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    if (s < 172800) return 'yesterday';
    if (s < 86400 * 60) return `${Math.floor(s / 86400)} days ago`;
    return `${Math.floor(s / (86400 * 30))} months ago`;
  };
})();
