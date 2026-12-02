/* The opening: one pinned map.

   It starts on the whole world at night, with the flights into Incheon
   moving along their great circles. As the reader scrolls it zooms, without
   a cut, to Seoul: the coastline sharpens from Natural Earth's 1:50m to its
   1:10m land, then OpenStreetMap's rivers and roads come in, and the city's
   own boundary. On the last line VisitSeoul TV's film plays behind the
   Seoul map, from 0:23.

   Everything is projected once, at the scale that fits the world, and the
   zoom is a canvas transform on top, so no outline is ever re-projected at
   a scale where it could clip inside out. */

const VIDEO = 'tli25GoI8yg', VIDEO_START = 23;
const ICN = [126.4505, 37.4602];                 // Incheon International Airport
// cities with direct flights into Incheon, as [lon, lat]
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
// the final view: Seoul, with the airport on Yeongjong island to its west
const SEOUL_VIEW = [[126.40, 37.39], [127.20, 37.73]];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (k, a, b) => {           // 0 below a, 1 above b, eased, on a log scale
  const t = clamp((Math.log(k) - Math.log(a)) / (Math.log(b) - Math.log(a)));
  return t * t * (3 - 2 * t);
};

const COL = {
  sea: '#0a1420', land: '#15243a', coast: 'rgba(120, 160, 196, 0.55)',
  river: '#1f4d78', road: 'rgba(205, 222, 240, 0.16)', motorway: 'rgba(233, 191, 92, 0.34)',
  city: '#E9BF5C', arc: 'rgba(233, 191, 92, 0.16)', trail: [255, 214, 140],
};

export async function makeOpening(section) {
  if (!section) return;
  const stage = section.querySelector('.open-stage');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas'), lc = layer.getContext('2d');
  const videoBox = stage.querySelector('.open-video');
  const zoomer = section.querySelector('.open-zoom');
  const last = section.querySelector('.open-last');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const get = u => fetch(u).then(r => r.json());
  const [world, geo, base] = await Promise.all([
    get('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-50m.json'),
    get('data/seoul_dongs.geojson'), get('data/basemap.json'),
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

  const routes = CITIES.map((c, i) => {
    const km = d3.geoDistance(c, ICN) * 6371;
    const n = Math.max(40, Math.round(km / 60));
    return { i, km, pts: d3.range(0, n + 1).map(j => d3.geoInterpolate(c, ICN)(j / n)),
      phase: (i * 0.6180339) % 1, dur: 5200 + km * 0.55 };
  });

  const proj = d3.geoEqualEarth().rotate([-150, 0]);
  let W = 0, H = 0, dpr = 1;
  let P = {}, lines = [], icn = [0, 0], cams = null;

  function build() {
    const path2 = f => { const p = new Path2D(); d3.geoPath(proj, p)(f); return p; };
    const flat = (pts, close) => {
      const p = new Path2D();
      pts.forEach((q, j) => { const [x, y] = proj(q); j ? p.lineTo(x, y) : p.moveTo(x, y); });
      if (close) p.closePath();
      return p;
    };
    P.land50 = path2(land50);
    if (land10) P.land10 = path2(land10);
    P.sphere = path2({ type: 'Sphere' });
    P.grat = path2(d3.geoGraticule10());
    P.seoul = path2(geo);
    if (!P.water) {
      P.water = new Path2D(); base.water.filter(r => r.length > 3).forEach(r => P.water.addPath(flat(r, true)));
      P.road = new Path2D(); P.motor = new Path2D();
      base.roads.forEach(r => (r.k === 'motorway' ? P.motor : P.road).addPath(flat(r.p)));
    }
    lines = routes.map(r => r.pts.map(c => proj(c)));
    icn = proj(ICN);
  }

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = stage.clientWidth; H = stage.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    layer.width = canvas.width; layer.height = canvas.height;
    const tall = H > W * 1.1;
    proj.fitExtent(tall ? [[W * 0.02, H * 0.24], [W * 0.98, H * 0.62]] : [[W * 0.03, H * 0.08], [W * 0.97, H * 0.92]],
      { type: 'Sphere' });
    P = {}; build();
    // two cameras, as [centre x, centre y, width seen], in the world's pixels
    const a = proj(SEOUL_VIEW[0]), b = proj(SEOUL_VIEW[1]);
    const sw = Math.abs(b[0] - a[0]), sh = Math.abs(b[1] - a[1]);
    const seeW = Math.max(sw / 0.94, sh / 0.86 * (W / H));
    cams = {
      world: [W / 2, H / 2, W],
      seoul: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, seeW],
    };
    cams.path = d3.interpolateZoom(cams.world, cams.seoul);
    draw();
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
    const k = W / w;
    const tx = W / 2 - k * cx, ty = H / 2 - k * cy;
    const px = v => v / k;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    // the film shows through the map once it plays
    const solid = 1 - 0.62 * vid;
    ctx.globalAlpha = solid;
    ctx.fillStyle = COL.sea; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';

    // the globe's outline and a faint graticule, only while the world is in view
    const far = 1 - smooth(k, 1.6, 4);
    if (far > 0) {
      ctx.globalAlpha = far * solid;
      ctx.fillStyle = '#0d1a2a'; ctx.fill(P.sphere);
      ctx.strokeStyle = 'rgba(120,160,196,0.10)'; ctx.lineWidth = px(0.5); ctx.stroke(P.grat);
    }
    // land: the coarse coastline gives way to the fine one as it nears
    const fine = P.land10 ? smooth(k, 5, 14) : 0;
    ctx.fillStyle = COL.land; ctx.strokeStyle = COL.coast; ctx.lineWidth = px(0.7);
    if (fine < 1) { ctx.globalAlpha = (1 - fine) * solid; ctx.fill(P.land50); ctx.stroke(P.land50); }
    if (fine > 0) { ctx.globalAlpha = fine * solid; ctx.fill(P.land10); ctx.stroke(P.land10); }

    // the city: OpenStreetMap's rivers and roads, and Seoul's boundary
    const near = smooth(k, 40, 140);
    if (near > 0) {
      ctx.globalAlpha = near * solid;
      ctx.fillStyle = COL.river; ctx.fill(P.water);
      ctx.globalAlpha = near * (0.6 + 0.4 * vid);
      ctx.strokeStyle = COL.road; ctx.lineWidth = px(0.7); ctx.stroke(P.road);
      ctx.strokeStyle = COL.motorway; ctx.lineWidth = px(1.2); ctx.stroke(P.motor);
    }
    // the city's own boundary: stroked on a layer of its own and the inside
    // cut away, so only the outer edge shows, never a neighbourhood's
    const city = smooth(k, 20, 90);
    if (city > 0) {
      lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, layer.width, layer.height);
      lc.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
      lc.lineJoin = 'round';
      lc.strokeStyle = COL.city; lc.lineWidth = px(3.2); lc.stroke(P.seoul);
      lc.globalCompositeOperation = 'destination-out'; lc.fillStyle = '#000'; lc.fill(P.seoul);
      lc.globalCompositeOperation = 'source-over';
      lc.fillStyle = `rgba(233,191,92,${0.06 * (1 - vid)})`; lc.fill(P.seoul);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = city; ctx.drawImage(layer, 0, 0);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * tx, dpr * ty);
    }

    // flights: each great circle faintly, and a glowing trail flying it in
    ctx.globalCompositeOperation = 'lighter';
    const fade = 1 - 0.75 * vid;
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
      ctx.fillStyle = '#fff7e6';
      ctx.beginPath(); ctx.arc(h[0], h[1], px(1.5), 0, 6.283); ctx.fill();
      // the city it left from
      ctx.fillStyle = 'rgba(255,240,210,0.55)';
      ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], px(1.3), 0, 6.283); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // the airport
    ctx.fillStyle = COL.city;
    ctx.beginPath(); ctx.arc(icn[0], icn[1], px(3.2), 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(233,191,92,0.45)'; ctx.lineWidth = px(1);
    ctx.beginPath(); ctx.arc(icn[0], icn[1], px(7 + 3 * Math.sin(clock / 600)), 0, 6.283); ctx.stroke();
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
    const want = last.getBoundingClientRect().top < window.innerHeight * 0.7 && zoomT() >= 0.98 ? 1 : 0;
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
