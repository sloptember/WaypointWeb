'use strict';
/* Fuel's rules: foods, meals, plans, totals, where nutrients come from, files. Run: npm test */
const N = require('../fuel/nutrition.js');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const throws = (f) => { try { f(); return false; } catch (e) { return true; } };
const near = (a, b) => Math.abs(a - b) < 1e-9;

// --- reading what people type
ok(N.num('12.5') === 12.5 && N.num('12,5') === 12.5 && N.num(0) === 0 && N.num('') === null && N.num('abc') === null && N.num(-1) === null && N.num(NaN) === null, 'numbers from 0 up, everything else is unknown');
ok(N.amount(0) === null && N.amount('3') === 3, 'an amount is above zero');
ok(N.readType('Pre Run') === 'pre-run' && N.readType('postWorkout') === 'post-workout' && N.readType('LUNCH') === 'lunch' && N.readType('brunch') === 'other' && N.readType(null) === 'other', 'categories are read loosely');

// --- loading
ok(N.load(null).plans.length === 0 && N.load('nope').foods.length === 0 && N.load('{"foods":5,"plans":{}}').plans.length === 0, 'missing or unreadable data starts empty');

// --- foods
let d = N.empty();
const oats = N.putFood(d, { name: ' Oats ', per: 100, unit: 'g', kcal: 380, carbs: 60, protein: 13, fat: 7, iron: 4 });
const egg = N.putFood(d, { name: 'Egg', per: 1, unit: 'egg', carbs: 0, protein: 6, fat: 5 });
const gel = N.putFood(d, { name: 'Gel', per: 1, unit: 'gel', carbs: 25 });
ok(oats.name === 'Oats' && !('zinc' in oats), 'names are trimmed and unknown nutrients stay unknown');
ok(throws(() => N.putFood(d, { name: 'OATS' })) && throws(() => N.putFood(d, { name: '  ' })) && d.foods.length === 3, 'a taken or empty name is refused');
ok(N.value(egg, 'kcal') === 69 && N.value(gel, 'kcal') === 100 && N.value(oats, 'kcal') === 380 && N.value(oats, 'zinc') === null, 'missing energy comes from the macros');

// --- plans, meals and totals
const p = N.putPlan(d, 'Run day', { carbs: '250', kcal: 0, protein: 'x' });
ok(d.cur === p.id && p.targets.carbs === 250 && !('kcal' in p.targets) && !('protein' in p.targets), 'a plan becomes current and keeps only real targets');
ok(throws(() => N.putPlan(d, 'run DAY', {})) && throws(() => N.putPlan(d, '', {})), 'plan names are needed and unique');
const lunch = N.putMeal(d, p.meals, { type: 'breakfast', time: '09:00', items: [{ food: oats.id, amount: 50 }, { food: egg.id, amount: 2 }, { food: 999, amount: 1 }, { food: egg.id, amount: 0 }] });
const pre = N.putMeal(d, p.meals, { type: 'pre-run', time: '6:30', items: [{ food: gel.id, amount: 2 }] });
ok(lunch.items.length === 2 && pre.time === '06:30' && N.sorted(p)[0].id === pre.id, 'unknown foods and zero amounts are left out; meals go by time');
let s = N.planSum(d, p);
ok(near(s.on.t.carbs, 80) && near(s.on.t.protein, 18.5) && near(s.on.t.kcal, 190 + 138 + 200) && s.off.n === 0, 'the day adds up by amount');
ok(s.on.miss.iron === 2 && near(s.on.t.iron, 2) && s.on.miss.zinc === 3 && s.on.miss.carbs === 0, 'foods without a value are counted, not treated as zero');
const sp = N.energySplit(s.on.t);
ok(near(sp.carbs + sp.protein + sp.fat, 1) && N.energySplit({ carbs: 0, protein: 0, fat: 0 }).fat === 0, 'the energy split is a whole, or nothing');
const src = N.sources(d, p, 'carbs');
ok(src.length === 2 && src[0].food.name === 'Gel' && src[0].training && src[1].v === 30, 'carb sources, biggest first, without foods that have none');
let t = N.trainingSplit(d, p, 'carbs');
ok(t.training === 50 && t.rest === 30, 'carbs around training are apart from the rest');

// --- switching things off
lunch.items[0].off = true;
s = N.planSum(d, p);
ok(near(s.on.t.carbs, 50) && near(s.off.t.carbs, 30) && N.sources(d, p, 'carbs').length === 2, 'a switched-off food leaves the total and is shown as saved');
pre.off = true;
s = N.planSum(d, p); t = N.trainingSplit(d, p, 'carbs');
ok(s.on.t.carbs === 0 && near(s.off.t.carbs, 80) && t.training === 0 && N.mealSum(d, pre).n === 0, 'so does a whole meal');
const back = N.load(N.serialize(d));
ok(JSON.stringify(back) === JSON.stringify(d), 'saving and loading changes nothing');

// --- copying and removing
const c = N.copyPlan(d, p.id);
ok(c.name === 'Run day copy' && c.meals.length === 2 && c.meals[0].id !== p.meals[0].id && d.cur === c.id, 'a copy has its own meals');
c.meals[0].items[1].amount = 5;
ok(p.meals[0].items[1].amount === 2, 'changing the copy leaves the original');
N.removePlan(d, c.id);
ok(d.plans.length === 1 && d.cur === p.id, 'removing the current plan goes back to another');
ok(N.usedIn(d, egg.id).length === 1, 'where a food is used');
N.removeFood(d, egg.id);
ok(!N.getFood(d, egg.id) && p.meals[0].items.length === 1, 'removing a food takes it out of the meals');

// --- files
N.putMeal(d, d.saved, { type: 'snack', name: 'Gels', items: [{ food: gel.id, amount: 1 }] });
const file = JSON.stringify(N.toFile(d));
ok(file.includes('"food":"Oats"') && !file.includes('"id"') && JSON.parse(file).app === 'fuel', 'files use names, not ids');
const e = N.empty();
let r = N.importText(e, file);
ok(r.plans === 1 && r.foods === 2 && r.meals === 1 && !r.problems.length && e.cur === e.plans[0].id, 'a file fills an empty app');
ok(JSON.stringify({ ...N.toFile(e), saved: 0 }) === JSON.stringify({ ...JSON.parse(file), saved: 0 }), 'export, import, export is the same file');
r = N.importText(e, file);
ok(r.foods === 0 && r.meals === 0 && e.plans.length === 2 && e.plans[1].name === 'Run day (imported)', 'importing again reuses foods and never replaces a plan');
N.importText(e, file);
ok(e.plans[2].name === 'Run day (imported 2)', 'a third one gets its own name too');
r = N.importText(e, JSON.stringify({ app: 'fuel', foods: [{ name: 'Oats', carbs: 1 }], plans: [{ name: 'X', meals: [{ type: 'lunch', items: [{ food: 'oats', amount: 100 }] }] }] }));
ok(r.foods === 1 && N.foodNamed(e, 'Oats').carbs === 60 && N.planSum(e, N.getPlan(e)).on.t.carbs === 1, 'a different food with the same name is added apart, and the file uses its own');
ok(N.getPlan(e).meals[0].time === '13:00', 'a meal without a time gets the usual one');
r = N.importText(e, '```json\n{"app":"fuel","plans":[{"name":"Y","meals":[{"type":"dinner","items":[{"food":"Gel","amount":1},{"food":"Unicorn","amount":1},{"food":"Gel"}]}]}]}\n```');
ok(r.problems.length === 2 && N.getPlan(e).meals[0].items.length === 1, 'pasted from a chat: foods already here work, the rest is reported');
const before = N.serialize(e);
ok(throws(() => N.importText(e, '{')) && throws(() => N.importText(e, '{"app":"coffer","sheets":[]}')) && throws(() => N.importText(e, 'null')) && N.serialize(e) === before, 'other files are refused and change nothing');
const one = N.toFile(e, e.plans[e.plans.length - 1].id);
ok(one.plans.length === 1 && one.foods.length === 1 && !one.savedMeals, 'one plan takes only the foods it uses');

// --- common foods
const k = N.empty();
ok(N.addCommon(k) === N.COMMON.length && N.addCommon(k) === 0, 'common foods are added once');
ok(N.COMMON.every((f) => Math.abs(f.kcal - (4 * f.carbs + 4 * f.protein + 9 * f.fat)) <= Math.max(25, f.kcal * 0.2)), 'every common food has energy that fits its macros');
ok(N.COMMON.every((f) => (f.sugar || 0) + (f.fibre || 0) <= f.carbs + 0.5 && (f.satfat || 0) <= f.fat), 'and parts no bigger than their whole');

console.log(`fuel: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
