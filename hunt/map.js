'use strict';
/* Hunt's world map: countries shaded by how many jobs they have, a number on each, and a list next to it. Drag to move,
   wheel or the buttons to zoom, click a country to show only its jobs. Everything is drawn from world-shapes.js, so it
   works offline and never asks a map service for anything. */
(function () {
  const S = window.WorldShapes, esc = window.Jobs.esc;
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const MAX = 14;

  /** root: the element to fill. o.pick(code): a country was clicked ('?' = the jobs without one). o.about(country): a line for the tooltip. */
  function create(root, o) {
    root.innerHTML = `<div class="mapbox"><svg role="img" aria-label="World map of your jobs"><g class="land">${S.other ? `<path d="${S.other}"/>` : ''}${Object.keys(S.countries).map((c) => (S.countries[c][3] ? `<path data-c="${c}" d="${S.countries[c][3]}"/>` : '')).join('')}</g><g class="nums"></g></svg>
      <div class="mapbtns"><button type="button" data-z="in" title="Zoom in" aria-label="Zoom in">+</button><button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">−</button><button type="button" data-z="fit" title="Zoom to the countries with jobs">My jobs</button><button type="button" data-z="all" title="Show the whole world">World</button></div>
      <div class="maptip" hidden></div></div><div class="mapside"></div>`;
    const box = root.querySelector('.mapbox'), svg = root.querySelector('svg'), land = root.querySelector('.land'), nums = root.querySelector('.nums'), tip = root.querySelector('.maptip'), side = root.querySelector('.mapside');
    const paths = {}; for (const p of land.querySelectorAll('[data-c]')) paths[p.dataset.c] = p;
    let list = [], by = {}, picked = '', k = 1, cx = S.w / 2, cy = S.h / 2, drawn = [];
    const size = () => { const r = box.getBoundingClientRect(); return { w: r.width || 600, h: r.height || 260, left: r.left, top: r.top }; };
    const base = (z) => Math.min(z.w / S.w, z.h / S.h);

    /** Puts the land and the numbers in place. The numbers keep their size; where two would overlap the bigger count wins
        and the other becomes a dot until you zoom in. */
    function place() {
      const z = size(), s = base(z) * k, hw = z.w / s / 2, hh = z.h / s / 2;
      cx = hw * 2 >= S.w ? S.w / 2 : clamp(cx, hw, S.w - hw); cy = hh * 2 >= S.h ? S.h / 2 : clamp(cy, hh, S.h - hh);
      const tx = z.w / 2 - cx * s, ty = z.h / 2 - cy * s, put = [];
      land.setAttribute('transform', `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)})`);
      nums.innerHTML = list.map((c) => {
        const [, x, y] = S.countries[c.code], px = x * s + tx, py = y * s + ty, r = 8 + String(c.n).length * 2;
        const free = put.every((p) => Math.hypot(p.x - px, p.y - py) > p.r + r + 1); if (free) put.push({ x: px, y: py, r });
        return `<g data-c="${c.code}"${c.code === picked ? ' class="on"' : ''} transform="translate(${px.toFixed(1)} ${py.toFixed(1)})">` + (free ? `<circle r="${r}"/><text y="4" text-anchor="middle">${c.n}</text>` : '<circle class="dot" r="3"/>') + '</g>';
      }).reverse().join('');
      svg.style.touchAction = k > 1 ? 'none' : 'pan-y';   // on a phone a swipe over the whole world scrolls the page
      root.querySelector('[data-z="in"]').disabled = k >= MAX; root.querySelector('[data-z="out"]').disabled = root.querySelector('[data-z="all"]').disabled = k <= 1;
    }
    function zoom(to, px, py) {
      const z = size(), a = base(z) * k; k = clamp(to, 1, MAX); const b = base(z) * k;
      if (px != null) { cx += (px - z.w / 2) * (1 / a - 1 / b); cy += (py - z.h / 2) * (1 / a - 1 / b); }
      place();
    }
    function fit() {
      if (!list.length) return;
      const xs = list.map((c) => S.countries[c.code][1]), ys = list.map((c) => S.countries[c.code][2]), z = size(), pad = 130;
      const x0 = Math.min(...xs) - pad, x1 = Math.max(...xs) + pad, y0 = Math.min(...ys) - pad, y1 = Math.max(...ys) + pad;
      cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; k = clamp(Math.min(z.w / (x1 - x0), z.h / (y1 - y0)) / base(z), 1, 8); place();
    }

    function update(countries, none, pick) {
      list = countries; picked = pick; by = {}; for (const c of list) by[c.code] = c;
      const max = Math.max(1, ...list.map((c) => c.n)), cities = list.reduce((n, c) => n + c.cities.length, 0);
      for (const c of drawn) if (paths[c]) { paths[c].removeAttribute('style'); paths[c].removeAttribute('class'); }
      drawn = list.map((c) => c.code);
      for (const c of list) if (paths[c.code]) { paths[c.code].setAttribute('class', c.code === picked ? 'has on' : 'has'); paths[c.code].style.setProperty('--p', Math.round(30 + 70 * (c.n / max)) + '%'); }
      if (paths[picked]) land.append(paths[picked]);   // drawn last, so its outline isn't covered by the neighbours
      side.innerHTML = `<div class="mapsum"><div><b>${list.length}</b><span>${list.length === 1 ? 'country' : 'countries'}</span></div><div><b>${cities}</b><span>${cities === 1 ? 'city' : 'cities'}</span></div></div>` +
        (list.length ? '' : '<p class="dim">Give a job a country and it shows up here.</p>') +
        `<ul>${list.map((c) => `<li><button type="button" data-c="${c.code}" aria-pressed="${c.code === picked}"><span class="cn">${esc(c.name)}</span><b>${c.n}</b><i style="width:${(c.n / max) * 100}%"></i>${c.cities.length ? `<small>${c.cities.map((t) => esc(t.name) + (t.n > 1 ? ' ' + t.n : '')).join(', ')}</small>` : ''}</button></li>`).join('')}
        ${none ? `<li><button type="button" data-c="?" aria-pressed="${picked === '?'}"><span class="cn dim">No country on the map</span><b>${none}</b></button></li>` : ''}</ul>`;
      tip.hidden = true; place();
    }

    root.addEventListener('click', (e) => {
      const z = e.target.closest('[data-z]'), c = e.target.closest('[data-c]');
      if (z) { const v = z.dataset.z; if (v === 'fit') fit(); else if (v === 'all') zoom(1); else zoom(k * (v === 'in' ? 1.7 : 1 / 1.7)); return; }
      if (moved && svg.contains(e.target)) { moved = false; return; }   // the end of a drag, not a click
      if (c && (by[c.dataset.c] || c.dataset.c === '?')) {
        const inList = side.contains(c), code = c.dataset.c; o.pick(code === picked ? '' : code);
        const again = inList && side.querySelector(`[data-c="${code}"]`); if (again) again.focus();
      }
    });
    let from = null, moved = false;
    svg.addEventListener('pointerdown', (e) => { if (e.button) return; from = { x: e.clientX, y: e.clientY, cx, cy }; moved = false; });
    svg.addEventListener('pointermove', (e) => {
      if (from) {
        const dx = e.clientX - from.x, dy = e.clientY - from.y;
        if (!moved && Math.hypot(dx, dy) > 4) { moved = true; tip.hidden = true; try { svg.setPointerCapture(e.pointerId); } catch (er) { /* fine without */ } }
        if (moved) { const s = base(size()) * k; cx = from.cx - dx / s; cy = from.cy - dy / s; place(); }
        return;
      }
      const c = e.target.closest('[data-c]'), code = c && c.dataset.c;
      if (!code) { tip.hidden = true; return; }
      const z = size(), x = e.clientX - z.left, y = e.clientY - z.top;
      tip.innerHTML = `<b>${esc(S.countries[code][0])}</b>` + (by[code] ? `<span>${plural(by[code].n, 'job')}: ${esc(o.about(by[code]))}</span>` + (by[code].cities.length ? `<span class="dim">${esc(by[code].cities.map((t) => t.name).join(', '))}</span>` : '') : '<span class="dim">no jobs here</span>');
      tip.hidden = false;
      tip.style.left = clamp(x + 14, 4, Math.max(4, z.w - tip.offsetWidth - 4)) + 'px'; tip.style.top = (y + 18 + tip.offsetHeight > z.h ? Math.max(4, y - tip.offsetHeight - 10) : y + 18) + 'px';
    });
    const end = () => { from = null; };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
    svg.addEventListener('pointerleave', () => { tip.hidden = true; if (!moved) from = null; });
    svg.addEventListener('wheel', (e) => {
      if (k <= 1 && e.deltaY > 0) return;   // already the whole world: let the page scroll
      e.preventDefault(); const z = size(); zoom(k * Math.exp(-clamp(e.deltaY, -120, 120) * 0.0025), e.clientX - z.left, e.clientY - z.top);
    }, { passive: false });
    if (window.ResizeObserver) new ResizeObserver(() => { if (box.clientWidth) place(); }).observe(box);
    return { update };
  }
  window.HuntMap = { create };
})();
