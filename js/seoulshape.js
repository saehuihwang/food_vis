/* Seoul as one clean outline, in any projection.

   The boundary file's neighbourhoods do not quite meet, and a few are
   missing, so filling them leaves hairline seams and holes. Here they are
   drawn into a fine grid, everything the outside cannot reach is filled in,
   and the edge of what remains is traced back into a single smooth path.
   Every map of the whole city uses this shape, so it is the same everywhere. */

/**
 * @param geo      the neighbourhoods (GeoJSON FeatureCollection)
 * @param project  [lon, lat] -> [x, y] in the map's own units
 * @returns Path2D of the outline, in those units
 */
export function seoulPath(geo, project, N = 1400) {
  const rings = [];
  for (const ft of geo.features) {
    const gm = ft.geometry, polys = gm.type === 'Polygon' ? [gm.coordinates] : gm.coordinates;
    for (const poly of polys) for (const ring of poly) rings.push(ring.map(project));
  }
  let lx = Infinity, ly = Infinity, hx = -Infinity, hy = -Infinity;
  for (const r of rings) for (const [x, y] of r) {
    if (x < lx) lx = x; if (x > hx) hx = x; if (y < ly) ly = y; if (y > hy) hy = y;
  }
  const pad = 0.04 * Math.max(hx - lx, hy - ly);
  const x0 = lx - pad, y0 = ly - pad, span = Math.max(hx - lx, hy - ly) + 2 * pad;
  const f = N / span, Wd = Math.ceil((hx - lx + 2 * pad) * f), Ht = Math.ceil((hy - ly + 2 * pad) * f);

  const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht;
  const g = cv.getContext('2d');
  g.fillStyle = g.strokeStyle = '#000'; g.lineWidth = 2.5; g.lineJoin = 'round';
  g.beginPath();
  for (const r of rings) r.forEach(([x, y], j) => {
    const X = (x - x0) * f, Y = (y - y0) * f;
    j ? g.lineTo(X, Y) : g.moveTo(X, Y);
  });
  g.fill('nonzero'); g.stroke();
  const a = g.getImageData(0, 0, Wd, Ht).data;

  // flood the outside in from the grid's edges; whatever it cannot reach is Seoul
  const n = Wd * Ht, out = new Uint8Array(n), q = new Int32Array(n);
  let h = 0, t = 0;
  const push = i => { if (!out[i] && a[i * 4 + 3] < 128) { out[i] = 1; q[t++] = i; } };
  for (let x = 0; x < Wd; x++) { push(x); push((Ht - 1) * Wd + x); }
  for (let y = 0; y < Ht; y++) { push(y * Wd); push(y * Wd + Wd - 1); }
  while (h < t) {
    const i = q[h++], x = i % Wd;
    if (x > 0) push(i - 1); if (x < Wd - 1) push(i + 1);
    if (i >= Wd) push(i - Wd); if (i < n - Wd) push(i + Wd);
  }
  // a light blur, so the traced edge is smooth rather than stepped
  const b = new Float64Array(n);
  for (let y = 1; y < Ht - 1; y++) for (let x = 1; x < Wd - 1; x++) {
    const i = y * Wd + x, v = j => (out[j] ? 0 : 1);
    b[i] = (4 * v(i) + v(i - 1) + v(i + 1) + v(i - Wd) + v(i + Wd)) / 8;
  }
  const [shape] = d3.contours().size([Wd, Ht]).thresholds([0.5])(b);
  // the largest piece, without holes
  const outer = shape.coordinates.map(p => p[0])
    .reduce((m, r) => (Math.abs(d3.polygonArea(r)) > Math.abs(d3.polygonArea(m)) ? r : m));
  const p = new Path2D();
  outer.forEach(([X, Y], j) => { const x = x0 + X / f, y = y0 + Y / f; j ? p.lineTo(x, y) : p.moveTo(x, y); });
  p.closePath();
  return p;
}
