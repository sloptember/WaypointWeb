// Roadmaps web: screens and interactions.
'use strict';

(function () {
  const RM = window.RM;
  const W = RM.NODE_W;
  const H = RM.NODE_H;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // ------------------------------------------------------------ helpers

  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') for (const [sk, sv] of Object.entries(v)) el.style.setProperty(sk, sv);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k in el && typeof v !== 'string') el[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c instanceof Node ? c : String(c));
    return el;
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, String(v));
    return el;
  }

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5M5 21h14"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    layout: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    unlink: '<path d="M9 15l6-6M10.5 6.5l1-1a4 4 0 0 1 5.7 5.7l-1 1M13.5 17.5l-1 1a4 4 0 0 1-5.7-5.7l1-1M4 4l3 3M20 20l-3-3"/>',
    note: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    pin: '<path d="M12 17v5M8 3h8l-1 6 3 3v2H6v-2l3-3Z"/>',
    minus: '<path d="M5 12h14"/>',
    vol: '<path d="M11 5 6 9H3v6h3l5 4Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute: '<path d="M11 5 6 9H3v6h3l5 4Z"/><path d="m22 9-6 6M16 9l6 6"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
  };
  function icon(name) {
    const t = document.createElement('template');
    t.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
    return t.content.firstChild;
  }

  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  /** Ambient edge glow, as on Habit cards: nothing below 20% progress, growing to a subtle maximum. */
  const glowOf = (p) => (p.total && p.score / p.total > 0.2 ? Math.min(0.85, ((p.score / p.total - 0.2) / 0.8) * 0.85) : 0).toFixed(2);
  const progressText = (p) =>
    p.total ? `${p.done} / ${p.total} ${p.pulses ? 'on track' : 'done'} · ${RM.percent(p)}%` : 'No tasks yet';
  const fileStem = (t) => t.replace(/[^\w\- ]+/g, '_').trim() || 'roadmap';
  const nodeById = (rm, id) => rm.nodes.find((n) => n.id === id);
  const getRm = (id) => state.roadmaps.find((r) => r.id === id);

  function progBar(p, width) {
    const fill = p.total ? Math.max((p.score / p.total) * 100, p.score > 0 ? 3 : 0) : 0;
    return h('div', { class: `prog s-${RM.status(p)}`, style: width ? { width } : null }, h('div', { style: { width: `${fill}%` } }));
  }

  function checkBtn(on, label, fn) {
    return h(
      'button',
      {
        class: `check${on ? ' on' : ''}`,
        title: label,
        'aria-label': label,
        'aria-pressed': String(on),
        onclick: (e) => {
          e.stopPropagation();
          fn();
        },
      },
      icon('check')
    );
  }

  // ------------------------------------------------- images and labels

  function brandMark() {
    const t = document.createElement('template');
    t.innerHTML =
      '<svg class="mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.1 5.55a2 2 0 0 0 1.79 0l3.66-1.83A1 1 0 0 1 21 4.62v12.76a1 1 0 0 1-.55.89l-4.55 2.28a2 2 0 0 1-1.79 0l-4.21-2.1a2 2 0 0 0-1.79 0l-3.66 1.83A1 1 0 0 1 3 19.38V6.62a1 1 0 0 1 .55-.89l4.55-2.28a2 2 0 0 1 1.79 0z"/><path d="M15 5.76v15"/><path d="M9 3.24v15"/></svg>';
    return t.content.firstChild;
  }

  /** The desktop app (if that is what this runs in) hands pictures from this computer to its pages; a browser has no such thing. */
  const desk = () => {
    try {
      return (window.top && window.top.waypointDesktop) || null;
    } catch (e) {
      return null;
    }
  };
  /** The address to show a saved image from: a web link as it is, a picture from this computer through the app's own folder. */
  const imgSrc = (u) => (RM.isLocalImage(u) ? (desk() ? new URL('/_user/images/' + u.slice(6), location.href).href : '') : u);

  /** An <img> from a saved link. If the link is dead (or the picture only exists on another device) the image just hides itself. */
  function pic(url, cls) {
    const src = imgSrc(url);
    const img = h('img', { class: cls, src: src || null, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    if (!src) img.hidden = true;
    img.addEventListener('error', () => (img.hidden = true));
    return img;
  }

  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

  /** Colour dots (no words). With onPick they are buttons (used for filtering). */
  function labelChips(labels, { max = Infinity, active = null, onPick = null } = {}) {
    if (!labels || !labels.length) return null;
    const wrap = h('span', { class: 'labs' });
    for (const l of labels.slice(0, max)) {
      const on = active && active.toLowerCase() === l.toLowerCase();
      wrap.append(
        h(onPick ? 'button' : 'span', {
          class: `lab dot${on ? ' on' : ''}`,
          'data-c': l,
          type: onPick ? 'button' : null,
          title: onPick ? `Show only ${l}` : cap(l),
          'aria-label': cap(l),
          onclick: onPick ? (e) => (e.stopPropagation(), onPick(l)) : null,
        })
      );
    }
    if (labels.length > max) wrap.append(h('span', { class: 'lab more', title: `${labels.length - max} more colours` }, `+${labels.length - max}`));
    return wrap;
  }

  /** Link input with a live preview, plus (in the desktop app) a button to use a picture from this computer.
      get() is the cleaned value; invalid() is true for non-empty junk. */
  function imageField(value, onInput) {
    let local = RM.isLocalImage(value) ? value : '';
    const input = h('input', { class: 'input', type: 'text', inputmode: 'url', autocomplete: 'off', placeholder: desk() ? 'https://… link to an image, or choose one from this computer' : 'https://… link to an image', value: local ? '' : value || '', 'aria-label': 'Image link' });
    const preview = h('div', { class: 'img-preview', hidden: true });
    const msg = h('div', { class: 'dim small img-msg' });
    const localRow = h('div', { class: 'local-img', hidden: true });
    let timer;
    const showPreview = (url) => {
      const src = imgSrc(url);
      const img = h('img', { src, alt: 'Preview', referrerpolicy: 'no-referrer' });
      img.addEventListener('load', () => (preview.hidden = false));
      img.addEventListener('error', () => {
        preview.hidden = true;
        msg.textContent = "Couldn't load an image from that link.";
      });
      preview.append(img);
    };
    const update = () => {
      const raw = input.value.trim();
      const url = local || RM.cleanImage(raw);
      preview.replaceChildren();
      preview.hidden = true;
      msg.textContent = '';
      localRow.hidden = !local;
      input.hidden = !!local;
      if (!local && !raw) return;
      if (!url) {
        msg.textContent = 'This needs to be a web link starting with http:// or https://';
        return;
      }
      showPreview(url);
    };
    const setLocal = (v) => {
      local = v;
      if (v) input.value = '';
      if (onInput) onInput(v || input.value);
      update();
    };
    input.addEventListener('input', () => {
      if (onInput) onInput(input.value);
      clearTimeout(timer);
      timer = setTimeout(update, 300);
    });
    const D = desk();
    const pick = D
      ? h(
          'button',
          {
            type: 'button',
            class: 'btn small',
            onclick: async () => {
              try {
                const names = await D.pickImages(1);
                if (names && names[0]) setLocal('local:' + names[0]);
              } catch (e) {
                msg.textContent = "Couldn't add that picture.";
              }
            },
          },
          'Choose from this computer…'
        )
      : null;
    localRow.append(h('span', { class: 'dim small' }, 'Picture from this computer'), h('button', { type: 'button', class: 'btn small ghost', onclick: () => setLocal('') }, 'Remove'));
    update();
    return {
      input,
      rows: (label = 'Image (optional)') => [...field(label, input), localRow, ...(pick ? [h('div', { class: 'img-actions' }, pick)] : []), preview, msg],
      get: () => local || RM.cleanImage(input.value),
      invalid: () => !local && !!input.value.trim() && !RM.cleanImage(input.value),
    };
  }

  /** Colour labels: a row of eight colours to switch on and off. */
  function labelsField(value, pool, onChange) {
    let labels = RM.cleanLabels(value);
    const box = h('div', { class: 'label-edit', role: 'group', 'aria-label': 'Colour labels' });
    const draw = () => {
      box.replaceChildren(
        ...RM.LABEL_COLORS.map((c) => {
          const on = labels.includes(c);
          return h('button', {
            type: 'button',
            class: `lab dot pick${on ? ' on' : ''}`,
            'data-c': c,
            'aria-pressed': String(on),
            title: on ? `Remove ${c}` : `Add ${c}`,
            'aria-label': cap(c),
            onclick: () => {
              labels = on ? labels.filter((x) => x !== c) : RM.cleanLabels([...labels, c]);
              draw();
              if (onChange) onChange(labels.slice());
            },
          });
        })
      );
    };
    draw();
    return {
      el: box,
      rows: (label = 'Labels (optional)') => [h('label', null, label), box],
      get: () => labels.slice(),
    };
  }

  // -------------------------------------------------------------- state

  let state;
  let storageProblem = null;
  {
    const loaded = RM.load();
    storageProblem = loaded.error || null;
    state = loaded.state;
    if (!state) {
      state = RM.newState();
    }
  }
  let today = RM.today();

  const ui = {
    filter: 'all',
    newKind: 'check',
    newText: '',
    newWindow: RM.DEFAULT_WINDOW,
    newTarget: RM.DEFAULT_TARGET,
    average: 30, // days in the moving average on a Pulse's chart
    open: new Set(),
    editing: null,
    focusAdd: false,
    focusEdit: false,
    search: '',
    homeLabel: null,
    labelFilter: null,
    views: new Map(),
    expanded: new Set(), // map nodes that are opened up to show their tasks, as "roadmapId:nodeId"
  };
  let pageKeys = null;

  let saveWarned = false;
  function persist() {
    try {
      RM.save(state);
      saveWarned = false;
      return true;
    } catch (e) {
      if (!saveWarned)
        toast('Could not save: browser storage is full or blocked. Use Backup to keep a copy of your data.', {
          error: true,
          ms: 8000,
        });
      saveWarned = true;
      return false;
    }
  }

  /** Applies a change, saves, re-renders, and optionally offers Undo. */
  function change(fn, opts = {}) {
    const snapshot = opts.undo ? JSON.stringify(state) : null;
    fn();
    if (opts.rm) RM.touch(opts.rm);
    persist();
    render();
    if (opts.undo)
      toast(opts.undo, {
        ms: 7000,
        action: {
          label: 'Undo',
          fn: () => {
            state = JSON.parse(snapshot);
            persist();
            render();
          },
        },
      });
  }

  /** Speaker switch. It is the same setting as the one in Habits, so it also changes there. */
  function soundBtn() {
    const on = Sound.enabled();
    return h(
      'button',
      {
        class: 'btn ghost icon',
        title: on ? 'Sound on (click to mute)' : 'Sound off (click to turn on)',
        'aria-label': on ? 'Mute sound' : 'Turn sound on',
        'aria-pressed': String(on),
        onclick: () => {
          Sound.setEnabled(!on);
          lastSound = !on;
          render();
          Sound.play('done'); // silent when it was just muted
        },
      },
      icon(on ? 'vol' : 'mute')
    );
  }

  // ------------------------------------------------- toasts, menus, tips

  const toastBox = h('div', { class: 'toasts', 'aria-live': 'polite' });
  const tip = h('div', { class: 'tip', hidden: true });
  document.body.append(toastBox, tip);

  function toast(text, { error = false, action = null, ms } = {}) {
    const el = h('div', { class: `toast${error ? ' error' : ''}`, role: error ? 'alert' : 'status' }, h('span', null, text));
    if (action)
      el.append(
        h(
          'button',
          {
            class: 'btn small',
            onclick: () => {
              el.remove();
              action.fn();
            },
          },
          action.label
        )
      );
    toastBox.append(el);
    setTimeout(() => el.remove(), ms || (error ? 6000 : 3000));
  }

  let menuEl = null;
  function closeMenu() {
    if (menuEl) menuEl.remove();
    menuEl = null;
  }
  function showMenu(x, y, items) {
    closeMenu();
    hideTip();
    const m = h('div', { class: 'menu', role: 'menu' });
    for (const it of items) {
      if (!it) continue;
      if (it === '-') m.append(h('hr'));
      else if (it.header) m.append(h('div', { class: 'label' }, it.label));
      else
        m.append(
          h(
            'button',
            {
              class: it.danger ? 'danger' : null,
              role: 'menuitem',
              onclick: () => {
                closeMenu();
                it.fn();
              },
            },
            it.icon ? icon(it.icon) : null,
            it.label
          )
        );
    }
    document.body.append(m);
    const r = m.getBoundingClientRect();
    m.style.left = `${Math.max(8, Math.min(x, innerWidth - r.width - 8))}px`;
    m.style.top = `${y + r.height > innerHeight - 8 ? Math.max(8, y - r.height) : y}px`;
    menuEl = m;
    const first = m.querySelector('button');
    if (first) first.focus({ preventScroll: true });
    m.addEventListener('keydown', (e) => {
      const btns = [...m.querySelectorAll('button')];
      const i = btns.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') btns[(i + 1) % btns.length].focus();
      else if (e.key === 'ArrowUp') btns[(i - 1 + btns.length) % btns.length].focus();
      else return;
      e.preventDefault();
    });
  }
  function menuAt(btn, items) {
    const r = btn.getBoundingClientRect();
    showMenu(r.right - 200, r.bottom + 4, items);
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (menuEl && !menuEl.contains(e.target)) closeMenu();
    },
    true
  );
  addEventListener('blur', closeMenu);

  function showTip(rect, content) {
    tip.replaceChildren(...content);
    tip.hidden = false;
    const t = tip.getBoundingClientRect();
    let x = rect.right + 10;
    if (x + t.width > innerWidth - 8) x = rect.left - t.width - 10;
    tip.style.left = `${Math.max(8, x)}px`;
    tip.style.top = `${Math.max(8, Math.min(rect.top, innerHeight - t.height - 8))}px`;
  }
  function hideTip() {
    tip.hidden = true;
  }

  // ------------------------------------------------------------ dialogs

  function field(label, el) {
    const id = `f${Math.random().toString(36).slice(2, 9)}`;
    if (!el.id && el.matches('input,textarea')) el.id = id;
    return [h('label', { for: el.id || null }, label), el];
  }

  function openDialog({ title, body = [], ok = 'Save', danger = false, onOk, extra }) {
    closeMenu();
    hideTip();
    const d = h('dialog');
    const form = h('form', { method: 'dialog' }, h('h2', null, title), body);
    const okBtn = h('button', { type: 'submit', class: `btn ${danger ? 'danger solid' : 'primary'}` }, ok);
    form.append(
      h(
        'div',
        { class: 'actions' },
        extra || null,
        extra ? h('span', { class: 'grow' }) : null,
        h('button', { type: 'button', class: 'btn', onclick: () => d.close() }, 'Cancel'),
        okBtn
      )
    );
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (onOk && onOk() === false) return;
      d.close();
    });
    form.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        form.requestSubmit();
      }
    });
    d.append(form);
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    (d.querySelector('[autofocus]') || okBtn).focus();
    return d;
  }

  function confirmDialog(title, message, ok, fn) {
    openDialog({ title, body: [h('p', { class: 'msg' }, message)], ok, danger: true, onOk: fn });
  }

  const poolOf = (roadmaps) => {
    const m = new Map();
    for (const r of roadmaps) for (const l of RM.allLabels(r)) m.set(l.toLowerCase(), m.get(l.toLowerCase()) || l);
    return [...m.values()].sort((a, b) => a.localeCompare(b));
  };

  /** Preset swatches plus a custom colour. */
  function colorPicker(value, onChange) {
    let cur = value;
    const wrap = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Colour' });
    const swatches = [];
    const input = h('input', { type: 'color', value: cur, 'aria-label': 'Custom colour' });
    const custom = h('label', { class: 'swatch-custom', title: 'Custom colour' }, '+', input);
    const mark = () => {
      let found = false;
      for (const [b, c] of swatches) {
        const on = c.toLowerCase() === cur.toLowerCase();
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', String(on));
        found ||= on;
      }
      custom.classList.toggle('on', !found);
      custom.style.background = found ? '' : cur;
    };
    const presets = [['Site colour', window.Accent.read()], ...RM.COLORS.filter(([, c]) => c.toLowerCase() !== window.Accent.read())];
    for (const [name, c] of presets) {
      const b = h('button', {
        type: 'button',
        class: 'swatch',
        role: 'radio',
        title: name,
        'aria-label': name,
        style: { '--c': c },
        onclick: () => {
          cur = c;
          input.value = c;
          onChange(c);
          mark();
        },
      });
      swatches.push([b, c]);
      wrap.append(b);
    }
    input.addEventListener('input', () => {
      cur = input.value;
      onChange(cur);
      mark();
    });
    wrap.append(custom);
    mark();
    return wrap;
  }

  /** Tint one element with a roadmap's colour (see .tinted in habit-theme.css). */
  const tint = (color) => window.Accent.vars(color);

  function roadmapDialog(rm) {
    let color = rm ? rm.color : window.Accent.read();
    const title = h('input', { class: 'input', value: rm ? rm.title : '', placeholder: 'e.g. Machine Learning', maxlength: 120, autofocus: true });
    const desc = h('textarea', { class: 'input', rows: 3, placeholder: 'What is this roadmap about? (optional)' });
    desc.value = rm ? rm.description : '';
    const d = openDialog({
      title: rm ? 'Edit roadmap' : 'New roadmap',
      ok: rm ? 'Save' : 'Create',
      body: [
        field('Title', title),
        field('Description', desc),
        h('label', null, 'Colour'),
        colorPicker(color, (c) => {
          color = c;
          for (const [k, v] of Object.entries(tint(c))) d.style.setProperty(k, v);
        }),
      ],
      onOk: () => {
        const t = title.value.trim();
        if (!t) {
          toast('Please enter a title', { error: true });
          title.focus();
          return false;
        }
        if (rm) {
          change(
            () => {
              rm.title = t;
              rm.description = desc.value.trim();
              rm.color = color;
            },
            { rm }
          );
        } else {
          const n = RM.newRoadmap(state, t, desc.value.trim(), color);
          state.roadmaps.unshift(n);
          Sound.play('add');
          persist();
          go(`#/r/${n.id}`);
        }
      },
    });
    d.classList.add('tinted');
    for (const [k, v] of Object.entries(tint(color))) d.style.setProperty(k, v);
  }

  /** New node (optionally linked under `parent`) or edit an existing one. */
  function nodeDialog(rm, node, { pos = null, parent = null, open = false } = {}) {
    const title = h('input', { class: 'input', value: node ? node.title : '', placeholder: 'e.g. Bayesian Stats', maxlength: 160, autofocus: true });
    const desc = h('textarea', { class: 'input', rows: 5, placeholder: 'Overview, resources, [links](https://…). Markdown works.' });
    desc.value = node ? node.description : '';
    const parentNode = parent != null ? nodeById(rm, parent) : null;
    const img = imageField(node ? node.image : '');
    const labs = labelsField(node ? node.labels : [], RM.allLabels(rm));
    openDialog({
      title: node ? 'Edit node' : parentNode ? `Next step after "${parentNode.title}"` : 'New node',
      ok: node ? 'Save' : 'Add',
      body: [field('Title', title), field('Description (optional)', desc), img.rows(), labs.rows()],
      onOk: () => {
        const t = title.value.trim();
        if (!t) {
          toast('Please enter a title', { error: true });
          title.focus();
          return false;
        }
        if (img.invalid()) {
          toast('Fix the image link or clear it', { error: true });
          img.input.focus();
          return false;
        }
        if (node) {
          change(
            () => {
              node.title = t;
              node.description = desc.value.trim();
              node.image = img.get();
              node.labels = labs.get();
            },
            { rm }
          );
          return;
        }
        const n = RM.newNode(state, t, pos);
        n.description = desc.value.trim();
        n.image = img.get();
        n.labels = labs.get();
        Sound.play('add');
        change(
          () => {
            rm.nodes.push(n);
            if (parentNode) rm.edges.push([parentNode.id, n.id]);
          },
          { rm }
        );
        if (open) go(`#/r/${rm.id}/n/${n.id}`);
      },
    });
  }

  // ----------------------------------------------------- file in / out

  function download(name, obj) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  const exportRoadmap = (rm) => download(`${fileStem(rm.title)}.json`, RM.roadmapToFile(rm));
  function backup() {
    download(`roadmaps-backup-${today}.json`, RM.backupFile(state));
    toast(`Downloaded a backup of ${plural(state.roadmaps.length, 'roadmap')}`);
  }

  const fileInput = h('input', {
    type: 'file',
    accept: '.json,application/json',
    multiple: true,
    class: 'sr-only',
    tabindex: '-1',
    onchange: () => {
      importFiles([...fileInput.files]);
      fileInput.value = '';
    },
  });
  document.body.append(fileInput);

  async function importFiles(files) {
    const added = [];
    for (const f of files) {
      try {
        added.push(...RM.importAny(state, await f.text()));
      } catch (e) {
        toast(`${f.name}: ${e.message}`, { error: true, ms: 8000 });
      }
    }
    if (!added.length) return;
    if (location.hash !== '#/' && location.hash !== '') location.hash = '#/';
    change(() => state.roadmaps.unshift(...added), {
      undo: added.length === 1 ? `Imported "${added[0].title}"` : `Imported ${added.length} roadmaps`,
    });
  }

  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    dragDepth++;
    document.body.classList.add('dragging-file');
  });
  addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    if (--dragDepth <= 0) document.body.classList.remove('dragging-file');
  });
  addEventListener('dragover', (e) => {
    if (hasFiles(e)) e.preventDefault();
  });
  addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth = 0;
    document.body.classList.remove('dragging-file');
    importFiles([...e.dataTransfer.files]);
  });

  // -------------------------------------------------------- shared edits

  function setDay(rm, t, day, on) {
    if (day > today) return;
    Sound.play(on ? 'done' : 'undo');
    change(
      () => {
        const s = new Set(t.days);
        if (on) s.add(day);
        else s.delete(day);
        t.days = [...s].sort();
      },
      { rm }
    );
  }

  function toggleCheck(rm, node, t) {
    const wasComplete = RM.status(RM.nodeProgress(node, today)) === 'complete';
    change(
      () => {
        t.done = !t.done;
        t.doneAt = t.done ? Date.now() : null;
      },
      { rm }
    );
    const p = RM.nodeProgress(node, today);
    const nodeDone = t.done && !p.pulses && RM.status(p) === 'complete' && !wasComplete;
    const rp = RM.roadmapProgress(rm, today);
    if (nodeDone && !rp.pulses && RM.status(rp) === 'complete') Sound.play('level');
    else Sound.play(nodeDone ? 'all' : t.done ? 'done' : 'undo');
    if (nodeDone) toast(`"${node.title}" complete! 🎉`);
  }

  function addEdge(rm, p, c) {
    if (rm.edges.some(([a, b]) => a === p && b === c)) return toast('Those nodes are already linked');
    if (RM.wouldCycle(rm.edges, p, c)) return toast('That link would make a loop', { error: true });
    change(() => rm.edges.push([p, c]), { rm });
  }

  function removeEdge(rm, p, c) {
    change(() => (rm.edges = rm.edges.filter(([a, b]) => !(a === p && b === c))), { rm, undo: 'Link removed' });
  }

  function deleteNode(rm, node, after) {
    const doIt = () => {
      change(
        () => {
          rm.nodes = rm.nodes.filter((n) => n !== node);
          rm.edges = rm.edges.filter(([a, b]) => a !== node.id && b !== node.id);
        },
        { rm, undo: `Deleted "${node.title}"` }
      );
      if (after) after();
    };
    if (!node.tasks.length) return doIt();
    confirmDialog(`Delete "${node.title}"?`, `The node, its ${plural(node.tasks.length, 'task')} and its links will be deleted.`, 'Delete', doIt);
  }

  function roadmapMenu(rm) {
    return [
      { label: 'Open', icon: 'open', fn: () => go(`#/r/${rm.id}`) },
      { label: 'Edit…', icon: 'edit', fn: () => roadmapDialog(rm) },
      {
        label: 'Duplicate',
        icon: 'copy',
        fn: () => {
          const copy = RM.roadmapFromFile(state, { ...RM.roadmapToFile(rm), title: `${rm.title} (copy)` });
          change(() => state.roadmaps.unshift(copy), { undo: `Duplicated "${rm.title}"` });
        },
      },
      { label: 'Export as JSON', icon: 'download', fn: () => exportRoadmap(rm) },
      '-',
      {
        label: 'Delete roadmap',
        icon: 'trash',
        danger: true,
        fn: () => {
          const tasks = rm.nodes.reduce((a, n) => a + n.tasks.length, 0);
          confirmDialog(
            `Delete "${rm.title}"?`,
            `Its ${plural(rm.nodes.length, 'node')} and ${plural(tasks, 'task')} will be deleted.`,
            'Delete',
            () => {
              change(() => (state.roadmaps = state.roadmaps.filter((r) => r !== rm)), { undo: `Deleted "${rm.title}"` });
              go('#/');
            }
          );
        },
      },
    ];
  }

  // --------------------------------------------------------------- home

  function renderHome(app) {
    const list = state.roadmaps.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    const bar = h(
      'header',
      { class: 'bar' },
      h('div', { class: 'brand' }, brandMark(), 'Roadmaps'),
      h('span', { class: 'grow' }),
      soundBtn(),
      h('button', { class: 'btn', title: 'Import a roadmap or backup (.json)', onclick: () => fileInput.click() }, icon('upload'), h('span', { class: 'hide-sm' }, 'Import')),
      h('button', { class: 'btn', title: 'Download everything as one file', onclick: backup, disabled: !list.length }, icon('download'), h('span', { class: 'hide-sm' }, 'Backup')),
      h('button', { class: 'btn primary', title: 'New roadmap (N)', onclick: () => roadmapDialog(null) }, icon('plus'), 'New roadmap')
    );
    const wrap = h('div', { class: 'wrap' });
    const main = h('main', { class: 'home' }, wrap);
    app.replaceChildren(bar, main);

    pageKeys = (e, typing) => {
      if (typing) return false;
      if (e.key === '/') return (document.querySelector('.search')?.focus(), true);
      if (e.key === 'n' && !e.ctrlKey && !e.metaKey) return (roadmapDialog(null), true);
      return false;
    };

    if (!list.length) {
      wrap.append(
        h(
          'div',
          { class: 'empty' },
          brandMark(),
          h('h2', null, 'No roadmaps yet'),
          h('div', null, 'Plan what you want to learn as a graph of topics, each with its own checklist.'),
          h(
            'div',
            { class: 'actions' },
            h('button', { class: 'btn primary', onclick: () => roadmapDialog(null) }, icon('plus'), 'New roadmap'),
            h('button', { class: 'btn', onclick: () => fileInput.click() }, icon('upload'), 'Import .json')
          )
        )
      );
      return;
    }

    const total = RM.sumProgress(list.map((r) => RM.roadmapProgress(r, today)));
    const homeLabels = []; // labels belong to nodes and tasks, not to roadmaps
    const grid = h('div', { class: 'grid' });
    const fill = () => {
      const q = ui.search.trim().toLowerCase();
      const lab = ui.homeLabel ? ui.homeLabel.toLowerCase() : null;
      const shown = list.filter(
        (r) =>
          (!q || `${r.title} ${r.description} ${r.labels.join(' ')}`.toLowerCase().includes(q)) &&
          (!lab || r.labels.some((l) => l.toLowerCase() === lab))
      );
      grid.replaceChildren(
        ...shown.map(roadmapCard),
        q || lab
          ? shown.length
            ? null
            : h('div', { class: 'dim' }, lab && !q ? `No roadmap is labelled "${ui.homeLabel}".` : `No roadmap matches "${ui.search}".`)
          : h(
              'button',
              { class: 'card new', onclick: () => roadmapDialog(null) },
              icon('plus'),
              'New roadmap'
            )
      );
    };
    const search = h('input', {
      class: 'input search',
      type: 'search',
      placeholder: 'Search roadmaps and labels   /',
      'aria-label': 'Search roadmaps',
      value: ui.search,
      oninput: () => {
        ui.search = search.value;
        fill();
      },
    });
    wrap.append(
      h(
        'div',
        { class: 'home-head' },
        h(
          'div',
          { class: 'dim grow', title: 'Saved in this browser. Use Backup to keep a copy.' },
          `${plural(list.length, 'roadmap')} · ${total.done} of ${total.total} tasks ${total.pulses ? 'done or on track' : 'done'} · saved in this browser`
        ),
        search
      ),
      ...(todaySection() || []),
      h('div', { class: 'section-title' }, 'Roadmaps'),
      ...(homeLabels.length
        ? [
            h(
              'div',
              { class: 'chips label-filter' },
              h('span', { class: 'dim small' }, 'Labels'),
              labelChips(homeLabels, {
                active: ui.homeLabel,
                onPick: (l) => {
                  ui.homeLabel = ui.homeLabel && ui.homeLabel.toLowerCase() === l.toLowerCase() ? null : l;
                  render();
                },
              })
            ),
          ]
        : []),
      grid
    );
    fill();
  }

  function roadmapCard(rm) {
    const p = RM.roadmapProgress(rm, today);
    const more = h(
      'button',
      {
        class: 'btn ghost icon small more',
        title: 'More',
        'aria-label': `More actions for ${rm.title}`,
        onclick: (e) => {
          e.stopPropagation();
          menuAt(more, roadmapMenu(rm));
        },
      },
      icon('more')
    );
    return h(
      'article',
      {
        class: `card tinted s-${RM.status(p)}${rm.image ? ' has-cover' : ''}`,
        style: { '--glow': glowOf(p), ...tint(rm.color) },
        tabindex: 0,
        'aria-label': `${rm.title}, ${progressText(p)}`,
        onclick: () => go(`#/r/${rm.id}`),
        onkeydown: (e) => {
          if (e.key === 'Enter' && e.target === e.currentTarget) go(`#/r/${rm.id}`);
        },
        oncontextmenu: (e) => {
          e.preventDefault();
          showMenu(e.clientX, e.clientY, roadmapMenu(rm));
        },
      },
      rm.image ? pic(rm.image, 'cover') : h('div', { class: 'band' }),
      h(
        'div',
        { class: 'body' },
        h('h3', null, rm.title),
        rm.description ? h('p', null, rm.description) : null,
        h(
          'div',
          { class: 'foot' },
          h(
            'div',
            { class: 'stats' },
            h('span', null, `${p.done} / ${p.total} tasks · ${plural(rm.nodes.length, 'node')}`),
            h('span', { class: 'pct stext' }, p.total ? `${RM.percent(p)}%` : '–')
          ),
          progBar(p)
        )
      ),
      more
    );
  }

  /** Every Pulse across all roadmaps, so daily habits can be ticked in one place. */
  function todaySection() {
    const items = [];
    for (const rm of state.roadmaps)
      for (const n of rm.nodes) for (const t of n.tasks) if (t.kind === 'pulse') items.push({ rm, n, t });
    if (!items.length) return null;
    const left = items.filter((i) => !RM.settled(i.t, today)).length;
    return [
      h(
        'div',
        { class: 'section-title' },
        'Today',
        h('span', { class: 'dim small' }, left ? `${plural(left, 'habit')} to mark` : 'all marked 🎉')
      ),
      h(
        'div',
        { class: 'today' },
        items.map(({ rm, n, t }) => {
          const done = RM.settled(t, today);
          const tp = RM.taskProgress(t, today);
          return h(
            'div',
            { class: 'today-item tinted', style: tint(rm.color) },
            checkBtn(done, done ? 'Clear today' : 'Mark today as done', () => setDay(rm, t, today, !done)),
            h(
              'div',
              { class: 't' },
              h('div', null, t.title),
              h('div', null, h('a', { href: `#/r/${rm.id}/n/${n.id}` }, `${rm.title} › ${n.title}`))
            ),
            h(
              'span',
              { class: `badge stext s-${RM.status(tp)}`, title: `Last ${t.window} days · on track at ${t.target}%` },
              `${RM.daysDone(t, today)}/${t.window} · ${RM.percent(tp)}%`
            )
          );
        })
      ),
    ];
  }

  // -------------------------------------------------------------- graph

  function edgePath([x1, y1], [x2, y2]) {
    const a = [x1, y1 + H / 2];
    const b = [x2, y2 - H / 2];
    const dy = Math.max(40, Math.abs(b[1] - a[1]) / 2);
    return `M${a[0]},${a[1]} C${a[0]},${a[1] + dy} ${b[0]},${b[1] - dy} ${b[0]},${b[1]}`;
  }

  function renderCanvas(app, rm) {
    const p = RM.roadmapProgress(rm, today);
    const pos = RM.positions(rm);
    const progress = new Map(rm.nodes.map((n) => [n.id, RM.nodeProgress(n, today)]));

    const zoomLabel = h('span', null, '100%');
    const bar = h(
      'header',
      { class: 'bar' },
      h('button', { class: 'btn ghost', title: 'All roadmaps (Esc)', onclick: () => go('#/') }, icon('back'), h('span', { class: 'hide-sm' }, 'Roadmaps')),
      h('button', { class: 'title-btn', title: 'Edit roadmap', onclick: () => roadmapDialog(rm) }, rm.image ? pic(rm.image, 'dot-img') : h('i', { class: 'dot' }), h('span', null, rm.title)),
      h('div', { class: 'hide-sm', style: { display: 'flex', 'align-items': 'center', gap: '10px' } }, progBar(p, '140px'), h('span', { class: 'dim small' }, progressText(p))),
      h('span', { class: 'grow' }),
      soundBtn(),
      h('button', { class: 'btn', title: 'Add a node (N)', onclick: () => addNodeAtCentre() }, icon('plus'), h('span', { class: 'hide-sm' }, 'Node')),
      h('button', { class: 'btn icon', title: 'Fit to screen (F)', 'aria-label': 'Fit to screen', onclick: () => fit() }, icon('fit')),
      h(
        'button',
        {
          class: 'btn icon',
          title: 'More',
          'aria-label': 'More actions',
          onclick: (e) =>
            menuAt(e.currentTarget, [
              { label: 'Edit…', icon: 'edit', fn: () => roadmapDialog(rm) },
              { label: 'Auto layout', icon: 'layout', fn: autoLayout },
              { label: 'Export as JSON', icon: 'download', fn: () => exportRoadmap(rm) },
              '-',
              ...roadmapMenu(rm).slice(-1),
            ]),
        },
        icon('more')
      )
    );

    const canvas = h('div', { class: 'canvas', 'aria-label': 'Roadmap graph' });
    const world = h('div', { class: 'world' });
    const svg = svgEl('svg', { class: 'edges' });
    world.append(svg);
    canvas.append(world);

    const nodeEls = new Map();
    const place = (el, [x, y]) => {
      el.style.left = `${x - W / 2}px`;
      el.style.top = `${y - H / 2}px`;
    };
    for (const n of rm.nodes) {
      const np = progress.get(n.id);
      const st = RM.status(np);
      const open = ui.expanded.has(`${rm.id}:${n.id}`);
      const el = h(
        'div',
        {
          class: `node s-${st}${n.labels.length ? ' has-labs' : ''}${open ? ' open' : ''}`,
          'data-id': n.id,
          tabindex: 0,
          role: 'button',
          'aria-label': `${n.title}: ${progressText(np)}`,
          style: { width: `${W}px`, height: open ? 'auto' : `${H}px`, 'min-height': `${H}px`, '--glow': glowOf(np) },
        },
        h('div', { class: 'stripe' }),
        h(
          'button',
          {
            class: 'nx',
            type: 'button',
            title: open ? 'Hide tasks' : 'Show tasks',
            'aria-label': open ? `Hide the tasks of ${n.title}` : `Show the tasks of ${n.title}`,
            'aria-expanded': String(open),
            onclick: (e) => {
              e.stopPropagation();
              toggleExpand(rm, n);
            },
          },
          icon('chev')
        ),
        h('div', { class: 'main' }, n.image ? pic(n.image, 'thumb') : null, h('div', { class: 'text' }, h('div', { class: 'title' }, n.title), labelChips(n.labels, { max: 3 }))),
        open ? peekList(rm, n) : null,
        h(
          'div',
          { class: 'stats' },
          h('span', null, np.total ? `${np.done} / ${np.total}` : 'No tasks yet'),
          h('b', null, np.total ? (st === 'complete' && !np.pulses ? '✔ Done' : `${RM.percent(np)}%`) : '')
        ),
        progBar(np),
        h('div', { class: 'handle', title: 'Drag onto another node to link them, or onto empty space for a new next step' })
      );
      place(el, pos.get(n.id));
      el.addEventListener('pointerenter', () => {
        if (!gesture && !open) showTip(el.getBoundingClientRect(), nodeTip(n, np));
      });
      el.addEventListener('pointerleave', hideTip);
      world.append(el);
      nodeEls.set(n.id, el);
    }

    function drawEdges() {
      svg.replaceChildren();
      for (const [a, b] of rm.edges) {
        if (!pos.has(a) || !pos.has(b)) continue;
        const d = edgePath(pos.get(a), pos.get(b));
        const done = RM.status(progress.get(a)) === 'complete';
        svg.append(svgEl('path', { class: 'edge-hit', d, 'data-edge': `${a},${b}` }), svgEl('path', { class: `edge${done ? ' done' : ''}`, d }));
      }
    }
    drawEdges();

    const foot = h(
      'div',
      { class: 'canvas-foot' },
      h('span', { class: 'hide-sm' }, 'Click a node to open it · drag the ● under a node onto another to link them · right-click for more'),
      h(
        'div',
        { class: 'zoom' },
        h('button', { class: 'btn ghost icon small', title: 'Zoom out (−)', 'aria-label': 'Zoom out', onclick: () => zoomBy(1 / 1.2) }, icon('minus')),
        zoomLabel,
        h('button', { class: 'btn ghost icon small', title: 'Zoom in (+)', 'aria-label': 'Zoom in', onclick: () => zoomBy(1.2) }, icon('plus'))
      )
    );
    canvas.append(foot);

    if (!rm.nodes.length)
      canvas.append(
        h(
          'div',
          { class: 'canvas-empty' },
          h(
            'div',
            { class: 'empty' },
            h('h2', null, 'An empty roadmap'),
            h('div', null, 'Add the first topic, then add next steps from it.'),
            h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => nodeDialog(rm, null) }, icon('plus'), 'Add the first node'))
          )
        )
      );

    app.replaceChildren(bar, canvas);

    // View: pan and zoom, kept per roadmap.
    let view = ui.views.get(rm.id) || (rm.view ? { ...rm.view } : null);
    let saveTimer = null;
    function apply() {
      world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.z})`;
      const g = 24 * view.z;
      canvas.style.backgroundSize = `${g}px ${g}px`;
      canvas.style.backgroundPosition = `${view.x}px ${view.y}px`;
      zoomLabel.textContent = `${Math.round(view.z * 100)}%`;
      ui.views.set(rm.id, view);
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        rm.view = { ...view };
        persist();
      }, 400);
    }
    function fit() {
      const r = canvas.getBoundingClientRect();
      if (!pos.size) {
        view = { x: r.width / 2, y: r.height / 3, z: 1 };
        return apply();
      }
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [x, y] of pos.values()) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
      const z = RM.clamp(Math.min(r.width / (x1 - x0 + W + 100), (r.height - 40) / (y1 - y0 + H + 100)), 0.2, 1.2);
      view = { x: r.width / 2 - ((x0 + x1) / 2) * z, y: (r.height - 30) / 2 - ((y0 + y1) / 2) * z, z };
      apply();
    }
    function zoomAt(px, py, factor) {
      const z = RM.clamp(view.z * factor, 0.2, 2.5);
      const wx = (px - view.x) / view.z;
      const wy = (py - view.y) / view.z;
      view = { x: px - wx * z, y: py - wy * z, z };
      apply();
    }
    function zoomBy(f) {
      const r = canvas.getBoundingClientRect();
      zoomAt(r.width / 2, r.height / 2, f);
    }
    const toWorld = (cx, cy) => {
      const r = canvas.getBoundingClientRect();
      return [(cx - r.left - view.x) / view.z, (cy - r.top - view.y) / view.z];
    };
    function addNodeAtCentre() {
      const r = canvas.getBoundingClientRect();
      const manual = rm.nodes.some((n) => n.pos);
      nodeDialog(rm, null, { pos: manual ? toWorld(r.left + r.width / 2, r.top + r.height / 2) : null });
    }
    function autoLayout() {
      if (!rm.nodes.some((n) => n.pos)) return toast('Already using the automatic layout');
      ui.views.delete(rm.id);
      change(
        () => {
          rm.nodes.forEach((n) => (n.pos = null));
          rm.view = null;
        },
        { rm, undo: 'Layout reset' }
      );
    }
    if (view) apply();
    else fit();

    // Pointer gestures: pan, drag nodes, link nodes, pinch zoom.
    const pointers = new Map();
    let gesture = null;
    const nodeAt = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const n = el && el.closest('.node');
      return n && world.contains(n) ? +n.dataset.id : null;
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('.canvas-foot button, .canvas-empty button, .nx, .peek')) return;
      hideTip();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        if (gesture && gesture.type === 'link') gesture.temp.remove();
        const [a, b] = [...pointers.values()];
        gesture = { type: 'pinch', dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, view: { ...view }, mid: [(a.x + b.x) / 2, (a.y + b.y) / 2] };
        return;
      }
      if (pointers.size > 2) return;
      canvas.setPointerCapture(e.pointerId);
      const base = { sx: e.clientX, sy: e.clientY, moved: false };
      const handle = e.target.closest('.handle');
      const nodeEl = e.target.closest('.node');
      const edge = e.target.closest('.edge-hit');
      if (handle && nodeEl) {
        const temp = svgEl('path', { class: 'edge temp' });
        svg.append(temp);
        canvas.classList.add('linking');
        gesture = { ...base, type: 'link', from: +nodeEl.dataset.id, temp };
      } else if (nodeEl) {
        const id = +nodeEl.dataset.id;
        gesture = { ...base, type: 'node', id, el: nodeEl, start: pos.get(id).slice() };
      } else if (edge) {
        gesture = { ...base, type: 'edge', edge: edge.dataset.edge };
      } else {
        canvas.classList.add('panning');
        gesture = { ...base, type: 'pan', vx: view.x, vy: view.y };
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId) || !gesture) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gesture;
      if (g.type === 'pinch') {
        if (pointers.size < 2) return;
        const [a, b] = [...pointers.values()];
        const r = canvas.getBoundingClientRect();
        const z = RM.clamp((g.view.z * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, 0.2, 2.5);
        const mx = g.mid[0] - r.left;
        const my = g.mid[1] - r.top;
        const wx = (mx - g.view.x) / g.view.z;
        const wy = (my - g.view.y) / g.view.z;
        const nmx = (a.x + b.x) / 2 - r.left;
        const nmy = (a.y + b.y) / 2 - r.top;
        view = { x: nmx - wx * z, y: nmy - wy * z, z };
        return apply();
      }
      const dx = e.clientX - g.sx;
      const dy = e.clientY - g.sy;
      if (!g.moved && Math.hypot(dx, dy) < 5) return;
      g.moved = true;
      if (g.type === 'pan') {
        view.x = g.vx + dx;
        view.y = g.vy + dy;
        apply();
      } else if (g.type === 'node') {
        g.el.classList.add('dragging');
        const p2 = [g.start[0] + dx / view.z, g.start[1] + dy / view.z];
        pos.set(g.id, p2);
        place(g.el, p2);
        drawEdges();
      } else if (g.type === 'link') {
        const from = pos.get(g.from);
        const [wx, wy] = toWorld(e.clientX, e.clientY);
        g.temp.setAttribute('d', `M${from[0]},${from[1] + H / 2} L${wx},${wy}`);
        const target = nodeAt(e.clientX, e.clientY);
        for (const [id, el] of nodeEls) el.classList.toggle('target', id === target && id !== g.from);
      }
    });
    const end = (e) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      const g = gesture;
      if (!g) return;
      if (g.type === 'pinch') {
        if (!pointers.size) gesture = null;
        return;
      }
      gesture = null;
      canvas.classList.remove('panning', 'linking');
      for (const el of nodeEls.values()) el.classList.remove('target');
      if (e.type === 'pointercancel') {
        if (g.type === 'link') g.temp.remove();
        if (g.type === 'node' && g.moved) render();
        return;
      }
      if (g.type === 'node') {
        if (g.moved) {
          const p2 = pos.get(g.id).map(Math.round);
          change(() => (nodeById(rm, g.id).pos = p2), { rm });
        } else go(`#/r/${rm.id}/n/${g.id}`);
      } else if (g.type === 'edge' && !g.moved) {
        const [a, b] = g.edge.split(',').map(Number);
        showMenu(e.clientX, e.clientY, [
          { header: true, label: `${nodeById(rm, a).title} → ${nodeById(rm, b).title}` },
          { label: 'Remove link', icon: 'unlink', danger: true, fn: () => removeEdge(rm, a, b) },
        ]);
      } else if (g.type === 'link') {
        g.temp.remove();
        const target = nodeAt(e.clientX, e.clientY);
        if (target != null && target !== g.from) addEdge(rm, g.from, target);
        else if (target == null && g.moved) {
          const [wx, wy] = toWorld(e.clientX, e.clientY);
          const manual = rm.nodes.some((n) => n.pos);
          nodeDialog(rm, null, { parent: g.from, pos: manual ? [wx, wy + H / 2] : null });
        }
      }
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        hideTip();
        const r = canvas.getBoundingClientRect();
        const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
        zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)));
      },
      { passive: false }
    );
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const nodeEl = e.target.closest('.node');
      if (nodeEl) return showMenu(e.clientX, e.clientY, nodeMenu(rm, nodeById(rm, +nodeEl.dataset.id)));
      const [wx, wy] = toWorld(e.clientX, e.clientY);
      showMenu(e.clientX, e.clientY, [
        { label: 'Add node here', icon: 'plus', fn: () => nodeDialog(rm, null, { pos: [wx, wy] }) },
        { label: 'Fit to screen', icon: 'fit', fn: fit },
        { label: 'Auto layout', icon: 'layout', fn: autoLayout },
      ]);
    });
    world.addEventListener('keydown', (e) => {
      const nodeEl = e.target.closest('.node');
      if (!nodeEl || e.target.closest('button')) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go(`#/r/${rm.id}/n/${nodeEl.dataset.id}`);
      } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
        e.preventDefault();
        const r = nodeEl.getBoundingClientRect();
        showMenu(r.left + 20, r.bottom, nodeMenu(rm, nodeById(rm, +nodeEl.dataset.id)));
      }
    });

    pageKeys = (e, typing) => {
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === 'Escape') return (go('#/'), true);
      if (e.key === 'f' || e.key === 'F') return (fit(), true);
      if (e.key === 'n' || e.key === 'N') return (addNodeAtCentre(), true);
      if (e.key === '+' || e.key === '=') return (zoomBy(1.2), true);
      if (e.key === '-') return (zoomBy(1 / 1.2), true);
      if (e.key === '0') return (zoomBy(1 / view.z), true);
      return false;
    };
  }

  /** Open or close a map node. The map is redrawn, so focus goes back to the arrow the person used. */
  function toggleExpand(rm, n) {
    const k = `${rm.id}:${n.id}`;
    if (ui.expanded.has(k)) ui.expanded.delete(k);
    else ui.expanded.add(k);
    render();
    const btn = document.querySelector(`.node[data-id="${n.id}"] .nx`);
    if (btn) btn.focus();
  }

  /** The task list inside an expanded node: tick Checks, mark today for Pulses, without leaving the map. */
  function peekList(rm, n) {
    const { shown, more } = RM.peek(n, today);
    return h(
      'div',
      { class: 'peek' },
      shown.length
        ? shown.map((t) => {
            const on = RM.settled(t, today);
            const pulse = t.kind === 'pulse';
            const label = pulse ? (on ? 'Clear today' : 'Mark today as done') : on ? 'Mark as not done' : 'Mark as done';
            return h(
              'div',
              { class: `peek-row${on ? ' done' : ''}` },
              checkBtn(on, label, () => (pulse ? setDay(rm, t, today, !on) : toggleCheck(rm, n, t))),
              h('span', { class: 'peek-t', title: t.title }, t.title),
              pulse ? h('span', { class: 'peek-k' }, 'daily') : null
            );
          })
        : h('div', { class: 'peek-empty' }, 'No tasks yet. Open the node to add some.'),
      more ? h('div', { class: 'peek-more' }, `+ ${plural(more, 'more task')}. Open the node to see all`) : null
    );
  }

  function nodeTip(n, np) {
    const today_ = today;
    const next = n.tasks.filter((t) => !RM.settled(t, today_)).slice(0, 4);
    const out = [h('b', null, n.title), h('div', { class: 'dim' }, progressText(np))];
    if (n.labels.length) out.push(h('div', { style: { 'margin-top': '5px' } }, labelChips(n.labels)));
    if (!np.total) out.push(h('div', { class: 'dim' }, 'Click to add tasks'));
    else if (!next.length) out.push(h('div', { style: { color: 'var(--green)' } }, np.pulses ? 'All caught up for today' : 'All done! 🎉'));
    else out.push(h('div', { class: 'dim small', style: { 'margin-top': '6px' } }, 'Up next'), h('ul', null, next.map((t) => h('li', null, t.title))));
    return out;
  }

  function nodeMenu(rm, node) {
    const parents = rm.edges.filter(([, c]) => c === node.id).map(([p]) => nodeById(rm, p));
    const children = rm.edges.filter(([p]) => p === node.id).map(([, c]) => nodeById(rm, c));
    const childPos = node.pos ? [node.pos[0], node.pos[1] + H + 90] : null;
    return [
      { header: true, label: node.title },
      { label: 'Open', icon: 'open', fn: () => go(`#/r/${rm.id}/n/${node.id}`) },
      { label: 'Add next step…', icon: 'plus', fn: () => nodeDialog(rm, null, { parent: node.id, pos: childPos }) },
      { label: 'Edit…', icon: 'edit', fn: () => nodeDialog(rm, node) },
      node.pos ? { label: 'Back to automatic position', icon: 'pin', fn: () => change(() => (node.pos = null), { rm }) } : null,
      parents.length || children.length ? '-' : null,
      ...parents.map((p) => ({ label: `Unlink from "${p.title}"`, icon: 'unlink', fn: () => removeEdge(rm, p.id, node.id) })),
      ...children.map((c) => ({ label: `Unlink "${c.title}"`, icon: 'unlink', fn: () => removeEdge(rm, node.id, c.id) })),
      '-',
      { label: 'Delete node', icon: 'trash', danger: true, fn: () => deleteNode(rm, node) },
    ];
  }

  // ------------------------------------------------------------ node page

  function pulseSettings(win, target, onChange) {
    const num = h('input', { class: 'num', type: 'number', min: 1, max: RM.MAX_WINDOW, value: String(win), 'aria-label': 'Number of days to score' });
    const tgt = h('input', { class: 'num', type: 'number', min: 1, max: 100, value: String(target), 'aria-label': 'On-track target in percent' });
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Window presets' });
    const emit = () =>
      onChange(
        RM.clamp(Math.round(+num.value) || RM.DEFAULT_WINDOW, 1, RM.MAX_WINDOW),
        RM.clamp(Math.round(+tgt.value) || RM.DEFAULT_TARGET, 1, 100)
      );
    const mark = () => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', +b.dataset.v === +num.value));
    for (const v of [7, 14, 30, 90])
      seg.append(
        h(
          'button',
          {
            type: 'button',
            'data-v': v,
            onclick: () => {
              num.value = v;
              mark();
              emit();
            },
          },
          String(v)
        )
      );
    num.addEventListener('input', () => {
      mark();
      emit();
    });
    tgt.addEventListener('input', emit);
    for (const [el, lo, hi, def] of [
      [num, 1, RM.MAX_WINDOW, RM.DEFAULT_WINDOW],
      [tgt, 1, 100, RM.DEFAULT_TARGET],
    ])
      el.addEventListener('change', () => {
        el.value = RM.clamp(Math.round(+el.value) || def, lo, hi);
        mark();
        emit();
      });
    mark();
    return h('div', { class: 'pulse-settings' }, 'Score the last', seg, num, 'days', h('span', { style: { width: '8px' } }), 'On track at', tgt, '%');
  }

  // The history grid and the moving average under it cover the same weeks and line up.
  const WEEKS = 53;
  const CELL = 11;
  const STEP = 14;
  const LEFT = 30;
  const firstMonday = () => RM.addDays(today, -((RM.parseDate(today).getDay() + 6) % 7) - 7 * (WEEKS - 1));
  const fullDate = (d) => RM.parseDate(d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  function monthNames(svg, first, y) {
    for (let w = 0; w + 2 < WEEKS; w++) {
      const sunday = RM.parseDate(RM.addDays(first, w * 7 + 6));
      if (sunday.getDate() > 7) continue;
      const txt = svgEl('text', { x: LEFT + w * STEP, y });
      txt.textContent = sunday.toLocaleDateString(undefined, { month: 'short' });
      svg.append(txt);
    }
  }

  function garden(t, onToggle) {
    const TOP = 16;
    const width = LEFT + WEEKS * STEP;
    const height = TOP + 7 * STEP;
    const svg = svgEl('svg', { class: 'garden', viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', 'aria-label': `Day history for ${t.title}` });
    const first = firstMonday();
    const [ws, we] = RM.pulseRange(t, today);
    const on = new Set(t.days);
    for (const [row, name] of [
      [0, 'Mon'],
      [2, 'Wed'],
      [4, 'Fri'],
    ]) {
      const txt = svgEl('text', { x: 0, y: TOP + row * STEP + CELL - 2 });
      txt.textContent = name;
      svg.append(txt);
    }
    monthNames(svg, first, 10);
    for (let w = 0; w < WEEKS; w++) {
      for (let r = 0; r < 7; r++) {
        const d = RM.addDays(first, w * 7 + r);
        const cls = [d > today ? 'future' : '', on.has(d) ? 'on' : '', d >= ws && d <= we ? 'win' : '', d === today ? 'today' : '']
          .filter(Boolean)
          .join(' ');
        const rect = svgEl('rect', { x: LEFT + w * STEP, y: TOP + r * STEP, width: CELL, height: CELL, class: cls || null, 'data-day': d });
        const title = svgEl('title');
        const stateText = d > today ? 'in the future' : on.has(d) ? 'done' : d === today ? 'not marked yet' : 'not done';
        title.textContent = `${fullDate(d)}: ${stateText}`;
        rect.append(title);
        svg.append(rect);
      }
    }
    svg.addEventListener('click', (e) => {
      const d = e.target.getAttribute && e.target.getAttribute('data-day');
      if (d && d <= today) onToggle(d, !on.has(d));
    });
    const wrap = h('div', { class: 'garden-wrap' }, svg);
    requestAnimationFrame(() => (wrap.scrollLeft = wrap.scrollWidth));
    return wrap;
  }

  /** Line chart of the moving average over the grid's weeks, with buttons to choose 7, 30 or 90 days. Point at a day
      (or use the arrow keys) to read its value above the chart. */
  function averageChart(t) {
    const TOP = 8;
    const PLOT = 100;
    const width = LEFT + WEEKS * STEP;
    const height = TOP + PLOT + 18;
    const first = firstMonday();
    const index = new Map(Array.from({ length: WEEKS * 7 }, (_, i) => [RM.addDays(first, i), i]));
    const xOf = (day) => {
      const i = index.get(day);
      return LEFT + Math.floor(i / 7) * STEP + 1 + ((i % 7) / 6) * (CELL - 2);
    };
    const yOf = (pct) => TOP + PLOT - pct;
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Days in the moving average' });
    const read = h('span', { class: 'avg-read', 'aria-live': 'polite' });
    const wrap = h('div', { class: 'garden-wrap' });

    const draw = () => {
      const n = ui.average;
      seg.querySelectorAll('button').forEach((b) => {
        b.classList.toggle('on', +b.dataset.v === n);
        b.setAttribute('aria-pressed', String(+b.dataset.v === n));
      });
      const pts = RM.movingAverage(t, today, n, first);
      const svg = svgEl('svg', { class: 'garden average', viewBox: `0 0 ${width} ${height}`, width, height, role: 'img', tabindex: 0, 'aria-label': `${n}-day moving average for ${t.title}` });
      for (const pct of [0, 50, 100]) {
        svg.append(svgEl('line', { x1: LEFT, x2: width, y1: yOf(pct), y2: yOf(pct), class: 'grid' }));
        const txt = svgEl('text', { x: 0, y: yOf(pct) + 3.5 });
        txt.textContent = `${pct}%`;
        svg.append(txt);
      }
      svg.append(svgEl('line', { x1: LEFT, x2: width, y1: yOf(t.target), y2: yOf(t.target), class: 'target' }));
      monthNames(svg, first, height - 3);
      wrap.replaceChildren(svg);
      if (!pts.length) {
        read.textContent = 'Mark a day to start the line';
        return;
      }
      svg.append(svgEl('path', { class: 'line', d: 'M' + pts.map((p) => `${xOf(p.day).toFixed(1)} ${yOf(p.pct).toFixed(1)}`).join('L') }));
      const cross = svgEl('line', { y1: TOP, y2: TOP + PLOT, class: 'cross' });
      const dot = svgEl('circle', { r: 4, class: 'dot' });
      svg.append(cross, dot);
      let at = pts.length - 1;
      const show = (i, pointing) => {
        at = RM.clamp(i, 0, pts.length - 1);
        const p = pts[at];
        const x = xOf(p.day);
        cross.setAttribute('x1', x);
        cross.setAttribute('x2', x);
        cross.style.display = pointing ? '' : 'none';
        dot.setAttribute('cx', x);
        dot.setAttribute('cy', yOf(p.pct));
        read.replaceChildren(h('b', null, `${Math.round(p.pct)}%`), ` · ${p.done} of ${n} days · ${fullDate(p.day)}`);
      };
      const point = (e) => {
        const box = svg.getBoundingClientRect();
        const x = ((e.clientX - box.left) / box.width) * width;
        let best = 0;
        pts.forEach((p, i) => {
          if (Math.abs(xOf(p.day) - x) < Math.abs(xOf(pts[best].day) - x)) best = i;
        });
        show(best, true);
      };
      const rest = () => show(pts.length - 1, false);
      svg.addEventListener('pointermove', point);
      svg.addEventListener('pointerdown', point);
      svg.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && rest()); // a tapped day stays
      svg.addEventListener('blur', rest);
      svg.addEventListener('keydown', (e) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        e.stopPropagation();
        show(at + by, true);
      });
      rest();
    };

    for (const v of RM.AVERAGES)
      seg.append(
        h(
          'button',
          {
            type: 'button',
            'data-v': v,
            onclick: () => {
              const left = wrap.scrollLeft;
              ui.average = v;
              draw();
              wrap.scrollLeft = left;
            },
          },
          `${v}d`
        )
      );
    draw();
    requestAnimationFrame(() => (wrap.scrollLeft = wrap.scrollWidth));
    return h(
      'div',
      { class: 'avg' },
      h('div', { class: 'avg-head' }, h('span', { class: 'dim small' }, 'Moving average'), seg, read),
      wrap,
      h('div', { class: 'dim small' }, `Share of days done. The dashed line is your ${t.target}% target.`)
    );
  }

  function renderNode(app, rm, node) {
    const np = RM.nodeProgress(node, today);
    const parents = rm.edges.filter(([, c]) => c === node.id).map(([p]) => nodeById(rm, p)).filter(Boolean);
    const children = rm.edges.filter(([p]) => p === node.id).map(([, c]) => nodeById(rm, c)).filter(Boolean);
    const graph = `#/r/${rm.id}`;
    const nodeLink = (n) => h('button', { class: 'chip', onclick: () => go(`#/r/${rm.id}/n/${n.id}`) }, n.title);

    const bar = h(
      'header',
      { class: 'bar' },
      h('button', { class: 'btn ghost', title: 'Back to the graph (Esc)', onclick: () => go(graph) }, icon('back'), h('span', { class: 'hide-sm' }, 'Graph')),
      h(
        'nav',
        { class: 'crumbs', 'aria-label': 'Breadcrumb' },
        h('a', { href: '#/', class: 'hide-sm' }, 'Roadmaps'),
        h('span', { class: 'hide-sm' }, '›'),
        h('a', { href: graph }, h('i', { class: 'dot', style: { display: 'inline-block', 'margin-right': '6px' } }), rm.title),
        h('span', null, '›'),
        h('span', { class: 'here' }, node.title)
      ),
      h('span', { class: 'grow' }),
      soundBtn(),
      h('button', { class: 'btn', onclick: () => nodeDialog(rm, node) }, icon('edit'), h('span', { class: 'hide-sm' }, 'Edit node')),
      h(
        'button',
        { class: 'btn icon danger', title: 'Delete node', 'aria-label': 'Delete node', onclick: () => deleteNode(rm, node, () => go(graph)) },
        icon('trash')
      )
    );

    const wrap = h('div', { class: 'wrap' });
    const main = h('main', { class: 'page' }, wrap);

    wrap.append(
      ...(node.image ? [pic(node.image, 'hero')] : []),
      h('h1', null, node.title),
      h('div', { class: 'prog-row' }, progBar(np), h('span', { class: `stext s-${RM.status(np)}` }, progressText(np))),
      ...(node.labels.length ? [h('div', { class: 'node-labels' }, labelChips(node.labels))] : []),
      h(
        'div',
        { class: 'chips' },
        parents.length ? [h('span', { class: 'dim small' }, 'Builds on'), parents.map(nodeLink)] : null,
        children.length ? [h('span', { class: 'dim small', style: { 'margin-left': parents.length ? '8px' : null } }, 'Leads to'), children.map(nodeLink)] : null,
        h('button', { class: 'chip dim', title: 'Add a node that follows this one', onclick: () => nodeDialog(rm, null, { parent: node.id, pos: node.pos ? [node.pos[0], node.pos[1] + H + 90] : null, open: true }) }, '+ Next step')
      )
    );
    if (node.description.trim())
      wrap.append(h('div', { class: 'panel md', html: RM.markdown(node.description), ondblclick: () => nodeDialog(rm, node) }));
    else wrap.append(h('div', { style: { 'margin-top': '10px' } }, h('button', { class: 'btn ghost small dim', onclick: () => nodeDialog(rm, node) }, icon('edit'), 'Add a description or links')));

    // Checklist header and filter.
    const settledCount = node.tasks.filter((t) => RM.settled(t, today)).length;
    const filterSeg = h(
      'div',
      { class: 'seg', role: 'tablist', 'aria-label': 'Filter tasks' },
      [
        ['all', `All ${node.tasks.length}`],
        ['todo', `To do ${node.tasks.length - settledCount}`],
        ['done', `Done ${settledCount}`],
      ].map(([f, label]) =>
        h(
          'button',
          {
            class: ui.filter === f ? 'on' : null,
            role: 'tab',
            'aria-selected': String(ui.filter === f),
            title: f === 'all' ? null : 'For a Pulse, this means today',
            onclick: () => {
              ui.filter = f;
              render();
            },
          },
          label
        )
      )
    );
    wrap.append(h('div', { class: 'list-head' }, h('h2', null, 'Checklist'), h('span', { class: 'grow' }), filterSeg));
    const taskLabels = (() => {
      const m = new Map();
      for (const t of node.tasks) for (const l of t.labels) m.set(l.toLowerCase(), m.get(l.toLowerCase()) || l);
      const out = [...m.values()].sort((a, b) => a.localeCompare(b));
      if (ui.labelFilter && !out.some((l) => l.toLowerCase() === ui.labelFilter.toLowerCase())) ui.labelFilter = null;
      return out;
    })();
    if (taskLabels.length)
      wrap.append(
        h(
          'div',
          { class: 'chips label-filter' },
          h('span', { class: 'dim small' }, 'Labels'),
          labelChips(taskLabels, {
            active: ui.labelFilter,
            onPick: (l) => {
              ui.labelFilter = ui.labelFilter && ui.labelFilter.toLowerCase() === l.toLowerCase() ? null : l;
              render();
            },
          })
        )
      );

    // Add row.
    const input = h('input', {
      class: 'input',
      value: ui.newText,
      'aria-label': 'New task',
      placeholder: ui.newKind === 'pulse' ? 'Add a daily habit, e.g. "No comfort foods"…' : 'Add a task, e.g. "Read chapter 3"…',
      oninput: () => (ui.newText = input.value),
      onkeydown: (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          addTask();
        } else if (e.key === 'Escape') input.blur();
      },
    });
    function addTask() {
      const title = input.value.trim();
      if (!title) return input.focus();
      const task = RM.newTask(state, title, ui.newKind, ui.newWindow, ui.newTarget);
      Sound.play('add');
      if (task.kind === 'pulse') ui.open.add(task.id); // open it, so past days can be filled in
      if (ui.filter === 'done') ui.filter = 'all';
      ui.newText = '';
      ui.focusAdd = true;
      change(() => node.tasks.push(task), { rm });
    }
    const kindSeg = h(
      'div',
      { class: 'seg', role: 'radiogroup', 'aria-label': 'Task type' },
      [
        ['check', 'Check', 'Something you do once'],
        ['pulse', 'Pulse', 'A daily habit, scored over the last days'],
      ].map(([k, label, hint]) =>
        h(
          'button',
          {
            class: ui.newKind === k ? 'on' : null,
            role: 'radio',
            'aria-checked': String(ui.newKind === k),
            title: hint,
            onclick: () => {
              ui.newKind = k;
              ui.focusAdd = true;
              render();
            },
          },
          label
        )
      )
    );
    wrap.append(h('div', { class: 'add-row' }, kindSeg, input, h('button', { class: 'btn primary', onclick: addTask }, icon('plus'), 'Add')));
    if (ui.newKind === 'pulse')
      wrap.append(
        pulseSettings(ui.newWindow, ui.newTarget, (w, g) => {
          ui.newWindow = w;
          ui.newTarget = g;
        })
      );

    // Tasks.
    const lf = ui.labelFilter ? ui.labelFilter.toLowerCase() : null;
    const visible = node.tasks.filter(
      (t) => (ui.filter === 'all' || (ui.filter === 'done') === RM.settled(t, today)) && (!lf || t.labels.some((l) => l.toLowerCase() === lf))
    );
    const list = h('div', { class: 'tasks' });
    if (!node.tasks.length)
      list.append(
        h(
          'div',
          { class: 'empty', style: { padding: '34px 10px' } },
          h('h2', { style: { 'font-size': '18px' } }, 'No tasks yet'),
          h('div', null, 'Break this topic into things to read, watch or practise, or add a daily habit as a Pulse.')
        )
      );
    else if (!visible.length) list.append(h('div', { class: 'dim', style: { padding: '10px 4px' } }, ui.filter === 'done' ? 'Nothing done yet.' : 'Nothing left to do here. 🎉'));
    for (const t of visible) list.append(taskEl(rm, node, t));
    wrap.append(list);
    reorderable(list, rm, node);

    app.replaceChildren(bar, main);
    if (ui.focusAdd) {
      ui.focusAdd = false;
      input.focus();
    }
    if (ui.focusEdit) {
      ui.focusEdit = false;
      const el = main.querySelector('.task-edit input');
      if (el) {
        el.focus();
        el.select();
      }
    }

    pageKeys = (e, typing) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (e.key === 'Escape' && !typing) return (go(graph), true);
      if (!typing && (e.key === 'n' || e.key === 'N')) return (input.focus(), true);
      return false;
    };
  }

  function taskEl(rm, node, t) {
    const isPulse = t.kind === 'pulse';
    const settled = RM.settled(t, today);
    const open = ui.open.has(t.id);
    const editing = ui.editing && ui.editing.id === t.id;
    const idx = node.tasks.indexOf(t);
    const toggleOpen = () => {
      if (open) ui.open.delete(t.id);
      else ui.open.add(t.id);
      render();
    };
    const startEdit = () => {
      ui.editing = { id: t.id, title: t.title, description: t.description, window: t.window, target: t.target, image: t.image, labels: t.labels.slice() };
      ui.focusEdit = true;
      render();
    };
    const move = (d) =>
      change(
        () => {
          const [x] = node.tasks.splice(idx, 1);
          node.tasks.splice(idx + d, 0, x);
        },
        { rm }
      );
    const del = () => {
      ui.open.delete(t.id);
      if (editing) ui.editing = null;
      change(() => node.tasks.splice(node.tasks.indexOf(t), 1), { rm, undo: `Deleted "${t.title}"` });
    };
    const tp = RM.taskProgress(t, today);
    const label = isPulse ? (settled ? 'Clear today' : 'Mark today as done') : t.done ? 'Mark as not done' : 'Mark as done';
    const toolBtn = (name, title, fn, cls = '') =>
      h('button', { class: `btn ghost icon small ${cls}`, title, 'aria-label': title, onclick: (e) => (e.stopPropagation(), fn()) }, icon(name));

    const el = h('div', { class: `task${!isPulse && t.done ? ' done' : ''}${open || editing ? ' open' : ''}`, 'data-id': t.id });
    el.append(
      h(
        'div',
        { class: 'task-row' },
        h('span', { class: 'grip', title: 'Drag to reorder' }, icon('grip')),
        checkBtn(settled, label, () => (isPulse ? setDay(rm, t, today, !settled) : toggleCheck(rm, node, t))),
        isPulse ? h('span', { class: 'today-label' }, 'Today') : null,
        h(
          'span',
          {
            class: 'task-title',
            title: open ? 'Collapse' : 'Show details',
            tabindex: 0,
            role: 'button',
            'aria-expanded': String(open),
            onclick: toggleOpen,
            onkeydown: (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggleOpen();
              }
            },
          },
          t.title
        ),
        t.image ? pic(t.image, 'task-thumb') : null,
        open ? null : h('span', { class: 'hide-sm' }, labelChips(t.labels, { max: 2 })),
        isPulse ? h('span', { class: 'kind-tag hide-sm', title: 'A daily habit' }, 'Pulse') : null,
        !open && t.description.trim() ? h('span', { class: 'dim', title: 'Has notes', style: { display: 'flex' } }, icon('note')) : null,
        isPulse
          ? h(
              'span',
              { class: `badge stext s-${RM.status(tp)}`, title: `On track at ${t.target}%` },
              `${RM.daysDone(t, today)} / ${t.window} days · ${RM.percent(tp)}%`
            )
          : null,
        h(
          'div',
          { class: 'tools' },
          idx > 0 ? toolBtn('up', 'Move up', () => move(-1)) : null,
          idx < node.tasks.length - 1 ? toolBtn('down', 'Move down', () => move(1)) : null,
          toolBtn('edit', 'Edit', startEdit),
          toolBtn('trash', 'Delete', del, 'danger')
        )
      )
    );

    if (editing) {
      const e = ui.editing;
      const title = h('input', { class: 'input', value: e.title, 'aria-label': 'Title', oninput: () => (e.title = title.value) });
      const desc = h('textarea', {
        class: 'input',
        rows: 5,
        'aria-label': 'Notes',
        placeholder: 'Notes, resources and links. Markdown works: **bold**, - lists, [title](https://…)',
        oninput: () => (e.description = desc.value),
      });
      desc.value = e.description;
      const img = imageField(e.image, (v) => (e.image = v));
      const labs = labelsField(e.labels, RM.allLabels(rm), (l) => (e.labels = l));
      const save = () => {
        const tt = e.title.trim();
        if (!tt) return toast('A task needs a title', { error: true });
        if (img.invalid()) return toast('Fix the image link or clear it', { error: true });
        e.labels = labs.get();
        ui.editing = null;
        change(
          () => {
            t.title = tt;
            t.description = e.description.trimEnd();
            t.image = RM.cleanImage(e.image);
            t.labels = RM.cleanLabels(e.labels);
            if (isPulse) {
              t.window = e.window;
              t.target = e.target;
            }
          },
          { rm }
        );
      };
      const cancel = () => {
        ui.editing = null;
        render();
      };
      const form = h(
        'div',
        {
          class: 'task-edit',
          onkeydown: (ev) => {
            if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
              ev.preventDefault();
              save();
            } else if (ev.key === 'Escape') {
              ev.stopPropagation();
              cancel();
            } else if (ev.key === 'Enter' && ev.target === title) {
              ev.preventDefault();
              save();
            }
          },
        },
        title,
        desc,
        ...img.rows('Image link (optional)'),
        ...labs.rows(),
        isPulse
          ? pulseSettings(e.window, e.target, (w, g) => {
              e.window = w;
              e.target = g;
            })
          : null,
        h(
          'div',
          { class: 'row' },
          h('button', { class: 'btn primary', onclick: save }, 'Save'),
          h('button', { class: 'btn', onclick: cancel }, 'Cancel'),
          h('span', { class: 'dim small' }, 'Ctrl+Enter to save · Esc to cancel'),
          isPulse ? h('span', { class: 'dim small' }, ' · changing the window keeps the history') : null
        )
      );
      el.append(form);
    } else if (open) {
      const body = h('div', { class: 'task-body' });
      if (isPulse) {
        body.append(
          garden(t, (day, on) => setDay(rm, t, day, on)),
          h('dl', { class: 'day-counts', 'aria-label': 'Days done' }, RM.dayCounts(t, today).map(([label, n]) => h('div', null, h('dt', null, label), h('dd', null, plural(n, 'day'))))),
          h('div', { class: 'dim small', style: { 'margin-bottom': '10px' } }, `Click a day to mark or clear it. Outlined days are the last ${t.window} that count; on track at ${t.target}%.`),
          averageChart(t)
        );
      }
      if (t.image) body.append(pic(t.image, 'task-img'));
      if (t.labels.length) body.append(h('div', { class: 'node-labels' }, labelChips(t.labels)));
      body.append(
        t.description.trim()
          ? h('div', { class: 'md', html: RM.markdown(t.description) })
          : h('button', { class: 'btn ghost small dim', onclick: startEdit }, icon('edit'), 'Add notes or links')
      );
      if (!isPulse && t.done && t.doneAt) body.append(h('div', { class: 'meta' }, `✔ Completed ${RM.relativeTime(t.doneAt)}`));
      el.append(body);
    }
    return el;
  }

  /** Drag tasks by their grip to reorder them. */
  function reorderable(list, rm, node) {
    let dragId = null;
    list.addEventListener('pointerdown', (e) => {
      const grip = e.target.closest('.grip');
      const task = e.target.closest('.task');
      if (grip && task) task.draggable = true;
    });
    list.addEventListener('dragstart', (e) => {
      const task = e.target.closest('.task');
      if (!task) return;
      dragId = +task.dataset.id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/x-roadmap-task', String(dragId));
    });
    const clear = () => list.querySelectorAll('.drop-before,.drop-after').forEach((el) => el.classList.remove('drop-before', 'drop-after'));
    const spot = (e) => {
      const task = e.target.closest('.task');
      if (!task || +task.dataset.id === dragId) return null;
      const r = task.getBoundingClientRect();
      return { task, after: e.clientY > r.top + r.height / 2 };
    };
    list.addEventListener('dragover', (e) => {
      if (dragId == null) return;
      e.preventDefault();
      clear();
      const s = spot(e);
      if (s) s.task.classList.add(s.after ? 'drop-after' : 'drop-before');
    });
    list.addEventListener('drop', (e) => {
      if (dragId == null) return;
      e.preventDefault();
      const s = spot(e);
      clear();
      const id = dragId;
      dragId = null;
      if (!s) return;
      const targetId = +s.task.dataset.id;
      change(
        () => {
          const from = node.tasks.findIndex((t) => t.id === id);
          const [x] = node.tasks.splice(from, 1);
          let to = node.tasks.findIndex((t) => t.id === targetId);
          if (s.after) to++;
          node.tasks.splice(to, 0, x);
        },
        { rm }
      );
    });
    list.addEventListener('dragend', (e) => {
      clear();
      dragId = null;
      const task = e.target.closest && e.target.closest('.task');
      if (task) task.draggable = false;
    });
  }

  // ------------------------------------------------------------- router

  let currentKey = null;
  let pageColor = null;
  function route() {
    const m = location.hash.match(/^#\/r\/(\d+)(?:\/n\/(\d+))?/);
    return m ? { rm: +m[1], node: m[2] != null ? +m[2] : null } : { rm: null, node: null };
  }
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function render() {
    closeMenu();
    hideTip();
    const r = route();
    let rm = r.rm != null ? getRm(r.rm) : null;
    let node = rm && r.node != null ? nodeById(rm, r.node) : null;
    if (r.rm != null && !rm) history.replaceState(null, '', '#/');
    else if (r.node != null && !node) history.replaceState(null, '', `#/r/${rm.id}`);

    const key = node ? `n${node.id}` : rm ? `r${rm.id}` : 'home';
    const same = key === currentKey;
    const scroller = document.querySelector('.page, .home');
    const scroll = same && scroller ? scroller.scrollTop : 0;
    if (!same) {
      ui.editing = null;
      ui.filter = 'all';
      ui.labelFilter = null;
      currentKey = key;
    }

    document.title = node ? `${node.title} · ${rm.title}` : rm ? `${rm.title} · Roadmaps` : 'Roadmaps';
    // inside a roadmap everything takes its colour; the home page uses the site colour
    pageColor = rm ? rm.color : null;
    window.Accent.apply(pageColor);
    const app = document.getElementById('app');
    if (node) renderNode(app, rm, node);
    else if (rm) renderCanvas(app, rm);
    else renderHome(app);
    const next = document.querySelector('.page, .home');
    if (next) next.scrollTop = scroll;
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuEl) {
      closeMenu();
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    const typing = !!(e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'));
    if (pageKeys && pageKeys(e, typing)) e.preventDefault();
  });

  addEventListener('hashchange', render);

  // Another tab changed the data.
  addEventListener('storage', (e) => {
    if (e.key !== RM.STORE_KEY || !e.newValue) return;
    try {
      const s = JSON.parse(e.newValue);
      if (s && s.format && Array.isArray(s.roadmaps)) {
        state = RM.normalize(s);
        if (!ui.editing) render();
      }
    } catch (err) {
      /* ignore */
    }
  });

  // The shared sound switch was flipped in Habits: refresh the speaker button (only when it actually changed).
  let lastSound = Sound.enabled();
  addEventListener('storage', (e) => {
    if (e.key !== Sound.KEY || Sound.enabled() === lastSound) return;
    lastSound = Sound.enabled();
    const typing = document.activeElement && document.activeElement.matches('input, textarea');
    if (!ui.editing && !typing && !document.querySelector('dialog[open]')) render();
  });

  // Pulse scores change at midnight.
  const checkDate = () => {
    const t = RM.today();
    if (t === today) return;
    today = t;
    const typing = document.activeElement && document.activeElement.matches('input, textarea');
    if (!ui.editing && !typing && !document.querySelector('dialog[open]')) render();
  };
  setInterval(checkDate, 30000);
  document.addEventListener('visibilitychange', checkDate);
  addEventListener('pagehide', persist);

  // ------------------------------------------------------------- start

  window.Theme.watch(() => {   // the site theme or accent changed (header Themes panel, or the Habits colour picker)
    window.Theme.apply({ accent: false });
    window.Accent.apply(pageColor);
    if (!pageColor && !ui.editing && !document.querySelector('dialog[open]')) render(); // swatches and cards follow it
  });
  persist();
  if (storageProblem) toast(storageProblem, { error: true, ms: 10000 });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();

  window.__roadmaps = { get state() { return state; }, render }; // for debugging in the console
})();
