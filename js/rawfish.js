/* ============================================================
   Raw fish and the markets that supply it.

   Every raw-fish restaurant in Seoul from the city register; the
   wholesale markets as OpenStreetMap draws them; the expressways and
   rivers from OpenStreetMap; and driving routes from four
   neighbourhoods to their market, from the OSRM router on
   OpenStreetMap's road network. Nothing is drawn by hand.

   The map fills the screen and stays pinned while the steps scroll
   past. Each step frames its own part of the city and draws its routes.
   ============================================================ */
import { C, responsive } from './core.js?v=122';

const STEPS = [
  { show: [], frame: 'city' },
  { show: ['guri'], frame: 'guri' },
  { show: ['noryangjin'], frame: 'noryangjin' },
];

export async function makeRawFish(host) {
  const [d, geo, base] = await Promise.all([
    fetch('data/rawfish.json').then(r => r.json()),
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
    fetch('data/basemap.json').then(r => (r.ok ? r.json() : null)).catch(() => null),
  ]);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .style('overflow', 'hidden').style('display', 'block')
    .attr('aria-label',
      `Map of Seoul with its ${d.shops.length} raw-fish restaurants, the wholesale ` +
      'fish markets, and driving routes from four neighbourhoods to their market.');
  // land runs to every edge: the city sits in a region, not on a card
  const bg = svg.append('rect').attr('fill', C['paper-2']);
  const gMap = svg.append('g');
  const gWater = gMap.append('g');
  const gLand = gMap.append('g');
  const gRoad = gMap.append('g');
  const gShop = gMap.append('g');
  const gMarket = gMap.append('g');
  const gRoute = gMap.append('g');
  const gLab = svg.append('g').attr('pointer-events', 'none');   // never scales

  let W = 0, H = 0, proj = null, step = -1, k = 1, tx = 0, ty = 0;

  // city scale fits Seoul plus Guri's market just past the eastern line
  const cityFit = {
    type: 'FeatureCollection',
    features: geo.features.concat([{ type: 'Feature', geometry: {
      type: 'Point', coordinates: [d.markets.guri.x, d.markets.guri.y] } }]),
  };

  function layout(w) {
    W = Math.max(300, w);
    H = Math.max(360, Math.round(host.getBoundingClientRect().height || window.innerHeight));
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    bg.attr('width', W).attr('height', H);
    proj = d3.geoMercator().fitExtent([[40, 40], [W - 40, H - 40]], cityFit);
    const path = d3.geoPath(proj);
    const line = d3.line().x(p => proj(p)[0]).y(p => proj(p)[1]);

    if (base) {
      gWater.selectAll('path').data(base.water).join('path')
        .attr('d', r => line(r) + 'Z')
        .attr('fill', C.water).attr('stroke', 'none');
    }
    // Seoul's neighbourhoods carry no fill of their own, only their edges,
    // so the river shows through where it crosses them
    gLand.selectAll('path').data(geo.features).join('path')
      .attr('d', path).attr('fill', 'none')
      .attr('stroke', C.paper).attr('stroke-width', 0.6)
      .attr('vector-effect', 'non-scaling-stroke');
    if (base) {
      gRoad.selectAll('path').data(base.roads).join('path')
        .attr('d', r => line(r.p))
        .attr('fill', 'none').attr('stroke', C.paper)
        .attr('stroke-width', r => (r.k === 'motorway' ? 2.4 : 1.5))
        .attr('vector-effect', 'non-scaling-stroke')
        .attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round');
    }

    gShop.selectAll('circle').data(d.shops).join('circle')
      .attr('cx', p => proj(p)[0]).attr('cy', p => proj(p)[1])
      .attr('fill', C.accent);

    gMarket.selectAll('path').data(Object.values(d.markets)).join('path')
      .attr('d', m => line(m.p) + 'Z')
      .attr('fill', C.ink).attr('stroke', C.ink).attr('stroke-width', 1)
      .attr('vector-effect', 'non-scaling-stroke');

    gRoute.selectAll('path').data(d.origins).join('path')
      .attr('d', o => line(o.p))
      .attr('fill', 'none').attr('stroke', C.ink).attr('stroke-width', 3)
      .attr('stroke-linecap', 'round').attr('stroke-linejoin', 'round')
      .attr('vector-effect', 'non-scaling-stroke');

    const s = step < 0 ? 0 : step;
    step = -1;
    go(s, false);
  }

  /** The zoom that puts a step's routes, or the whole city, in frame. */
  function frameFor(i) {
    const f = STEPS[i].frame;
    if (f === 'city') return { k: 1, tx: 0, ty: 0 };
    const os = d.origins.filter(o => o.market === f);
    const ps = os.flatMap(o => o.p.map(p => proj(p)))
      .concat([proj([d.markets[f].x, d.markets[f].y])]);
    const [x0, x1] = d3.extent(ps, p => p[0]), [y0, y1] = d3.extent(ps, p => p[1]);
    // leave the right third clear for the step card on a wide screen
    const right = W > 900 ? W * 0.36 : 40;
    const padX = 130, padY = 130;
    const kk = Math.min(5, (W - right - padX * 2) / (x1 - x0 || 1),
                           (H - padY * 2) / (y1 - y0 || 1));
    const cx = (W - right) / 2;
    return { k: kk, tx: cx - kk * (x0 + x1) / 2, ty: H / 2 - kk * (y0 + y1) / 2 };
  }

  const at = p => { const [x, y] = proj(p); return [tx + k * x, ty + k * y]; };

  function paintAt(kk, xx, yy) {
    k = kk; tx = xx; ty = yy;
    gMap.attr('transform', `translate(${tx},${ty}) scale(${k})`);
    gShop.selectAll('circle').attr('r', 2.1 / Math.sqrt(k));
    labels();
  }

  function labels() {
    const on = STEPS[Math.max(0, step)].show;
    const L = [];
    for (const [key, m] of Object.entries(d.markets)) {
      L.push({ id: 'm-' + key, x: m.x, y: m.y, t: m.en, sub: '', kind: 'mk',
               dim: on.length > 0 && !on.includes(key) });
    }
    for (const o of d.origins) {
      if (!on.includes(o.market)) continue;
      // the label goes on the side the route does not leave from
      const [ox, oy] = proj([o.x, o.y]);
      const [qx, qy] = proj(o.p[Math.min(o.p.length - 1, 3)]);
      const side = Math.abs(qx - ox) > Math.abs(qy - oy)
        ? (qx > ox ? 'left' : 'right') : (qy < oy ? 'below' : 'above');
      L.push({ id: 'o-' + o.code, x: o.x, y: o.y, t: o.en, side,
               sub: `${o.km} km, ${o.min} min by car`, kind: 'or' });
    }
    gLab.selectAll('g.l').data(L, l => l.id).join(
      enter => {
        const g = enter.append('g').attr('class', 'l');
        g.append('circle');
        g.append('text').attr('class', 't1');
        g.append('text').attr('class', 't2');
        return g;
      },
      update => update,
      exit => exit.remove(),
    ).each(function (l) {
      const [x, y] = at([l.x, l.y]);
      const g = d3.select(this).attr('opacity', l.dim ? 0.3 : 1);
      // markets are named above their building; neighbourhoods to the side
      const mk = l.kind === 'mk';
      let sd = mk ? 'above' : l.side;
      // a side label that would run off the screen goes underneath instead
      const room = 14 + 8.6 * Math.max(l.t.length, l.sub.length);
      if ((sd === 'left' && x - room < 8) || (sd === 'right' && x + room > W - 8)) sd = 'below';
      const lx = sd === 'left' ? x - 12 : sd === 'right' ? x + 12 : x;
      const ly = sd === 'above' ? y - (mk ? 14 : 30) : sd === 'below' ? y + 24 : y + 5;
      const anchor = sd === 'left' ? 'end' : sd === 'right' ? 'start' : 'middle';
      g.select('circle').attr('cx', x).attr('cy', y)
        .attr('r', mk ? 0 : 5)
        .attr('fill', C.paper).attr('stroke', C.ink).attr('stroke-width', 2);
      const halo = s => s.attr('stroke', C['paper-2']).attr('stroke-width', 5)
        .attr('stroke-linejoin', 'round').attr('paint-order', 'stroke');
      g.select('.t1').attr('x', lx).attr('y', ly).attr('text-anchor', anchor)
        .attr('font-size', 16).attr('font-weight', 700).attr('fill', C.ink)
        .call(halo).text(l.t);
      g.select('.t2').attr('x', lx).attr('y', ly + 18).attr('text-anchor', anchor)
        .attr('font-size', 14).attr('font-weight', 500).attr('fill', C['ink-2'])
        .call(halo).text(l.sub);
    });
  }

  /** Move to a step: reframe, then draw that step's routes along the road. */
  function go(i, animate = true) {
    if (!proj || i === step) return;
    step = i;
    const on = STEPS[i].show;
    const f = frameFor(i);
    const D = animate ? 1200 : 0;

    gShop.selectAll('circle').transition().duration(D)
      .attr('fill-opacity', on.length ? 0.4 : 0.65);

    const k0 = k, x0 = tx, y0 = ty;
    if (animate) {
      svg.transition('frame').duration(D).ease(d3.easeCubicInOut)
        .tween('frame', () => t => paintAt(k0 + (f.k - k0) * t,
                                          x0 + (f.tx - x0) * t, y0 + (f.ty - y0) * t));
    } else {
      paintAt(f.k, f.tx, f.ty);
    }

    // The strokes do not scale with the zoom, so their dash pattern is in
    // screen pixels: the dash has to be the path's length at the final zoom,
    // or the line ends up drawn in pieces
    gRoute.selectAll('path').each(function (o) {
      const p = d3.select(this).interrupt();
      const show = on.includes(o.market);
      if (!show) { p.attr('opacity', 0).attr('stroke-dasharray', null); return; }
      const len = this.getTotalLength() * f.k + 4;
      p.attr('opacity', 1)
        .attr('stroke-dasharray', `${len} ${len}`).attr('stroke-dashoffset', len)
        .transition().delay(D * 0.85).duration(animate ? 1500 : 0)
        .ease(d3.easeCubicInOut).attr('stroke-dashoffset', 0)
        .on('end', function () { d3.select(this).attr('stroke-dasharray', null); });
    });
    labels();
  }

  // the map is the pinned graphic, so it is as tall as the screen
  host.style.height = '100svh';
  responsive(host, layout);
  window.addEventListener('resize', () => { if (proj) layout(host.getBoundingClientRect().width); });
  return { go, d };
}
