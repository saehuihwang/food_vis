/* ============================================================
   What one neighbourhood serves, against what Seoul serves.
   A paired bar for each cuisine: the neighbourhood's share of its
   own restaurants, and the city's share, sorted by the gap between
   them. Not a map — this is the shape of a menu, not a place.
   ============================================================ */
import { C, tip, fmt, el, responsive, tableView } from './core.js?v=132';

export async function makeMix(host, dongKo, opts = {}) {
  const { minN = 5, top = 10, tableHost = null } = opts;
  const [data] = await Promise.all([
    fetch('data/cuisine.json').then(r => r.json()),
  ]);

  const dong = data.dongs.find(d => d.ko === dongKo);
  if (!dong) throw new Error('no such neighbourhood: ' + dongKo);

  const rows = Object.entries(dong.v)
    .map(([k, n]) => {
      const c = data.cuisines[+k];
      return { c, n, here: n / dong.n, city: c.share, ratio: (n / dong.n) / c.share };
    })
    .filter(r => r.n >= minN)
    .sort((a, b) => b.ratio - a.ratio);

  const shown = rows.slice(0, top);
  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label',
      `Paired bars comparing the share of restaurants in ${dong.en} that serve each cuisine `
      + `with the share across Seoul.`);
  const g = svg.append('g');

  const M = { t: 30, r: 18, b: 10, l: 150 };
  const ROW = 36;

  function layout(w) {
    const W = Math.max(300, w);
    const H = M.t + shown.length * ROW + M.b;
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    M.l = W < 520 ? 140 : 180;   // room for the longest name at this size

    const x = d3.scaleLinear()
      .domain([0, d3.max(shown, r => Math.max(r.here, r.city)) * 1.08])
      .range([M.l, W - M.r]);

    // header
    const head = g.selectAll('g.hd').data([0]).join(enter => {
      const h = enter.append('g').attr('class', 'hd');
      h.append('text').attr('class', 'h1');
      h.append('text').attr('class', 'h2');
      return h;
    });
    // the two bar colours, named once above the first row, in sentence case
    head.select('.h1').attr('x', M.l).attr('y', 14)
      .attr('font-size', 14).attr('font-weight', 700)
      .attr('fill', C.accent).text(dong.en.replace(/1-dong$/, '').replace(/-dong$/, ''));
    head.select('.h2').attr('x', M.l + 90).attr('y', 14)
      .attr('font-size', 14).attr('font-weight', 700)
      .attr('fill', C.muted).text('Seoul');

    const rowG = g.selectAll('g.row').data(shown, r => r.c.ko).join(enter => {
      const r = enter.append('g').attr('class', 'row');
      r.append('text').attr('class', 'lab');
      r.append('rect').attr('class', 'b-city');
      r.append('rect').attr('class', 'b-here');
      r.append('text').attr('class', 'v-here');
      r.append('text').attr('class', 'v-ratio');
      return r;
    });

    rowG.attr('transform', (r, i) => `translate(0,${M.t + i * ROW})`);
    rowG.select('.lab')
      .attr('x', M.l - 10).attr('y', 14).attr('text-anchor', 'end')
      .attr('font-size', 14.5).attr('fill', C.ink)
      .text(r => r.c.en);
    rowG.select('.b-city')
      .attr('x', M.l).attr('y', 18).attr('height', 7)
      .attr('width', r => Math.max(1, x(r.city) - M.l))
      .attr('fill', C.rule);
    rowG.select('.b-here')
      .attr('x', M.l).attr('y', 6).attr('height', 10)
      .attr('width', r => Math.max(1, x(r.here) - M.l))
      .attr('fill', C.accent);
    rowG.select('.v-here')
      .attr('x', r => x(r.here) + 6).attr('y', 15)
      .attr('font-size', 12.5).attr('font-weight', 600).attr('fill', C.accent)
      .text(r => d3.format('.0%')(r.here));
    rowG.select('.v-ratio').text('');

    // one hover target per row
    g.selectAll('rect.hit').data(shown, r => r.c.ko).join('rect').attr('class', 'hit')
      .attr('x', 0).attr('y', (r, i) => M.t + i * ROW - 3)
      .attr('width', W).attr('height', ROW - 4)
      .attr('fill', 'transparent').attr('cursor', 'pointer')
      .on('pointerenter', (ev, r) => {
        tip.show(`<b>${r.c.en}</b><br>` +
          `<div class="t-row"><span>In ${dong.en}</span><span>${r.n} of ${fmt(dong.n)}</span></div>` +
          `<div class="t-row"><span>Share here</span><span>${d3.format('.1%')(r.here)}</span></div>` +
          `<div class="t-row"><span>Share across Seoul</span><span>${d3.format('.1%')(r.city)}</span></div>`, ev);
        rowG.attr('opacity', o => o === r ? 1 : 0.35);
      })
      .on('pointerleave', () => { tip.hide(); rowG.attr('opacity', 1); });
  }

  if (tableHost) {
    tableView(tableHost, [
      { h: 'Type', get: r => r.c.en },
      { h: 'Restaurants here', num: 1, get: r => r.n },
      { h: 'Share here', num: 1, get: r => d3.format('.1%')(r.here) },
      { h: 'Share in Seoul', num: 1, get: r => d3.format('.1%')(r.city) },
      { h: 'Ratio', num: 1, get: r => d3.format('.2f')(r.ratio) + '×' },
    ], rows, `Cuisine mix in ${dong.en} against Seoul`);
  }

  responsive(host, layout);
  return { dong, rows };
}
