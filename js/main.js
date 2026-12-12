import { readTokens, fmt, responsive, el, makePicker } from './core.js?v=137';
import { makeHistory } from './history.js?v=137';
import { makeBgVideo } from './ytbg.js?v=137';
import { makeOpening } from './opening.js?v=137';
import { makeHero } from './hero.js?v=137';

/* A page-length scroll the reader did not start is the worst motion there
   is for anyone sensitive to it, so the story's own scrolls jump instead. */
const EASY = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';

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
  const { makeStoryMap } = await import('./storymap.js?v=137');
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
async function explore(map) {
  const cards = $$('#story .sc-explore');
  if (!cards.length) return;
  const data = await fetch('data/cuisine.json').then(r => r.json());
  // the same list, in the same order, as the explorer at the end
  const list = data.cuisines.map((c, i) => ({ ...c, i })).sort((a, b) => a.en.localeCompare(b.en));
  cards.forEach(card => exploreCard(map, card, list));
  trackBandHeight(cards);
}

/**
 * The band across the top and the map's caption under it are in different
 * containers, so the caption has to be told how much room the band takes.
 * The band's height is not a constant: the title wraps on a narrow screen,
 * and the nudge line goes away once the reader has picked. So measure it
 * rather than hard-coding a clearance that only holds at one width.
 */
function trackBandHeight(cards) {
  const bands = cards.filter(c => c.classList.contains('is-band'));
  if (!bands.length) return;
  const sync = () => {
    const h = Math.max(...bands.map(b => b.getBoundingClientRect().height));
    document.documentElement.style.setProperty('--band-h', h.toFixed(1) + 'px');
  };
  const ro = new ResizeObserver(sync);
  bands.forEach(b => ro.observe(b));
  sync();
}
function exploreCard(map, card, list) {
  const key = card.dataset.key == null ? null : +card.dataset.key;   // none at the end
  // the type the story turns to is in the accent, in its usual place
  const picker = makePicker($('.pick', card), list.map(c => ({ value: c.i, label: c.en })),
    { key, onChange: i => choose(i) });
  const done = () => card.classList.contains('is-done');
  let picks = 0, timer = 0;
  const nudge = () => { if (!card.classList.contains('is-done')) card.classList.add('is-nudging'); };
  function choose(i) {
    picker.set(i);
    map.setPick(i, '');
    if (i === key) {
      // the pick the story wants: on to the cards about it
      card.classList.remove('is-nudging');
      card.classList.add('is-done');
      // a held stop keeps the pick: the line stays, locked, through its chapter
      if (card.dataset.lock) picker.disable();
      const next = $(card.dataset.next);
      if (next) setTimeout(() => next.scrollIntoView({ behavior: EASY, block: 'center' }), 1100);
      return;
    }
    if (++picks >= 2) nudge();
  }
  if (card.dataset.lock) holdPage(card, done);
  // a stop that arrives with nothing picked shows every restaurant, not the
  // last stop's pick, so the map and the line agree
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !picks && !done()) map.clearPick();
  })).observe(card);
  if (key == null) {
    // the free explorer at the end is carried to the top too, but once there
    // the page scrolls on as usual
    let there = false;
    holdPage(card, () => there, () => { there = true; });
    return;
  }
  $('.nudge-key', card).addEventListener('click', () => choose(key));
  // a reader who looks but does not pick is pointed there too; after the
  // first stop they know how it works, so the pointer is there from the start
  const wait = card.dataset.nudge === 'now' ? 0 : 9000;
  new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && !timer) timer = setTimeout(nudge, wait);
  }), { threshold: 0.5 }).observe(card);
}

/**
 * Hold the page at an explore stop: once its line reaches the top of the
 * screen the reader cannot scroll further down until `released()` is true.
 * Scrolling back up still works.
 */
function holdPage(card, released, arrived = () => {}) {
  const span = card.parentElement;
  const at = () => span.getBoundingClientRect().top + scrollY;
  // as soon as the band shows at the bottom of the screen on the way down, it
  // is carried to the top, so the reader never has to line it up; their own
  // scrolling is set aside until it arrives
  let lastY = scrollY, snapping = false;
  const held = () => snapping || (!released() && scrollY >= at() - 2);
  addEventListener('scroll', () => {
    const y = scrollY, down = y > lastY; lastY = y;
    if (released()) return;
    const top = at();
    if (y > top + 1) { scrollTo({ top, behavior: 'instant' }); return; }
    const gap = top - y;
    if (gap <= 2) { snapping = false; arrived(); }
    if (down && !snapping && gap > 2 && gap < innerHeight) {
      snapping = true;
      scrollTo({ top, behavior: EASY });
      setTimeout(() => {
        snapping = false;
        if (!released() && Math.abs(at() - scrollY) > 2) scrollTo({ top: at(), behavior: 'instant' });
      }, 1100);
    }
  }, { passive: true });
  addEventListener('wheel', e => { if (e.deltaY > 0 && held()) e.preventDefault(); }, { passive: false });
  let y0 = 0;
  addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', e => { if (e.touches[0].clientY < y0 && held()) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('select, input, textarea, .pick, button')) return;
    if (['ArrowDown', 'PageDown', 'End', ' '].includes(e.key) && held()) e.preventDefault();
  });
}

/**
 * The opening stage: the map of every restaurant and the income chart share
 * one pinned frame. Each card names the graphic it sits on; whichever card
 * is crossing the middle of the screen decides which one shows.
 */
async function cityStage() {
  const sec = $('#city');
  if (!sec) return;
  const { makePoints } = await import('./points.js?v=137');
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
  const { makeCompare } = await import('./compare.js?v=137');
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
