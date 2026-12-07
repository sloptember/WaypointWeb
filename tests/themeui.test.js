'use strict';
/* The Themes panel: every theme gets a tile with a readable picture, tiles keep their size in any browser, and the
   header says where data is saved. Run: npm test */
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL:', m); } };

function page(url) {
  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => '<script>' + fs.readFileSync(path.join(root, src), 'utf8').replace(/<\/script/g, '<\\/script') + '</script>');
  return new JSDOM(html, { url, runScripts: 'dangerously', pretendToBeVisual: true, beforeParse(w) { w.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} }); } });
}

{
  const d = page('https://me.github.io/WaypointWeb/'), w = d.window, doc = w.document;
  ok(/browser/.test(doc.querySelector('.hint').textContent), 'on the web the header says the data is saved in the browser');
  doc.getElementById('themeBtn').click();
  const tiles = [...doc.querySelectorAll('.tile')];
  ok(tiles.length === w.Theme.list.length, 'one tile per theme (' + tiles.length + ')');
  ok(tiles.every(t => t.querySelectorAll('.pv > i').length === 4 && t.querySelector('.pv .bar') && t.querySelector('.pv .r1 .ck') && t.querySelector('.pv .r2') && t.querySelector('.pv .btn')), 'every picture has the header strip, two habit rows and a button');
  const pick = w.Theme.list.find(p => p.id === 'nord') || w.Theme.list[5], tile = doc.querySelector('.tile[data-id="' + pick.id + '"]');
  const rgb = h => { const n = parseInt(h.slice(1), 16); return 'rgb(' + (n >> 16) + ', ' + ((n >> 8) & 255) + ', ' + (n & 255) + ')'; };
  ok(tile.querySelector('.pv').style.background.replace(/\s/g, '') === rgb(pick.t.bg).replace(/\s/g, ''), 'the picture uses the theme\'s own background');
  ok(tile.querySelector('.pv .btn').style.background.replace(/\s/g, '') === rgb(pick.acc).replace(/\s/g, ''), 'and its accent colour');
  ok(tile.querySelectorAll('.sw i').length === 4, 'four swatches under each picture');
  ok(tile.querySelector('.nm').textContent === pick.name, 'the name is shown in full');
  tile.click();
  ok(doc.querySelector('.tile[data-id="' + pick.id + '"]').getAttribute('aria-pressed') === 'true', 'choosing a tile marks it as chosen');
  ok(w.Theme.current().preset.id === pick.id, 'and applies the theme');
}
{
  // the layout rules that stop the picture collapsing to a sliver (some browsers give buttons align-items: flex-start)
  const css = fs.readFileSync(path.join(root, 'css', 'shell.css'), 'utf8');
  const rule = (sel) => { const m = css.match(new RegExp('\\n' + sel.replace(/[.\[\]'=]/g, '\\$&') + ' \\{([^}]*)\\}')); return m ? m[1] : ''; };
  ok(/align-items:\s*stretch/.test(rule('.tile')), '.tile stretches its children');
  ok(/width:\s*100%/.test(rule('.tile .pv')) && /height:\s*66px/.test(rule('.tile .pv')), 'the picture has a full width and a fixed height');
}
{
  const d = page('app://waypoint/index.html');
  ok(/computer/.test(d.window.document.querySelector('.hint').textContent), 'in the Windows app the header says the data is saved on the computer');
}
console.log('themeui: ' + pass + ' passed, ' + fail + ' failed');
if (fail) process.exit(1);
