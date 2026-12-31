'use strict';
/* The shell: tabs, and the Apps page where apps are switched on and off. Run: npm test */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
function page(hash, saved) {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script src="([^"]+)"><\/script>/g, (_, s) => '<script>' + fs.readFileSync(path.join(root, s), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
  return new JSDOM(html, { url: 'https://me.github.io/WaypointWeb/' + hash, runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) {
    w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
    if (saved != null) w.localStorage.setItem('waypoint/site/apps-off', saved);
  } }).window;
}
const wait = () => new Promise((r) => setTimeout(r, 60));

/** Runs against a fresh page. open(hash, saved) gives a new one with that address and that saved setting. */
async function checks(open, ok) {
  let w = await open('', null), d = w.document;
  const q = (s) => d.querySelector(s), tabs = () => [...d.querySelectorAll('.tabs [data-tab]')].filter((b) => !b.hidden).map((b) => b.dataset.tab);
  const bar = () => [...d.querySelectorAll('.bottombar [data-tab]')].filter((b) => !b.hidden).map((b) => b.dataset.tab), sw = (id) => q(`#appList [data-app="${id}"] .switch`);
  const all = [...d.querySelectorAll('.tabs [data-tab]')].map((b) => b.dataset.tab), saved = () => JSON.parse(w.localStorage.getItem('waypoint/site/apps-off'));
  ok(all.length >= 7 && tabs().length === all.length && bar().length === all.length, 'every app is on to begin with');
  ok(!q('#view-habits').hidden && q('#view-apps').hidden, 'opens the first app');
  ok([...d.querySelectorAll('#appList li')].every((li) => li.querySelector('b').textContent && li.querySelector('small').textContent && li.querySelector('svg')), 'every app has a name, a line about it and an icon');

  q('.bottombar [data-apps]').click(); await wait();
  ok(!q('#view-apps').hidden && w.location.hash === '#apps' && [...d.querySelectorAll('main iframe')].every((f) => f.hidden), 'the Apps page opens');
  ok(d.title.startsWith('Apps') && q('.top [data-apps]').getAttribute('aria-current') === 'page', 'and says so');
  sw('coffer').click(); sw('folio').click();
  ok(!tabs().includes('coffer') && !bar().includes('folio') && tabs().length === all.length - 2, 'switched off: gone from the header and the bottom bar');
  ok(sw('coffer').getAttribute('aria-checked') === 'false' && saved().join() === 'coffer,folio' && q('#appCount').textContent.startsWith(all.length - 2 + ' of'), 'saved, and counted');
  q('#appList [data-app="coffer"] .appopen').click(); await wait();
  ok(!q('#view-coffer').hidden && tabs().includes('coffer') && saved().includes('coffer'), 'an app that is off still opens, with its tab while it is open');
  q('#tab-hunt').click(); await wait();
  ok(!tabs().includes('coffer') && !q('#view-hunt').hidden, 'and the tab leaves again');
  const last = q('#tab-' + all[all.length - 1]); last.focus(); last.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); await wait();
  ok(d.activeElement.dataset.tab === 'habits', 'arrow keys go round the tabs that are on');
  w.location.hash = 'apps'; await wait(); sw('coffer').click();
  ok(tabs().includes('coffer') && saved().join() === 'folio', 'switched on again');

  w = await open('', '["habits"]'); d = w.document;
  ok(!q('#view-roadmaps').hidden && !tabs().includes('habits'), 'with the first app off, the site opens the next one');
  w = await open('#habits', '["habits"]'); d = w.document;
  ok(!q('#view-habits').hidden, 'a shortcut to an app that is off still works');
  w = await open('', JSON.stringify(all)); d = w.document;
  ok(!q('#view-apps').hidden && tabs().length === 0, 'with everything off, it opens the Apps page');
  w = await open('#nonsense', '{broken'); d = w.document;
  ok(!q('#view-habits').hidden && tabs().length === all.length, 'an unknown address or unreadable setting falls back to normal');
}

checks(async (hash, saved) => { const w = page(hash, saved); await wait(); return w; }, ok).then(() => {
  console.log(`shell: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}).catch((e) => { console.error(e); process.exit(1); });
