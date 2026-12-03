/* ============================================================
   The swarm — every Seoul neighbourhood placed on one axis by how
   over-represented a single trade is. Shows whether a trade is spread
   evenly across the city or hoarded by two or three streets.
   Drag across the axis to brush a range; the map follows.
   ============================================================ */
import { S, C, lqColor, lq, cnt, cell, tip, lqTxt, fmt, pct, bus, responsive, ranking } from './core.js?v=132';

export function makeSwarm(host, opts = {}) {
  const { minN = 5, height = 300, onBrush = null } = opts;

  const svg = d3.select(host).append('svg').attr('role', 'img');
  const gAxis = svg.append('g').attr('class', 's-axis');
  const gBrush = svg.append('g').attr('class', 's-brush');
  const gDots = svg.append('g').attr('class', 's-dots');
  const gNote = svg.append('g').attr('class', 's-note');

  let W = 0, H = height, x = null, ci = null, nodes = [], sim = null, highlight = new Set();
  const M = { t: 26, r: 18, b: 42, l: 18 };

  function layout(w) {
    W = Math.max(300, w);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    x = d3.scaleLog().domain([0.08, 200]).range([M.l, W - M.r]).clamp(true);
    drawAxis();
    if (ci != null) update(ci, false);
  }

  function drawAxis() {
    const ticks = [0.1, 0.25, 0.5, 1, 2, 5, 10, 25, 50, 100];
    const yb = H - M.b;
    const g = gAxis.selectAll('g.tk').data(ticks).join(enter => {
      const t = enter.append('g').attr('class', 'tk');
      t.append('line');
      t.append('text').attr('class', 'tick-text').attr('text-anchor', 'middle').attr('y', yb + 16);
      return t;
    });
    g.attr('transform', d => `translate(${x(d)},0)`);
    g.select('line').attr('y1', M.t - 8).attr('y2', yb)
      .attr('stroke', d => d === 1 ? C.ink : C.rule)
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', d => d === 1 ? '3 3' : null);
    g.select('text')
      .attr('fill', d => d === 1 ? C.ink : C.muted)
      .text(d => d === 1 ? 'city average' : (d < 1 ? d + '×' : d + '×'));

    gAxis.selectAll('text.cap').data([0]).join('text').attr('class', 'cap axis-label')
      .attr('x', W - M.r).attr('y', H - 6).attr('text-anchor', 'end')
      .text('MORE CONCENTRATED →');
  }

  function update(catIndex, animate = true) {
    ci = catIndex;
    const cat = S.cats[ci];
    const pool = S.dongs.filter(d => cnt(d, ci) >= minN);
    const yMid = (M.t + (H - M.b)) / 2;
    const rad = d => Math.max(2.6, Math.min(9, Math.sqrt(cnt(d, ci)) * 0.55));

    nodes = pool.map(d => {
      const prev = nodes.find(n => n.code === d.code);
      return {
        code: d.code, d, lq: lq(d, ci), n: cnt(d, ci),
        r: rad(d), x: prev ? prev.x : x(lq(d, ci)), y: prev ? prev.y : yMid,
      };
    });

    if (sim) sim.stop();
    sim = d3.forceSimulation(nodes)
      .force('x', d3.forceX(d => x(d.lq)).strength(1))
      .force('y', d3.forceY(yMid).strength(0.07))
      .force('collide', d3.forceCollide(d => d.r + 0.9).iterations(3))
      .alpha(0.9).alphaDecay(0.06)
      .on('tick', render);
    if (!animate) { for (let i = 0; i < 180; i++) sim.tick(); sim.stop(); render(); }

    svg.attr('aria-label',
      `Each dot is a Seoul neighbourhood with at least ${minN} ${cat.en.toLowerCase()}. ` +
      `Position shows how common they are compared with the city average.`);

    // annotate the leaders
    const lead = nodes.slice().sort((a, b) => b.lq - a.lq).slice(0, 3);
    const nt = gNote.selectAll('g.nt').data(lead, d => d.code);
    nt.exit().remove();
    const e = nt.enter().append('g').attr('class', 'nt').attr('pointer-events', 'none');
    e.append('text').attr('class', 'annot').attr('text-anchor', 'middle').attr('font-weight', 600);
    e.append('text').attr('class', 'annot nt-ko').attr('text-anchor', 'middle').attr('font-size', 10);
    nt.merge(e).each(function (d, i) {
      const g = d3.select(this);
      g.select('text:not(.nt-ko)').attr('fill', C.accent).text(d.d.en.replace(/-dong$/, ''));
      g.select('.nt-ko').attr('fill', C.muted).attr('dy', 11).text(lqTxt(d.lq));
    });
    positionNotes();
  }

  function positionNotes() {
    gNote.selectAll('g.nt').attr('transform', d => {
      const n = nodes.find(n => n.code === d.code);
      return n ? `translate(${n.x},${Math.max(M.t + 2, n.y - n.r - 8)})` : null;
    });
  }

  function render() {
    const sel = gDots.selectAll('circle.dot').data(nodes, d => d.code);
    sel.exit().transition().duration(250).attr('r', 0).remove();
    sel.enter().append('circle').attr('class', 'dot')
      .attr('stroke', C.paper).attr('stroke-width', 1).attr('cursor', 'pointer')
      .attr('r', 0)
      .on('pointerenter', (ev, d) => {
        tip.show([
          `<b>${d.d.en}</b> <span class="t-ko">${d.d.ko}</span><br>`,
          `<div class="t-row"><span>${S.cats[ci].en}</span><span>${fmt(d.n)}</span></div>`,
          `<div class="t-row"><span>vs. city average</span><span>${lqTxt(d.lq)}</span></div>`,
          `<div class="t-row"><span>All shops here</span><span>${fmt(d.d.n)}</span></div>`,
        ].join(''), ev);
        gDots.selectAll('circle.dot').attr('opacity', o => o.code === d.code ? 1 : 0.25);
      })
      .on('pointerleave', () => { tip.hide(); paintOpacity(); })
      .on('click', (ev, d) => bus.set({ dong: d.code }))
      .merge(sel)
      .attr('cx', d => d.x).attr('cy', d => d.y)
      .attr('r', d => d.r)
      .attr('fill', d => lqColor(d.lq));
    paintOpacity();
    positionNotes();
  }

  function paintOpacity() {
    gDots.selectAll('circle.dot')
      .attr('opacity', d => highlight.size === 0 ? 0.92 : (highlight.has(d.code) ? 1 : 0.2))
      .attr('stroke', d => highlight.has(d.code) ? C.ink : C.paper)
      .attr('stroke-width', d => highlight.has(d.code) ? 1.6 : 1);
  }

  /* brush across the axis -> callback with the dongs inside */
  function installBrush() {
    const brush = d3.brushX()
      .extent([[M.l, M.t - 8], [W - M.r, H - M.b]])
      .on('brush end', ev => {
        if (!ev.selection) { highlight = new Set(); paintOpacity(); onBrush && onBrush(null); return; }
        const [a, b] = ev.selection.map(x.invert);
        const inside = nodes.filter(n => n.lq >= a && n.lq <= b);
        highlight = new Set(inside.map(n => n.code));
        paintOpacity();
        onBrush && onBrush({ lo: a, hi: b, dongs: inside.map(n => n.d) });
      });
    gBrush.call(brush);
    gBrush.selectAll('.selection').attr('fill', C.accent).attr('fill-opacity', 0.07)
      .attr('stroke', C.accent).attr('stroke-width', 1);
    gBrush.selectAll('.handle').attr('fill', C.accent).attr('fill-opacity', 0.35);
  }

  const api = {
    cat(catIndex, animate = true) { update(catIndex, animate); return api; },
    highlight(codes) { highlight = new Set(codes || []); paintOpacity(); return api; },
    enableBrush() { installBrush(); return api; },
    redraw: () => { if (ci != null) update(ci, false); },
  };

  responsive(host, layout);
  return api;
}
