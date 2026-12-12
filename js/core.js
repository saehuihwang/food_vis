/* Shared state, scales and small helpers. */

export const S = {        // loaded data
  city: null, cats: null, dongs: null, geo: null,
  byCode: new Map(), byKo: new Map(), catByKo: new Map(),
};

/* --- selection bus: the map, swarm and fingerprint all listen ----------- */
const listeners = new Set();
export const bus = {
  state: { cat: null, dong: null, compare: null, mapMode: 'lq' },
  set(patch) {
    Object.assign(bus.state, patch);
    listeners.forEach(fn => fn(bus.state));
  },
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

/* --- loading ------------------------------------------------------------ */
export async function load() {
  const [d, g] = await Promise.all([
    fetch('data/seoul.json').then(r => r.json()),
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
  ]);
  S.city = d.city; S.cats = d.cats; S.dongs = d.dongs; S.geo = g; S.series = d.series || [];
  d.dongs.forEach(x => { S.byCode.set(x.code, x); S.byKo.set(x.ko, x); });
  d.cats.forEach((c, i) => { c.i = i; S.catByKo.set(c.ko, c); });
  // index each dong's values by category for O(1) lookup
  d.dongs.forEach(x => {
    x.byCat = new Map();
    x.v.forEach(([ci, n, lq, chg]) => x.byCat.set(ci, { n, lq, chg }));
    x.top = x.v.filter(v => v[1] >= 10);
  });
  return S;
}

/* --- lookups ------------------------------------------------------------ */
export const lq   = (dong, ci) => (dong.byCat.get(ci) || { lq: 0 }).lq;
export const cnt  = (dong, ci) => (dong.byCat.get(ci) || { n: 0 }).n;
export const cell = (dong, ci) => dong.byCat.get(ci) || null;

/** The dong's signature trade: highest LQ among trades with real presence. */
export function signature(dong, minN = 10) {
  const v = dong.v.find(x => x[1] >= minN);
  return v ? { cat: S.cats[v[0]], n: v[1], lq: v[2], chg: v[3] } : null;
}

/** Dongs ranked by LQ for one category. */
export function ranking(ci, minN = 5) {
  return S.dongs
    .filter(d => cnt(d, ci) >= minN)
    .sort((a, b) => lq(b, ci) - lq(a, ci));
}

/* --- formatting --------------------------------------------------------- */
export const fmt  = n => d3.format(',.0f')(n);
export const fmt1 = n => d3.format(',.1f')(n);
export const pct  = n => d3.format('+.1f')(n) + '%';
export const lqTxt = v => v >= 10 ? d3.format('.0f')(v) + '×'
                        : v >= 1  ? d3.format('.1f')(v) + '×'
                        : d3.format('.2f')(v) + '×';

/* --- colour ------------------------------------------------------------- */
const MISSING = '#ff00ff';
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
/* Reading a role this never defined used to hand back undefined, and d3 turned
   that into grey, so a stale name after a rename showed as a plausible-looking
   map instead of an error. Unknown keys now say so and come back magenta. */
const TOKENS = {};
export const C = new Proxy(TOKENS, {
  get(t, k) {
    if (typeof k !== 'string' || k in t || k.startsWith('__')) return t[k];
    console.error('unknown colour role C[' + k + ']; see design/DESIGN.md');
    return MISSING;
  },
});
export function readTokens() {
  ['surface-page','surface-raised','surface-film','surface-video','border-default',
   'content-primary','content-secondary','content-tertiary','content-on-film',
   'accent','accent-wash','highlight','mark-comparison',
   'map-dong','map-water','map-land-outside','map-land-night','map-coast',
   'map-seoul-lit','map-seoul-edge','map-arc','map-trail','map-origin',
   'ramp-low-3','ramp-low-2','ramp-low-1','ramp-neutral',
   'ramp-high-1','ramp-high-2','ramp-high-3','ramp-high-4']
    .forEach(k => {
      const v = css('--color-' + k);
      if (!v) console.warn('missing colour token --color-' + k);
      // a token that fails to resolve should look broken, not plausible
      TOKENS[k] = v || MISSING;
    });
  if (typeof window !== 'undefined') window.__TOKENS__ = C;  // dev aid
}

/** A token's r,g,b, so canvas code can build rgba() from it instead of a literal. */
export function rgb(token) {
  const h = (C[token] || MISSING).replace('#', '');
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}

/** Diverging LQ scale, neutral at 1, log-spaced. One hue each side + grey mid. */
export function lqColor(v) {
  if (!v || v <= 0) return C['map-dong'];
  const stops = [
    [0.20, C['ramp-low-3']], [0.45, C['ramp-low-2']], [0.75, C['ramp-low-1']],
    [1.00, C['ramp-neutral']],
    [2.00, C['ramp-high-1']], [5.00, C['ramp-high-2']], [15.0, C['ramp-high-3']], [60.0, C['ramp-high-4']],
  ];
  if (v <= stops[0][0]) return stops[0][1];
  if (v >= stops[stops.length - 1][0]) return stops[stops.length - 1][1];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const t = (Math.log(v) - Math.log(stops[i-1][0])) /
                (Math.log(stops[i][0]) - Math.log(stops[i-1][0]));
      return d3.interpolateLab(stops[i-1][1], stops[i][1])(t);
    }
  }
  return C['ramp-neutral'];
}

/* --- tooltip ------------------------------------------------------------ */
/* The tip follows the cursor by transform alone. left/top are layout
   properties, and writing them on every pointer move forces a layout pass
   over whatever chart is under the cursor; a transform runs on the
   compositor. Which side of the cursor it sits on is decided once per hover,
   not per move, so it never jumps across the cursor while it is being read. */
let tipEl, tipBelow = false;
export const tip = {
  show(html, ev) {
    if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tip'; document.body.appendChild(tipEl); }
    const first = !tipEl.classList.contains('on');
    tipEl.innerHTML = html;
    tipEl.classList.add('on');
    const pad = 10, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    if (first) tipBelow = ev.clientY - h - pad < 0;
    const x = Math.max(w / 2 + pad, Math.min(window.innerWidth - w / 2 - pad, ev.clientX));
    const y = tipBelow
      ? Math.min(ev.clientY, window.innerHeight - h - 24 - pad)
      : Math.max(ev.clientY, h * 1.15 + pad);
    tipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) `
                          + `translate(-50%, ${tipBelow ? '24px' : '-115%'})`;
  },
  hide() { if (tipEl) tipEl.classList.remove('on'); },
};

/* --- misc --------------------------------------------------------------- */
export function el(tag, attrs = {}, html) {
  const n = document.createElement(tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (html != null) n.innerHTML = html;
  return n;
}

/** Measure a container and keep a chart in sync with it. */
export function responsive(node, draw) {
  let w = -1;
  const measure = () => Math.round(node.getBoundingClientRect().width || node.clientWidth);
  const run = () => {
    const nw = measure();
    if (nw < 2) { requestAnimationFrame(run); return; }   // not laid out yet
    if (w >= 0 && Math.abs(nw - w) < 2) return;
    w = nw; draw(w);
  };
  run();
  new ResizeObserver(run).observe(node);
  return run;
}

/**
 * Kept so the charts that call it need no change: the hidden data tables came
 * along whenever the page text was copied, so they are no longer built.
 * Each chart still carries a description in its aria-label.
 */
export function tableView() {}

/**
 * The explorer's dropdown: a word in the title that opens a list. Unlike a
 * native select its list can be styled, so the type the story turns to next
 * (`key`) is set in the accent, in its usual place.
 *   items: [{ value, label }]   value: the starting value, or null for '…'
 */
export function makePicker(host, items, { value = null, key = null, label = 'Restaurant type', onChange } = {}) {
  const btn = el('button', { type: 'button', class: 'pick-btn', 'aria-haspopup': 'listbox',
    'aria-expanded': 'false', 'aria-label': label });
  const list = el('ul', { class: 'pick-list', role: 'listbox', 'aria-label': label });
  list.hidden = true;
  const opts = items.map(it => {
    const o = el('li', { role: 'option', tabindex: '-1', 'data-v': String(it.value) });
    o.textContent = it.label;
    if (key != null && it.value === key) o.classList.add('is-key');
    list.append(o);
    return o;
  });
  host.append(btn, list);
  let cur = null, off = false;
  const set = v => {
    cur = v;
    const it = items.find(x => x.value === v);
    btn.textContent = it ? it.label : '\u2026';
    opts.forEach(o => o.setAttribute('aria-selected', String(o.dataset.v === String(v))));
  };
  /* The list grows out of the word that opens it and fades back into it, so
     `hidden` can only go back on once the fade is over. It is still what
     closes the list: display:none is the one state that reliably takes it out
     of the tab order, the accessibility tree and the way of a click. */
  const EXIT = 140;                            // matches .pick-list's exit
  let closing = 0;
  const isOpen = () => list.hasAttribute('data-open');
  const open = on => {
    if (off) on = false;
    clearTimeout(closing);
    btn.setAttribute('aria-expanded', String(on));
    if (on) {
      list.hidden = false;
      void list.offsetHeight;                  // start the grow from scale(.97)
      list.setAttribute('data-open', '');
      const o = opts.find(x => x.dataset.v === String(cur)) || opts[0];
      o.focus({ preventScroll: true });
      o.scrollIntoView({ block: 'nearest' });
    } else {
      list.removeAttribute('data-open');
      closing = setTimeout(() => { list.hidden = true; }, EXIT);
    }
  };
  const choose = o => {
    const it = items[opts.indexOf(o)];
    set(it.value); open(false); btn.focus({ preventScroll: true });
    if (onChange) onChange(it.value);
  };
  btn.addEventListener('click', () => open(!isOpen()));
  opts.forEach(o => o.addEventListener('click', () => choose(o)));
  list.addEventListener('keydown', e => {
    const i = opts.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); opts[Math.min(opts.length - 1, i + 1)].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); opts[Math.max(0, i - 1)].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (i >= 0) choose(opts[i]); }
    else if (e.key === 'Escape' || e.key === 'Tab') { open(false); btn.focus(); }
  });
  document.addEventListener('click', e => { if (!host.contains(e.target)) open(false); });
  set(value);
  return {
    set,
    /** Lock the pick: the word stays, the list no longer opens. */
    disable() { off = true; open(false); btn.disabled = true; host.classList.add('is-locked'); },
  };
}
