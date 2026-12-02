/* ============================================================
   Every restaurant in Seoul serving one dish, then a zoom into the
   alley the story is about. Plays once when scrolled into view;
   a button replays it, and honours prefers-reduced-motion.
   ============================================================ */
import { C, tip, fmt, el, responsive } from './core.js?v=101';

export async function makeDishCityMap(host, index, slug, opts = {}) {
  const {
    noteHost = null,
    focusDong = null,          // code of the neighbourhood to zoom into
    zoomK = 26,
    ratio = 0.78,
    scrollDriven = false,     // caller drives the zoom with setProgress()
    detail = null,            // a real street map to land on, once zoomed in
  } = opts;

  const [dish, geo, near] = await Promise.all([
    fetch(`data/dish/${slug}.json`).then(r => r.json()),
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
    detail ? fetch(detail).then(r => r.ok ? r.json() : null).catch(() => null)
           : Promise.resolve(null),
  ]);

  const focus = focusDong
    ? dish.clusters.find(c => c.code === focusDong)
    : dish.clusters[0];
  const focusFeat = focus && geo.features.find(f => f.properties.code === focus.code);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label',
      `Map of Seoul showing all ${dish.n} ${dish.en.toLowerCase()} restaurants as dots, `
      + 'shaded where they crowd together. The thickest clusters are '
      + dish.clusters.slice(0, 3).map(c => c.en).join(', ') + '.');
  const gZoom = svg.append('g');
  const gLand = gZoom.append('g');
  const gHeat = gZoom.append('g').attr('pointer-events', 'none');
  const gNear = gZoom.append('g').attr('pointer-events', 'none');
  const gDots = gZoom.append('g');
  const gLab = svg.append('g').attr('pointer-events', 'none');

  let W = 0, H = 0, proj, path, played = false;

  function layout(w) {
    W = Math.max(280, w); H = Math.round(W * ratio);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    proj = d3.geoMercator().fitExtent([[6, 6], [W - 6, H - 6]], geo);
    path = d3.geoPath(proj);

    gLand.selectAll('path.d').data(geo.features, f => f.properties.code)
      .join('path').attr('class', 'd')
      .attr('d', path)
      .attr('fill', f => (focus && f.properties.code === focus.code)
        ? C['accent-2-wash'] : C['paper-2'])
      .attr('stroke', C.paper).attr('stroke-width', 0.4)
      .attr('vector-effect', 'non-scaling-stroke');

    gDots.selectAll('circle.p').data(dish.places).join('circle').attr('class', 'p')
      .attr('cx', d => proj([d.x, d.y])[0])
      .attr('cy', d => proj([d.x, d.y])[1])
      .attr('r', 2.6)
      .attr('fill', C.accent)
      .attr('fill-opacity', 0.62)
      .attr('stroke', 'none')
      .attr('vector-effect', 'non-scaling-stroke')
      .attr('cursor', 'pointer')
      .on('pointerenter', (ev, d) => tip.show(
        `<b>${d.n}</b><br><div style="opacity:.6">${d.a}</div>`, ev))
      .on('pointerleave', () => tip.hide());

    drawHeat();
    drawNear();
    drawLabels(1);
    reset();
  }

  /**
   * Where the shops crowd together, as a density surface. A thousand dots on
   * a city map read as a grey wash; the contours say where the weight is.
   */
  function drawHeat() {
    const pts = dish.places.map(d => proj([d.x, d.y]));
    const dens = d3.contourDensity()
      .x(p => p[0]).y(p => p[1])
      .size([W, H])
      .cellSize(2)
      .bandwidth(Math.max(5, W / 90))
      .thresholds(9)(pts);
    const hi = d3.max(dens, c => c.value) || 1;
    const col = d3.scaleLinear()
      .domain([0, hi])
      .range([C['accent-wash'], C['lq-hi-3']])
      .interpolate(d3.interpolateLab);
    gHeat.selectAll('path').data(dens).join('path')
      .attr('d', d3.geoPath())
      .attr('fill', c => col(c.value))
      .attr('fill-opacity', 0.5)
      .attr('stroke', 'none');
  }

  /** The actual streets and buildings, for the end of the zoom. */
  function drawNear() {
    if (!near) return;
    const line = d3.line();
    const W_ = { motorway: 11, trunk: 11, primary: 9, secondary: 7,
                 tertiary: 5.5, residential: 3.4, unclassified: 3,
                 living_street: 3, pedestrian: 2.4, service: 2, footway: 1.2 };
    gNear.selectAll('path.b').data(near.buildings).join('path').attr('class', 'b')
      .attr('d', b => line(b.p.map(q => proj(q))) + 'Z')
      .attr('fill', C.rule).attr('fill-opacity', 0.5).attr('stroke', 'none');
    gNear.selectAll('path.r').data(near.roads).join('path').attr('class', 'r')
      .attr('d', r => line(r.p.map(q => proj(q))))
      .attr('fill', 'none').attr('stroke', C.paper)
      .attr('stroke-width', r => (W_[r.k] || 2) / 16)
      .attr('stroke-linecap', 'round');
    if (near.arena) {
      gNear.selectAll('path.a').data([near.arena]).join('path').attr('class', 'a')
        .attr('d', a => line(a.p.map(q => proj(q))) + 'Z')
        .attr('fill', C['accent-2']).attr('fill-opacity', 0.75)
        .attr('stroke', 'none');
    }
  }

  /** Cluster labels sit outside the zoom layer so text never scales. */
  function drawLabels(k, hideFocus = false) {
    const at = p => {
      const [x, y] = proj(p);
      if (k === 1 || !focus) return [x, y];
      const [fx, fy] = proj([focus.x, focus.y]);
      return [W / 2 + (x - fx) * k, H / 2 + (y - fy) * k];
    };
    // always label the alley this chapter is about, even if it is not top three
    let tops = dish.clusters.slice(0, 3);
    if (focus && !tops.includes(focus)) tops = tops.concat([focus]);
    // close up the arena carries the name, so the cluster label would repeat it
    if (hideFocus && focus) tops = tops.filter(c => c !== focus);
    const marks = tops.map(c => ({ c, p: at([c.x, c.y]) }))
      .sort((a, b) => a.p[1] - b.p[1]);
    for (let i = 1; i < marks.length; i++)
      if (marks[i].p[1] - marks[i - 1].p[1] < 38)
        marks[i].p = [marks[i].p[0], marks[i - 1].p[1] + 38];

    gLab.selectAll('g.cl').data(marks, m => m.c.code).join(enter => {
      const g = enter.append('g').attr('class', 'cl');
      g.append('circle').attr('r', 4.5).attr('fill', 'none').attr('stroke-width', 1.6);
      g.append('text').attr('class', 'l1').attr('font-weight', 700).attr('font-size', 14.5);
      return g;
    }).each(function (m) {
      const [x, y] = m.p;
      const right = x < W * 0.58;
      const lx = x + (right ? 9 : -9);
      const g = d3.select(this);
      g.select('circle').attr('cx', x).attr('cy', y)
        .attr('stroke', m.c.code === (focus && focus.code) ? C.ink : C.accent);
      g.select('.l1').attr('x', lx).attr('y', y + 4)
        .attr('text-anchor', right ? 'start' : 'end').attr('fill', C.ink)
        .text(m.c.en.replace(/-dong$/, '') || m.c.ko);
    });
  }

  /**
   * Cross-fade the two readings of the same map: the density surface belongs
   * to the whole city, the streets and the arena only make sense close up.
   */
  function applyZoom(k, e) {
    gDots.selectAll('circle.p')
      .attr('r', 2.6 / Math.pow(k, 0.9))
      .attr('fill-opacity', 0.62 + 0.38 * e);
    gHeat.attr('opacity', Math.max(0, 1 - e / 0.3));
    const nearOn = Math.max(0, Math.min(1, (e - 0.45) / 0.35));
    gNear.attr('opacity', nearOn);
    gLand.attr('opacity', 1 - 0.75 * nearOn);
    drawLabels(k, nearOn > 0.4);
    drawArena(k, nearOn);
  }

  /** The arena, named on the map, once the map is close enough to show it. */
  function drawArena(k, on) {
    const a = near && near.arena;
    const show = a && on > 0.2 && focus;
    const data = show ? [a] : [];
    gLab.selectAll('g.arena').data(data).join(enter => {
      const g = enter.append('g').attr('class', 'arena');
      g.append('text').attr('font-weight', 700).attr('font-size', 14.5)
        .attr('text-anchor', 'middle').attr('fill', C.ink);
      return g;
    }).each(function (d) {
      const xs = d.p.map(q => proj(q)[0]), ys = d.p.map(q => proj(q)[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = Math.min(...ys);
      const [fx, fy] = proj([focus.x, focus.y]);
      d3.select(this).attr('opacity', on)
        .select('text')
        .attr('x', W / 2 + (cx - fx) * k)
        .attr('y', H / 2 + (cy - fy) * k - 9)
        .text(d.n);
    });
  }

  function reset() {
    gZoom.attr('transform', null);
    applyZoom(1, 0);
  }

  /** Set the zoom directly, 0 = all of Seoul, 1 = the alley. */
  function setProgress(t) {
    if (!focus || !proj) return;
    const e = d3.easeCubicInOut(Math.max(0, Math.min(1, t)));
    const k = 1 + (zoomK - 1) * e;
    const [fx, fy] = proj([focus.x, focus.y]);
    gZoom.attr('transform',
      `translate(${W / 2},${H / 2}) scale(${k}) translate(${-fx},${-fy})`);
    applyZoom(k, e);
  }

  function play() {
    if (!focus) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const [fx, fy] = proj([focus.x, focus.y]);
    if (reduce) {
      gZoom.attr('transform',
        `translate(${W / 2},${H / 2}) scale(${zoomK}) translate(${-fx},${-fy})`);
      applyZoom(zoomK, 1);
      return;
    }
    gZoom.transition().delay(900).duration(2200).ease(d3.easeCubicInOut)
      .attrTween('transform', () => t => {
        const k = 1 + (zoomK - 1) * t;
        applyZoom(k, t);
        return `translate(${W / 2},${H / 2}) scale(${k}) translate(${-fx},${-fy})`;
      });
  }

  if (noteHost) {
    noteHost.innerHTML =
      `<span class="fig-title">All ${fmt(dish.n)} ${dish.en.toLowerCase()}`
      + ' restaurants in Seoul</span>';
  }

  responsive(host, layout);
  if (!scrollDriven) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !played) { played = true; play(); }
    }), { rootMargin: '0px 0px -25% 0px' });
    io.observe(host);
  }

  return { dish, play, reset, setProgress };
}
