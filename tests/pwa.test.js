'use strict';
/* Installing as an app (PWA): the manifest is valid and points at real files, every app has a shortcut, the deploy
   ships the files, and the Install button only shows when the browser offers it. Run: npm test */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

// ---- manifest
const m = JSON.parse(read('manifest.webmanifest'));
ok(m.name && m.short_name && m.start_url === './' && m.scope === './', 'name, start and scope set, relative so any repo name works');
ok(['standalone', 'minimal-ui', 'fullscreen'].includes(m.display), 'opens in its own window');
const png = (f) => { const b = fs.readFileSync(path.join(root, f)); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), sig: b.toString('hex', 0, 8) }; };
for (const i of m.icons) {
  ok(fs.existsSync(path.join(root, i.src)), 'icon exists: ' + i.src);
  const p = png(i.src), [w, h] = i.sizes.split('x').map(Number);
  ok(p.sig === '89504e470d0a1a0a' && p.w === w && p.h === h, `${i.src} is a ${i.sizes} PNG`);
}
ok(m.icons.some((i) => i.sizes === '192x192') && m.icons.some((i) => i.sizes === '512x512'), 'has the 192 and 512 icons browsers require');
ok(m.icons.some((i) => i.purpose === 'maskable'), 'has a maskable icon for Android');

// every tab in the header has a jump-list shortcut, and every shortcut opens a real tab
const html = read('index.html');
const tabs = [...html.matchAll(/<button role="tab"[^>]*data-tab="([\w-]+)"/g)].map((x) => x[1]);
const cuts = m.shortcuts.map((s) => s.url.replace('./#', ''));
ok(tabs.length > 0 && tabs.every((t) => cuts.includes(t)), 'a shortcut for every app: ' + tabs.filter((t) => !cuts.includes(t)).join(', '));
ok(cuts.every((c) => tabs.includes(c)), 'no shortcut to a tab that does not exist');

// ---- the page and the deploy
ok(/<link rel="manifest" href="manifest.webmanifest"/.test(html), 'the page links the manifest');
ok(/<script src="js\/pwa.js"><\/script>/.test(html), 'the page loads pwa.js');
const cp = read('.github/workflows/pages.yml').match(/cp -r ([^\n]+) _site\//)[1].split(/\s+/);
for (const f of ['manifest.webmanifest', 'sw.js', 'icons']) ok(cp.includes(f), 'the deploy copies ' + f);
const sw = read('sw.js');
ok(/addEventListener\('fetch'/.test(sw) && /origin !== self\.location\.origin/.test(sw), 'the service worker only handles this site\'s own requests');
const swCode = sw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');   // the comments may mention it
ok(/caches\.open/.test(swCode) && !/localStorage/.test(swCode), 'the service worker never touches saved data');

// ---- the Install button
function page(url, sw) {
  let h = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => '<script>' + read(src).replace(/<\/script/g, '<\\/script') + '</script>');
  return new JSDOM(h, { url, runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) {
    w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
    if (sw) Object.defineProperty(w.navigator, 'serviceWorker', { value: {
      controller: null,
      register: (u) => { sw.push(u); return Promise.resolve(); },
      ready: Promise.resolve({ active: { postMessage: (m) => sw.push(m) } }),
    } });
  } });
}
(async () => {
{
  const reg = [];
  const d = page('https://me.github.io/WaypointWeb/', reg), w = d.window, btn = w.document.getElementById('installBtn');
  ok(btn.hidden, 'Install is hidden until the browser offers it');
  w.dispatchEvent(new w.Event('load'));
  await new Promise((r) => setTimeout(r, 20));
  ok(reg[0] === 'sw.js', 'the service worker is registered on the web');
  // the page's own load event can fire as well as the one above, so look for the message instead of counting on its place
  const msg = reg.find((x) => x && x.type === 'cache');
  ok(msg && msg.type === 'cache' && msg.urls.includes('https://me.github.io/WaypointWeb/') && msg.urls.every((u) => u.startsWith('https://me.github.io/')),
    'first visit: the page hands the worker its own already-loaded files to keep; got ' + JSON.stringify(reg));
  let prompted = 0;
  const ev = new w.Event('beforeinstallprompt', { cancelable: true });
  ev.prompt = () => { prompted++; return Promise.resolve(); };
  w.dispatchEvent(ev);
  ok(!btn.hidden && ev.defaultPrevented, 'offered: the button shows instead of the browser bar');
  btn.click();
  ok(prompted === 1 && btn.hidden, 'clicking it asks once and hides it');
  w.dispatchEvent(new w.Event('appinstalled'));
  ok(btn.hidden, 'stays hidden once installed');
}
{
  const reg = [];
  const d = page('app://waypoint/index.html', reg);
  d.window.dispatchEvent(new d.window.Event('load'));
  await new Promise((r) => setTimeout(r, 20));
  ok(reg.length === 0, 'no service worker in the Windows app (app://)');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
})();
