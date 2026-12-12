/* The opening: one pinned map.

   It starts on the whole world at night, with flights into Seoul moving
   along their great circles. As the reader scrolls it zooms, without a cut,
   to Seoul: the coastline sharpens from Natural Earth's 1:50m to its 1:10m
   land, and the city comes in as one solid shape, where every flight ends at
   its edge. On the last line VisitSeoul TV's film plays inside that shape,
   from 0:23.

   Everything is projected once, at the scale that fits the world, and the
   zoom is a canvas transform on top, so no outline is ever re-projected at
   a scale where it could clip inside out. */

import { C, rgb } from './core.js?v=150';
import { seoulPath } from './seoulshape.js?v=150';

const VIDEO = 'tli25GoI8yg', VIDEO_START = 23;
// cities with direct flights to Seoul (Incheon), as [lon, lat]
const CITIES = [
  [139.78, 35.55], [135.24, 34.43], [130.45, 33.59], [141.69, 42.78], [116.58, 40.08],
  [121.81, 31.14], [113.92, 22.31], [121.23, 25.08], [100.75, 13.69], [103.99, 1.36],
  [121.02, 14.51], [105.81, 21.22], [106.66, 10.82], [108.2, 16.05], [106.66, -6.13],
  [101.71, 2.74], [77.1, 28.56], [106.82, 47.65], [132.15, 43.4], [144.8, 13.48],
  [151.18, -33.94], [174.79, -37.01], [-118.41, 33.94], [-122.38, 37.62], [-122.31, 47.45],
  [-123.18, 49.19], [-73.78, 40.64], [-87.9, 41.98], [-84.43, 33.64], [-79.63, 43.68],
  [-157.92, 21.32], [-0.45, 51.47], [2.55, 49.01], [8.57, 50.04], [4.76, 52.31],
  [28.75, 41.26], [55.36, 25.25], [12.25, 41.8], [-3.57, 40.47], [24.96, 60.32],
  [14.26, 50.1], [37.41, 55.97], [51.61, 25.27], [115.17, -8.75], [120.38, 36.27],
  [113.31, 23.39], [104.44, 30.58], [108.75, 34.45], [126.25, 45.62], [123.48, 41.64],
  [130.97, 34.05], [136.81, 34.86], [127.65, 26.2], [114.21, 22.53], [112.94, 28.19],
];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (k, a, b) => {           // 0 below a, 1 above b, eased, on a log scale
  const t = clamp((Math.log(k) - Math.log(a)) / (Math.log(b) - Math.log(a)));
  return t * t * (3 - 2 * t);
};

// filled from the tokens once the page has read them; see design/DESIGN.md
const COL = {};

export async function makeOpening(section) {
  if (!section) return;
  Object.assign(COL, {
    sea:   C['surface-film'],  land:   C['map-land-night'], coast: C['map-coast'],
    seoul: C['map-seoul-lit'], edge:   C['map-seoul-edge'],
    paper: C['surface-page'],  paper2: C['surface-raised'],
    arc:   C['map-arc'],       trail:  rgb('map-trail'),
  });
  const stage = section.querySelector('.open-stage');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');

  const videoBox = stage.querySelector('.open-video');
  const zoomer = section.querySelector('.open-zoom');
  const last = section.querySelector('.open-last');
  const settler = section.querySelector('.open-settle');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const get = u => fetch(u).then(r => r.json());
  const [world, geo] = await Promise.all([
    get('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json'),
    get('data/seoul_dongs.geojson'),
  ]);
  // Antarctica is left out: no route goes near it
  const landOf = topo => {
    const f = topojson.feature(topo, topo.objects.land);
    const polys = (f.geometry || f.features[0].geometry).coordinates
      .filter(poly => d3.max(poly[0], p => p[1]) > -60)
      .map(poly => d3.geoArea({ type: 'Polygon', coordinates: poly }) > 2 * Math.PI
        ? poly.map(r => r.slice().reverse()) : poly);
    return { type: 'MultiPolygon', coordinates: polys };
  };
  const land50 = landOf(world);
  let land10 = null;
  // the fine coastline is 3 MB, so it comes after the page is up
  get('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-10m.json')
    .then(t => { land10 = landOf(t); build(); draw(); }).catch(() => {});

  // Each flight follows the great circle towards the middle of Seoul and ends
  // where that circle crosses the city's boundary, found by halving the last
  // 30 km until it is within a few metres.
  const centre = d3.geoCentroid(geo);
  const boxes = geo.features.map(f => d3.geoBounds(f));
  const inSeoul = q => geo.features.some((f, i) => {
    const [[x0, y0], [x1, y1]] = boxes[i];
    return q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1 && d3.geoContains(f, q);
  });
  const routes = CITIES.map((c, i) => {
    const gc = d3.geoInterpolate(c, centre);
    const km = d3.geoDistance(c, centre) * 6371;
    let lo = Math.max(0, 1 - 30 / km), hi = 1;
    for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; inSeoul(gc(m)) ? hi = m : lo = m; }
    const n = Math.max(40, Math.round(km / 50));
    return { i, km, pts: d3.range(0, n + 1).map(j => gc(hi * j / n)),
      phase: (i * 0.6180339) % 1, dur: 5200 + km * 0.55 };
  });
  const [[sx0, sy0], [sx1, sy1]] = d3.geoBounds(geo);
  const SEOUL_VIEW = [[sx0, sy0], [sx1, sy1]];

  const proj = d3.geoEqualEarth().rotate([-150, 0]);
  let W = 0, H = 0, dpr = 1;
  let P = {}, lines = [], cams = null, hand = null;

  function build() {
    const path2 = f => { const p = new Path2D(); d3.geoPath(proj, p)(f); return p; };
    P.land50 = path2(land50);
    if (land10) P.land10 = path2(land10);
    P.seoul = seoulPath(geo, proj);
    lines = routes.map(r => r.pts.map(c => proj(c)));
  }

  /** The handoff: the restaurant map's Seoul (Mercator, fitted to its canvas)
      and this map's Seoul, as boxes; the settle maps one onto the other.
      Measured lazily, since that map may not be laid out yet. */
  function measureHand() {
    const host = document.querySelector('#raw-map canvas'), st = document.querySelector('#city .beats-stage');
    if (!host || !st) return null;
    const hr = host.getBoundingClientRect(), sr = st.getBoundingClientRect();
    const cw = hr.width, ch = hr.height;
    if (!(cw > 0 && ch > 0)) return null;
    const merc = d3.geoMercator().fitExtent([[10, 10], [cw - 10, ch - 10]], geo);
    const [[m0, n0], [m1, n1]] = d3.geoPath(merc).bounds(geo);
    const [[e0, f0], [e1, f1]] = d3.geoPath(proj).bounds(geo);
    const ox = hr.left - sr.left, oy = hr.top - sr.top;
    const kx = (m1 - m0) / (e1 - e0), ky = (n1 - n0) / (f1 - f0);
    return { kx, ky, tx: ox + m0 - kx * e0, ty: oy + n0 - ky * f0 };
  }

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    const tall = H > W * 1.1;
    // the land runs edge to edge across the screen; the sea fills the rest
    proj.fitExtent(tall ? [[0, H * 0.24], [W, H * 0.62]] : [[0, 0], [W, H]], land50);
    if (!tall) {
      // then grown until the land covers the screen both ways, edges cropped
      const [[x0, y0], [x1, y1]] = d3.geoPath(proj).bounds(land50);
      const grow = Math.max(W / (x1 - x0), H / (y1 - y0));
      const [tx0, ty0] = proj.translate(), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      proj.scale(proj.scale() * grow)
        .translate([W / 2 + (tx0 - cx) * grow, H / 2 + (ty0 - cy) * grow]);
    }
    P = {}; build();
    // two cameras, as [centre x, centre y, width seen], in the world's pixels
    const a = proj(SEOUL_VIEW[0]), b = proj(SEOUL_VIEW[1]);
    const sw = Math.abs(b[0] - a[0]), sh = Math.abs(b[1] - a[1]);
    // Seoul ends up filling most of the screen, with room for the words
    const seeW = Math.max(sw / 0.7, sh / 0.72 * (W / H));
    cams = {
      world: [W / 2, H / 2, W],
      seoul: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, seeW],
    };
    cams.path = d3.interpolateZoom(cams.world, cams.seoul);
    hand = null;
    draw();
  }

  /** How far the closing settle is, 0 to 1: from the spacer entering the
      screen to its top reaching the top, where the restaurant map pins. */
  function settleT() {
    if (!settler) return 0;
    const r = settler.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh - r.top) / vh);
  }

  /** How far Seoul has stepped aside for the film, from the last line's place. */
  function asideT() {
    const r = last.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh * 0.95 - r.top) / (vh * 0.45));
  }

  /** Where the zoom is, 0 on the world to 1 on Seoul, from the scroll. */
  function zoomT() {
    const r = zoomer.getBoundingClientRect(), vh = window.innerHeight;
    return clamp((vh * 0.55 - r.top) / Math.max(1, r.height));
  }

  let clock = 0, vid = 0, vidWant = 0;
  function draw() {
    if (!cams) return;
    const t = d3.easeCubicInOut(zoomT());
    const [cx, cy, w] = cams.path(t);
    const k0 = W / w;
    // the settle: the camera eases from Seoul in view to Seoul exactly where
    // the restaurant map draws it, and the night turns to paper
    if (!hand && settleT() > 0) hand = measureHand();
    const st = hand ? d3.easeCubicInOut(settleT()) : 0;
    // on the film's line Seoul steps aside, to the right (or down, on a
    // phone), smaller, and the film fills the screen behind it
    const sh = d3.easeCubicInOut(asideT());
    const tall = H > W * 1.1;
    const sc = 1 - (tall ? 0.18 : 0.3) * sh;
    const dx = tall ? 0 : W * 0.25 * sh, dy = tall ? H * 0.2 * sh : 0;
    const ka = k0 * sc;
    const txa = W / 2 + sc * ((W / 2 - k0 * cx) - W / 2) + dx;
    const tya = H / 2 + sc * ((H / 2 - k0 * cy) - H / 2) + dy;
    const kx = ka + ((hand ? hand.kx : ka) - ka) * st, ky = ka + ((hand ? hand.ky : ka) - ka) * st;
    const tx = txa + ((hand ? hand.tx : txa) - txa) * st;
    const ty = tya + ((hand ? hand.ty : tya) - tya) * st;
    const k = (kx + ky) / 2;
    const px = v => v / k;
    const night = 1 - clamp(st / 0.6);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    // the night (and later the paper) lifts away while the film plays behind
    ctx.globalAlpha = 1 - vid * night;
    ctx.fillStyle = d3.interpolateRgb(COL.paper, COL.sea)(night); ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.setTransform(dpr * kx, 0, 0, dpr * ky, dpr * tx, dpr * ty);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    // land: the coarse coastline gives way to the fine one as it nears
    const fine = P.land10 ? smooth(k, 5, 14) : 0;
    ctx.fillStyle = COL.land; ctx.strokeStyle = COL.coast; ctx.lineWidth = px(0.7);
    const ground = night * (1 - vid);
    if (fine < 1) { ctx.globalAlpha = (1 - fine) * ground; ctx.fill(P.land50); ctx.stroke(P.land50); }
    if (fine > 0) { ctx.globalAlpha = fine * ground; ctx.fill(P.land10); ctx.stroke(P.land10); }
    ctx.globalAlpha = 1;

    // Seoul, as one solid shape with a fine edge
    const city = smooth(k, 14, 70);
    if (city > 0) {
      ctx.globalAlpha = city;
      ctx.fillStyle = d3.interpolateRgb(COL.paper2, COL.seoul)(night); ctx.fill(P.seoul);
      ctx.globalAlpha = city * night * (1 - sh);
      ctx.strokeStyle = COL.edge; ctx.lineWidth = px(1.6); ctx.stroke(P.seoul);
    }

    // flights: each great circle faintly, and a glowing trail flying it in
    ctx.globalCompositeOperation = 'lighter';
    // the routes leave as Seoul steps aside
    const fade = (1 - sh) * night;
    if (fade <= 0.001) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; return; }
    ctx.globalAlpha = fade;
    ctx.strokeStyle = COL.arc; ctx.lineWidth = px(0.8);
    for (const pts of lines) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.stroke();
    }
    const [r0, g0, b0] = COL.trail;
    routes.forEach((r, i) => {
      const pts = lines[i], n = pts.length - 1;
      const u = still ? 0.82 : ((clock / r.dur) + r.phase) % 1;
      const head = u * n, tail = Math.max(0, head - n * 0.22);
      const STEPS = 10;
      for (let s = 0; s < STEPS; s++) {
        const a0 = tail + (head - tail) * (s / STEPS), a1 = tail + (head - tail) * ((s + 1) / STEPS);
        const p0 = at(pts, a0), p1 = at(pts, a1);
        ctx.strokeStyle = `rgba(${r0},${g0},${b0},${(0.85 * (s + 1) / STEPS) ** 1.6})`;
        ctx.lineWidth = px(0.6 + 1.2 * (s + 1) / STEPS);
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
      const h = at(pts, head);
      ctx.fillStyle = `rgba(${r0},${g0},${b0},0.22)`;
      ctx.beginPath(); ctx.arc(h[0], h[1], px(4.5), 0, 6.283); ctx.fill();
      ctx.fillStyle = C['content-on-film'];
      ctx.beginPath(); ctx.arc(h[0], h[1], px(1.5), 0, 6.283); ctx.fill();
      // the city it left from
      ctx.fillStyle = C['map-origin'];
      ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], px(1.3), 0, 6.283); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  // a point a fractional index along a projected route
  function at(pts, f) {
    const i = Math.min(pts.length - 2, Math.floor(f)), d = f - i;
    return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * d, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * d];
  }

  /* ---- the film: starts at 0:23 on the last line, pauses when it leaves -- */
  let player = null, ready = false;
  const makePlayer = () => {
    if (player || !window.YT || !window.YT.Player) return;
    player = new YT.Player(section.querySelector('#open-yt'), {
      host: 'https://www.youtube-nocookie.com', videoId: VIDEO,
      playerVars: { autoplay: 0, mute: 1, controls: 0, playsinline: 1, rel: 0, start: VIDEO_START,
        modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0 },
      events: {
        onReady: () => { ready = true; player.mute(); if (vidWant) play(); },
        // loop the excerpt from 0:23 rather than from the start
        onStateChange: e => { if (e.data === 0) { player.seekTo(VIDEO_START, true); player.playVideo(); } },
      },
    });
  };
  if (window.YT && window.YT.Player) makePlayer();
  else {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); makePlayer(); };
  }
  let started = false;
  function play() {
    if (!ready) return;
    if (!started) { player.seekTo(VIDEO_START, true); started = true; }
    player.playVideo();
  }
  function pause() { if (ready) player.pauseVideo(); }

  function step() {
    const want = last.getBoundingClientRect().top < window.innerHeight * 0.7 && zoomT() >= 0.98
      && settleT() < 0.5 ? 1 : 0;
    if (want !== vidWant) { vidWant = want; want ? play() : pause(); videoBox.classList.toggle('on', !!want); }
  }

  /* ---- the loop: runs while the opening is on screen ------------------ */
  let raf = 0, on = true;
  const loop = now => {
    raf = 0;
    clock = now;
    vid += (vidWant - vid) * 0.08; if (Math.abs(vid - vidWant) < 0.002) vid = vidWant;
    step(); draw();
    if (on && (!still || Math.abs(vid - vidWant) > 0)) raf = requestAnimationFrame(loop);
  };
  new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    if (on && !raf) raf = requestAnimationFrame(loop);
    if (!on) pause();
  }).observe(section);
  window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
  new ResizeObserver(size).observe(stage);
  size();
}
