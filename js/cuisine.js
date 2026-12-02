/* ============================================================
   Seoul's restaurants by type. One choropleth, one picker for the type,
   one scale. Shading is a share of each neighbourhood's restaurants, on
   a single sequential hue.
   ============================================================ */
import { C, tip, fmt, el, responsive, tableView } from './core.js?v=109';

const RAMP = ['paper-2', 'lq-hi-1', 'lq-hi-2', 'lq-hi-3', 'lq-hi-4'];

/* both the chapter maps and the explorer read the same two files */
let _cache = null;
function loadAll() {
  if (!_cache) _cache = Promise.all([
    fetch('data/cuisine.json').then(r => r.json()),
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
  ]);
  return _cache;
}

export async function makeCuisine(hosts) {
  const [data, geo] = await loadAll();
  const { main, note, legend, picker } = hosts;

  const byCode = new Map(data.dongs.map(d => [d.code, d]));
  const cuisines = data.cuisines;

  // share of each dong's restaurants that are cuisine i
  const share = (d, i) => (d.v[i] || 0) / d.n;
  // how concentrated a cuisine is: the highest share any sizeable dong reaches
  cuisines.forEach((c, i) => {
    let top = 0, topD = null;
    data.dongs.forEach(d => {
      if (d.n < data.minDong) return;
      const s = share(d, i);
      if (s > top) { top = s; topD = d; }
    });
    c.i = i; c.topShare = top; c.topDong = topD;
    c.conc = c.share ? top / c.share : 0;        // peak share vs. city share
  });
  const ordered = cuisines.slice().sort((a, b) => b.conc - a.conc);
  // open on the most clustered cuisine that still has real volume — the very
  // top of the list can be a handful of shops in one block
  let cur = ordered.find(c => c.n >= 1000) || ordered[0];

  /* ---- colour --------------------------------------------------------- */
  function scaleFor(c) {
    // steps of share, topping out at the cuisine's own peak
    const hi = Math.max(c.topShare, c.share * 2);
    return d3.scaleLinear()
      .domain(d3.range(5).map(k => (k / 4) * hi))
      .range(RAMP.map(t => C[t]))
      .clamp(true);
  }

  /* ---- one map -------------------------------------------------------- */
  function drawMap(svg, w, h, c, { labels = false, interactive = false } = {}) {
    const proj = d3.geoMercator().fitExtent([[4, 4], [w - 4, h - 4]], geo);
    const path = d3.geoPath(proj);
    const col = scaleFor(c);
    let g = svg.select('g.m');
    if (g.empty()) g = svg.append('g').attr('class', 'm');
    const sel = g.selectAll('path.d').data(geo.features, f => f.properties.code);
    sel.enter().append('path').attr('class', 'd')
      .attr('stroke', C.paper)
      .merge(sel)
      .attr('d', path)
      .attr('stroke-width', labels ? 0.5 : 0.25)
      .attr('fill', f => {
        const d = byCode.get(f.properties.code);
        return d ? col(share(d, c.i)) : C.paper;
      })
      .attr('cursor', interactive ? 'pointer' : null)
      .on('pointerenter', interactive ? (ev, f) => {
        const d = byCode.get(f.properties.code);
        if (!d) return;
        tip.show(`<b>${f.properties.en}</b> <span class="t-ko">${f.properties.name}</span><br>` +
          `<div class="t-row"><span>${c.en}</span><span>${d.v[c.i] || 0} of ${fmt(d.n)}</span></div>` +
          `<div class="t-row"><span>share</span><span>${d3.format('.1%')(share(d, c.i))}</span></div>`, ev);
      } : null)
      .on('pointerleave', interactive ? () => tip.hide() : null);

    // direct labels on the leading neighbourhoods, Pudding-style
    let lg = svg.select('g.lab');
    if (lg.empty()) lg = svg.append('g').attr('class', 'lab').attr('pointer-events', 'none');
    const tops = labels ? rank(c).slice(0, 3) : [];
    const sel2 = lg.selectAll('g.t').data(tops, d => d.code);
    sel2.exit().remove();
    const e2 = sel2.enter().append('g').attr('class', 't');
    e2.append('text').attr('class', 'l1').attr('font-weight', 700).attr('font-size', 15)
      // a paper halo, so a name stays legible on the darkest fill
      .attr('stroke', C.paper).attr('stroke-width', 3.5)
      .attr('stroke-linejoin', 'round').attr('paint-order', 'stroke');
    // leaders are often adjacent neighbourhoods, so push the labels apart
    const pos = tops.map(d => {
      const f = geo.features.find(x => x.properties.code === d.code);
      const [x, y] = f ? path.centroid(f) : [0, 0];
      return { d, f, x, y };
    }).filter(p => p.f).sort((a, b) => a.y - b.y);
    for (let i = 1; i < pos.length; i++) {
      if (pos[i].y - pos[i - 1].y < 22) pos[i].y = pos[i - 1].y + 22;
    }
    const at = new Map(pos.map(p => [p.d.code, p]));
    e2.merge(sel2).each(function (d) {
      const p = at.get(d.code);
      if (!p) return;
      const right = p.x < w * 0.6;
      const lx = p.x + (right ? 7 : -7);
      const g2 = d3.select(this);
      // the name alone; the share is on hover
      g2.select('.l1').attr('x', lx).attr('y', p.y + 4)
        .attr('text-anchor', right ? 'start' : 'end').attr('fill', C.ink)
        .text(p.f.properties.en.replace(/-dong$/, ''));
    });
    svg.attr('aria-label',
      `Map of Seoul shaded by the share of each neighbourhood's restaurants that are ${c.en}.`);
  }

  function rank(c) {
    return data.dongs.filter(d => d.n >= data.minDong && (d.v[c.i] || 0) > 0)
      .sort((a, b) => share(b, c.i) - share(a, c.i));
  }

  /* ---- big map -------------------------------------------------------- */
  const bigSvg = d3.select(main).append('svg').attr('role', 'img');
  let BW = 0, BH = 0;
  function layoutBig(w) {
    BW = Math.max(300, w); BH = Math.round(BW * 0.72);
    bigSvg.attr('width', BW).attr('height', BH).attr('viewBox', `0 0 ${BW} ${BH}`);
    drawMap(bigSvg, BW, BH, cur, { labels: true, interactive: true });
  }

  /* ---- the title carries the control ----------------------------------- */
  function renderNote() {
    note.innerHTML = '';
    const t = el('span', { class: 'fig-title' }, 'Proportion of restaurants that are ');
    const pick = el('span', { class: 'pick' });
    const sel = el('select', { 'aria-label': 'Restaurant type' });
    cuisines.slice().sort((a, b) => a.en.localeCompare(b.en)).forEach(c => {
      const o = el('option', { value: String(c.i) }, c.en);
      if (c === cur) o.selected = true;
      sel.append(o);
    });
    sel.onchange = () => select(cuisines[+sel.value]);
    pick.append(sel);
    t.append(pick);
    note.append(t);
  }

  function select(c) {
    cur = c;
    drawMap(bigSvg, BW, BH, cur, { labels: true, interactive: true });
    renderScale();
    // keep the picker's own value, but refresh nothing else in the title
    const sel = note.querySelector('select');
    if (sel) sel.value = String(c.i);
  }

  /* ---- scale ----------------------------------------------------------- */
  function renderScale() {
    const hi = Math.max(cur.topShare, cur.share * 2);
    const f = hi >= 0.2 ? d3.format('.0%') : d3.format('.1%');
    legend.innerHTML = '<div class="scale">' +
      RAMP.map((t, k) => `<div class="scale-step"><i style="background:${C[t]}"></i>` +
        `<em>${k === 0 ? '0' : f((k / 4) * hi).replace('%', '')}</em></div>`).join('') +
      `<div class="scale-end">${f(hi)}</div></div>`;
  }

  /* ---- go -------------------------------------------------------------- */
  renderNote(); renderScale();
  responsive(main, layoutBig);
  tableView(picker, [
    { h: 'Type', get: c => c.en },
    { h: 'Restaurants', num: 1, get: c => fmt(c.n) },
    { h: 'Share of all', num: 1, get: c => d3.format('.2%')(c.share) },
    { h: 'Highest neighbourhood', get: c => c.topDong ? c.topDong.en : '—' },
    { h: 'Highest share', num: 1, get: c => d3.format('.1%')(c.topShare) },
  ], ordered, 'Restaurant types by concentration');

  return { select, data };
}

/* ============================================================
   A single cuisine's map, for use inside a narrative chapter.
   Same data and colour ramp as the explorer, no controls.
   ============================================================ */
export async function makeOneCuisineMap(host, ko, opts = {}) {
  const { labels = 3, noteHost = null, ratio = 0.68 } = opts;
  const [data, geo] = await loadAll();
  const byCode = new Map(data.dongs.map(d => [d.code, d]));
  const i = data.cuisines.findIndex(c => c.ko === ko);
  if (i < 0) throw new Error('no such cuisine: ' + ko);
  const c = data.cuisines[i];
  const share = d => (d.v[i] || 0) / d.n;

  const ranked = data.dongs
    .filter(d => d.n >= data.minDong && (d.v[i] || 0) > 0)
    .sort((a, b) => share(b) - share(a));
  const peak = ranked.length ? share(ranked[0]) : 0;
  const hi = Math.max(peak, (c.n / data.grand) * 2);
  const col = d3.scaleLinear()
    .domain(d3.range(5).map(k => (k / 4) * hi))
    .range(['paper-2', 'lq-hi-1', 'lq-hi-2', 'lq-hi-3', 'lq-hi-4'].map(t => C[t]))
    .clamp(true);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label',
      `Map of Seoul shaded by the share of each neighbourhood's restaurants that are ${c.en}. `
      + (ranked.length ? `The highest is ${ranked[0].en}, at ${d3.format('.0%')(peak)}.` : ''));
  const gFill = svg.append('g');
  const gLab = svg.append('g').attr('pointer-events', 'none');

  function layout(w) {
    const W = Math.max(280, w), H = Math.round(W * ratio);
    const proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], geo);
    const path = d3.geoPath(proj);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);

    gFill.selectAll('path.d').data(geo.features, f => f.properties.code)
      .join('path').attr('class', 'd')
      .attr('d', path).attr('stroke', C.paper).attr('stroke-width', 0.5)
      .attr('fill', f => {
        const d = byCode.get(f.properties.code);
        return d ? col(share(d)) : C.paper;
      })
      .attr('cursor', 'pointer')
      .on('pointerenter', (ev, f) => {
        const d = byCode.get(f.properties.code);
        if (!d) return;
        tip.show(`<b>${f.properties.en}</b> <span class="t-ko">${f.properties.name}</span><br>` +
          `<div class="t-row"><span>${c.en}</span><span>${d.v[i] || 0} of ${fmt(d.n)}</span></div>` +
          `<div class="t-row"><span>share</span><span>${d3.format('.1%')(share(d))}</span></div>`, ev);
      })
      .on('pointerleave', () => tip.hide());

    const pos = ranked.slice(0, labels).map(d => {
      const f = geo.features.find(x => x.properties.code === d.code);
      const [x, y] = f ? path.centroid(f) : [0, 0];
      return { d, f, x, y };
    }).filter(p => p.f).sort((a, b) => a.y - b.y);
    for (let k = 1; k < pos.length; k++)
      if (pos[k].y - pos[k - 1].y < 38) pos[k].y = pos[k - 1].y + 38;

    gLab.selectAll('g.t').data(pos, p => p.d.code).join(enter => {
      const g = enter.append('g').attr('class', 't');
      g.append('text').attr('class', 'l1').attr('font-weight', 700).attr('font-size', 15);
      return g;
    }).each(function (p) {
      const right = p.x < W * 0.55;
      const lx = p.x + (right ? 8 : -8);
      const g = d3.select(this);
      g.select('.l1').attr('x', lx).attr('y', p.y + 4)
        .attr('stroke', C.paper).attr('stroke-width', 3.5)
        .attr('stroke-linejoin', 'round').attr('paint-order', 'stroke')
        .attr('text-anchor', right ? 'start' : 'end').attr('fill', C.ink)
        .text(p.f.properties.en.replace(/-dong$/, ''));
    });
  }

  if (noteHost) {
    // a title and a scale, not a paragraph
    const f = hi >= 0.2 ? d3.format('.0%') : d3.format('.1%');
    noteHost.innerHTML =
      `<span class="fig-title">Proportion of restaurants that are ${c.en}</span>` +
      '<div class="scale">' +
      ['paper-2', 'lq-hi-1', 'lq-hi-2', 'lq-hi-3', 'lq-hi-4']
        .map((t, k) => `<div class="scale-step"><i style="background:${C[t]}"></i>` +
          `<em>${k === 0 ? '0' : f((k / 4) * hi).replace('%', '')}</em></div>`).join('') +
      `<div class="scale-end">${f(hi)}</div></div>`;
  }

  responsive(host, layout);
  return { cuisine: c, ranked };
}
