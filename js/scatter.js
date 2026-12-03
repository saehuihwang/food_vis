/* ============================================================
   Chains vs. shutters — one dot per neighbourhood.
   x: share of shops that belong to a franchise chain
   y: share of shops that closed during 2025
   colour: how distinctive the neighbourhood's leading trade is
   ============================================================ */
import { S, C, lqColor, tip, lqTxt, fmt, bus, responsive, signature } from './core.js?v=132';

export function makeScatter(host, opts = {}) {
  const { height = 440, minStores = 200 } = opts;

  const svg = d3.select(host).append('svg').attr('role', 'img');
  const gGrid = svg.append('g').attr('class', 'grid');
  const gAx   = svg.append('g');
  const gTrend= svg.append('g').attr('class', 'sc-trend');
  const gDots = svg.append('g').attr('class', 'sc-dots');
  const gAnn  = svg.append('g').attr('class', 'sc-ann');

  const M = { t: 20, r: 24, b: 54, l: 56 };
  let W = 0, H = height, x = null, y = null, data = [], filter = 'all';

  const NAMED = ['마장동', '창신1동', '노량진2동', '이태원1동', '종로1·2·3·4가동',
                 '회기동', '화양동', '위례동', '대림2동'];

  function prep() {
    data = S.dongs.filter(d => d.n >= minStores).map(d => {
      const sig = signature(d);
      return { d, x: d.fr, y: d.cl, n: d.n, sig, sigLq: sig ? sig.lq : 1 };
    });
  }

  function layout(w) {
    W = Math.max(320, w);
    H = Math.max(340, Math.min(height, Math.round(W * 0.62)));
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    x = d3.scaleLinear().domain([0, d3.max(data, d => d.x) * 1.04]).range([M.l, W - M.r]).nice();
    y = d3.scaleLinear().domain([0.03, d3.max(data, d => d.y) * 1.04]).range([H - M.b, M.t]).nice();
    axes();
    render(false);
  }

  function axes() {
    const xt = x.ticks(6), yt = y.ticks(6);
    const vg = gGrid.selectAll('line.gy').data(yt);
    vg.enter().append('line').attr('class', 'gy').merge(vg)
      .attr('x1', M.l).attr('x2', W - M.r).attr('y1', y).attr('y2', y)
      .attr('stroke', C.rule);
    const yl = gAx.selectAll('text.yl').data(yt);
    yl.enter().append('text').attr('class', 'yl tick-text').attr('text-anchor', 'end').merge(yl)
      .attr('x', M.l - 8).attr('y', d => y(d) + 3).text(d3.format('.0%'));
    const xl = gAx.selectAll('text.xl').data(xt);
    xl.enter().append('text').attr('class', 'xl tick-text').attr('text-anchor', 'middle').merge(xl)
      .attr('x', x).attr('y', H - M.b + 17).text(d3.format('.0%'));

    gAx.selectAll('line.ax').data([0]).join('line').attr('class', 'ax axis-line')
      .attr('x1', M.l).attr('x2', W - M.r).attr('y1', H - M.b).attr('y2', H - M.b);
    gAx.selectAll('text.xcap').data([0]).join('text').attr('class', 'xcap axis-label')
      .attr('x', (M.l + W - M.r) / 2).attr('y', H - 10).attr('text-anchor', 'middle')
      .text('SHARE OF SHOPS THAT ARE CHAIN FRANCHISES →');
    gAx.selectAll('text.ycap').data([0]).join('text').attr('class', 'ycap axis-label')
      .attr('transform', `translate(13,${(M.t + H - M.b) / 2}) rotate(-90)`)
      .attr('text-anchor', 'middle').text('SHARE THAT CLOSED IN 2025 →');
  }

  function shown() {
    if (filter === 'spec') return data.filter(d => d.sigLq >= 8);
    if (filter === 'gen')  return data.filter(d => d.sigLq < 3);
    return data;
  }

  function render(animate = true) {
    const vis = shown();
    const sel = gDots.selectAll('circle.sd').data(data, d => d.d.code);
    const visSet = new Set(vis.map(d => d.d.code));
    sel.enter().append('circle').attr('class', 'sd')
      .attr('stroke', C.paper).attr('stroke-width', 1).attr('cursor', 'pointer')
      .attr('cx', d => x(d.x)).attr('cy', d => y(d.y)).attr('r', 0)
      .on('pointerenter', (ev, d) => {
        tip.show([
          `<b>${d.d.en}</b> <span class="t-ko">${d.d.ko}</span><br>`,
          `<div class="t-row"><span>Signature trade</span><span>${d.sig ? d.sig.cat.en : '—'}</span></div>`,
          `<div class="t-row"><span>vs. city average</span><span>${d.sig ? lqTxt(d.sig.lq) : '—'}</span></div>`,
          `<div class="t-row"><span>Chain franchises</span><span>${d3.format('.1%')(d.x)}</span></div>`,
          `<div class="t-row"><span>Closed in 2025</span><span>${d3.format('.1%')(d.y)}</span></div>`,
          `<div class="t-row"><span>Shops in all</span><span>${fmt(d.n)}</span></div>`,
        ].join(''), ev);
        gDots.selectAll('circle.sd').attr('opacity', o => o.d.code === d.d.code ? 1 : 0.15);
      })
      .on('pointerleave', () => { tip.hide(); opacity(); })
      .on('click', (ev, d) => bus.set({ dong: d.d.code }))
      .merge(sel)
      .transition().duration(animate ? 500 : 0)
      .attr('cx', d => x(d.x)).attr('cy', d => y(d.y))
      .attr('r', d => visSet.has(d.d.code) ? Math.max(2.8, Math.min(13, Math.sqrt(d.n) * 0.09)) : 0)
      .attr('fill', d => lqColor(d.sigLq));

    // least-squares line through the shown points
    const n = vis.length;
    if (n > 3) {
      const mx = d3.mean(vis, d => d.x), my = d3.mean(vis, d => d.y);
      const b = d3.sum(vis, d => (d.x - mx) * (d.y - my)) / d3.sum(vis, d => (d.x - mx) ** 2);
      const a = my - b * mx;
      const x0 = d3.min(vis, d => d.x), x1 = d3.max(vis, d => d.x);
      gTrend.selectAll('line.fit').data([0]).join('line').attr('class', 'fit')
        .attr('stroke', C.ink).attr('stroke-width', 1.5).attr('stroke-dasharray', '5 4')
        .transition().duration(animate ? 500 : 0)
        .attr('x1', x(x0)).attr('y1', y(a + b * x0))
        .attr('x2', x(x1)).attr('y2', y(a + b * x1));
      const r = d3.sum(vis, d => (d.x - mx) * (d.y - my)) /
        Math.sqrt(d3.sum(vis, d => (d.x - mx) ** 2) * d3.sum(vis, d => (d.y - my) ** 2));
      gTrend.selectAll('text.rr').data([0]).join('text').attr('class', 'rr annot')
        .attr('x', x(x1)).attr('y', y(a + b * x1) - 8).attr('text-anchor', 'end')
        .attr('fill', C['ink-2'])
        .text(`r = ${d3.format('+.2f')(r)}  (n = ${n})`);
    }

    // named annotations
    const named = vis.filter(d => NAMED.includes(d.d.ko));
    const ann = gAnn.selectAll('g.an').data(named, d => d.d.code);
    ann.exit().remove();
    const e = ann.enter().append('g').attr('class', 'an').attr('pointer-events', 'none');
    e.append('text').attr('class', 'annot').attr('font-weight', 600);
    ann.merge(e).each(function (d) {
      const right = x(d.x) < W * 0.7;
      d3.select(this).select('text')
        .attr('x', x(d.x) + (right ? 11 : -11)).attr('y', y(d.y) + 3.5)
        .attr('text-anchor', right ? 'start' : 'end')
        .attr('fill', C.ink)
        .text(d.d.en.replace(/-dong$/, '').replace(/\d+$/, ''));
    });
    opacity();
  }

  function opacity() {
    gDots.selectAll('circle.sd').attr('opacity', 0.82);
  }

  const api = {
    filter(f) { filter = f; render(); return api; },
    redraw: () => render(false),
    rows: () => data,
  };

  prep();
  responsive(host, layout);
  return api;
}
