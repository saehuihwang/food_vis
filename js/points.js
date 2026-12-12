/* ============================================================
   Every licensed restaurant in Seoul, one dot each, on canvas.
   145,357 of them: far past what SVG will carry.

   They drop in the way a map search drops its pins: at random all over
   the city, each falling a short way and easing into place. A dot's last frame in the air is
   drawn exactly as it will sit once landed, so nothing pops.
   ============================================================ */
import { C } from './core.js?v=146';
import { seoulPath } from './seoulshape.js?v=146';

// The busiest frame has (peak release rate x FALL) dots in the air, each a
// drawImage at roughly a microsecond. These keep it near 17,000, which fits a
// 60 fps frame on a laptop, and land the whole city in under three seconds.
const SPREAD = 2500;    // ms from the first dot released to the last
const FALL = 240;       // ms each dot spends in the air
const LIFT = 11;        // px above its spot that a dot is released from
const R = 1.7;          // dot radius in CSS px once landed
const ALPHA = 0.16;     // landed opacity; overlap builds the density
const BUCKETS = 8;      // in-flight dots are drawn in this many opacity steps

const easeOut = t => 1 - Math.pow(1 - t, 3);
// mostly steady, a little slower at either end: a pure ease-in-out would
// crowd too many dots into the middle frames
const easeInOut = t => 0.6 * t + 0.4 * (0.5 - 0.5 * Math.cos(Math.PI * t));

export async function makePoints(host, opts = {}) {
  const { ratio = 0.68, onCount = null } = opts;
  const [pts, geo] = await Promise.all([
    fetch('data/points.json').then(r => r.json()),
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
  ]);

  const n = pts.n, lon = new Float64Array(n), lat = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    lon[i] = pts.x0 + pts.p[i * 2] / pts.s;
    lat[i] = pts.y0 + pts.p[i * 2 + 1] / pts.s;
  }

  // release order: a fixed shuffle, so dots land all over the city at once
  // and no part of it looks as if it came first
  let seed = 20261201;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const order = Int32Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0;
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }
  // each dot's release time, 0..SPREAD, eased so the drop gathers pace and
  // then tapers instead of running at one flat rate
  const born = new Float32Array(n);
  for (let k = 0; k < n; k++) born[k] = SPREAD * easeInOut(k / (n - 1));

  const cv = document.createElement('canvas');
  cv.style.width = '100%';
  cv.style.display = 'block';
  host.append(cv);
  const ctx = cv.getContext('2d');
  const base = document.createElement('canvas');      // land + landed dots
  const bctx = base.getContext('2d');
  const sprite = document.createElement('canvas');    // one soft round dot

  let W = 0, H = 0, dpr = 1, px = null, py = null, path = null, outline = null;
  let landed = 0, t0 = 0, raf = 0, done = false;
  // asked to play before the map was laid out: play as soon as it is
  let wanted = false;
  // with reduce-motion on, the dots still arrive, but fade in where they
  // stand instead of falling
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function makeSprite() {
    const s = Math.ceil((R * 1.9 + 1) * 2 * dpr);
    sprite.width = sprite.height = s;
    const c = sprite.getContext('2d');
    c.clearRect(0, 0, s, s);
    c.fillStyle = C.accent;
    c.beginPath(); c.arc(s / 2, s / 2, R * dpr, 0, Math.PI * 2); c.fill();
  }

  function layout(w) {
    W = Math.max(280, w); H = Math.round(W * ratio);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [cv, base]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    cv.style.height = H + 'px';
    makeSprite();

    const proj = d3.geoMercator().fitExtent([[10, 10], [W - 10, H - 10]], geo);
    path = d3.geoPath(proj, bctx);
    outline = seoulPath(geo, proj);
    px = new Float32Array(n); py = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = proj([lon[i], lat[i]]);
      px[i] = p[0] * dpr; py[i] = p[1] * dpr;
    }
    // redraw whatever had landed at the new size
    const keep = done ? n : landed;
    landed = 0;
    paintLand();
    landTo(keep);
    draw(performance.now());
    if (wanted && !t0) play();
  }

  function paintLand() {
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, W, H);
    bctx.fillStyle = C['surface-raised'];
    bctx.fill(outline);
    bctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function stamp(c, i, dy, scale) {
    const s = sprite.width * scale;
    c.drawImage(sprite, px[i] - s / 2, py[i] - s / 2 - dy, s, s);
  }

  function landTo(k) {
    if (k <= landed) return;
    bctx.globalAlpha = ALPHA;
    for (let j = landed; j < k; j++) stamp(bctx, order[j], 0, 1);
    bctx.globalAlpha = 1;
    landed = k;
  }

  function draw(now) {
    raf = 0;
    if (!px) return;
    const t = t0 ? now - t0 : 0;

    // everything released more than FALL ago has landed for good
    let k = landed;
    while (k < n && born[k] + FALL <= t) k++;
    landTo(k);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(base, 0, 0);

    if (t0 && onCount) {
      let released = landed;
      while (released < n && born[released] <= t) released++;
      onCount(released, n);
    }
    if (t0) {
      // dots in the air. Release times rise with j, so how far each dot is
      // through its fall only ever goes down along this loop: the opacity
      // step changes a handful of times per frame, not once per dot
      let bucket = -1;
      for (let j = landed; j < n && born[j] <= t; j++) {
        const p = Math.min(0.999, (t - born[j]) / FALL);
        const b = (p * BUCKETS) | 0;
        if (b !== bucket) { bucket = b; ctx.globalAlpha = ALPHA * easeOut((b + 0.5) / BUCKETS); }
        const e = easeOut(p);                      // position eases continuously
        if (still) stamp(ctx, order[j], 0, 1);
        else stamp(ctx, order[j], LIFT * dpr * (1 - e), 1 + 0.6 * (1 - e));
      }
      ctx.globalAlpha = 1;
    }

    if (t0 && landed < n) raf = requestAnimationFrame(draw);
    else if (t0) done = true;
  }

  /** Drop the dots in. Runs once; later calls do nothing. */
  function play() {
    if (t0) return;
    if (!px) { wanted = true; return; }
    t0 = performance.now();
    raf = requestAnimationFrame(draw);
  }

  cv.setAttribute('role', 'img');
  cv.setAttribute('aria-label',
    `A map of Seoul with one dot for each of its ${n.toLocaleString()} licensed restaurants.`);

  return { layout, play, n };
}
