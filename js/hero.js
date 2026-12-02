/* The title page: ten dishes photographed from above, set edge to edge like a
   table covered in plates and faded well back, so the title reads first.
   The photos are from Wikimedia Commons; credits are in Sources. */

const DISHES = [
  ['sundae', '순대', 'Sillim-dong'], ['tteokbokki', '떡볶이', 'Sindang-dong'],
  ['jjajangmyeon', '짜장면', 'Daerim-dong'], ['hoe', '회', 'Noryangjin'],
  ['dubu', '손두부', 'Junggok-dong'], ['jokbal', '족발', 'Jangchung-dong'],
  ['bindaetteok', '빈대떡', 'Gwangjang Market'], ['kalguksu', '칼국수', 'Namdaemun Market'],
  ['naengmyeon', '냉면', 'Ojang-dong'], ['gopchang', '곱창', 'Hwanghak-dong'],
];

export function makeHero(host) {
  if (!host) return;
  host.innerHTML = DISHES.map(([key, ko, place], i) => `
    <figure style="--i:${i}">
      <img src="img/dishes/${key}.jpg" alt="" width="720" height="720" decoding="async">
      <figcaption><span lang="ko">${ko}</span> ${place}</figcaption>
    </figure>`).join('');
  const go = () => requestAnimationFrame(() => host.classList.add('is-in'));
  Promise.all([...host.querySelectorAll('img')].map(im => im.decode().catch(() => {}))).then(go);
  setTimeout(go, 2000);
}
