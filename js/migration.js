/* ============================================================
   The Korean peninsula, tracing the move from 평안도 to 장충동.
   Plays when scrolled into view: the arc draws, then the map zooms
   into Jangchung-dong. Honours prefers-reduced-motion.
   ============================================================ */
import { C } from './core.js?v=119';

const PYONGAN = [125.55, 39.45];        // between North and South Pyongan
const JANGCHUNG = [127.0055, 37.5585];
const ZOOM_K = 26;                      // far enough in that Seoul fills the frame
const JANGCHUNG_CODE = '11140580';

export async function makeMigration(host) {
  const [geo, seoul] = await Promise.all([
    fetch('data/korea.geojson').then(r => r.json()),
    fetch('data/seoul_dongs.geojson').then(r => r.json()).catch(() => null),
  ]);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label', 'Map of the Korean peninsula tracing the route from Pyongan Province, now in North Korea, to Jangchung-dong in Seoul.');
  // the zoom layer is transformed; labels stay outside it so text never scales
  const gZoom  = svg.append('g');
  const gLand  = gZoom.append('g');
  const gSeoul = gZoom.append('g');
  const gArc   = gZoom.append('g');
  const gPts   = gZoom.append('g');
  const gLab   = svg.append('g');

  let W = 0, H = 0, proj, path, played = false, a = [0, 0], b = [0, 0];

  function layout() {
    W = Math.max(240, Math.min(host.clientWidth || 360, 440));
    H = Math.round(W * 1.22);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    proj = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], geo);
    path = d3.geoPath(proj);
    a = proj(PYONGAN); b = proj(JANGCHUNG);

    const p = gLand.selectAll('path.prov').data(geo.features);
    p.enter().append('path').attr('class', 'prov').merge(p)
      .attr('d', path)
      .attr('stroke', C.paper).attr('stroke-width', 0.6)
      .attr('vector-effect', 'non-scaling-stroke')
      .attr('fill', d => d.properties.region === 'pyongan' ? C['accent-2']
                       : d.properties.region === 'seoul'   ? C.accent
                       : C['paper-2']);

    // Seoul's neighbourhoods, revealed only once we zoom in
    if (seoul) {
      const s = gSeoul.selectAll('path.dong').data(seoul.features);
      s.enter().append('path').attr('class', 'dong').merge(s)
        .attr('d', path)
        .attr('fill', d => d.properties.code === JANGCHUNG_CODE
                           ? C.accent : C['paper-2'])
        .attr('stroke', 'rgba(23,21,15,0.35)')
        .attr('stroke-width', 1)
        .attr('vector-effect', 'non-scaling-stroke');
      gSeoul.attr('opacity', 0);
    }

    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const cx = mx - dy * 0.32, cy = my + dx * 0.32;
    gArc.selectAll('path.arc').data([0]).join('path').attr('class', 'arc')
      .attr('fill', 'none').attr('stroke-linecap', 'round')
      .attr('vector-effect', 'non-scaling-stroke')
      .attr('d', `M${a[0]},${a[1]} Q${cx},${cy} ${b[0]},${b[1]}`)
      .attr('stroke', C.ink).attr('stroke-width', 1.6);

    gPts.selectAll('circle.ep').data([a, b]).join('circle').attr('class', 'ep')
      .attr('cx', d => d[0]).attr('cy', d => d[1])
      .attr('r', (d, i) => i ? 4.5 : 4)
      .attr('fill', (d, i) => i ? C.accent : C['accent-2'])
      .attr('stroke', C.paper).attr('stroke-width', 1.5);

    drawLabels(1);
    reset();
  }

  /** Labels live outside the zoom layer, so we place them by hand. */
  function drawLabels(k) {
    const at = pt => k === 1 ? pt
      : [W / 2 + (pt[0] - b[0]) * k, H / 2 + (pt[1] - b[1]) * k];
    const labs = [
      { id: 'py', p: at(a), en: 'Pyongan Province', ko: '평안도', dy: -14 },
      { id: 'jc', p: at(b), en: 'Jangchung-dong',  ko: '장충동',  dy: 20 },
    ];
    const lg = gLab.selectAll('g.lb').data(labs, d => d.id).join(enter => {
      const g = enter.append('g').attr('class', 'lb');
      g.append('text').attr('class', 'l-en').attr('font-weight', 600)
        .attr('font-size', 14).attr('text-anchor', 'middle');
      g.append('text').attr('class', 'l-ko ko').attr('font-size', 12.5)
        .attr('text-anchor', 'middle');
      return g;
    });
    lg.select('.l-en').attr('x', d => d.p[0]).attr('y', d => d.p[1] + d.dy)
      .attr('fill', C.ink).text(d => d.en);
    lg.select('.l-ko').attr('x', d => d.p[0]).attr('y', d => d.p[1] + d.dy + 13)
      .attr('fill', C.muted).text(d => d.ko);
  }

  function reset() {
    const node = gArc.select('path.arc').node();
    if (!node) return;
    const len = node.getTotalLength();
    gArc.select('path.arc')
      .attr('stroke-dasharray', `${len} ${len}`).attr('stroke-dashoffset', len);
    gZoom.attr('transform', null);
    gSeoul.attr('opacity', 0);
    gLand.attr('opacity', 1);
    gArc.attr('opacity', 1);
    gPts.attr('opacity', 1);
    gPts.selectAll('circle.trav').remove();
    gLab.selectAll('g.lb').attr('opacity', 1);
    drawLabels(1);
  }

  function play() {
    const node = gArc.select('path.arc').node();
    if (!node) return;
    const len = node.getTotalLength();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduce) {                       // no motion: show the end state
      gArc.select('path.arc').attr('stroke-dashoffset', 0);
      return;
    }

    const drawMs = 1900, holdMs = 450, zoomMs = 1500;

    gArc.select('path.arc')
      .attr('stroke-dashoffset', len)
      .transition().duration(drawMs).ease(d3.easeCubicInOut)
      .attr('stroke-dashoffset', 0);

    const dot = gPts.append('circle').attr('class', 'trav')
      .attr('r', 4.5).attr('fill', C.ink)
      .attr('stroke', C.paper).attr('stroke-width', 1.5);
    dot.transition().duration(drawMs).ease(d3.easeCubicInOut)
      .attrTween('cx', () => t => node.getPointAtLength(t * len).x)
      .attrTween('cy', () => t => node.getPointAtLength(t * len).y)
      .on('end', () => dot.transition().duration(250).attr('r', 0).remove());

    // then zoom in on Jangchung-dong
    gZoom.transition().delay(drawMs + holdMs).duration(zoomMs).ease(d3.easeCubicInOut)
      .attrTween('transform', () => t => {
        const k = 1 + (ZOOM_K - 1) * t;
        drawLabels(k);
        return `translate(${W / 2},${H / 2}) scale(${k}) translate(${-b[0]},${-b[1]})`;
      });
    // once Seoul's own neighbourhoods are legible, drop the province layer back
    gSeoul.transition().delay(drawMs + holdMs + zoomMs * 0.40)
      .duration(zoomMs * 0.60).attr('opacity', 1);
    // the province outlines are drawn for the peninsula; they are too coarse
    // to sit under Seoul's own boundaries, so they leave entirely, and so
    // does the arc, which at this zoom is only a line across the city
    gLand.transition().delay(drawMs + holdMs + zoomMs * 0.40)
      .duration(zoomMs * 0.60).attr('opacity', 0);
    gArc.transition().delay(drawMs + holdMs + zoomMs * 0.30)
      .duration(zoomMs * 0.50).attr('opacity', 0);
    // the endpoint dots live inside the zoom layer, so they would balloon with
    // it — hand the job over to the highlighted neighbourhood instead
    gPts.transition().delay(drawMs + holdMs).duration(zoomMs * 0.45).attr('opacity', 0);
    gLab.selectAll('g.lb').filter(d => d.id === 'py')
      .transition().delay(drawMs + holdMs).duration(zoomMs * 0.5).attr('opacity', 0);
  }

  layout();
  new ResizeObserver(() => { layout(); if (played) play(); }).observe(host);

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !played) { played = true; setTimeout(play, 300); }
  }), { rootMargin: '0px 0px -25% 0px' });
  io.observe(host);

  return { play, replay: () => { reset(); play(); } };
}
