/* ============================================================
   Restaurants trading in Seoul at the end of each year, from the
   register's own permit and closure dates, drawn over Korea's income
   per person from the World Bank.

   Two measures with two scales on one plot. Both scales start at
   zero and share the same rules, and each line is labelled in its own
   colour, so neither can be read off the other's axis.
   ============================================================ */
import { C, fmt, tip, responsive, tableView } from './core.js?v=101';

const FROM = 1970, TO = 2025;
const SOLID = 1995;   // the register holds few businesses closed before this

export async function makeHistory(host, opts = {}) {
  // manual: the caller says when to draw (the chart may be on screen but
  // hidden under another layer), instead of the chart watching itself
  const { tableHost = null, ratio = 0.52, manual = false } = opts;
  const [hist, gni] = await Promise.all([
    fetch('data/history.json').then(r => r.json()),
    fetch('data/gni.json').then(r => r.json()),
  ]);
  const inc = new Map(gni.years.map(r => [r.y, r.v]));
  const rows = hist.years
    .filter(r => r.y >= FROM && r.y <= TO)
    .map(r => ({ y: r.y, n: r.n, g: inc.get(r.y) ?? null }));
  const g2 = rows.filter(r => r.g != null);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label',
      `Restaurants trading in Seoul and Korea's income per person, ${FROM} to ${TO}.`);
  const root = svg.append('g');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how many lines are drawn: 0, the restaurants, or both
  let stage = 0, setStage = () => {};

  function layout(w) {
    const W = Math.max(320, w), H = Math.round(W * ratio);
    const M = { t: 26, r: 60, b: 34, l: 52 };
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    root.selectAll('*').remove();

    const x = d3.scaleLinear([FROM, TO], [M.l, W - M.r]);
    const yN = d3.scaleLinear([0, 180000], [H - M.b, M.t]);
    const yG = d3.scaleLinear([0, 45000], [H - M.b, M.t]);
    const steps = [1, 2, 3];                      // the same three rules for both

    root.append('g').selectAll('line').data(steps).join('line')
      .attr('x1', M.l).attr('x2', W - M.r)
      .attr('y1', k => yN(k * 60000)).attr('y2', k => yN(k * 60000))
      .attr('stroke', C.rule);
    root.append('line').attr('x1', M.l).attr('x2', W - M.r)
      .attr('y1', yN(0)).attr('y2', yN(0)).attr('stroke', C.ink);

    // left: restaurants, in the restaurant colour; right: income, in ink
    root.append('g').selectAll('text').data(steps).join('text')
      .attr('x', M.l - 8).attr('y', k => yN(k * 60000) + 4).attr('text-anchor', 'end')
      .attr('class', 'tick-text').style('fill', C.accent)
      .text(k => `${k * 60}k`);
    root.append('g').selectAll('text').data(steps).join('text')
      .attr('x', W - M.r + 8).attr('y', k => yG(k * 15000) + 4).attr('text-anchor', 'start')
      .attr('class', 'tick-text').style('fill', C.ink)
      .text(k => `$${k * 15}k`);

    root.append('g').selectAll('text').data([1970, 1980, 1990, 2000, 2010, 2020]).join('text')
      .attr('x', x).attr('y', H - 8).attr('text-anchor', 'middle')
      .attr('class', 'tick-text').text(v => v);

    const curve = d3.curveMonotoneX;
    const lineN = d3.line().x(r => x(r.y)).y(r => yN(r.n)).curve(curve);
    const lineG = d3.line().x(r => x(r.y)).y(r => yG(r.g)).curve(curve);
    // before 1995 the register has let go of too many closed businesses for
    // a count to mean anything, so the restaurant line simply starts there
    const late = rows.filter(r => r.y >= SOLID);

    const pG = root.append('path').attr('d', lineG(g2))
      .attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 2);
    const pN = root.append('path').attr('d', lineN(late))
      .attr('fill', 'none').attr('stroke', C.accent).attr('stroke-width', 3);

    // direct labels in open space: above the restaurant line's flat early
    // stretch, and under the income line's steep last one
    const labN = root.append('text').attr('x', x(1996)).attr('y', yN(150000))
      .attr('text-anchor', 'start').attr('font-weight', 700).attr('font-size', 16)
      .style('fill', C.accent).text('Restaurants in Seoul');
    // ends under the line's last years, so it never runs off the right edge
    const labG = root.append('text').attr('x', x(2023)).attr('y', yG(7500))
      .attr('text-anchor', 'end').attr('font-weight', 700).attr('font-size', 16)
      .style('fill', C.ink).text('Income per person in Korea');

    // Drawn the way The Pudding's "Table for One" draws its lines: one line
    // per card, each traced from its first year to its last over a second,
    // then faint circles on its data points. The income line comes first,
    // the restaurant line on the next card; scrolling back takes them away again.
    const dotsN = root.append('g').selectAll('circle').data(late).join('circle')
      .attr('cx', r => x(r.y)).attr('cy', r => yN(r.n)).attr('r', 3.2)
      .attr('fill', C.accent).attr('opacity', 0);
    const dotsG = root.append('g').selectAll('circle').data(g2).join('circle')
      .attr('cx', r => x(r.y)).attr('cy', r => yG(r.g)).attr('r', 2.8)
      .attr('fill', C.ink).attr('opacity', 0);
    // the lines go on top of their own circles
    pN.raise(); pG.raise(); labN.raise(); labG.raise();

    // income first, on the "economic growth" card; restaurants on the next
    const parts = [
      { path: pG, dots: dotsG, lab: labG, x0: x(FROM), x1: x(g2[g2.length - 1].y) },
      { path: pN, dots: dotsN, lab: labN, x0: x(SOLID), x1: x(TO) },
    ];
    // when, as a fraction of the draw, the eased line reaches fraction f of
    // its width (close enough: the lines run left to right without doubling back)
    const whenAt = f => {
      let lo = 0, hi = 1;
      for (let i = 0; i < 18; i++) {
        const m = (lo + hi) / 2;
        if (d3.easeCubicInOut(m) < f) lo = m; else hi = m;
      }
      return lo;
    };
    parts.forEach(q => {
      const len = q.path.node().getTotalLength();
      q.len = len;
      q.path.attr('stroke-dasharray', `${len} ${len}`);
    });

    setStage = (k, animate) => {
      parts.forEach((q, i) => {
        const on = i < k;
        const D = animate ? 1000 : 0;
        q.path.interrupt();
        q.dots.interrupt();
        q.lab.interrupt();
        if (on && q.shown) return;
        if (!on && !q.shown) {
          q.path.attr('stroke-dashoffset', q.len);
          q.dots.attr('opacity', 0); q.lab.attr('opacity', 0);
          return;
        }
        q.shown = on;
        if (on) {
          q.path.attr('stroke-dashoffset', q.len)
            .transition().duration(D).ease(d3.easeCubicInOut)
            .attr('stroke-dashoffset', 0);
          // each circle appears as the line reaches it
          q.dots.attr('opacity', 0).transition()
            .delay(d => animate ? D * whenAt((x(d.y) - q.x0) / (q.x1 - q.x0 || 1)) : 0)
            .duration(animate ? 250 : 0).attr('opacity', 0.3);
          q.lab.transition().delay(animate ? D * 0.8 : 0).duration(animate ? 300 : 0)
            .attr('opacity', 1);
        } else {
          q.path.transition().duration(animate ? 500 : 0).ease(d3.easeCubicInOut)
            .attr('stroke-dashoffset', q.len);
          q.dots.transition().duration(animate ? 300 : 0).attr('opacity', 0);
          q.lab.transition().duration(animate ? 300 : 0).attr('opacity', 0);
        }
      });
    };
    parts.forEach(q => { q.shown = false; });
    setStage(stage, false);

    // hover: one crosshair, both values
    const hair = root.append('line').attr('stroke', C.ink).attr('stroke-width', 1)
      .attr('y1', M.t).attr('y2', H - M.b).attr('opacity', 0);
    const dN = root.append('circle').attr('r', 4).attr('fill', C.accent).attr('opacity', 0);
    const dG = root.append('circle').attr('r', 4).attr('fill', C.ink).attr('opacity', 0);
    root.append('rect').attr('x', M.l).attr('y', M.t)
      .attr('width', W - M.l - M.r).attr('height', H - M.t - M.b)
      .attr('fill', 'transparent')
      .on('pointermove', ev => {
        const [mx] = d3.pointer(ev);
        const yr = Math.max(FROM, Math.min(TO, Math.round(x.invert(mx))));
        const r = rows.find(q => q.y === yr);
        if (!r) return;
        hair.attr('x1', x(yr)).attr('x2', x(yr)).attr('opacity', 0.3);
        dN.attr('cx', x(yr)).attr('cy', yN(r.n)).attr('opacity', 1);
        dG.attr('cx', x(yr)).attr('cy', r.g != null ? yG(r.g) : -99)
          .attr('opacity', r.g != null ? 1 : 0);
        tip.show(`<b>${yr}</b>` +
          `<div class="t-row"><span>Restaurants</span><span>${fmt(r.n)}</span></div>` +
          (r.g != null
            ? `<div class="t-row"><span>Income per person</span><span>$${fmt(r.g)}</span></div>`
            : ''), ev);
      })
      .on('pointerleave', () => {
        tip.hide();
        hair.attr('opacity', 0); dN.attr('opacity', 0); dG.attr('opacity', 0);
      });
  }

  responsive(host, layout);
  /** Show the first k lines, drawing any that are new. */
  const step = k => { if (k === stage) return; stage = k; setStage(k, !still); };
  const play = () => step(2);
  if (!manual) {
    new IntersectionObserver((es, io) => es.forEach(e => {
      if (e.isIntersecting) { play(); io.disconnect(); }
    }), { threshold: 0.6 }).observe(host);
  }
  if (tableHost) {
    tableView(tableHost, [
      { h: 'Year', get: r => r.y },
      { h: 'Restaurants trading in Seoul', num: 1, get: r => fmt(r.n) },
      { h: 'GNI per person, US$', num: 1, get: r => r.g != null ? fmt(r.g) : '' },
    ], rows, 'Restaurants in Seoul and income per person in Korea');
  }
  return { play, step };
}
