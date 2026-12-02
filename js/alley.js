/* ============================================================
   The alley explorer — every restaurant Kakao finds on one block,
   plotted where it actually stands. Shops serving the street's dish
   are picked out; everything else is context. Pick an alley, hover a
   shop, or click a category to pull it out of the crowd.
   ============================================================ */
import { C, tip, fmt, responsive, el, tableView } from './core.js?v=101';

export async function makeAlleys(hosts) {
  const data = await fetch('data/alleys.json').then(r => r.json());
  const { map: mapHost, list: listHost, picker: pickHost, note: noteHost } = hosts;

  let cur = data.alleys[0];
  let hiCat = null;                 // a category clicked in the list

  /* ---- alley picker ---------------------------------------------------- */
  const seg = el('div', { class: 'seg seg-wrap' });
  data.alleys.forEach(a => {
    const b = el('button', { type: 'button' },
      `${a.en} <span class="ko">${a.ko}</span>`);
    b.setAttribute('aria-pressed', String(a === cur));
    b.onclick = () => {
      cur = a; hiCat = null;
      [...seg.children].forEach(c => c.setAttribute('aria-pressed', String(c === b)));
      draw(); renderList(); renderNote();
    };
    seg.append(b);
  });
  pickHost.append(seg);

  /* ---- map ------------------------------------------------------------- */
  const svg = d3.select(mapHost).append('svg').attr('role', 'img');
  const gDot = svg.append('g');
  const gScale = svg.append('g');
  let W = 0, H = 0;

  function project(a) {
    // local equirectangular metres around the alley centre
    const k = Math.cos(a.lat * Math.PI / 180);
    const pts = a.places.map(p => ({
      ...p,
      mx: (p.x - a.lon) * 111320 * k,
      my: -(p.y - a.lat) * 111320,
    }));
    const r = Math.max(60, d3.max(pts, p => Math.hypot(p.mx, p.my)) || 200);
    return { pts, r };
  }

  function draw() {
    const { pts, r } = project(cur);
    const pad = 26;
    const s = (Math.min(W, H) / 2 - pad) / r;          // px per metre
    const cx = W / 2, cy = H / 2;

    const isDish = p => cur.leaf && p.c === cur.leaf;
    const sel = gDot.selectAll('circle.shop').data(pts, p => p.n + p.a);
    sel.exit().remove();
    sel.enter().append('circle').attr('class', 'shop')
      .attr('stroke', C.paper).attr('stroke-width', 1).attr('cursor', 'pointer')
      .on('pointerenter', (ev, p) => {
        tip.show(`<b>${p.n}</b><br>` +
          `<div class="t-row"><span>${p.c}</span><span></span></div>` +
          `<div style="opacity:.6">${p.a}</div>`, ev);
        gDot.selectAll('circle.shop').attr('opacity', o => o === p ? 1 : 0.2);
      })
      .on('pointerleave', () => { tip.hide(); paint(); })
      .on('click', (ev, p) => { hiCat = hiCat === p.c ? null : p.c; renderList(); paint(); })
      .merge(sel)
      .attr('cx', p => cx + p.mx * s)
      .attr('cy', p => cy + p.my * s)
      .attr('r', p => isDish(p) ? 7 : 4);
    paint();

    // scale bar — the whole point is that these are metres, not a vague blob
    const want = r > 600 ? 200 : r > 300 ? 100 : 50;
    const px = want * s;
    const g = gScale.selectAll('g.sb').data([want]).join(enter => {
      const g = enter.append('g').attr('class', 'sb');
      g.append('line'); g.append('text').attr('class', 'tick-text');
      return g;
    });
    g.attr('transform', `translate(${pad},${H - pad})`);
    g.select('line').attr('x1', 0).attr('x2', px).attr('y1', 0).attr('y2', 0)
      .attr('stroke', C.ink).attr('stroke-width', 1.5);
    g.select('text').attr('x', px / 2).attr('y', -6).attr('text-anchor', 'middle')
      .text(d => d + ' m');
  }

  function paint() {
    const isDish = p => cur.leaf && p.c === cur.leaf;
    gDot.selectAll('circle.shop')
      .attr('fill', p => isDish(p) ? C.accent
                        : (hiCat && p.c === hiCat) ? C['accent-2'] : C['lq-mid'])
      .attr('opacity', p => {
        if (hiCat) return p.c === hiCat ? 1 : 0.18;
        return isDish(p) ? 1 : 0.6;
      });
  }

  function layout(w) {
    W = Math.max(280, w);
    H = Math.round(Math.min(W, 560));
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`)
       .attr('aria-label', `Every restaurant within about 200 metres of ${cur.en}, `
         + `plotted by location. ${cur.leaf ? cur.dishN + ' of them serve ' + cur.dish + '.' : ''}`);
    draw();
  }

  /* ---- category list ---------------------------------------------------- */
  function renderList() {
    listHost.innerHTML = '';
    const entries = Object.entries(cur.leaves);
    const max = d3.max(entries, d => d[1]);
    const ul = el('ol', { class: 'cat-list' });
    entries.slice(0, 16).forEach(([k, v]) => {
      const li = el('li');
      const isDish = k === cur.leaf;
      li.className = (isDish ? 'is-dish ' : '') + (hiCat === k ? 'is-hi' : '');
      li.innerHTML =
        `<span class="lab ko">${k}</span>` +
        `<span class="v">${v}</span>` +
        `<span class="bar"><i style="width:${(v / max) * 100}%"></i></span>`;
      li.onclick = () => { hiCat = hiCat === k ? null : k; renderList(); paint(); };
      ul.append(li);
    });
    listHost.append(ul);
  }

  function renderNote() {
    const a = cur;
    const share = a.n ? d3.format('.1%')(a.dishN / a.n) : '—';
    noteHost.innerHTML = a.leaf
      ? `Kakao classifies <b>${a.dishN}</b> of the <b>${a.n}</b> restaurants here as
         <span class="ko">${a.leaf}</span> — ${share} of the block, about
         <b>${a.lq}&times;</b> the rate across the other food streets on this page.
         Anchored on <span class="ko">${a.anchor}</span>, ${a.anchorAddr.replace('서울특별시 ', '')}.`
      : `Kakao has no category for <span class="ko">${a.dish}</span>, so none of these
         <b>${a.n}</b> restaurants can be identified as serving it. The dish is real;
         the classification is not. Anchored on <span class="ko">${a.anchor}</span>.`;
    if (a.capped) {
      noteHost.innerHTML += ` <span style="color:var(--muted)">${a.capped} of 25 probes hit
        Kakao's 45-result cap, so the total here is an undercount.</span>`;
    }
  }

  renderList(); renderNote();
  responsive(mapHost, layout);
  return { data };
}

/* ============================================================
   One alley, fixed, for use inside a narrative chapter.
   Same marks as the explorer; no picker, no category list.
   ============================================================ */
export async function makeOneAlley(host, slug, opts = {}) {
  const { noteHost = null, ratio = 0.78 } = opts;
  const data = await fetch('data/alleys.json').then(r => r.json());
  const a = data.alleys.find(x => x.slug === slug);
  if (!a) throw new Error('no such alley: ' + slug);

  const svg = d3.select(host).append('svg').attr('role', 'img')
    .attr('aria-label', `Every restaurant within about 200 metres of ${a.en}, plotted by `
      + `location. ${a.leaf ? a.dishN + ' of them are classified as ' + a.dish + '.' : ''}`);
  const gDot = svg.append('g');
  const gScale = svg.append('g');
  const isDish = p => a.leaf && p.c === a.leaf;

  const k = Math.cos(a.lat * Math.PI / 180);
  const pts = a.places.map(p => ({
    ...p,
    mx: (p.x - a.lon) * 111320 * k,
    my: -(p.y - a.lat) * 111320,
  }));
  const rad = Math.max(60, d3.max(pts, p => Math.hypot(p.mx, p.my)) || 200);

  function layout(w) {
    const W = Math.max(260, w), H = Math.round(W * ratio);
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    const pad = 26;
    const s = (Math.min(W, H) / 2 - pad) / rad;
    const cx = W / 2, cy = H / 2;

    gDot.selectAll('circle.shop').data(pts, p => p.n + p.a)
      .join('circle').attr('class', 'shop')
      .attr('cx', p => cx + p.mx * s).attr('cy', p => cy + p.my * s)
      .attr('r', p => isDish(p) ? 7 : 3.5)
      .attr('fill', p => isDish(p) ? C.accent : C['lq-mid'])
      .attr('opacity', p => isDish(p) ? 1 : 0.55)
      .attr('stroke', C.paper).attr('stroke-width', 1)
      .attr('cursor', 'pointer')
      .on('pointerenter', (ev, p) => {
        tip.show(`<b>${p.n}</b><br><div class="t-row"><span>${p.c}</span><span></span></div>` +
          `<div style="opacity:.6">${p.a}</div>`, ev);
        gDot.selectAll('circle.shop').attr('opacity', o => o === p ? 1 : 0.15);
      })
      .on('pointerleave', () => {
        tip.hide();
        gDot.selectAll('circle.shop').attr('opacity', p => isDish(p) ? 1 : 0.55);
      });

    const want = rad > 600 ? 200 : rad > 300 ? 100 : 50;
    const px = want * s;
    const g = gScale.selectAll('g.sb').data([want]).join(enter => {
      const g = enter.append('g').attr('class', 'sb');
      g.append('line'); g.append('text').attr('class', 'tick-text');
      return g;
    });
    g.attr('transform', `translate(${pad},${H - pad})`);
    g.select('line').attr('x1', 0).attr('x2', px).attr('y1', 0).attr('y2', 0)
      .attr('stroke', C.ink).attr('stroke-width', 1.5);
    g.select('text').attr('x', px / 2).attr('y', -6).attr('text-anchor', 'middle')
      .text(d => d + ' m');
  }

  responsive(host, layout);
  return { alley: a };
}
