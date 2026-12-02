/* ============================================================
   The fingerprint — a radial profile of one neighbourhood.
   Each of the 100 trades is a spoke. The dashed ring is the Seoul
   average (LQ = 1): spokes reach outward where a trade is over-
   represented, inward where it is scarce. A generic neighbourhood
   is a near-circle; a specialist has one spike.
   ============================================================ */
import { S, C, lqColor, lq, cnt, cell, tip, lqTxt, fmt, pct, bus, responsive, tableView, signature } from './core.js?v=101';

const GROUPS = [
  ['food',    'Eating & drinking'],
  ['retail',  'Shops & wholesale'],
  ['home',    'Home & furnishing'],
  ['auto',    'Motor trade'],
  ['service', 'Everyday services'],
  ['pro',     'Professional offices'],
  ['health',  'Health'],
  ['learn',   'Learning'],
  ['leisure', 'Leisure'],
];

export function makeFingerprint(host, opts = {}) {
  const {
    interactive = true,
    showGroups = true,
    labelTop = 3,
  } = opts;

  // spoke order: grouped, then by citywide size
  const order = [];
  const groupSpan = [];
  GROUPS.forEach(([g, label]) => {
    const ids = S.cats.map((c, i) => [c, i]).filter(([c]) => c.g === g)
      .sort((a, b) => b[0].n - a[0].n).map(([, i]) => i);
    if (!ids.length) return;
    groupSpan.push({ g, label, from: order.length, to: order.length + ids.length - 1 });
    order.push(...ids);
  });
  const slot = new Map(order.map((ci, k) => [ci, k]));
  const N = order.length;

  const svg = d3.select(host).append('svg').attr('role', 'img');
  const gRoot = svg.append('g');
  const gGroups = gRoot.append('g').attr('class', 'fp-groups');
  const gRings  = gRoot.append('g').attr('class', 'fp-rings');
  const gSpokes = gRoot.append('g').attr('class', 'fp-spokes');
  const gCmp    = gRoot.append('g').attr('class', 'fp-compare');
  const gHit    = gRoot.append('g').attr('class', 'fp-hit');
  const gLab    = gRoot.append('g').attr('class', 'fp-labels');
  const gCore   = gRoot.append('g').attr('class', 'fp-core');

  let R = 0, r0 = 0, rRef = 0, rMax = 0, rS = null, size = 0, narrow = false;
  let cur = null, cmp = null;

  const ang = k => (k / N) * Math.PI * 2 - Math.PI / 2;
  const pt = (k, r) => [Math.cos(ang(k)) * r, Math.sin(ang(k)) * r];

  function layout(w) {
    // never taller than the box we are pinned inside
    const box = host.closest('.scrolly-graphic');
    narrow = window.innerWidth <= 900;
    const hAvail = box ? box.clientHeight - (narrow ? 40 : 10) : Infinity;
    const groups = showGroups && !narrow;
    gGroups.attr('display', groups ? null : 'none');
    size = Math.max(240, Math.min(w, hAvail, 680));
    const pad = Math.round(size * (groups ? 0.115 : narrow ? 0.15 : 0.055));
    R = size / 2;
    rMax = R - pad;
    r0 = rMax * 0.26;                 // centre hole
    rS = d3.scaleLog().domain([0.1, 72]).range([r0, rMax]).clamp(true);
    rRef = rS(1);

    svg.attr('width', size).attr('height', size)
       .attr('viewBox', `${-R} ${-R} ${size} ${size}`);

    // reference rings
    const rings = [[0.25, '¼×'], [1, 'Seoul average'], [4, '4×'], [16, '16×'], [64, '64×']];
    const rg = gRings.selectAll('g.ring').data(rings).join(enter => {
      const g = enter.append('g').attr('class', 'ring');
      g.append('circle').attr('fill', 'none');
      g.append('text').attr('class', 'tick-text').attr('text-anchor', 'middle');
      return g;
    });
    rg.select('circle')
      .attr('r', d => rS(d[0]))
      .attr('stroke', d => d[0] === 1 ? C.ink : C.rule)
      .attr('stroke-width', d => d[0] === 1 ? 1.25 : 1)
      .attr('stroke-dasharray', d => d[0] === 1 ? '3 3' : null);
    rg.select('text')
      .attr('y', d => -rS(d[0]) - 4)
      .attr('font-size', d => d[0] === 1 ? 9.5 : 8.5)
      .attr('fill', d => d[0] === 1 ? C.ink : C.muted)
      .attr('letter-spacing', d => d[0] === 1 ? '0.1em' : null)
      .text(d => d[1]);

    // group arcs + labels
    if (groups) {
      const arc = d3.arc().innerRadius(rMax + 9).outerRadius(rMax + 10)
        .startAngle(d => ang(d.from - 0.5) + Math.PI / 2)
        .endAngle(d => ang(d.to + 0.5) + Math.PI / 2);
      const gg = gGroups.selectAll('g.grp').data(groupSpan).join(enter => {
        const g = enter.append('g').attr('class', 'grp');
        g.append('path');
        g.append('text').attr('class', 'axis-label').attr('font-size', 7.5);
        return g;
      });
      gg.select('path').attr('d', arc).attr('fill', C.rule);
      gg.select('text').each(function (d) {
        const mid = (d.from + d.to) / 2, a = ang(mid);
        const flip = Math.cos(a) < 0;
        const [x, y] = pt(mid, rMax + 20);
        d3.select(this)
          .attr('transform', `translate(${x},${y}) rotate(${(a * 180 / Math.PI) + (flip ? 180 : 0)})`)
          .attr('text-anchor', flip ? 'end' : 'start')
          .text(d.label.toUpperCase());
      });
    }
    paint(false);
  }

  /* ---- drawing -------------------------------------------------------- */
  function spokeData(dong) {
    return order.map((ci, k) => {
      const c = cell(dong, ci);
      const v = c ? c.lq : 0;
      return { ci, k, lq: v, n: c ? c.n : 0, chg: c ? c.chg : 0, cat: S.cats[ci] };
    });
  }

  function paint(animate = true) {
    if (!cur || !rS) return;
    const data = spokeData(cur);
    const sig = signature(cur);
    const t = animate ? d3.transition().duration(820).ease(d3.easeCubicInOut) : null;

    const sel = gSpokes.selectAll('line.spoke').data(data, d => d.ci);
    const enter = sel.enter().append('line').attr('class', 'spoke')
      .attr('stroke-linecap', 'round')
      .attr('x1', d => pt(d.k, rRef)[0]).attr('y1', d => pt(d.k, rRef)[1])
      .attr('x2', d => pt(d.k, rRef)[0]).attr('y2', d => pt(d.k, rRef)[1]);
    const all = enter.merge(sel);
    (t ? all.transition(t) : all)
      .attr('x1', d => pt(d.k, d.lq > 0 ? rRef : rRef)[0])
      .attr('y1', d => pt(d.k, rRef)[1])
      .attr('x2', d => pt(d.k, d.lq > 0 ? rS(d.lq) : rRef)[0])
      .attr('y2', d => pt(d.k, d.lq > 0 ? rS(d.lq) : rRef)[1])
      .attr('stroke', d => d.lq > 0 ? lqColor(d.lq) : C.rule)
      .attr('stroke-width', d => sig && d.ci === sig.cat.i ? 5 : 2.6)
      .attr('opacity', d => d.lq > 0 ? (sig && d.ci === sig.cat.i ? 1 : 0.92) : 0.35);

    // the hole — neighbourhood name
    const core = gCore.selectAll('g.core').data([cur]).join(enter => {
      const g = enter.append('g').attr('class', 'core');
      g.append('text').attr('class', 'c-en').attr('text-anchor', 'middle');
      g.append('text').attr('class', 'c-ko ko').attr('text-anchor', 'middle');
      g.append('text').attr('class', 'c-n').attr('text-anchor', 'middle');
      return g;
    });
    const fs = Math.max(11, Math.min(17, r0 * 0.22));
    core.select('.c-en').attr('y', -5).attr('font-size', fs).attr('font-weight', 600)
      .attr('fill', C.ink).text(d => d.en.replace(/-dong$/, ''));
    core.select('.c-ko').attr('y', 12).attr('font-size', fs * 0.8).attr('fill', C.muted).text(d => d.ko);
    core.select('.c-n').attr('y', 28).attr('font-size', fs * 0.62).attr('fill', C.muted)
      .attr('letter-spacing', '0.08em').text(d => fmt(d.n) + ' SHOPS');

    // selective direct labels on the biggest spikes
    const tops = data.filter(d => d.n >= 10).sort((a, b) => b.lq - a.lq).slice(0, labelTop)
      .filter(d => d.lq >= 2.2);
    const lab = gLab.selectAll('g.lb').data(tops, d => d.ci);
    lab.exit().remove();
    const le = lab.enter().append('g').attr('class', 'lb');
    le.append('path').attr('class', 'annot-lead');
    le.append('text').attr('class', 'annot');
    le.append('text').attr('class', 'annot lb-v');
    const la = le.merge(lab).attr('opacity', 0);
    la.transition().delay(animate ? 500 : 0).duration(animate ? 350 : 0).attr('opacity', 1);
    la.each(function (d, i) {
      const a = ang(d.k), flip = Math.cos(a) < 0;
      const rEnd = rS(d.lq);
      const [x1, y1] = pt(d.k, rEnd + 3);
      const out = Math.min(rMax + 4, rEnd + 16);
      const [x2, y2] = pt(d.k, out);
      const x3 = x2 + (flip ? -13 : 13);
      const g = d3.select(this);
      g.select('path').attr('d', `M${x1},${y1}L${x2},${y2}L${x3},${y2}`).attr('stroke', C['ink-2']);
      g.select('text:not(.lb-v)')
        .attr('x', x3 + (flip ? -4 : 4)).attr('y', y2 - 1)
        .attr('text-anchor', flip ? 'end' : 'start')
        .attr('font-weight', i === 0 ? 600 : 400)
        .attr('fill', i === 0 ? C.accent : C['ink-2'])
        .text(d.cat.en);
      g.select('.lb-v')
        .attr('x', x3 + (flip ? -4 : 4)).attr('y', y2 + 11)
        .attr('text-anchor', flip ? 'end' : 'start')
        .attr('font-size', 11).attr('fill', C.muted)
        .text(narrow ? lqTxt(d.lq) : lqTxt(d.lq) + ' · ' + fmt(d.n) + ' shops');
    });

    drawCompare();

    // hit targets
    if (interactive) {
      const hit = gHit.selectAll('line.hit').data(data, d => d.ci);
      hit.enter().append('line').attr('class', 'hit')
        .attr('stroke', 'transparent').attr('stroke-width', Math.max(7, (2 * Math.PI * rMax) / N))
        .attr('cursor', 'pointer')
        .on('pointerenter', (ev, d) => {
          gSpokes.selectAll('line.spoke').attr('opacity', x => x.ci === d.ci ? 1 : 0.22);
          const bits = [
            `<b>${d.cat.en}</b> <span class="t-ko">${d.cat.ko}</span><br>`,
            `<div class="t-row"><span>Shops here</span><span>${fmt(d.n)}</span></div>`,
            `<div class="t-row"><span>vs. city average</span><span>${d.lq ? lqTxt(d.lq) : 'none'}</span></div>`,
          ];
          if (d.n >= 10) bits.push(`<div class="t-row"><span>Change in 2025</span><span>${pct(d.chg)}</span></div>`);
          bits.push(`<div style="opacity:.55;margin-top:.3rem">click to map this trade</div>`);
          tip.show(bits.join(''), ev);
        })
        .on('pointermove', ev => tip.show(document.querySelector('.tip').innerHTML, ev))
        .on('pointerleave', () => { tip.hide(); paintOpacity(); })
        .on('click', (ev, d) => bus.set({ cat: d.ci }))
        .merge(hit)
        .attr('x1', d => pt(d.k, r0)[0]).attr('y1', d => pt(d.k, r0)[1])
        .attr('x2', d => pt(d.k, rMax)[0]).attr('y2', d => pt(d.k, rMax)[1]);
    }
  }

  function paintOpacity() {
    const sig = signature(cur);
    gSpokes.selectAll('line.spoke')
      .attr('opacity', d => d.lq > 0 ? (sig && d.ci === sig.cat.i ? 1 : 0.92) : 0.35);
  }

  function drawCompare() {
    const data = cmp ? spokeData(cmp).filter(d => d.lq > 0) : [];
    const line = d3.lineRadial()
      .angle(d => ang(d.k) + Math.PI / 2)
      .radius(d => rS(d.lq))
      .curve(d3.curveCardinalClosed.tension(0.6));
    const p = gCmp.selectAll('path.cmp').data(data.length ? [data] : []);
    p.exit().remove();
    p.enter().append('path').attr('class', 'cmp')
      .attr('fill', 'none').attr('stroke-width', 2)
      .attr('stroke-dasharray', '4 3')
      .merge(p)
      .attr('stroke', C['accent-2'])
      .attr('d', line);
    const t = gCmp.selectAll('text.cmp-lab').data(cmp ? [cmp] : []);
    t.exit().remove();
    t.enter().append('text').attr('class', 'cmp-lab annot')
      .merge(t)
      .attr('x', 0).attr('y', rMax + 32).attr('text-anchor', 'middle')
      .attr('fill', C['accent-2']).attr('font-weight', 600)
      .text(d => 'compared with ' + d.en);
  }

  /* ---- public --------------------------------------------------------- */
  const api = {
    set(dongKo, animate = true) {
      const d = typeof dongKo === 'string' ? S.byKo.get(dongKo) : dongKo;
      if (!d || d === cur) return api;
      cur = d;
      svg.attr('aria-label',
        `Trade profile of ${d.en}. ${(signature(d) || {}).cat ? signature(d).cat.en + ' is ' + lqTxt(signature(d).lq) + ' the city average.' : ''}`);
      paint(animate);
      return api;
    },
    compare(dongKo) {
      cmp = dongKo ? (typeof dongKo === 'string' ? S.byKo.get(dongKo) : dongKo) : null;
      drawCompare();
      return api;
    },
    current: () => cur,
    redraw: () => paint(false),
  };

  responsive(host, layout);
  return api;
}

/** Legend for the shared LQ ramp. */
export function lqLegend(host) {
  const cells = [0.2, 0.4, 0.7, 1, 2, 5, 15, 50];
  const h = document.createElement('div');
  h.className = 'ramp';
  h.innerHTML = `<span>Rarer than the city</span><span class="cells">${
    cells.map(v => `<i style="background:${lqColor(v)}"></i>`).join('')
  }</span><span>Far more common</span>`;
  host.appendChild(h);
}
