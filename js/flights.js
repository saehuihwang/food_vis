/* The second page: Seoul, as the opening page drew it, pulls back to the whole
   world, and the routes into Incheon draw in from the cities they leave.
   A muted excerpt of VisitSeoul TV's film plays behind it. */

// Incheon International Airport, and cities with direct flights into it
const ICN = [126.4505, 37.4602];
const CITIES = [
  [139.78, 35.55], [135.24, 34.43], [130.45, 33.59], [141.69, 42.78], [116.58, 40.08],
  [121.81, 31.14], [113.92, 22.31], [121.23, 25.08], [100.75, 13.69], [103.99, 1.36],
  [121.02, 14.51], [105.81, 21.22], [106.66, 10.82], [108.2, 16.05], [106.66, -6.13],
  [101.71, 2.74], [77.1, 28.56], [106.82, 47.65], [132.15, 43.4], [144.8, 13.48],
  [151.18, -33.94], [174.79, -37.01], [-118.41, 33.94], [-122.38, 37.62], [-122.31, 47.45],
  [-123.18, 49.19], [-73.78, 40.64], [-87.9, 41.98], [-84.43, 33.64], [-79.63, 43.68],
  [-157.92, 21.32], [-0.45, 51.47], [2.55, 49.01], [8.57, 50.04], [4.76, 52.31],
  [28.75, 41.26], [55.36, 25.25], [12.25, 41.8], [-3.57, 40.47], [24.96, 60.32],
  [14.26, 50.1], [37.41, 55.97], [51.61, 25.27], [115.17, -8.75],
];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export async function makeFlights(section) {
  if (!section) return;
  const stage = section.querySelector('.fly-stage');
  const canvas = section.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [geo, world] = await Promise.all([
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json').then(r => r.json()),
  ]);
  // Antarctica left out: no route goes near it, and zoomed in close its
  // outline wraps the whole screen and cancels the other land's fill
  const all = topojson.feature(world, world.objects.land);
  const polys = (all.geometry || all.features[0].geometry).coordinates
    .filter(poly => d3.max(poly[0], p => p[1]) > -60);
  const land = { type: 'MultiPolygon', coordinates: polys };
  const seoulC = d3.geoCentroid(geo);
  const routes = CITIES.map((c, i) => ({ i, line: { type: 'LineString', coordinates: d3.range(0, 1.0001, 1 / 48).map(d3.geoInterpolate(c, ICN)) } }));

  // Everything is projected once, at the scale that fits the world, and the
  // zoom is only a canvas scale on top. Re-projecting the world at a scale
  // that fills the screen with Seoul makes the outlines clip inside out.
  let W = 0, H = 0, dpr = 1, K = 1, end = [0, 0], seoulW = [0, 0];
  let landP, seoulP, sphereP, icn, lines = [];
  const proj = d3.geoEqualEarth().rotate([-140, 0]);

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    // how much bigger Seoul is drawn at the start than in the world view
    proj.fitExtent([[W * 0.2, H * 0.18], [W * 0.8, H * 0.82]], geo);
    const s0 = proj.scale();
    // on a tall screen the world sits in the upper half, clear of the words
    proj.fitExtent(H > W ? [[W * 0.03, H * 0.1], [W * 0.97, H * 0.46]] : [[W * 0.03, H * 0.08], [W * 0.97, H * 0.92]], { type: 'Sphere' });
    K = s0 / proj.scale();
    const build = f => { const p = new Path2D(); d3.geoPath(proj, p)(f); return p; };
    landP = build(land); seoulP = build(geo); sphereP = build({ type: 'Sphere' });
    seoulW = proj(seoulC); end = seoulW; icn = proj(ICN);
    lines = routes.map(r => r.line.coordinates.map(c => proj(c)));
    draw();
  }

  /** How far through the section the reader is, 0 to 1. */
  const progress = () => {
    const r = section.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - window.innerHeight));
  };

  let clock = 0;
  function draw() {
    if (!landP) return;
    const p = progress();
    const z = d3.easeCubicInOut(clamp(p / 0.45));            // the zoom out
    const fly = clamp((p - 0.42) / 0.3);                     // the routes drawing in
    const k = Math.exp(Math.log(K) * (1 - z));
    // Seoul starts in the middle of the screen and ends where it falls on the world
    const want = [W / 2 + (end[0] - W / 2) * z, H / 2 + (end[1] - H / 2) * z];
    const tx = want[0] - k * seoulW[0], ty = want[1] - k * seoulW[1];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    const px = v => v / k;                                   // a width in screen pixels
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    // the world comes in as Seoul shrinks into it
    ctx.globalAlpha = clamp(z * 2.2);
    ctx.fillStyle = 'rgba(16, 32, 52, 0.42)'; ctx.fill(sphereP);
    ctx.fillStyle = 'rgba(228, 238, 223, 0.85)'; ctx.fill(landP);
    ctx.lineWidth = px(0.6); ctx.strokeStyle = 'rgba(28, 25, 21, 0.5)'; ctx.stroke(landP);
    ctx.globalAlpha = 1;
    // the outline is stroked twice as wide and the fill laid over it, so only
    // the city's outer edge keeps a line, not every neighbourhood's
    ctx.lineWidth = px(2 * (2.4 * (1 - z) + 0.6)); ctx.strokeStyle = '#1c1915'; ctx.stroke(seoulP);
    const fill = d3.interpolateRgb('#e4eedf', '#E9BF5C')(clamp((z - 0.3) / 0.4));
    ctx.fillStyle = fill; ctx.fill(seoulP);
    ctx.lineWidth = px(1.2); ctx.strokeStyle = fill; ctx.stroke(seoulP);

    if (fly > 0) {
      ctx.strokeStyle = 'rgba(233, 191, 92, 0.9)'; ctx.lineWidth = px(1.4);
      lines.forEach((pts, i) => {
        const t = clamp(fly * 1.6 - (i % 9) * 0.07);
        if (t <= 0) return;
        const n = Math.max(2, Math.round(pts.length * t));
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (let j = 1; j < n; j++) ctx.lineTo(pts[j][0], pts[j][1]);
        ctx.stroke();
        // once the route is drawn, a plane keeps flying it into Seoul
        if (t >= 1 && !still) {
          const f = ((clock / 5200) + i * 0.137) % 1;
          const q = pts[Math.min(pts.length - 1, Math.floor(f * (pts.length - 1)))];
          ctx.beginPath(); ctx.arc(q[0], q[1], px(2.4), 0, 6.283); ctx.fillStyle = '#fffaf0'; ctx.fill();
        }
      });
      ctx.beginPath(); ctx.arc(icn[0], icn[1], px(4.5), 0, 6.283);
      ctx.fillStyle = '#E9BF5C'; ctx.fill(); ctx.lineWidth = px(1.6); ctx.strokeStyle = '#1c1915'; ctx.stroke();
    }
  }

  // redraw on scroll, and keep the planes moving while the section is on screen
  let raf = 0, on = false;
  const loop = now => { clock = now; draw(); raf = on && !still ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => {
    on = e.isIntersecting;
    if (on && !raf) raf = requestAnimationFrame(loop);
  }).observe(section);
  window.addEventListener('scroll', () => { if (!raf) requestAnimationFrame(draw); }, { passive: true });
  new ResizeObserver(size).observe(stage);
  size();
}
