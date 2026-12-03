/* ============================================================
   Itaewon at street level: the roads, every restaurant trading on
   them, and a pin for each place in the photographs. The pin for
   the photograph you are looking at is the one that lights up.
   ============================================================ */
import { C, responsive } from './core.js?v=127';

const ROAD_W = { motorway: 3.4, trunk: 3.4, primary: 2.6, secondary: 2.0,
                 tertiary: 1.5, residential: 0.9, unclassified: 0.8,
                 pedestrian: 0.8, living_street: 0.8 };

export async function makeItaewonMap(host, pins, opts = {}) {
  const { ratio = 0.72 } = opts;
  const [data, streets] = await Promise.all([
    fetch('data/itaewon.json').then(r => r.json()),
    fetch('data/streets_itaewon.json').then(r => r.json()),
  ]);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .style('overflow', 'hidden')
    .attr('aria-label',
      `A street map of Itaewon showing all ${data.n} restaurants trading there, ` +
      'with the places in the photographs marked.');
  const gRoad = svg.append('g');
  const gDot = svg.append('g');
  const gPin = svg.append('g').attr('pointer-events', 'none');

  // frame on the restaurants: the roads then run off every edge, the way a
  // street map should, rather than floating in the middle of the paper
  const hull = { type: 'MultiPoint',
                 coordinates: data.places.map(p => [p.x, p.y]) };

  let active = -1, W = 0, H = 0, proj = null;

  function layout(w) {
    W = Math.max(280, w); H = Math.round(W * ratio);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    proj = d3.geoMercator().fitExtent([[14, 14], [W - 14, H - 14]], hull);
    const path = d3.geoPath(proj);

    gRoad.selectAll('path').data(streets.ways).join('path')
      .attr('d', w2 => path({ type: 'LineString', coordinates: w2.p }))
      .attr('fill', 'none')
      .attr('stroke', C.rule)
      .attr('stroke-width', w2 => ROAD_W[w2.k] || 0.8)
      .attr('stroke-linecap', 'round');

    gDot.selectAll('circle').data(data.places).join('circle')
      .attr('cx', p => proj([p.x, p.y])[0])
      .attr('cy', p => proj([p.x, p.y])[1])
      .attr('r', 2)
      .attr('fill', p => p.k ? C.accent : C['lq-hi-1'])
      .attr('fill-opacity', 0.55);

    drawPins();
  }

  function drawPins() {
    if (!proj) return;
    const g = gPin.selectAll('g.pin').data(pins).join(enter => {
      const n = enter.append('g').attr('class', 'pin');
      n.append('circle').attr('class', 'ring').attr('fill', 'none')
        .attr('stroke', C.ink).attr('stroke-width', 1.5);
      n.append('circle').attr('class', 'dot');
      n.append('text').attr('class', 'lab').attr('font-size', 14)
        .attr('font-weight', 700).attr('dy', '0.32em');
      return n;
    });
    g.each(function (p, i) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
        d3.select(this).attr('display', 'none'); return;
      }
      d3.select(this).attr('display', null);
      const [x, y] = proj([p.x, p.y]);
      const on = i === active;
      const right = x < W * 0.62;
      const s = d3.select(this).attr('opacity', active < 0 || on ? 1 : 0.32);
      s.select('.ring').attr('cx', x).attr('cy', y).attr('r', on ? 11 : 0)
        .attr('stroke-opacity', on ? 1 : 0);
      s.select('.dot').attr('cx', x).attr('cy', y).attr('r', on ? 5 : 3.5)
        .attr('fill', on ? C.ink : C.accent);
      s.select('.lab').attr('x', x + (right ? 16 : -16)).attr('y', y)
        .attr('text-anchor', right ? 'start' : 'end')
        .attr('fill', on ? C.ink : C['ink-2'])
        .text(p.kind);
    });
  }

  /** Light the pin for one photograph; -1 shows them all evenly. */
  function setActive(i) {
    if (i === active) return;
    active = i;
    drawPins();
  }

  responsive(host, layout);
  return { setActive, n: data.n };
}
