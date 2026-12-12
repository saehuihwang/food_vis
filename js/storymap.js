/* ============================================================
   The story map: one full-screen map of Seoul that stays behind the
   chapters, from "favourite parts of my hometown" to the fish markets.
   Each card names a scene; the camera flies there and the scene's
   layers fade in.

   Everything on it is real geometry: Seoul's neighbourhood boundaries,
   the Han and the expressways from OpenStreetMap, street and building
   outlines from OpenStreetMap where the camera goes close, restaurants
   from the city register and Kakao, routes from OSRM.

   Drawn on canvas so a zoom across ten thousand streets stays smooth;
   the labels sit in an SVG on top so text never scales.
   ============================================================ */
import { C } from './core.js?v=151';
import { seoulPath } from './seoulshape.js?v=151';

const JANGCHUNG = '11140580';
const CHINESE = '중국식';

/* ---- scenes: where the camera goes, and which layers show ---------- */
// box: [west, south, east, north] in degrees; pad: extra room around it.
// Every scene is the whole city except Itaewon: people know Seoul's outline,
// and lose their bearings among unfamiliar neighbourhood shapes up close.
const SCENES = {
  seoul:      { box: 'seoul', layers: ['allDots'], title: '' },
  // the reader's own pick; until they make one, every restaurant
  explore:    { box: 'seoul', layers: ['allDots'], title: '' },
  chinese:    { box: 'seoul', layers: ['chinese'],
                title: 'Proportion of restaurants that are Chinese', legend: 'chinese' },
  // the pinned explorer line names these maps, so they carry only the legend
  chineseDaerim: { box: 'seoul', layers: ['chinese', 'daerimEdge', 'chineseTop'],
                title: '', legend: 'chinese' },
  daerim:     { box: 'seoul', layers: ['chineseDim', 'daerimEdge', 'pickDaerim'], title: '' },
  bus:        { box: 'seoul', layers: ['bus', 'busLabels'], title: '' },
  daerimCity: { box: 'seoul', layers: ['chinese', 'chineseTop'],
                title: '', legend: 'chinese' },
  // Itaewon opens at city scale, like Daerim, and only then goes close
  itaewonCity: { box: 'seoul', layers: ['foreign', 'foreignTop', 'itEdge'], title: '', legend: 'foreign' },
  itaewon:    { box: 'itaewon', layers: ['itStreets', 'itDots', 'itPins', 'itEdge'],
                title: 'Itaewon 1-dong, Itaewon 2-dong, Yongsan 2-ga-dong and Hannam-dong' },
  // the three neighbourhoods' restaurants lift off the map into one row per cuisine
  itaewonChart: { box: 'itaewon', layers: ['itStreetsDim', 'itDots', 'itChart'],
                title: '', legend: 'itChart' },
  // then only Other foreign and Western stay, and Seoul's shares come in
  itaewonSeoul: { box: 'itaewon',
                layers: ['itStreetsDim', 'itDots', 'itChart', 'itSeoul'], title: '', legend: 'itSeoul' },
  fish:       { box: 'seoulGuri', pad: 1.32, layers: ['fishShare', 'fishTop'], title: '', legend: 'fish' },
  fishRoutes: { box: 'seoulGuri', pad: 1.32,
                layers: ['fishShare', 'fishTop', 'markets', 'marketLabels', 'routesGuri', 'routesNory'],
                title: '', legend: 'fish' },
};

export async function makeStoryMap(host, opts = {}) {
  const { caption = null } = opts;
  const get = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const [geo, base, itS, itR, cui, fish, bus, allPts] = await Promise.all([
    get('data/seoul_dongs.geojson'), get('data/basemap.json'),
    get('data/streets_itaewon.json'), get('data/itaewon.json'),
    get('data/cuisine.json'), get('data/rawfish.json'), get('data/bus_snu.json'),
    get('data/points.json'),
  ]);
  const near = null, jok = null;      // the Jangchung chapter has left the story

  /* ---- world coordinates: Mercator fitted once, at a fixed size ---- */
  const proj = d3.geoMercator().fitSize([1000, 1000], geo);
  const P = (lon, lat) => proj([lon, lat]);
  const path2d = geom => new Path2D(d3.geoPath(proj)(geom) || '');
  const line2d = (pts, close = false) => {
    const p = new Path2D();
    pts.forEach((q, i) => { const [x, y] = P(q[0], q[1]); i ? p.lineTo(x, y) : p.moveTo(x, y); });
    if (close) p.closePath();
    return p;
  };
  const merge = paths => { const p = new Path2D(); paths.forEach(q => p.addPath(q)); return p; };

  const seoulBox = d3.geoBounds(geo).flat();               // [w, s, e, n]
  const boxes = {
    seoul: seoulBox,
    seoulGuri: [seoulBox[0], seoulBox[1], 127.16, seoulBox[3]],
  };

  /* ---- prepare every layer once, in world coordinates -------------- */
  const L = {};
  L.dongs = path2d({ type: 'FeatureCollection', features: geo.features });
  // A few neighbourhoods are missing from the boundary file and the rest do
  // not quite meet, so filling the dongs alone leaves holes and seams. They
  // are sub-pixel across the whole city and open into pale wedges once the
  // camera is inside a neighbourhood, so the city is laid down as one shape
  // first - the same outline the opening map draws Seoul with.
  L.city = seoulPath(geo, ([lon, lat]) => P(lon, lat));
  if (base) {
    L.water = merge(base.water.map(r => line2d(r, true)));
    L.motorway = merge(base.roads.filter(r => r.k === 'motorway').map(r => line2d(r.p)));
    L.trunk = merge(base.roads.filter(r => r.k !== 'motorway').map(r => line2d(r.p)));
  }
  if (near) {
    const big = { motorway: 1, trunk: 1, primary: 1, secondary: 1 };
    L.nearBig = merge(near.roads.filter(r => big[r.k]).map(r => line2d(r.p)));
    L.nearSmall = merge(near.roads.filter(r => !big[r.k]).map(r => line2d(r.p)));
    L.buildings = merge(near.buildings.map(b => line2d(b.p, true)));
    if (near.arena) {
      L.arena = line2d(near.arena.p, true);
      const xs = near.arena.p.map(q => q[0]), ys = near.arena.p.map(q => q[1]);
      L.arenaAt = [(Math.min(...xs) + Math.max(...xs)) / 2, Math.max(...ys)];
    }
  }
  if (itS) {
    const big = { motorway: 1, trunk: 1, primary: 1, secondary: 1, tertiary: 1 };
    L.itBig = merge(itS.ways.filter(r => big[r.k]).map(r => line2d(r.p)));
    L.itSmall = merge(itS.ways.filter(r => !big[r.k]).map(r => line2d(r.p)));
  }
  const pts = arr => arr.map(([x, y]) => P(x, y));
  const jokPts = jok ? pts(jok.places.map(p => [p.x, p.y])) : [];
  const ITAEWON1 = '11170650';
  // the chapter covers Itaewon 1-dong, Itaewon 2-dong, Yongsan 2-ga-dong and
  // Hannam-dong: the whole of the foreign-restaurant cluster around Itaewon
  const AREA = new Set([ITAEWON1, '11170660', '11170520', '11170685']);
  const itGeo = { type: 'FeatureCollection',
                  features: geo.features.filter(f => AREA.has(f.properties.code)) };
  if (itGeo.features.length) {
    // One traced outline, not four dongs stroked together: the boundary file's
    // neighbourhoods do not quite meet, so stroking each one draws the
    // internal lines twice and opens slivers between them that read as
    // missing data. seoulPath fills them into a grid and traces the outer
    // edge back as a single path, the same way the city's own outline is made.
    L.itArea = seoulPath(itGeo, ([lon, lat]) => P(lon, lat));
    // the whole world with that shape cut out of it, so the close-up can
    // paint the page back over everything that is not Itaewon
    L.itOut = new Path2D();
    L.itOut.rect(-5000, -5000, 15000, 15000);
    L.itOut.addPath(L.itArea);
    boxes.itaewon = d3.geoBounds(itGeo).flat();
  }
  const HIGHLIGHT = new Set(['Other foreign', 'Western']);
  const itPts = itR ? itR.places.map(p => ({ xy: P(p.x, p.y), k: p.k,
    one: AREA.has(p.d) && p.q === 1, en: p.en })) : [];

  /**
   * The unit chart: every cuisine-type restaurant in the three neighbourhoods is one dot,
   * and each cuisine a row of them, so a row's length is that cuisine's share
   * of the neighbourhood. The rows are the ones the old bar chart showed: the
   * cuisines with five or more places here, most over-represented first. In
   * the last step the kept rows' dots merge into a bar of their share, with a
   * grey bar for Seoul's share of the same cuisine under it.
   */
  const unit = (() => {
    if (!itR || !cui) return null;
    // the three neighbourhoods counted together
    const ds = cui.dongs.filter(d => AREA.has(d.code));
    if (!ds.length) return null;
    const dong = { n: d3.sum(ds, d => d.n), v: {} };
    ds.forEach(d => Object.entries(d.v).forEach(([k, n]) => { dong.v[k] = (dong.v[k] || 0) + n; }));
    const rows = Object.entries(dong.v).map(([k, n]) => {
      const c = cui.cuisines[+k];
      return { en: c.en, n, here: n / dong.n, city: c.share, ratio: (n / dong.n) / c.share };
    }).filter(r => r.n >= 5).sort((a, b) => b.ratio - a.ratio).slice(0, 10);
    const named = new Set(rows.map(r => r.en));
    const rest = itPts.filter(p => p.one && !named.has(p.en)).length;
    if (rest) rows.push({ en: 'Everything else', n: rest, here: rest / dong.n, city: null, other: true });
    const members = rows.map(r => itPts.filter(p => p.one &&
      (r.other ? !named.has(p.en) : p.en === r.en)));
    const keep = rows.map((r, i) => HIGHLIGHT.has(r.en) ? i : -1).filter(i => i >= 0);
    return { rows, members, total: dong.n, keep };
  })();
  const fishPts = fish ? pts(fish.shops) : [];

  // where the jokbal shops crowd: a density surface in world coordinates
  if (jok) {
    const dens = d3.contourDensity().x(p => p[0]).y(p => p[1])
      .size([1000, 1000]).cellSize(2).bandwidth(9).thresholds(9)(jokPts);
    const hi = d3.max(dens, c => c.value) || 1;
    const col = d3.scaleLinear([0, hi], [C['accent-wash'], C['ramp-high-3']]).interpolate(d3.interpolateLab);
    L.heat = dens.map(c => ({ p: new Path2D(d3.geoPath()(c)), fill: col(c.value) }));
  }

  /**
   * Shade every neighbourhood by a share of its restaurants, on the same
   * single-hue ramp the type explorer uses. The top of the scale is the
   * highest share among neighbourhoods with at least minN restaurants, so a
   * handful of shops in a tiny neighbourhood cannot set it.
   */
  const ramp = ['map-dong', 'ramp-high-1', 'ramp-high-2', 'ramp-high-3', 'ramp-high-4'].map(t => C[t]);
  function shareLayer(rows, minN, cityShare, prefix) {
    const share = r => r.k / r.n;
    const ranked = rows.filter(r => r.n >= minN && r.k > 0).sort((x, y) => share(y) - share(x));
    const hi = Math.max(share(ranked[0]), 2 * cityShare);
    const byCode = new Map(rows.map(r => [r.code, r]));
    const bucket = new Map();
    geo.features.forEach(f => {
      const r = byCode.get(f.properties.code);
      if (!r || !r.n) return;
      const col = d3.interpolateRgbBasis(ramp)(Math.min(1, share(r) / hi));
      if (!bucket.has(col)) bucket.set(col, []);
      bucket.get(col).push(f);
    });
    const fills = [...bucket].map(([fill, fs]) => ({ fill,
      p: path2d({ type: 'FeatureCollection', features: fs }) }));
    const top = ranked.slice(0, 3).map(r => {
      const f = geo.features.find(x => x.properties.code === r.code);
      return { id: prefix + r.code, at: d3.geoCentroid(f),
               t: f.properties.en.replace(/-dong$/, '').replace(/([a-z])(\d+)$/, '$1 $2'), kind: 'place' };
    });
    return { fills, top, scale: { hi, ramp } };
  }
  const scales = {};

  // Chinese restaurants as a share of each neighbourhood's restaurants
  if (cui) {
    const ci = cui.cuisines.findIndex(c => c.ko === CHINESE);
    const rows = cui.dongs.map(d => ({ code: d.code, k: d.v[ci] || 0, n: d.n }));
    const r = shareLayer(rows, cui.minDong, cui.cuisines[ci].n / cui.grand, 'cn-');
    L.chinese = r.fills; scales.chinese = r.scale;
    // at city scale the leading three are neighbours and their names pile up,
    // so the cluster is named once, at the highest of them
    L.chineseTop = r.top.length ? [{ ...r.top[0], id: 'cn-daerim', t: 'Daerim-dong' }] : [];
    // Daerim 1, 2 and 3-dong, outlined together
    const dr = geo.features.filter(f => /^Daerim\d-dong$/.test(f.properties.en));
    if (dr.length) L.daerimEdge = path2d({ type: 'FeatureCollection', features: dr });

    // 'other foreign' (the register's type for Indian, Thai and the like):
    // the leaders are Itaewon and its neighbours, so the cluster is named once
    const fi = cui.cuisines.findIndex(c => c.ko === '외국음식전문점(인도,태국등)');
    if (fi >= 0) {
      const rowsF = cui.dongs.map(d => ({ code: d.code, k: d.v[fi] || 0, n: d.n }));
      const rf = shareLayer(rowsF, cui.minDong, cui.cuisines[fi].n / cui.grand, 'fo-');
      L.foreign = rf.fills; scales.foreign = rf.scale;
      const it1 = geo.features.find(f => f.properties.code === '11170650');
      L.foreignTop = it1 ? [{ id: 'fo-itaewon', at: d3.geoCentroid(it1), t: 'Itaewon', kind: 'place' }] : [];
    }
  }

  // raw fish as the register licenses it (횟집), over the same restaurants the
  // type explorer counts, so this map and the explorer's are one and the same
  if (cui) {
    const ri = cui.cuisines.findIndex(c => c.ko === '횟집');
    if (ri >= 0) {
      const rows = cui.dongs.map(d => ({ code: d.code, k: d.v[ri] || 0, n: d.n }));
      const r = shareLayer(rows, cui.minDong, cui.cuisines[ri].n / cui.grand, 'fs-');
      L.fishShare = r.fills; scales.fish = r.scale;
      const near = (a, m) => Math.hypot(a[0] - m.x, (a[1] - m.y) * 1.25) < 0.02;
      L.fishTop = fish ? r.top.filter(l => !Object.values(fish.markets).some(m => near(l.at, m))) : r.top;
    }
  }

  const traced = (pts, group) => {
    const w = pts.map(q => P(q[0], q[1]));
    const cum = [0];
    for (let i = 1; i < w.length; i++)
      cum.push(cum[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
    return { group, w, cum, len: cum[cum.length - 1] };
  };
  L.routes = [];
  if (bus && bus.p) L.routes.push(traced(bus.p, 'bus'));
  if (fish) {
    L.markets = merge(Object.values(fish.markets).map(m => line2d(m.p, true)));
    // only the neighbourhoods the share map names get a route, so the map
    // keeps its labels when the markets come in
    const named = new Set((L.fishTop || []).map(l => l.id.replace(/^fs-/, '')));
    fish.origins.filter(o => named.has(o.code)).forEach(o =>
      L.routes.push(traced(o.p, o.market === 'guri' ? 'routesGuri' : 'routesNory')));
    const pad = (x0, y0, x1, y1) => [x0, y0, x1, y1];
    const extent = key => {
      const os = fish.origins.filter(o => o.market === key);
      const xs = os.flatMap(o => o.p.map(q => q[0])).concat([fish.markets[key].x]);
      const ys = os.flatMap(o => o.p.map(q => q[1])).concat([fish.markets[key].y]);
      return pad(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys));
    };
    boxes.guri = extent('guri');
    boxes.noryangjin = extent('noryangjin');
  }

  /* ---- labels, per layer ------------------------------------------- */
  // of the neighbourhoods on one route map, the western is labelled to its
  // left and the eastern to its right, so two close ones never stack
  const originLabels = key => {
    const os = fish.origins.filter(o => o.market === key).slice().sort((a, b) => a.x - b.x);
    return os.map((o, i) => ({ id: 'or-' + o.code, at: [o.x, o.y], t: o.en, kind: 'origin',
      side: os.length > 1 ? (i === 0 ? -1 : 1) : 0 }));
  };
  const LABELS = {
    pickTop: [],                              // filled in by setPick()
    pickDaerim: [{ id: 'p-dr', at: [126.8955, 37.4935], t: 'Daerim-dong', kind: 'pick' }],
    pickItaewon: [{ id: 'p-it', at: [126.9945, 37.5345], t: 'Itaewon', kind: 'pick' }],
    jokbalTop: jok ? jok.clusters.slice(0, 3)
      .concat(jok.clusters.filter(c => c.code === JANGCHUNG))
      .filter((c, i, a) => a.indexOf(c) === i)
      .map(c => ({ id: 'jk-' + c.code, at: [c.x, c.y], t: c.en.replace(/-dong$/, ''), kind: 'place' })) : [],
    jangLabels: L.arenaAt ? [{ id: 'arena', at: L.arenaAt, t: 'Jangchung Arena', kind: 'landmark' }] : [],
    chineseTop: L.chineseTop || [],
    fishTop: L.fishTop || [],
    foreignTop: L.foreignTop || [],
    marketLabels: fish ? Object.entries(fish.markets).map(([k, m]) =>
      ({ id: 'mk-' + k, at: [m.x, m.y], t: m.en, kind: 'landmark' })) : [],
    routesGuri: [],                           // the share map's own labels name the starts
    routesNory: [],
    busLabels: bus && bus.p ? [
      { id: 'bus-a', at: [bus.from.x, bus.from.y], t: bus.from.t, kind: 'origin', side: -1 },
      { id: 'bus-b', at: [bus.to.x, bus.to.y], t: bus.to.t, kind: 'origin', side: 1 },
    ] : [],
    itPins: [],                               // filled in by setPins()
  };

  /* ---- canvas and overlay ------------------------------------------ */
  const cv = document.createElement('canvas');
  cv.className = 'sm-canvas';
  host.append(cv);
  const ctx = cv.getContext('2d');
  const svg = d3.select(host).append('svg').attr('class', 'sm-labels').attr('aria-hidden', 'true');
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', 'A map of Seoul that follows the story from neighbourhood to neighbourhood.');

  let W = 0, H = 0, dpr = 1;
  let cam = { x: 500, y: 500, w: 1000 };    // centre and visible width, in world units
  let focus = { x: 0, y: 0, w: 1, h: 1 };   // the part of the screen the map frames into
  let scene = null, raf = 0, flying = null;
  const alpha = {};                          // layer -> current opacity
  const target = {};                         // layer -> wanted opacity
  const routeT = {};                         // route group -> 0..1 drawn
  let pins = [], activePin = -1, morphT = 0, postT = 0;
  const FADE_END = 0.18;      // share of the morph spent clearing the other dots

  function resize() {
    const r = host.getBoundingClientRect();
    W = Math.max(320, r.width); H = Math.max(320, r.height);
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    // on a wide screen the cards run down the right; the map frames to the left
    const side = W > 900 ? Math.min(30 * 16 + 64, W * 0.4) : 0;
    focus = { x: (W - side) / 2, y: H / 2, w: W - side, h: H };
    if (scene) cam = camFor(scene);
    kick();
  }

  function camFor(name) {
    const s = SCENES[name];
    const b = typeof s.box === 'string' ? boxes[s.box] : s.box;
    const [x0, y0] = P(b[0], b[3]), [x1, y1] = P(b[2], b[1]);
    const pad = s.pad || 1.18;
    const bw = (x1 - x0) * pad, bh = (y1 - y0) * pad;
    const w = Math.max(bw, bh * (focus.w / focus.h));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w };
  }

  let allImg = null;
  /** All 145,357 restaurants, drawn once into a 1000 x 1000 picture of the map. */
  function paintAll() {
    const S2 = 2.6, c = document.createElement('canvas');
    c.width = c.height = Math.round(1000 * S2);
    const g = c.getContext('2d');
    g.fillStyle = C.accent; g.globalAlpha = 0.16;
    const r = 2.4 * S2;
    for (let i = 0; i < allPts.n; i++) {
      const [x, y] = P(allPts.x0 + allPts.p[i * 2] / allPts.s, allPts.y0 + allPts.p[i * 2 + 1] / allPts.s);
      g.beginPath(); g.arc(x * S2, y * S2, r, 0, 6.2832); g.fill();
    }
    return c;
  }

  const toScreen = (wx, wy, c = cam) => {
    const k = focus.w / c.w;
    return [focus.x + (wx - c.x) * k, focus.y + (wy - c.y) * k];
  };

  /* ---- drawing ------------------------------------------------------ */
  function draw() {
    const k = focus.w / cam.w;           // screen px per world unit
    // The field beyond the city is the page itself, so the map has no edge
    // where it meets the sections above and below it. Seoul reads because the
    // city is a step darker than the page, not because the field is.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C['surface-page'];
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr * k, 0, 0, dpr * k,
      dpr * (focus.x - cam.x * k), dpr * (focus.y - cam.y * k));
    const px = n => n / k;               // a width of n screen pixels, in world units

    // the city underneath every scene
    ctx.fillStyle = C['map-dong']; ctx.fill(L.city); ctx.fill(L.dongs);
    if (L.water) {
      ctx.save(); ctx.clip(L.city);
      ctx.fillStyle = C['map-water']; ctx.fill(L.water);
      ctx.restore();
    }
    for (const key of ['pickOld', 'pick', 'chinese', 'foreign', 'fishShare']) {
      // the Chinese map stays on faintly behind the Daerim heading
      const a = key === 'chinese' ? Math.max(alpha.chinese || 0, 0.35 * (alpha.chineseDim || 0)) : alpha[key];
      if (!L[key] || !(a > 0)) continue;
      ctx.globalAlpha = a;
      L[key].forEach(b => { ctx.fillStyle = b.fill; ctx.fill(b.p); });
      ctx.globalAlpha = 1;
    }
    // Itaewon's own streets replace the city's roads rather than joining them:
    // at that zoom both are page-coloured lines, and two networks over one
    // another is the clutter, not either one of them.
    const itLive = Math.max(alpha.itStreets || 0, alpha.itStreetsDim || 0);
    ctx.globalAlpha = 1 - itLive;
    ctx.strokeStyle = C['surface-page']; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.lineWidth = px(0.7); ctx.stroke(L.dongs);
    // Rivers and roads stop at the city line, like the fills above. Beyond it
    // they are pale shapes on the darker field, louder there than inside
    // Seoul, which is where the story is; clipped, the street network and the
    // Han draw the city instead of competing with it.
    if (L.trunk || L.motorway) {
      ctx.save(); ctx.clip(L.city);
      if (L.trunk) { ctx.lineWidth = px(1.4); ctx.stroke(L.trunk); }
      if (L.motorway) { ctx.lineWidth = px(2.2); ctx.stroke(L.motorway); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (L.daerimEdge && alpha.daerimEdge > 0) {
      ctx.globalAlpha = alpha.daerimEdge;
      ctx.strokeStyle = C['content-primary']; ctx.lineWidth = px(1.6); ctx.stroke(L.daerimEdge);
      ctx.globalAlpha = 1;
    }

    // close-up street maps, only once the camera is near enough to read them
    // street detail comes in from about neighbourhood scale
    const near = Math.max(0, Math.min(1, (k - 3) / 5));
    if (near > 0) {
      if (L.buildings && alpha.near > 0) {
        ctx.globalAlpha = alpha.near * near;
        ctx.fillStyle = C['border-default']; ctx.fill(L.buildings);
        ctx.strokeStyle = C['surface-page'];
        ctx.lineWidth = px(2.2); ctx.stroke(L.nearSmall);
        ctx.lineWidth = px(4.5); ctx.stroke(L.nearBig);
      }
      const itS = Math.max(alpha.itStreets || 0, 0.3 * (alpha.itStreetsDim || 0));
      if (L.itSmall && itS > 0) {
        ctx.save();
        ctx.globalAlpha = itS * near;
        ctx.strokeStyle = C['surface-page'];
        ctx.lineWidth = px(2); ctx.stroke(L.itSmall);
        ctx.lineWidth = px(4); ctx.stroke(L.itBig);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    if (L.arena && alpha.arena > 0) {
      ctx.globalAlpha = alpha.arena;
      ctx.fillStyle = C['highlight']; ctx.fill(L.arena);
      ctx.globalAlpha = 1;
    }

    if (L.heat && alpha.jokbalHeat > 0) {
      ctx.globalAlpha = alpha.jokbalHeat * 0.55;
      L.heat.forEach(h => { ctx.fillStyle = h.fill; ctx.fill(h.p); });
      ctx.globalAlpha = 1;
    }

    // every licensed restaurant, as on the restaurant map: one picture of
    // them made once, in the map's own units, and scaled with the camera
    if (alpha.allDots > 0 && allPts) {
      if (!allImg) allImg = paintAll();
      ctx.globalAlpha = alpha.allDots;
      ctx.drawImage(allImg, 0, 0, 1000, 1000);
      ctx.globalAlpha = 1;
    }

    const dots = (list, a, r, fill, op) => {
      if (!(a > 0)) return;
      ctx.globalAlpha = a * op; ctx.fillStyle = fill;
      const rr = px(r);
      ctx.beginPath();
      for (const q of list) { const [x, y] = q.xy || q; ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, 6.2832); }
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    dots(jokPts, alpha.jokbalDots, k > 8 ? 4.5 : 2.4, C.accent, 0.8);
    dots(fishPts, alpha.fishDots, k > 3 ? 3 : 2.1, C.accent, 0.65);
    if (alpha.itDots > 0) {
      // The restaurants that are not in the chart leave first, and only then
      // does anything move. Many restaurants share one building's point, so if
      // they faded while the others flew, every departing dot would seem to
      // leave a copy of itself behind.
      const stay = 1 - Math.min(1, morphT / FADE_END);
      const left = itPts.filter(p => !unit || !p.one || morphT === 0);
      dots(left, alpha.itDots * (morphT ? stay : 1), 3, C.accent, 0.75);
    }

    // Close up, the city outside the three neighbourhoods is painted back out
    // to the page: the ground, the Han and the streets all stop at the same
    // line, so the shape on screen is the one the chapter is about. It comes
    // after the restaurants, so the ones outside leave with their ground.
    if (L.itOut && itLive > 0) {
      ctx.globalAlpha = itLive;
      ctx.fillStyle = C['surface-page'];
      ctx.fill(L.itOut, 'evenodd');
      ctx.globalAlpha = 1;
    }
    // The chapter's neighbourhoods as one outline, drawn on the city map
    // first so the shape the camera flies into is one the reader has seen
    if (L.itArea && alpha.itEdge > 0) {
      ctx.globalAlpha = alpha.itEdge;
      ctx.strokeStyle = C['content-primary']; ctx.lineWidth = px(2.4); ctx.stroke(L.itArea);
      ctx.globalAlpha = 1;
    }

    if (L.markets && alpha.markets > 0) {
      ctx.globalAlpha = alpha.markets;
      ctx.fillStyle = C['content-primary']; ctx.fill(L.markets);
      ctx.globalAlpha = 1;
    }

    // the routes draw along the road as their scene arrives
    if (L.routes.length) {
      ctx.strokeStyle = C['content-primary']; ctx.lineWidth = px(3);
      for (const r of L.routes) {
        const t = routeT[r.group] || 0;
        if (t <= 0) continue;
        const stop = r.len * t;
        ctx.beginPath();
        ctx.moveTo(r.w[0][0], r.w[0][1]);
        for (let i = 1; i < r.w.length; i++) {
          if (r.cum[i] <= stop) { ctx.lineTo(r.w[i][0], r.w[i][1]); continue; }
          const f = (stop - r.cum[i - 1]) / (r.cum[i] - r.cum[i - 1] || 1);
          ctx.lineTo(r.w[i - 1][0] + (r.w[i][0] - r.w[i - 1][0]) * f,
                     r.w[i - 1][1] + (r.w[i][1] - r.w[i - 1][1]) * f);
          break;
        }
        ctx.stroke();
      }
    }

    drawUnit();
    drawLabels();
  }

  /** Where the chart sits on screen, and where each of its dots goes. */
  function unitLayout() {
    const rowsN = unit.rows.length;
    const lab = Math.min(170, focus.w * 0.3);
    const x0 = focus.x - focus.w / 2 + 28 + lab;
    const avail = focus.w - lab - 28 - 70;
    const lines = Math.max(3, Math.ceil(unit.total / 220));   // more rows of dots for more places
    // the widest a row can get: its own dots, or the tick for Seoul's share
    const maxCols = Math.max(...unit.rows.map(r =>
      Math.ceil(Math.max(r.n, (r.city || 0) * unit.total) / lines)));
    const step = Math.max(3, Math.min(7, avail / maxCols));
    const rowH = lines * step + 13;
    const y0 = focus.y - (rowsN * rowH) / 2 + 10;
    return { x0, step, rowH, y0, lines, lab };
  }

  /** Top of row r's dots: in the full chart, or moved to the centre once
   *  only the highlighted rows are left. */
  function rowY(g, r, emph) {
    const full = g.y0 + r * g.rowH;
    const k = unit.keep.indexOf(r);
    if (k < 0 || !emph) return full;
    const centred = focus.y - (unit.keep.length * g.rowH) / 2 + 10 + k * g.rowH;
    return full + (centred - full) * emph;
  }

  function drawUnit() {
    if (!unit || morphT <= 0) { chartLabels(0); return; }
    const g = unitLayout();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const dotR = Math.max(1.4, g.step * 0.36);
    const emph = d3.easeCubicInOut(Math.min(1, postT / 0.45));
    unit.members.forEach((ms, r) => {
      // a row's dots are taken left to right as they sit on the map, so the
      // flight reads as the street rearranging itself, not as noise
      const order = ms.slice().sort((a, b) => a.xy[0] - b.xy[0]);
      order.forEach((p, j) => {
        // rows set off one after another, after the others have gone
        const delay = FADE_END + (r / unit.members.length) * 0.28 + (j / Math.max(1, order.length)) * 0.08;
        const t = d3.easeCubicInOut(Math.max(0, Math.min(1, (morphT - delay) / (1 - FADE_END - 0.36))));
        const [mx, my] = toScreen(p.xy[0], p.xy[1]);
        const tx = g.x0 + Math.floor(j / g.lines) * g.step + g.step / 2;
        const ty = rowY(g, r, emph) + (j % g.lines) * g.step;
        const x = mx + (tx - mx) * t, y = my + (ty - my) * t;
        const fade = HIGHLIGHT.has(unit.rows[r].en) ? 1 - barT(r).merge : 1 - emph;
        if (fade <= 0) return;
        ctx.globalAlpha = (alpha.itDots || 1) * (0.75 + 0.25 * t) * fade;
        ctx.fillStyle = C.accent;
        ctx.beginPath(); ctx.arc(x, y, 3 + (dotR - 3) * t, 0, 6.2832); ctx.fill();
      });
    });
    // the paired bars: Itaewon's share on top, Seoul's under it, one scale
    unit.keep.forEach(r => {
      const { merge, grow } = barT(r);
      if (merge <= 0) return;
      const row = unit.rows[r], b = barBox(g, r, emph);
      const block = g.lines * g.step;
      ctx.globalAlpha = (alpha.itDots || 1) * merge;
      ctx.fillStyle = C.accent;
      ctx.fillRect(b.x, b.top, b.wHere, block + (b.h - block) * merge);
      if (grow > 0 && row.city != null) {
        ctx.globalAlpha = (alpha.itDots || 1) * Math.min(1, grow * 3);
        ctx.fillStyle = C['content-tertiary'];
        ctx.globalAlpha *= 0.55;
        ctx.fillRect(b.x, b.top + b.h + b.gap, b.wCity * grow, b.h);
      }
    });
    ctx.globalAlpha = 1;
    chartLabels(Math.max(0, (morphT - 0.6) / 0.4));
  }

  /** How far row r is into the last step: its dots merging into a bar, then
   *  Seoul's bar growing in under it, each kept row a moment after the last. */
  function barT(r) {
    const lag = Math.max(0, unit.keep.indexOf(r)) * 0.1;
    const merge = d3.easeCubicInOut(Math.max(0, Math.min(1, (postT - 0.45 - lag) / 0.25)));
    const grow = d3.easeCubicOut(Math.max(0, Math.min(1, (postT - 0.65 - lag) / 0.3)));
    return { merge, grow };
  }
  /** Row r's two bars: each half the height of its block of dots. */
  function barBox(g, r, emph) {
    const row = unit.rows[r], gap = 3;
    const top = rowY(g, r, emph) - g.step / 2;
    const h = (g.lines * g.step - gap) / 2;
    const per = g.step / g.lines;              // px per restaurant, as the dots were laid
    return { x: g.x0, top, h, gap,
      wHere: row.n * per, wCity: row.city == null ? 0 : row.city * unit.total * per };
  }

  /** Row names, shares and the Seoul ticks, faded in once the dots land. */
  const gChart = svg.append('g').attr('class', 'unit');
  function chartLabels(a) {
    if (!unit || a <= 0) { gChart.attr('opacity', 0); return; }
    const g = unitLayout();
    gChart.attr('opacity', a);
    const f = d3.format('.0%');
    const rows = gChart.selectAll('g.r').data(unit.rows).join(enter => {
      const n = enter.append('g').attr('class', 'r');
      n.append('text').attr('class', 'nm');
      n.append('text').attr('class', 'pc');
      n.append('text').attr('class', 'sc');
      return n;
    });
    const emph = d3.easeCubicInOut(Math.min(1, postT / 0.45));
    rows.each(function (r, i) {
      const n = d3.select(this);
      const hot = HIGHLIGHT.has(r.en);
      const dim = hot ? 1 : 1 - emph;
      n.attr('display', dim <= 0.01 ? 'none' : null);
      const top = rowY(g, i, emph) - g.step / 2;
      const mid = top + (g.lines * g.step) / 2;
      const end = g.x0 + Math.ceil(r.n / g.lines) * g.step;
      const halo = s => s.attr('stroke', C['surface-raised']).attr('stroke-width', 4)
        .attr('stroke-linejoin', 'round').attr('paint-order', 'stroke');
      n.select('.nm').attr('x', g.x0 - 12).attr('y', mid + 5).attr('text-anchor', 'end')
        .attr('font-size', 14.5).attr('font-weight', hot ? 700 : 600).attr('fill', C['content-primary'])
        .attr('opacity', dim).call(halo).text(r.en);
      // once a kept row is two bars, each share sits at the end of its own bar
      const bt = hot ? barT(i) : { merge: 0, grow: 0 };
      const b = hot ? barBox(g, i, emph) : null;
      const pcX = hot ? end + (b.x + b.wHere - end) * bt.merge : end;
      const pcY = hot ? mid + (b.top + b.h / 2 - mid) * bt.merge : mid;
      n.select('.pc').attr('x', pcX + 8).attr('y', pcY + 5)
        .attr('font-size', hot ? 15 : 13.5).attr('font-weight', 700).attr('fill', C.accent)
        .attr('opacity', dim).call(halo).text(f(r.here));
      const showCity = hot && r.city != null && bt.grow > 0;
      n.select('.sc').attr('display', showCity ? null : 'none')
        .attr('x', showCity ? b.x + b.wCity * bt.grow + 8 : 0)
        .attr('y', showCity ? b.top + b.h + b.gap + b.h / 2 + 5 : 0)
        .attr('font-size', 15).attr('font-weight', 700).attr('fill', C['content-tertiary'])
        .attr('opacity', bt.grow).call(halo).text(r.city == null ? '' : f(r.city));
    });
  }

  function drawLabels() {
    const items = [];
    for (const [layer, list] of Object.entries(LABELS)) {
      const a = alpha[layer] || 0;
      if (a <= 0.01) continue;
      for (const l of list) items.push({ ...l, a });
    }
    const g = svg.selectAll('g.l').data(items, d => d.id).join(enter => {
      const n = enter.append('g').attr('class', 'l');
      n.append('circle');
      n.append('text').attr('class', 't1');
      n.append('text').attr('class', 't2');
      return n;
    });
    g.each(function (l) {
      const [x, y] = toScreen(...P(l.at[0], l.at[1]));
      const n = d3.select(this).attr('opacity', l.dim ? l.a * 0.35 : l.a);
      const big = l.kind === 'pick';
      const below = l.kind === 'landmark';
      const r = l.kind === 'pick' ? 7 : l.kind === 'origin' ? 5 : l.kind === 'pin' ? (l.on ? 7 : 0) : 0;
      n.select('circle').attr('cx', x).attr('cy', y).attr('r', r)
        .attr('fill', l.kind === 'pick' ? C.accent : l.kind === 'pin' && l.on ? C['content-primary'] : C['surface-page'])
        .attr('stroke', l.kind === 'pick' ? C['surface-page'] : C['content-primary']).attr('stroke-width', 2);
      const side = l.side || (x > focus.x + focus.w * 0.25 ? -1 : 1);
      const lx = below ? x : x + side * (r + 7);
      const ly = below ? y - 12 : y + 5;
      const anchor = below ? 'middle' : side > 0 ? 'start' : 'end';
      const halo = s => s.attr('stroke', C['surface-raised']).attr('stroke-width', 5)
        .attr('stroke-linejoin', 'round').attr('paint-order', 'stroke');
      n.select('.t1').attr('x', lx).attr('y', ly).attr('text-anchor', anchor)
        .attr('font-size', big ? 19 : 15.5).attr('font-weight', 700)
        .attr('fill', C['content-primary']).call(halo).text(l.t);
      n.select('.t2').attr('x', lx).attr('y', ly + 18).attr('text-anchor', anchor)
        .attr('font-size', 14).attr('font-weight', 500).attr('fill', C['content-secondary'])
        .call(halo).text(l.sub || '');
    });
  }

  /* ---- the loop: runs while anything is moving, then sleeps ------- */
  let last = 0;
  function tick(now) {
    raf = 0;
    const dt = Math.min(64, now - (last || now)); last = now;
    let moving = false;
    // layers ease toward their target opacity
    for (const k of new Set([...Object.keys(target), ...Object.keys(alpha)])) {
      const a = alpha[k] || 0, t = target[k] || 0;
      if (Math.abs(a - t) > 0.004) {
        alpha[k] = a + (t - a) * Math.min(1, dt / 140);
        moving = true;
      } else alpha[k] = t;
    }
    // the Itaewon dots fly into the chart, and back onto the map
    {
      const want = target.itChart ? 1 : 0, t = morphT;
      if (t !== want) {
        morphT = want ? Math.min(1, t + dt / 2200) : Math.max(0, t - dt / 1500);
        moving = true;
      }
      // the emphasis and the ticks start only once every dot has landed,
      // and go first on the way back
      const wantPost = target.itSeoul && morphT >= 1 ? 1 : 0;
      if (postT !== wantPost) {
        postT = wantPost ? Math.min(1, postT + dt / 2000) : Math.max(0, postT - dt / 900);
        moving = true;
      }
    }
    // routes draw on, and undraw when their scene leaves
    for (const g of ['routesGuri', 'routesNory', 'bus']) {
      const want = target[g] ? 1 : 0, t = routeT[g] || 0;
      if (t !== want && !(flying && want)) {
        const step = dt / (want ? 1500 : 400);
        routeT[g] = want ? Math.min(1, t + step) : Math.max(0, t - step);
        moving = true;
      }
    }
    if (flying) {
      const p = Math.min(1, (now - flying.t0) / flying.D);
      const e = d3.easeCubicInOut(p);
      const [x, y, w] = flying.i(e);
      cam = { x, y, w };
      if (p >= 1) flying = null;
      moving = true;
    }
    draw();
    if (moving) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };

  /** Fly to a scene and fade its layers in. */
  function go(name, animate = true) {
    if (!SCENES[name] || name === scene) return;
    scene = name;
    const s = SCENES[name];
    Object.keys(target).forEach(k => { target[k] = 0; });
    s.layers.forEach(k => { target[k] = 1; });
    const to = camFor(name);
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const i = d3.interpolateZoom([cam.x, cam.y, cam.w], [to.x, to.y, to.w]);
      flying = { i, t0: performance.now(), D: Math.max(900, Math.min(2600, i.duration * 0.9)) };
    } else {
      cam = to; flying = null;
      s.layers.forEach(k => { alpha[k] = 1; });
    }
    if (caption) renderCaption(s);
    kick();
  }

  function renderCaption(s) {
    let html = s.title ? `<span class="fig-title">${s.title}</span>` : '';
    if (s.legend && scales[s.legend]) {
      const { hi, ramp } = scales[s.legend];
      const f = d3.format(hi >= 0.2 ? '.0%' : '.1%');
      html += '<div class="scale">' + ramp.map((c, i) =>
        `<div class="scale-step"><i style="background:${c}"></i><em>${i ? f(i / 4 * hi).replace('%', '') : '0'}</em></div>`
      ).join('') + `<div class="scale-end">${f(hi)}</div></div>`;
    }
    if (s.legend === 'itChart') html = '';
    if (s.legend === 'itSeoul') {
      // once the dots are bars, the bars are shares
      html = '<div class="unit-key"><span><i class="u-bar"></i>Itaewon</span>'
        + '<span><i class="u-bar u-seoul"></i>Seoul</span></div>';
    }
    caption.innerHTML = html;
    caption.classList.toggle('is-empty', !html);
    // an explorer map's legend sits at the bottom right, as at the end
    caption.classList.toggle('at-corner', ['pick', 'chinese', 'foreign', 'fish'].includes(s.legend));
  }

  /** The Itaewon photo pins: unlabelled, and only the one for the card on screen is shown. */
  function setPins(list) {
    pins = list;
    LABELS.itPins = pins.map((p, i) => ({ id: 'pin-' + i, at: [p.x, p.y], t: '',
      kind: 'pin', on: i === activePin }));
    kick();
  }
  function setActivePin(i) {
    activePin = i;
    LABELS.itPins.forEach((l, j) => { l.on = j === i; });
    kick();
  }

  /** Shade the map by the share of restaurants of type i, the reader's pick. */
  const pickCache = new Map();
  function setPick(i, phrase) {
    if (!cui) return;
    if (!pickCache.has(i)) {
      const rows = cui.dongs.map(d => ({ code: d.code, k: d.v[i] || 0, n: d.n }));
      pickCache.set(i, shareLayer(rows, cui.minDong, cui.cuisines[i].n / cui.grand, 'pk' + i + '-'));
    }
    const r = pickCache.get(i);
    // the last pick fades out under the new one
    L.pickOld = L.pick || null; alpha.pickOld = alpha.pick || 0; target.pickOld = 0;
    L.pick = r.fills; alpha.pick = 0;
    scales.pick = r.scale;
    LABELS.pickTop = r.top.slice(0, 1);
    const s = SCENES.explore;
    s.layers = ['pick', 'pickTop'];
    s.title = '';                         // the card's own dropdown names it
    s.legend = 'pick';
    if (scene === 'explore') {
      target.allDots = 0; target.pick = 1; target.pickTop = 1;
      if (caption) renderCaption(s);
    }
    kick();
  }

  new ResizeObserver(resize).observe(host);
  resize();
  go('seoul', false);
  const state = () => ({ scene, cam: { ...cam }, flying: !!flying, raf, focus });
  /** Back to every restaurant, before the reader has picked at this stop. */
  function clearPick() {
    const s = SCENES.explore;
    s.layers = ['allDots']; s.legend = undefined;
    if (scene === 'explore') {
      target.allDots = 1; target.pick = 0; target.pickTop = 0;
      if (caption) renderCaption(s);
    }
    kick();
  }
  return { go, setPins, setActivePin, setPick, clearPick, state, scenes: Object.keys(SCENES) };
}
