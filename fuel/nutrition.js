'use strict';
/* Fuel's rules, with no screen in them so they can be tested (npm test): foods, meals, day plans, totals, where a
   nutrient comes from, and the JSON files.

   Saved data (one text under the key "data"):
     { v:1, cur:<plan id|null>, nextId:n, foods:[ Food ], saved:[ Meal ], plans:[ Plan ] }
     Food { id, name, per:100, unit:'g', kcal, carbs, protein, ... }   nutrients are for `per` `unit`s of the food
     Plan { id, name, targets:{ kcal, carbs, protein, fat }, meals:[ Meal ] }
     Meal { id, type, time:'HH:MM', name, note, off, items:[ { food:<id>, amount, off } ] }
   A nutrient that is not known is left out, which is not the same as 0: totals count how many foods had no value.
   `off` keeps a meal or a food in the plan but out of the totals, to see what cutting it would do.

   Files use food NAMES instead of ids, so a person (or an AI) can write one by hand. See "Fuel's JSON" in README.md. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Nutrition = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  /* dv: the FDA Daily Value for adults. limit: a number to stay under, not to reach. */
  const NUTS = [
    { k: 'kcal', label: 'Energy', unit: 'kcal' },
    { k: 'carbs', label: 'Carbs', unit: 'g' },
    { k: 'protein', label: 'Protein', unit: 'g' },
    { k: 'fat', label: 'Fat', unit: 'g' },
    { k: 'fibre', label: 'Fibre', unit: 'g', dv: 28 },
    { k: 'sugar', label: 'Sugar', unit: 'g' },
    { k: 'satfat', label: 'Saturated fat', unit: 'g', dv: 20, limit: true },
    { k: 'sodium', label: 'Sodium', unit: 'mg', dv: 2300, limit: true, micro: true },
    { k: 'potassium', label: 'Potassium', unit: 'mg', dv: 4700, micro: true },
    { k: 'calcium', label: 'Calcium', unit: 'mg', dv: 1300, micro: true },
    { k: 'iron', label: 'Iron', unit: 'mg', dv: 18, micro: true },
    { k: 'magnesium', label: 'Magnesium', unit: 'mg', dv: 420, micro: true },
    { k: 'zinc', label: 'Zinc', unit: 'mg', dv: 11, micro: true },
    { k: 'vitA', label: 'Vitamin A', unit: 'µg', dv: 900, micro: true },
    { k: 'vitC', label: 'Vitamin C', unit: 'mg', dv: 90, micro: true },
    { k: 'vitD', label: 'Vitamin D', unit: 'µg', dv: 20, micro: true },
    { k: 'vitB12', label: 'Vitamin B12', unit: 'µg', dv: 2.4, micro: true },
    { k: 'folate', label: 'Folate', unit: 'µg', dv: 400, micro: true },
  ];
  const KEYS = NUTS.map((n) => n.k);
  const TARGETS = ['kcal', 'carbs', 'protein', 'fat'];
  /* training: eaten around exercise, so its carbs are counted apart from the rest of the day. */
  const TYPES = [
    { k: 'breakfast', label: 'Breakfast', time: '08:00' },
    { k: 'lunch', label: 'Lunch', time: '13:00' },
    { k: 'dinner', label: 'Dinner', time: '19:30' },
    { k: 'snack', label: 'Snack', time: '16:00' },
    { k: 'pre-run', label: 'Pre-run', time: '06:30', training: true },
    { k: 'post-run', label: 'Post-run', time: '07:45', training: true },
    { k: 'pre-workout', label: 'Pre-workout', time: '17:00', training: true },
    { k: 'post-workout', label: 'Post-workout', time: '18:30', training: true },
    { k: 'other', label: 'Other', time: '12:00' },
  ];
  const typeOf = (k) => TYPES.find((t) => t.k === k) || TYPES[TYPES.length - 1];
  /** "Pre Run", "pre_run" and "prerun" all mean pre-run; anything unknown is "other". */
  const readType = (s) => {
    const f = String(s == null ? '' : s).toLowerCase().replace(/[^a-z]/g, '');
    return (TYPES.find((t) => t.k.replace('-', '') === f) || typeOf('other')).k;
  };

  // ------------------------------------------------------------------ cleaning anything loaded
  const MAX = 100000;
  const text = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '');
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  /** A number from 0 up, or null. Accepts "12.5" and "12,5". */
  function num(v) {
    if (typeof v === 'string') { v = v.trim().replace(/^(\d+),(\d{1,2})$/, '$1.$2'); if (!v) return null; v = Number(v); }
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX ? v : null;
  }
  const amount = (v) => { const n = num(v); return n ? n : null; };
  const isTime = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  function readTime(s, type) {
    const m = typeof s === 'string' && s.trim().match(/^(\d{1,2}):(\d{2})$/), t = m ? m[1].padStart(2, '0') + ':' + m[2] : '';
    return isTime(t) ? t : typeOf(type).time;
  }
  function cleanFood(o) {
    if (!o || typeof o !== 'object') return null;
    const name = text(o.name, 80);
    if (!name) return null;
    const f = { name, per: amount(o.per) || 100, unit: text(o.unit, 16) || 'g' };
    for (const k of KEYS) { const v = num(o[k]); if (v !== null) f[k] = v; }
    return f;
  }
  function cleanTargets(o) {
    const t = {};
    for (const k of TARGETS) { const v = o && typeof o === 'object' ? amount(o[k]) : null; if (v) t[k] = v; }
    return t;
  }
  /** `findFood` turns whatever the item says into a food id, or null to leave the item out. */
  function cleanMeal(o, findFood) {
    if (!o || typeof o !== 'object') return null;
    const type = readType(o.type), items = [];
    for (const it of Array.isArray(o.items) ? o.items : []) {
      const food = it && typeof it === 'object' ? findFood(it.food) : null, a = food == null ? null : amount(it.amount);
      if (a) items.push(it.off === true ? { food, amount: a, off: true } : { food, amount: a });
    }
    const m = { type, time: readTime(o.time, type), name: text(o.name, 80), note: text(o.note, 400), items };
    if (o.off === true) m.off = true;
    return m;
  }

  const empty = () => ({ v: 1, cur: null, nextId: 1, foods: [], saved: [], plans: [] });
  function load(raw) {
    let o = null;
    try { o = JSON.parse(raw); } catch (e) { /* start empty */ }
    const d = empty();
    if (!o || typeof o !== 'object') return d;
    const seen = new Set();
    let top = 0;
    const id = (x) => { if (!x || !Number.isInteger(x.id) || x.id < 1 || seen.has(x.id)) return false; seen.add(x.id); top = Math.max(top, x.id); return true; };
    const arr = (x) => (Array.isArray(x) ? x : []);
    for (const f of arr(o.foods)) { const c = cleanFood(f); if (c && id(f)) d.foods.push({ id: f.id, ...c }); }
    const ids = new Set(d.foods.map((f) => f.id)), find = (x) => (ids.has(x) ? x : null);
    const meals = (list) => arr(list).map((m) => { const c = cleanMeal(m, find); return c && id(m) ? { id: m.id, ...c } : null; }).filter(Boolean);
    d.saved = meals(o.saved);
    for (const p of arr(o.plans)) if (p && typeof p === 'object' && id(p)) d.plans.push({ id: p.id, name: text(p.name, 60) || 'Plan', targets: cleanTargets(p.targets), meals: meals(p.meals) });
    d.nextId = Math.max(top + 1, Number.isInteger(o.nextId) ? o.nextId : 1);
    d.cur = d.plans.some((p) => p.id === o.cur) ? o.cur : d.plans.length ? d.plans[0].id : null;
    return d;
  }
  const serialize = (d) => JSON.stringify(d);

  // ------------------------------------------------------------------ foods, meals, plans
  const getFood = (d, id) => d.foods.find((f) => f.id === id) || null;
  const foodNamed = (d, name) => d.foods.find((f) => same(f.name, text(name, 80))) || null;
  const getPlan = (d, id) => d.plans.find((p) => p.id === (id === undefined ? d.cur : id)) || null;
  const sorted = (p) => p.meals.slice().sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : a.id - b.id));

  /** Adds a food, or changes the one with this id. Throws a sentence to show when it can't. */
  function putFood(d, o, id) {
    const c = cleanFood(o);
    if (!c) throw new Error('Give the food a name.');
    const taken = foodNamed(d, c.name);
    if (taken && taken.id !== id) throw new Error(`You already have a food called “${taken.name}”.`);
    const f = { id: id || d.nextId++, ...c };
    if (id) d.foods[d.foods.findIndex((x) => x.id === id)] = f; else d.foods.push(f);
    return f;
  }
  /** The meals that use a food: plan meals and saved meals. */
  const usedIn = (d, id) => d.plans.flatMap((p) => p.meals).concat(d.saved).filter((m) => m.items.some((i) => i.food === id));
  /** Removes a food and takes it out of every meal. */
  function removeFood(d, id) {
    for (const m of usedIn(d, id)) m.items = m.items.filter((i) => i.food !== id);
    d.foods = d.foods.filter((f) => f.id !== id);
  }
  /** Puts a meal in a list (a plan's meals, or the saved meals): a new one, or in place of the one with this id. */
  function putMeal(d, list, o, id) {
    const m = { id: id || d.nextId++, ...cleanMeal(o, (x) => (getFood(d, x) ? x : null)) };
    if (id) list[list.findIndex((x) => x.id === id)] = m; else list.push(m);
    return m;
  }
  function freeName(list, name) {
    let n = name;
    for (let i = 2; list.some((x) => same(x.name, n)); i++) n = `${name} ${i}`;
    return n;
  }
  function putPlan(d, name, targets, id) {
    const n = text(name, 60);
    if (!n) throw new Error('Give the plan a name.');
    if (d.plans.some((p) => p.id !== id && same(p.name, n))) throw new Error('You already have a plan with that name.');
    let p = id && getPlan(d, id);
    if (p) { p.name = n; p.targets = cleanTargets(targets); }
    else { p = { id: d.nextId++, name: n, targets: cleanTargets(targets), meals: [] }; d.plans.push(p); d.cur = p.id; }
    return p;
  }
  function copyPlan(d, id) {
    const src = getPlan(d, id), p = putPlan(d, freeName(d.plans, src.name.slice(0, 50) + ' copy'), src.targets);
    for (const m of src.meals) putMeal(d, p.meals, m);
    return p;
  }
  function removePlan(d, id) {
    d.plans = d.plans.filter((p) => p.id !== id);
    if (d.cur === id) d.cur = d.plans.length ? d.plans[0].id : null;
  }

  // ------------------------------------------------------------------ adding it up
  /** One nutrient of a food, for `per` units. Energy that was not given is worked out from the macros (4/4/9). */
  function value(f, k) {
    if (f[k] !== undefined) return f[k];
    if (k === 'kcal' && TARGETS.some((x) => f[x] !== undefined)) return 4 * (f.carbs || 0) + 4 * (f.protein || 0) + 9 * (f.fat || 0);
    return null;
  }
  const itemValue = (d, it, k) => { const f = getFood(d, it.food), v = f && value(f, k); return v == null ? null : (v * it.amount) / f.per; };
  /** Totals for some items: t[k] the sum, miss[k] how many of them have no value for it, n how many items. */
  function sum(d, items) {
    const r = { t: {}, miss: {}, n: items.length };
    for (const k of KEYS) {
      r.t[k] = 0; r.miss[k] = 0;
      for (const it of items) { const v = itemValue(d, it, k); if (v === null) r.miss[k]++; else r.t[k] += v; }
    }
    return r;
  }
  const counted = (m) => (m.off ? [] : m.items.filter((i) => !i.off));
  const skipped = (m) => (m.off ? m.items : m.items.filter((i) => i.off));
  const mealSum = (d, m) => sum(d, counted(m));
  const planSum = (d, p) => ({ on: sum(d, p.meals.flatMap(counted)), off: sum(d, p.meals.flatMap(skipped)) });
  /** How the energy splits between the three macros, as fractions of 1 (all 0 when there is none). */
  function energySplit(t) {
    const c = 4 * t.carbs, p = 4 * t.protein, f = 9 * t.fat, s = c + p + f;
    return s ? { carbs: c / s, protein: p / s, fat: f / s } : { carbs: 0, protein: 0, fat: 0 };
  }
  /** Every food in the plan by how much of a nutrient it brings, biggest first. Switched-off ones are kept, with on:false. */
  function sources(d, p, k) {
    const rows = [];
    for (const m of p.meals) m.items.forEach((it, i) => {
      const v = itemValue(d, it, k);
      if (v) rows.push({ meal: m, index: i, food: getFood(d, it.food), item: it, v, on: !m.off && !it.off, training: !!typeOf(m.type).training });
    });
    return rows.sort((a, b) => b.v - a.v);
  }
  /** A nutrient split into what is eaten around training and the rest of the day. */
  function trainingSplit(d, p, k) {
    const r = { training: 0, rest: 0 };
    for (const s of sources(d, p, k)) if (s.on) r[s.training ? 'training' : 'rest'] += s.v;
    return r;
  }

  // ------------------------------------------------------------------ files
  const bare = (f) => { const { id, ...rest } = f; return rest; };
  function fileMeal(d, m) {
    const o = { type: m.type, time: m.time };
    if (m.name) o.name = m.name;
    if (m.note) o.note = m.note;
    if (m.off) o.off = true;
    o.items = m.items.map((i) => ({ food: getFood(d, i.food).name, amount: i.amount, ...(i.off ? { off: true } : {}) }));
    return o;
  }
  /** Everything, or with a plan id only that plan and the foods it uses. */
  function toFile(d, planId) {
    const plans = planId ? [getPlan(d, planId)] : d.plans;
    const used = new Set(plans.flatMap((p) => p.meals).flatMap((m) => m.items).map((i) => i.food));
    const o = { app: 'fuel', v: 1, saved: new Date().toISOString(), foods: d.foods.filter((f) => !planId || used.has(f.id)).map(bare) };
    if (!planId) o.savedMeals = d.saved.map((m) => fileMeal(d, m));
    o.plans = plans.map((p) => ({ name: p.name, targets: { ...p.targets }, meals: sorted(p).map((m) => fileMeal(d, m)) }));
    return o;
  }
  /** Adds a file to what is here and never replaces anything. A food that is already here with the same numbers is
      reused; a different food or plan with a taken name gets "(imported)". Returns what was added and what was wrong.
      Throws a sentence to show, and changes nothing, when it is not a Fuel file. */
  function importText(d, raw) {
    let o;
    const s = String(raw).trim().replace(/^```\w*\s*/, '').replace(/```$/, '');       // pasted straight from a chat
    try { o = JSON.parse(s); } catch (e) { throw new Error("That isn't valid JSON."); }
    if (!o || typeof o !== 'object' || o.app !== 'fuel') throw new Error('That isn\'t a Fuel file. It should start with "app": "fuel".');
    const arr = (x) => (Array.isArray(x) ? x : []);
    const res = { foods: 0, plans: 0, meals: 0, problems: [] }, names = new Map();
    const key = (x) => text(x, 80).toLowerCase();
    const label = (n, max, list) => { let x = n; while (list.some((y) => same(y.name, x))) x = n.slice(0, max - 16) + ' (imported' + (x === n ? ')' : ` ${++label.i})`); return x; };
    label.i = 1;
    for (const f of arr(o.foods)) {
      const c = cleanFood(f);
      if (!c) { res.problems.push('A food with no name was left out'); continue; }
      if (names.has(key(c.name))) { res.problems.push(`“${c.name}” is in the file twice; the first one was used`); continue; }
      const here = foodNamed(d, c.name);
      if (here && ['per', 'unit', ...KEYS].every((k) => here[k] === c[k])) { names.set(key(c.name), here.id); continue; }
      const k = key(c.name); label.i = 1;
      c.name = label(c.name, 80, d.foods);
      names.set(k, putFood(d, c).id); res.foods++;
    }
    const meal = (m, where) => cleanMeal({ ...m, items: arr(m && m.items).filter((i) => {
      const n = i && typeof i === 'object' ? text(i.food, 80) : '';
      if (!n || !(names.has(key(n)) || foodNamed(d, n))) { res.problems.push(`${where}: there is no food called “${n || '?'}”`); return false; }
      if (!amount(i.amount)) { res.problems.push(`${where}: “${n}” has no amount`); return false; }
      return true;
    }) }, (n) => (names.has(key(n)) ? names.get(key(n)) : foodNamed(d, n).id));
    for (const m of arr(o.savedMeals)) {
      if (!m || typeof m !== 'object') continue;
      const c = meal(m, 'Saved meals');
      // importing the same backup twice should not fill the list with copies
      if (d.saved.some((x) => JSON.stringify({ ...x, id: 0 }) === JSON.stringify({ id: 0, ...c }))) continue;
      d.saved.push({ id: d.nextId++, ...c }); res.meals++;
    }
    for (const p of arr(o.plans)) {
      if (!p || typeof p !== 'object') continue;
      const name = text(p.name, 60) || 'Plan'; label.i = 1;
      const np = putPlan(d, label(name, 60, d.plans), p.targets);
      for (const m of arr(p.meals)) if (m && typeof m === 'object') np.meals.push({ id: d.nextId++, ...meal(m, name) });
      if (!res.plans++) res.first = np.id;
    }
    if (res.first) d.cur = res.first;
    return res;
  }

  // ------------------------------------------------------------------ common foods, to start from
  /* Typical values, per 100 g unless it says otherwise, rounded. null = varies too much between brands to guess. */
  const ORDER = ['kcal', 'carbs', 'sugar', 'fibre', 'protein', 'fat', 'satfat', 'sodium', 'potassium', 'calcium', 'iron', 'magnesium', 'zinc', 'vitA', 'vitC', 'vitD', 'vitB12', 'folate'];
  const _ = null;
  const COMMON = [
    ['Oats, dry', 100, 'g', 379, 67.7, 1, 10.1, 13.2, 6.5, 1.1, 6, 362, 52, 4.3, 138, 3.6, 0, 0, 0, 0, 32],
    ['White rice, cooked', 100, 'g', 130, 28.2, 0.1, 0.4, 2.7, 0.3, 0.1, 1, 35, 10, 0.2, 12, 0.5, 0, 0, 0, 0, 3],
    ['Roti / chapati', 100, 'g', 297, 46.4, 2.7, 4.9, 11.3, 7.5, 3.3, 409, 266, 93, 3, 62, 1.6, 0, 0, 0, 0, _],
    ['Wholewheat bread', 100, 'g', 252, 42.7, 4.3, 6, 12.5, 3.5, 0.7, 455, 254, 161, 2.5, 75, 1.8, 0, 0, 0, 0, 42],
    ['Pasta, cooked', 100, 'g', 158, 30.9, 0.6, 1.8, 5.8, 0.9, 0.2, 1, 44, 7, 0.5, 18, 0.5, 0, 0, 0, 0, 7],
    ['Potato, boiled', 100, 'g', 87, 20.1, 0.9, 1.8, 1.9, 0.1, 0, 4, 379, 5, 0.3, 22, 0.3, 0, 13, 0, 0, 10],
    ['Sweet potato, baked', 100, 'g', 90, 20.7, 6.5, 3.3, 2, 0.2, 0.1, 36, 475, 38, 0.7, 27, 0.3, 961, 19.6, 0, 0, 6],
    ['Banana', 100, 'g', 89, 22.8, 12.2, 2.6, 1.1, 0.3, 0.1, 1, 358, 5, 0.3, 27, 0.2, 3, 8.7, 0, 0, 20],
    ['Apple', 100, 'g', 52, 13.8, 10.4, 2.4, 0.3, 0.2, 0, 1, 107, 6, 0.1, 5, 0, 3, 4.6, 0, 0, 3],
    ['Dates', 100, 'g', 277, 75, 66.5, 6.7, 1.8, 0.2, 0, 1, 696, 64, 0.9, 54, 0.4, 7, 0, 0, 0, 15],
    ['Honey', 100, 'g', 304, 82.4, 82.1, 0.2, 0.3, 0, 0, 4, 52, 6, 0.4, 2, 0.2, 0, 0.5, 0, 0, 2],
    ['Egg, large', 1, 'egg', 72, 0.4, 0.2, 0, 6.3, 4.8, 1.6, 71, 69, 28, 0.9, 6, 0.6, 80, 0, 1, 0.45, 24],
    ['Chicken breast, cooked', 100, 'g', 165, 0, 0, 0, 31, 3.6, 1, 74, 256, 15, 1, 29, 1, 6, 0, 0.1, 0.3, 4],
    ['Beef mince 10% fat, cooked', 100, 'g', 217, 0, 0, 0, 26.1, 11.8, 4.6, 68, 333, 13, 2.7, 22, 6.3, 3, 0, 0, 2.5, 6],
    ['Salmon, cooked', 100, 'g', 206, 0, 0, 0, 22.1, 12.4, 2.4, 61, 384, 15, 0.3, 30, 0.4, 69, 3.7, 13.1, 2.8, 34],
    ['Lentils / daal, cooked plain', 100, 'g', 116, 20.1, 1.8, 7.9, 9, 0.4, 0.1, 2, 369, 19, 3.3, 36, 1.3, 0, 1.5, 0, 0, 181],
    ['Chickpeas, cooked', 100, 'g', 164, 27.4, 4.8, 7.6, 8.9, 2.6, 0.3, 7, 291, 49, 2.9, 48, 1.5, 1, 1.3, 0, 0, 172],
    ['Greek yogurt, fat free', 100, 'g', 59, 3.6, 3.2, 0, 10.2, 0.4, 0.1, 36, 141, 110, 0.1, 11, 0.5, 1, 0, 0, 0.75, 7],
    ['Whole milk', 100, 'ml', 61, 4.8, 5.1, 0, 3.2, 3.3, 1.9, 43, 132, 113, 0, 10, 0.4, 46, 0, _, 0.45, 5],
    ['Whey protein', 1, 'scoop', 120, 3, _, _, 24, 1.5, _, _, _, _, _, _, _, _, _, _, _, _],
    ['Almonds', 100, 'g', 579, 21.6, 4.4, 12.5, 21.2, 49.9, 3.8, 1, 733, 269, 3.7, 270, 3.1, 0, 0, 0, 0, 44],
    ['Peanut butter', 100, 'g', 588, 20, 9.2, 6, 25, 50, 10.3, 459, 649, 43, 1.9, 154, 2.9, 0, 0, 0, 0, 74],
    ['Olive oil', 100, 'g', 884, 0, 0, 0, 0, 100, 13.8, 2, 1, 1, 0.6, 0, 0, 0, 0, 0, 0, 0],
    ['Broccoli, cooked', 100, 'g', 35, 7.2, 1.4, 3.3, 2.4, 0.4, 0.1, 41, 293, 40, 0.7, 21, 0.5, 77, 64.9, 0, 0, 108],
    ['Spinach, raw', 100, 'g', 23, 3.6, 0.4, 2.2, 2.9, 0.4, 0.1, 79, 558, 99, 2.7, 79, 0.5, 469, 28.1, 0, 0, 194],
    ['Avocado', 100, 'g', 160, 8.5, 0.7, 6.7, 2, 14.7, 2.1, 7, 485, 12, 0.6, 29, 0.6, 7, 10, 0, 0, 81],
  ].map(([name, per, unit, ...v]) => { const f = { name, per, unit }; ORDER.forEach((k, i) => { if (v[i] !== null) f[k] = v[i]; }); return f; });
  /** Adds the common foods whose names are not taken. Returns how many. */
  function addCommon(d) { let n = 0; for (const f of COMMON) if (!foodNamed(d, f.name)) { putFood(d, f); n++; } return n; }

  return { NUTS, KEYS, TARGETS, TYPES, COMMON, typeOf, readType, num, amount, isTime, empty, load, serialize, getFood, foodNamed, getPlan, sorted, putFood, usedIn, removeFood,
    putMeal, putPlan, copyPlan, removePlan, value, itemValue, sum, mealSum, planSum, energySplit, sources, trainingSplit, toFile, importText, addCommon };
});
