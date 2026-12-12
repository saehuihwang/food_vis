/* PROTOTYPE ONLY — the picker for the four background directions.
   Loaded only when the URL carries ?bg=. Delete with css/bgproto.css. */

const VARIANTS = [
  ['none',  'None'],
  ['grain', 'Grain'],
  ['grid',  'Grid'],
  ['night', 'Night'],
];

const root = document.documentElement;
const picker = document.createElement('nav');
picker.className = 'proto-picker';
picker.setAttribute('aria-label', 'Prototype variants');
picker.setAttribute('data-position', 'top');
picker.innerHTML =
  '<span class="proto-picker-highlight" aria-hidden="true"></span>' +
  VARIANTS.map(([, label]) =>
    `<button type="button" class="proto-picker-item">${label}</button>`).join('');
document.body.append(picker);

const highlight = picker.querySelector('.proto-picker-highlight');
const items = [...picker.querySelectorAll('.proto-picker-item')];
let current = 0;

function moveHighlight() {
  const el = items[current];
  highlight.style.width = el.offsetWidth + 'px';
  highlight.style.transform = `translateX(${el.offsetLeft}px)`;
}

function setActive(i) {
  if (i < 0 || i >= VARIANTS.length) return;
  current = i;
  items.forEach((el, j) => {
    el.toggleAttribute('data-active', j === i);
    if (j === i) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
  });
  moveHighlight();
  root.setAttribute('data-bg', VARIANTS[i][0]);
  const url = new URL(location);
  url.searchParams.set('bg', VARIANTS[i][0]);
  history.replaceState(null, '', url);
}

items.forEach((el, i) => el.addEventListener('click', () => setActive(i)));
window.addEventListener('resize', moveHighlight);

document.addEventListener('keydown', (e) => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const num = parseInt(e.key, 10);
  if (num >= 1 && num <= VARIANTS.length) setActive(num - 1);
  else if (e.key === 'ArrowRight') setActive((current + 1) % VARIANTS.length);
  else if (e.key === 'ArrowLeft') setActive((current - 1 + VARIANTS.length) % VARIANTS.length);
});

const want = new URLSearchParams(location.search).get('bg');
setActive(Math.max(0, VARIANTS.findIndex(([k]) => k === want)));
requestAnimationFrame(() => requestAnimationFrame(() => picker.setAttribute('data-ready', '')));
