import { readTokens, fmt, responsive } from './core.js?v=115';
import { makeCuisine } from './cuisine.js?v=115';
import { makeHistory } from './history.js?v=115';
import { makeBgVideo } from './ytbg.js?v=115';
import { makeOpening } from './opening.js?v=115';
import { makeHero } from './hero.js?v=115';

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

main();

async function main() {
  readTokens();
  makeHero($('#hero-table'));
  makeBgVideo($('#eaten'), { id: '2-eLityiAVs', start: 84, end: 129 }).catch(e => console.warn('film:', e));
  makeOpening($('#open')).catch(e => console.warn('opening:', e));
  layoutChapters();          // must run before any chart measures its container

  const jobs = [
    // --- opening: the raw register -----------------------------------------
    cityStage(),

    // --- the chapters, all on one map ---------------------------------------
    storyMap().catch(e => console.warn('story map:', e)),

    // --- explore -------------------------------------------------------------
    makeCuisine({
      main: $('#cuisine-map'), note: $('#cuisine-note'),
      legend: $('#cuisine-legend'), picker: $('#cuisine-table'),
    }).then(api => {
      $$('[data-cuisine-stat="n"]').forEach(x => x.textContent = fmt(api.data.grand));
    }).catch(e => console.warn('cuisine maps:', e)),
  ];

  await Promise.allSettled(jobs);
  revealOnScroll();
  buildStack($('#growing'));
  document.body.classList.add('ready');
}

/**
 * Pair each figure with the prose that introduces it, so a chapter reads as two
 * columns on a wide screen rather than one narrow ribbon down the middle. Done
 * in the DOM rather than the markup, so the article stays a flat and readable
 * sequence of paragraphs and figures.
 */
function layoutChapters() {
  $$('section.chapter').forEach(sec => {
    const kids = [...sec.children];
    for (let i = 0; i < kids.length - 1; i++) {
      const text = kids[i], fig = kids[i + 1];
      const isText = text.classList.contains('col') || text.classList.contains('col-wide');
      // the photo stack runs full width, so it is not paired into a spread
      const isFig = fig.tagName === 'FIGURE';
      if (!isText || !isFig) continue;
      const spread = document.createElement('div');
      spread.className = 'spread';
      sec.insertBefore(spread, text);
      spread.append(text, fig);
      i++;                                   // the figure is consumed
    }
  });
}

/** Remove a figure whose chart could not be built, caption and all. */
function drop(sel) {
  const n = $(sel);
  if (!n) return;
  (n.closest('figure') || n).remove();
}

/**
 * The story map: one map behind every chapter. Each card names a scene, and
 * whichever card is crossing the middle of the screen decides where the map
 * is. Itaewon's photo cards also light their own pin.
 */
async function storyMap() {
  const host = $('#story-map-canvas');
  if (!host) return;
  const { makeStoryMap } = await import('./storymap.js?v=115');
  const map = await makeStoryMap(host, { caption: $('#story-caption') });
  $$('[data-fish="n"]').forEach(x => { x.textContent = '961'; });

  const cards = $$('#story .sc');
  const placeCards = cards.filter(c => c.dataset.pin != null);
  map.setPins(placeCards.map(c => ({ x: +c.dataset.x, y: +c.dataset.y, kind: c.dataset.kind })));

  // The card nearest the middle of the screen sets the scene. Checked on
  // every scroll frame, so a jump (a link, a reload part-way down) lands on
  // the right scene instead of waiting for a card to cross a line.
  let current = null;
  const pick = () => {
    // a card takes over once its top has come up past 60% of the screen,
    // so the map never changes before the card that changes it is in view
    const line = window.innerHeight * 0.6;
    let best = cards[0];
    for (const c of cards) {
      if (c.getBoundingClientRect().top < line) best = c; else break;
    }
    if (!best || best === current) return;
    current = best;
    map.go(best.dataset.scene);
    map.setActivePin(best.dataset.pin != null ? +best.dataset.pin : -1);
  };
  // 22 boxes measured per scroll event is cheap; doing it right away means a
  // paused or throttled frame loop can never leave the map on the wrong scene
  const onScroll = () => pick();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  pick();
  explore(map);
  return map;
}

/**
 * The explore card: each button shades the story map by that type's share.
 * After a couple of picks, or a little while, it points the reader to
 * Chinese; picking Chinese carries them on to the cards about it.
 */
function explore(map) {
  $$('#story .sc-explore').forEach(card => exploreCard(map, card));
}
function exploreCard(map, card) {
  const btn = $('.dd-btn', card), list = $('.dd-list', card), val = $('.dd-val', card);
  const opts = $$('[role="option"]', list);
  const key = $('.dd-key', list);
  let picks = 0, timer = 0;
  const doNudge = () => { if (!card.classList.contains('is-done')) card.classList.add('is-nudging'); };

  const open = on => {
    list.hidden = !on; btn.setAttribute('aria-expanded', String(on));
    if (on) (opts.find(o => o.getAttribute('aria-selected') === 'true') || opts[0]).focus();
  };
  const choose = o => {
    opts.forEach(x => x.setAttribute('aria-selected', String(x === o)));
    val.textContent = o.textContent;
    open(false); btn.focus({ preventScroll: true });
    map.setPick(+o.dataset.i, o.dataset.title);
    if (o === key) {
      // the pick the story wants: on to the cards about it
      card.classList.remove('is-nudging');
      card.classList.add('is-done');
      const next = $(card.dataset.next);
      if (next) setTimeout(() => next.scrollIntoView({ behavior: 'smooth', block: 'center' }), 1100);
      return;
    }
    if (++picks >= 2) doNudge();
  };
  btn.addEventListener('click', () => open(list.hidden));
  opts.forEach(o => o.addEventListener('click', () => choose(o)));
  list.addEventListener('keydown', e => {
    const i = opts.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); opts[Math.min(opts.length - 1, i + 1)].focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); opts[Math.max(0, i - 1)].focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (i >= 0) choose(opts[i]); }
    else if (e.key === 'Escape') { open(false); btn.focus(); }
  });
  document.addEventListener('click', e => { if (!card.querySelector('.dd').contains(e.target)) open(false); });
  $('.nudge-key', card).addEventListener('click', () => choose(key));
  // a reader who looks but does not pick is pointed there too
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !timer) timer = setTimeout(doNudge, 9000);
  }), { rootMargin: '-40% 0px -40% 0px' }).observe(card);
}

/**
 * The opening stage: the map of every restaurant and the income chart share
 * one pinned frame. Each card names the graphic it sits on; whichever card
 * is crossing the middle of the screen decides which one shows.
 */
async function cityStage() {
  const sec = $('#city');
  if (!sec) return;
  const { makePoints } = await import('./points.js?v=115');
  const [map, chart] = await Promise.all([
    makePoints($('#raw-map'), { ratio: 0.74, onCount: (k, n) => {
      $('.drop-count b', sec).textContent = fmt(k);
    } }),
    makeHistory($('#history-chart'), { tableHost: $('#history-table'), manual: true })
      .catch(e => { console.warn('history:', e); return null; }),
  ]);
  responsive($('#raw-map'), map.layout);

  // the stage shows only once it is pinned, where the opening hands it Seoul
  const stage = $('.beats-stage', sec);
  const pin = () => stage.classList.toggle('is-pinned', sec.getBoundingClientRect().top <= 1);
  addEventListener('scroll', pin, { passive: true }); pin();
  const { makeCompare } = await import('./compare.js?v=115');
  const compare = makeCompare($('#compare-chart'));
  const layers = $$('.beats-layer', sec);
  const show = (which, draw = 0, drop = false) => {
    layers.forEach(l => l.classList.toggle('is-on', l.dataset.layer === which));
    if (compare) compare.show(which === 'compare');
    if (drop) $('.drop-count', sec).classList.add('is-on');
    // the restaurants drop in on the card that introduces them, once
    if (drop) map.play();
    // the chart's cards draw its lines one at a time, and take them back
    if (chart) chart.step(which === 'chart' ? draw : 0);
  };
  show('map');
  // The cards share one spot. Each has half a screen of scroll; at each
  // hand-over the card on screen fades out, then the next fades in, and the
  // graphic changes while neither is showing.
  const beats = $$('.beat', sec);
  const ease = (u, a, b) => { const x = Math.max(0, Math.min(1, (u - a) / (b - a))); return x * x * (3 - 2 * x); };
  let at = -1;
  const step = () => {
    const r = sec.getBoundingClientRect(), vh = innerHeight;
    const span = r.height - vh;
    const u = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) * beats.length : 0;
    // the first card comes up as the stage pins, not before
    const arrive = r.top > 0 ? Math.max(0, 1 - r.top / (vh * 0.25)) : 1;
    beats.forEach((b, i) => {
      const inn = i ? ease(u, i + 0.04, i + 0.36) : arrive;
      const out = i < beats.length - 1 ? 1 - ease(u, i + 0.64, i + 0.96) : 1;
      const a = Math.min(inn, out);
      b.style.opacity = a.toFixed(3);
      b.style.transform = `translateY(${((1 - inn) * 14 - (1 - out) * 14).toFixed(1)}px)`;
      b.style.pointerEvents = a > 0.5 ? 'auto' : 'none';
    });
    const k = r.top > 0 ? -1 : Math.min(beats.length - 1, Math.floor(u));
    if (k !== at && k >= 0) {
      at = k;
      const b = beats[k];
      show(b.dataset.layer, +(b.dataset.draw || 0), k === 0 || !!b.dataset.play);
    }
  };
  addEventListener('scroll', step, { passive: true }); addEventListener('resize', step); step();
  return { map, chart };
}

/* ---------- a paragraph that builds a sentence at a time ---------------- */
function buildStack(sec) {
  if (!sec) return;
  const lines = $$('.line', sec);
  const update = () => {
    const r = sec.getBoundingClientRect();
    const span = r.height - innerHeight;
    const p = span > 0 ? -r.top / span : 1;
    // the first sentence is on as the paragraph pins; the rest follow evenly
    lines.forEach((l, i) => l.classList.toggle('is-on', i === 0 || p >=(i / lines.length) * 0.85 - 0.02));
  };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}

/* ---------- small reveal ------------------------------------------------ */
function revealOnScroll() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px' });
  $$('.reveal').forEach(n => io.observe(n));
}
