/* Restaurants per 100,000 people: Seoul against Tokyo, New York and Paris.
   World Cities Culture Forum, 2022 (Seoul's figure is Statistics Korea's,
   2019). The bars grow in when the card that cites them arrives. */
import { C } from './core.js?v=151';

const ROWS = [
  { city: 'Seoul', v: 1256 }, { city: 'Tokyo', v: 994 },
  { city: 'New York', v: 310 }, { city: 'Paris', v: 307 },
];

export function makeCompare(host) {
  if (!host) return null;
  host.innerHTML = '<p class="fig-title">Restaurants per 100,000 people</p>';
  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label', 'Restaurants per 100,000 people: Seoul 1,256, Tokyo 994, New York 310, Paris 307.');
  let shown = false, W = 0;

  function layout() {
    W = host.clientWidth || 600;
    const lab = Math.min(120, W * 0.24), rowH = Math.max(44, Math.min(64, W * 0.08)), barH = rowH * 0.56;
    const H = ROWS.length * rowH + 8;
    const x = d3.scaleLinear().domain([0, 1300]).range([0, W - lab - 70]);
    svg.attr('viewBox', `0 0 ${W} ${H}`).attr('width', W).attr('height', H);
    const g = svg.selectAll('g.r').data(ROWS).join(enter => {
      const n = enter.append('g').attr('class', 'r');
      n.append('text').attr('class', 'c');
      n.append('rect').attr('class', 'b').attr('rx', 2);
      n.append('text').attr('class', 'v');
      return n;
    }).attr('transform', (d, i) => `translate(0,${i * rowH + 4})`);
    g.select('.c').attr('x', lab - 14).attr('y', barH / 2 + 6).attr('text-anchor', 'end')
      .attr('font-family', 'var(--display)').attr('font-size', 17).attr('font-weight', d => d.city === 'Seoul' ? 800 : 600)
      .attr('fill', C['content-primary']).text(d => d.city);
    g.select('.b').attr('x', lab).attr('height', barH)
      .attr('fill', d => d.city === 'Seoul' ? C.accent : C['mark-comparison'])
      .attr('width', d => (shown ? x(d.v) : 0));
    g.select('.v').attr('y', barH / 2 + 6).attr('font-family', 'var(--display)')
      .attr('font-size', 16).attr('font-weight', 700).attr('fill', d => d.city === 'Seoul' ? C.accent : C['content-secondary'])
      .attr('x', d => lab + (shown ? x(d.v) : 0) + 10).attr('opacity', shown ? 1 : 0)
      .text(d => d3.format(',')(d.v));
    return x;
  }
  let x = layout();
  new ResizeObserver(() => { x = layout(); }).observe(host);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Grow the bars in, or take them back. */
  function show(on) {
    if (on === shown) return;
    shown = on;
    const lab = Math.min(120, W * 0.24);
    const t = svg.transition().duration(still ? 0 : on ? 900 : 300).ease(d3.easeCubicOut);
    svg.selectAll('g.r').each(function (d, i) {
      const n = d3.select(this);
      n.select('.b').transition(t).delay(on && !still ? i * 90 : 0).attr('width', on ? x(d.v) : 0);
      n.select('.v').transition(t).delay(on && !still ? i * 90 : 0)
        .attr('x', lab + (on ? x(d.v) : 0) + 10).attr('opacity', on ? 1 : 0);
    });
  }
  return { show };
}
