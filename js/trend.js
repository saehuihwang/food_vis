/* ============================================================
   The slow leak — each specialist trade indexed to 100 at the start
   of 2025, against the city's whole shop count. Identity is carried by
   the end-of-line labels, not by colour.
   ============================================================ */
import { S, C, tip, fmt, pct, bus, responsive } from './core.js?v=118';

export function makeTrend(host, series, opts = {}) {
  const { height = 420 } = opts;

  const svg = d3.select(host).append('svg').attr('role', 'img');
  const gGrid = svg.append('g').attr('class', 'grid');
  const gAx = svg.append('g');
  const gLines = svg.append('g').attr('class', 'tr-lines');
  const gLab = svg.append('g').attr('class', 'tr-lab');
  const gHit = svg.append('g').attr('class', 'tr-hit');

  const M = { t: 24, r: 150, b: 42, l: 46 };
  let W = 0, H = height, x = null, y = null, rows = [], focus = null;
  const QL = ['Q1', 'Q2', 'Q3', 'Q4'];

  function prep() {
    rows = series.map(s => {
      const dong = S.byKo.get(s.dong);
      const cat = S.catByKo.get(s.cat);
      const cell = dong && dong.v.find(v => v[0] === cat.i);
      // rebuild the quarterly path for this dong+trade from the bundle
      const q = s.q || null;
      return { ...s, dong, cat, q, idx: q ? q.map(v => (v / q[0]) * 100) : null, abs: q };
    }).filter(r => r.idx);
    rows.push({
      key: 'city', label: 'Seoul, all shops', ko: '서울 전체',
      q: S.city.q, idx: S.city.q.map(v => (v / S.city.q[0]) * 100), city: true,
    });
  }

  function layout(w) {
    W = Math.max(320, w);
    H = Math.max(320, Math.min(height, Math.round(W * 0.56)));
    M.r = W < 620 ? 96 : 150;
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    x = d3.scalePoint().domain([0, 1, 2, 3]).range([M.l, W - M.r]);
    const lo = d3.min(rows, r => d3.min(r.idx));
    y = d3.scaleLinear().domain([Math.min(89, Math.floor(lo) - 1), 101]).range([H - M.b, M.t]).nice();
    axes();
    render();
  }

  function axes() {
    const yt = y.ticks(5);
    const g = gGrid.selectAll('line.g').data(yt);
    g.enter().append('line').attr('class', 'g').merge(g)
      .attr('x1', M.l).attr('x2', W - M.r).attr('y1', y).attr('y2', y)
      .attr('stroke', d => d === 100 ? C.ink : C.rule)
      .attr('stroke-dasharray', d => d === 100 ? '3 3' : null);
    const t = gAx.selectAll('text.yl').data(yt);
    t.enter().append('text').attr('class', 'yl tick-text').attr('text-anchor', 'end').merge(t)
      .attr('x', M.l - 8).attr('y', d => y(d) + 3)
      .text(d => d === 100 ? '100' : d);
    const xl = gAx.selectAll('text.xl').data([0, 1, 2, 3]);
    xl.enter().append('text').attr('class', 'xl tick-text').attr('text-anchor', 'middle').merge(xl)
      .attr('x', x).attr('y', H - M.b + 18).text(d => QL[d] + (d === 0 ? ' 2025' : ''));
    gAx.selectAll('text.ycap').data([0]).join('text').attr('class', 'ycap axis-label')
      .attr('transform', `translate(12,${(M.t + H - M.b) / 2}) rotate(-90)`)
      .attr('text-anchor', 'middle').text('SHOPS, INDEXED TO 100');
  }

  function render() {
    const line = d3.line().x((d, i) => x(i)).y(d => y(d)).curve(d3.curveMonotoneX);
    const sel = gLines.selectAll('path.tl').data(rows, r => r.key || r.dong.code + r.cat.i);
    sel.enter().append('path').attr('class', 'tl').attr('fill', 'none')
      .attr('stroke-linecap', 'round')
      .merge(sel)
      .attr('d', r => line(r.idx))
      .attr('stroke', r => r.city ? C.ink : C.accent)
      .attr('stroke-width', r => r.city ? 3 : (focus === keyOf(r) ? 3 : 1.8))
      .attr('opacity', r => focus == null ? (r.city ? 1 : 0.62)
        : (keyOf(r) === focus || r.city ? 1 : 0.14));

    const lab = gLab.selectAll('g.tb').data(rows, r => keyOf(r));
    const e = lab.enter().append('g').attr('class', 'tb').attr('pointer-events', 'none');
    e.append('text').attr('class', 'annot l1').attr('font-weight', 600);
    e.append('text').attr('class', 'annot l2').attr('font-size', 10.5);
    const all = e.merge(lab);
    // de-collide the end labels
    const ends = rows.map(r => ({ r, y: y(r.idx[3]) })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++)
      if (ends[i].y - ends[i - 1].y < 25) ends[i].y = ends[i - 1].y + 25;
    const yOf = new Map(ends.map(e => [keyOf(e.r), e.y]));
    all.each(function (r) {
      const g = d3.select(this), ly = yOf.get(keyOf(r));
      const dim = focus != null && keyOf(r) !== focus && !r.city;
      g.attr('opacity', dim ? 0.2 : 1);
      g.select('.l1').attr('x', W - M.r + 10).attr('y', ly)
        .attr('fill', r.city ? C.ink : C.accent)
        .text(r.city ? 'Seoul, all shops' : r.label);
      g.select('.l2').attr('x', W - M.r + 10).attr('y', ly + 12)
        .attr('fill', C.muted)
        .text(pct((r.idx[3] - 100)) + (r.city ? '' : ' · ' + fmt(r.q[3]) + ' left'));
    });

    // one hover band per quarter
    const band = (x(1) - x(0)) / 2;
    const hb = gHit.selectAll('rect.hb').data([0, 1, 2, 3]);
    hb.enter().append('rect').attr('class', 'hb').attr('fill', 'transparent')
      .merge(hb)
      .attr('x', d => x(d) - band).attr('y', M.t).attr('width', band * 2).attr('height', H - M.b - M.t)
      .on('pointerenter', (ev, q) => {
        const items = rows.slice().sort((a, b) => a.idx[q] - b.idx[q])
          .map(r => `<div class="t-row"><span>${r.city ? 'Seoul, all shops' : r.label}</span><span>${fmt(r.q[q])}</span></div>`);
        tip.show(`<b>${QL[q]} 2025</b><br>` + items.join(''), ev);
        gLines.selectAll('path.tl').attr('opacity', 1);
      })
      .on('pointermove', ev => tip.show(document.querySelector('.tip').innerHTML, ev))
      .on('pointerleave', () => { tip.hide(); render(); });

    svg.attr('aria-label', 'Line chart: every specialist trade shown lost shops across 2025, most of them faster than the city as a whole.');
  }

  const keyOf = r => r.key || (r.dong.code + '-' + r.cat.i);

  const api = {
    focus(k) { focus = k; render(); return api; },
    redraw: () => render(),
    rows: () => rows,
  };

  prep();
  responsive(host, layout);
  return api;
}
