/* ============================================================
   The map — 422 administrative neighbourhoods (행정동) of Seoul.
   Two modes:
     lq   colour each dong by how over-represented one trade is
     sig  colour by how distinctive the dong is overall (its top trade)
   ============================================================ */
import { S, C, lqColor, lq, cnt, cell, tip, lqTxt, fmt, bus, responsive, signature } from './core.js?v=111';

export function makeMap(host, opts = {}) {
  const { interactive = true, labels = true } = opts;

  const svg = d3.select(host).append('svg').attr('role', 'img');
  const gZoom  = svg.append('g');
  const gFill  = gZoom.append('g').attr('class', 'm-fill');
  const gRiver = gZoom.append('g').attr('class', 'm-river');
  const gGu    = gZoom.append('g').attr('class', 'm-gu');
  const gMark  = gZoom.append('g').attr('class', 'm-mark');

  let W = 0, H = 0, path = null, proj = null, feats = S.geo.features;
  let mode = 'sig', ci = null, focusCode = null, hoverCode = null, dimOthers = false;

  // gu outlines, merged from dong polygons
  const guGroups = d3.groups(feats, f => f.properties.gu);

  function layout(w) {
    W = Math.max(150, w);
    H = Math.round(W * 0.74);
    proj = d3.geoMercator().fitExtent([[8, 8], [W - 8, H - 8]], S.geo);
    path = d3.geoPath(proj);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);

    const p = gFill.selectAll('path.dong').data(feats, f => f.properties.code);
    p.enter().append('path').attr('class', 'dong')
      .attr('stroke', C.paper).attr('stroke-width', 0.5)
      .attr('cursor', interactive ? 'pointer' : null)
      .on('pointerenter', interactive ? onEnter : null)
      .on('pointermove', interactive ? ev => tip.show(lastTip, ev) : null)
      .on('pointerleave', interactive ? onLeave : null)
      .on('click', interactive ? ((ev, f) => bus.set({ dong: f.properties.code })) : null)
      .merge(p)
      .attr('d', path);

    const g = gGu.selectAll('path.gu').data(guGroups);
    g.enter().append('path').attr('class', 'gu').attr('fill', 'none')
      .attr('stroke-width', 0.9).attr('pointer-events', 'none')
      .merge(g)
      .attr('stroke', 'rgba(23,21,15,0.22)')
      .attr('d', d => path({ type: 'FeatureCollection', features: d[1] }));

    paint(false);
    applyFocus(false);
  }

  let lastTip = '';
  function onEnter(ev, f) {
    hoverCode = f.properties.code;
    const d = S.byCode.get(hoverCode);
    const sig = d && signature(d);
    const rows = [`<b>${f.properties.en}</b> <span class="t-ko">${f.properties.name}</span><br>`,
                  `<div class="t-row"><span>${d ? fmt(d.n) : '–'} shops in all</span><span>${f.properties.gu}</span></div>`];
    if (mode === 'lq' && ci != null) {
      const c = d && cell(d, ci);
      rows.push(`<div class="t-row"><span>${S.cats[ci].en}</span><span>${c ? fmt(c.n) : 0}</span></div>`);
      rows.push(`<div class="t-row"><span>vs. city average</span><span>${c ? lqTxt(c.lq) : 'none'}</span></div>`);
    } else if (sig) {
      rows.push(`<div class="t-row"><span>Signature trade</span><span>${sig.cat.en}</span></div>`);
      rows.push(`<div class="t-row"><span>vs. city average</span><span>${lqTxt(sig.lq)}</span></div>`);
    }
    lastTip = rows.join('');
    tip.show(lastTip, ev);
    gFill.selectAll('path.dong').attr('stroke-width', x => x.properties.code === hoverCode ? 1.6 : 0.5)
      .attr('stroke', x => x.properties.code === hoverCode ? C.ink : C.paper)
      .filter(x => x.properties.code === hoverCode).raise();
    gMark.raise();
  }
  function onLeave() {
    hoverCode = null; tip.hide();
    gFill.selectAll('path.dong').attr('stroke-width', 0.5).attr('stroke', C.paper);
    applyFocus(false);
  }

  function fillOf(f) {
    const d = S.byCode.get(f.properties.code);
    if (!d) return C['paper-2'];
    if (mode === 'lq' && ci != null) return lqColor(lq(d, ci));
    const sig = signature(d);
    return sig ? lqColor(sig.lq) : C['lq-mid'];
  }

  function paint(animate = true) {
    const sel = gFill.selectAll('path.dong');
    (animate ? sel.transition().duration(560).ease(d3.easeCubicOut) : sel)
      .attr('fill', fillOf);
    svg.attr('aria-label', mode === 'lq' && ci != null
      ? `Map of Seoul neighbourhoods shaded by how common ${S.cats[ci].en} are relative to the city average.`
      : 'Map of Seoul neighbourhoods shaded by how distinctive each one’s leading trade is.');
  }

  function applyFocus(animate = true) {
    if (!path) return;
    const sel = gFill.selectAll('path.dong');
    (animate ? sel.transition().duration(500) : sel)
      .attr('opacity', f => (!dimOthers || !focusCode) ? 1
        : (f.properties.code === focusCode ? 1 : 0.2));

    const f = focusCode ? feats.find(x => x.properties.code === focusCode) : null;
    const mk = gMark.selectAll('g.mk').data(f && labels ? [f] : []);
    mk.exit().remove();
    const e = mk.enter().append('g').attr('class', 'mk').attr('pointer-events', 'none');
    e.append('path').attr('class', 'mk-ring').attr('fill', 'none');
    e.append('line').attr('class', 'mk-lead');
    e.append('text').attr('class', 'mk-en').attr('font-weight', 600).attr('font-size', 12.5);
    e.append('text').attr('class', 'mk-ko ko').attr('font-size', 10.5);
    const m = e.merge(mk);
    m.select('.mk-ring').attr('d', path).attr('stroke', C.ink).attr('stroke-width', 1.6);
    m.each(function (d) {
      const [cx, cy] = path.centroid(d);
      const up = cy > H * 0.42;
      const ly = up ? cy - 30 : cy + 30;
      const right = cx < W * 0.62;
      const lx = cx + (right ? 12 : -12);
      const g = d3.select(this);
      g.select('.mk-lead').attr('x1', cx).attr('y1', cy).attr('x2', cx).attr('y2', ly)
        .attr('stroke', C.ink).attr('stroke-width', 1);
      g.select('.mk-en').attr('x', lx).attr('y', ly - 2)
        .attr('text-anchor', right ? 'start' : 'end').attr('fill', C.ink)
        .text(d.properties.en);
      g.select('.mk-ko').attr('x', lx).attr('y', ly + 11)
        .attr('text-anchor', right ? 'start' : 'end').attr('fill', C.muted)
        .text(d.properties.name);
    });
    gMark.raise();
  }

  /* zoom-to-feature for the guided tour */
  let zoomT = d3.zoomIdentity;
  function flyTo(code, k = 1, animate = true) {
    let t = d3.zoomIdentity;
    if (code && k > 1) {
      const f = feats.find(x => x.properties.code === code);
      if (f) {
        const [[x0, y0], [x1, y1]] = path.bounds(f);
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
        t = d3.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-cx, -cy);
      }
    }
    zoomT = t;
    (animate ? gZoom.transition().duration(900).ease(d3.easeCubicInOut) : gZoom)
      .attr('transform', t.toString());
    gFill.selectAll('path.dong').attr('stroke-width', 0.5 / Math.max(1, t.k));
    gGu.selectAll('path.gu').attr('stroke-width', 0.9 / Math.max(1, t.k));
  }

  const api = {
    mode(m, catIndex) { mode = m; if (catIndex !== undefined) ci = catIndex; paint(); return api; },
    cat(catIndex) { ci = catIndex; if (ci != null) mode = 'lq'; paint(); return api; },
    focus(code, { dim = true, zoom = 1, animate = true } = {}) {
      focusCode = code; dimOthers = dim;
      applyFocus(animate); flyTo(code, zoom, animate);
      return api;
    },
    redraw: () => { paint(false); applyFocus(false); },
  };

  responsive(host, layout);
  return api;
}
