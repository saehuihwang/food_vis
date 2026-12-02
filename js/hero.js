/* The opening page: ten dishes, each a photo seen from above and cropped to
   its plate, scattered around the title with its name and the place known
   for it. The photos are from Wikimedia Commons; credits are in Sources. */

/* c: the circle's centre (% of the page's width and height) and its diameter
   (vw); m: the same on a phone. */
const DISHES = [
  { key: 'sundae',       ko: '순대',   place: 'Sillim-dong',      c: [56, 19, 13],   m: [20, 41, 34] },
  { key: 'tteokbokki',   ko: '떡볶이', place: 'Sindang-dong',     c: [72, 15, 15.5], m: [53, 39, 28] },
  { key: 'jjajangmyeon', ko: '짜장면', place: 'Daerim-dong',      c: [89, 25, 13], m: [82, 42, 29] },
  { key: 'hoe',          ko: '회',     place: 'Noryangjin',       c: [55, 50, 16.5],   m: [29, 56, 35] },
  { key: 'dubu',         ko: '손두부', place: 'Junggok-dong',     c: [77, 49, 13],   m: [73, 57, 31] },
  { key: 'jokbal',       ko: '족발',   place: 'Jangchung-dong',   c: [92, 64, 11],   m: [17, 71, 28] },
  { key: 'bindaetteok',  ko: '빈대떡', place: 'Gwangjang Market', c: [14, 76, 14.5], m: [49, 72, 30] },
  { key: 'kalguksu',     ko: '칼국수', place: 'Namdaemun Market', c: [32, 70, 13],   m: [82, 71, 27] },
  { key: 'naengmyeon',   ko: '냉면',   place: 'Ojang-dong',       c: [49, 81, 14.5], m: [30, 86, 32] },
  { key: 'gopchang',     ko: '곱창',   place: 'Hwanghak-dong',    c: [70, 80, 14],   m: [70, 87, 33] },
];

export function makeHero(host) {
  if (!host) return;
  host.innerHTML = DISHES.map((d, i) => `
    <figure class="dish" style="--i:${i};--cx:${d.c[0]}%;--cy:${d.c[1]}%;--cd:${d.c[2]};--mx:${d.m[0]}%;--my:${d.m[1]}%;--md:${d.m[2]};--dur:${7 + (i * 7) % 5}s">
      <div class="dish-in">
        <img src="img/dishes/${d.key}.jpg" alt="" width="720" height="720" decoding="async">
        <figcaption><span class="dish-ko" lang="ko">${d.ko}</span>
          <span class="dish-place">@&nbsp;${d.place.replace(' ', '&nbsp;')}</span></figcaption>
      </div>
    </figure>`).join('');
  const go = () => requestAnimationFrame(() => host.classList.add('is-in'));
  Promise.all([...host.querySelectorAll('img')].map(im => im.decode().catch(() => {}))).then(go);
  setTimeout(go, 2000);
}
