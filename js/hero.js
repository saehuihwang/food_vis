/* The opening page: ten dishes painted in colour, scattered behind the title,
   each with its Korean name written by hand and the place known for it.
   Every painting sits in the same 160 x 130 box, seen from a little above. */

const OL = '#1c1915';                       // the marker outline
const N = 'stroke="none"';
const E = (cx, cy, rx, ry, f, o = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
const Pa = (d, f, o = '') => `<path d="${d}" fill="${f}" ${o}/>`;
const line = (d, c, w, o = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${o}/>`;
const shadow = (cx, cy, rx, ry) => E(cx, cy, rx, ry, '#dcd6cc', N);
const plate = (cx, cy, rx, ry, f = '#fdfcf8', rim = '#e9e3d5') =>
  shadow(cx + 3, cy + 5, rx, ry) + E(cx, cy, rx, ry, f) +
  E(cx, cy - 1, rx * 0.8, ry * 0.74, rim, N) + E(cx, cy - 1.6, rx * 0.77, ry * 0.68, f, N);
const steam = (x, y) => line(`M${x},${y} c-5,-5 5,-9 0,-14 c-5,-5 5,-9 0,-14`, '#c4b9a6', 1.8, 'opacity=".7"');

/** A repeatable random stream, so the bits land in the same place every load. */
function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/** n points inside an ellipse. */
function within(n, cx, cy, rx, ry, seed) {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const a = r() * Math.PI * 2, d = Math.sqrt(r());
    return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, r()];
  });
}
const around = (x, y, s, d) => `transform="translate(${x} ${y}) scale(${s}) translate(${-x} ${-y})"`;

/* ---- the paintings ------------------------------------------------------ */

function sundae() {
  const slices = [[84, 76], [64, 78], [104, 79], [44, 84], [122, 86]];
  return plate(80, 94, 68, 22) + slices.map(([x, y], i) =>
    E(x, y, 15, 12.5, '#3a2220') + E(x, y - 0.6, 12.6, 10.4, '#8a5650', N) +
    E(x - 3, y - 3, 6, 3.6, '#a06a62', N) +
    within(14, x, y, 10, 8, 11 + i).map(([a, b, k]) =>
      E(a.toFixed(1), b.toFixed(1), k > 0.5 ? 1.9 : 1.3, 0.9, k > 0.25 ? '#ecd3c8' : '#3b1f1c', N)).join('') +
    line(`M${x - 10},${y - 4} q5,-6 12,-6`, '#a8796d', 1.2)).join('') +
    line('M121,40 L107,73', '#c99a5b', 2.6) +
    shadow(138, 112, 13, 4) + E(136, 108, 13, 5, '#fdfcf8') + E(136, 107.5, 10, 3.6, '#ddd0c6', N) +
    within(6, 136, 107.5, 7, 2.4, 3).map(([a, b]) => E(a.toFixed(1), b.toFixed(1), 0.8, 0.6, '#5a4a40', N)).join('');
}

function tteokbokki() {
  const cakes = [[30, 76, -14], [60, 68, -24], [86, 72, 14], [50, 84, 10], [76, 84, -4], [40, 92, 6]];
  return plate(80, 92, 68, 24, '#7ab689', '#65a274') +
    Pa('M28,90 C30,76 56,70 80,72 C106,70 132,76 132,90 C130,102 104,108 80,106 C54,108 28,104 28,90 Z', '#d33f2a', N) +
    line('M44,84 C52,78 70,77 80,79', '#ef7a5a', 3, 'opacity=".7"') +
    Pa('M96,60 L128,70 L110,90 Z', '#e8b266') + line('M104,67 q8,4 16,3', '#c68c44', 1.4) +
    cakes.map(([x, y, a]) => `<g transform="rotate(${a} ${x + 17} ${y + 5.5})">
      <rect x="${x}" y="${y}" width="34" height="11" rx="5.5" fill="#f0a08a"/>
      ${line(`M${x + 6},${y + 3.2} h20`, '#fde6dc', 2)}
      ${E(x + 25, y + 8, 4, 2, '#d94a33', N)}</g>`).join('') +
    E(112, 94, 13, 10, '#fbf8f1') + E(113, 94, 6.5, 5, '#f2b33a', N) + E(111, 92.5, 2, 1.3, '#fff3c4', N) +
    within(7, 76, 86, 46, 14, 5).map(([a, b]) =>
      `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="2.3" fill="none" stroke="#5f9e47" stroke-width="1.6"/>`).join('') +
    within(10, 76, 86, 46, 14, 8).map(([a, b]) => E(a.toFixed(1), b.toFixed(1), 1.3, 0.7, '#f6ecd0', N)).join('');
}

function jjajang() {
  return shadow(82, 110, 48, 8) +
    Pa('M62,102 L64,110 L96,110 L98,102 Z', '#f3efe6') +
    Pa('M22,52 C24,86 50,104 80,104 C110,104 136,86 138,52 Z', '#fbfaf6') +
    Pa('M118,60 C116,84 102,98 86,102 C108,100 128,86 132,60 Z', '#e8e2d5', N) +
    line('M27,64 C42,77 118,77 133,64', '#c0392b', 2.4, 'stroke-dasharray="3 5"') +
    line('M28,69 C44,82 116,82 132,69', '#2f5d8a', 1.2) +
    E(80, 52, 58, 15, '#fbfaf6') + E(80, 52.5, 52, 12, '#efd39a', N) +
    line('M34,54 q6,-4 12,0 t12,0 M104,54 q6,-4 12,0 t12,0', '#d6ae62', 1.4) +
    Pa('M34,54 C40,36 62,30 80,34 C98,30 120,38 126,54 C110,62 50,62 34,54 Z', '#3a2316', N) +
    line('M50,44 C60,38 72,37 82,39', '#8a5d3d', 2.5) + line('M92,40 q10,0 18,6', '#7a5034', 2) +
    E(66, 41, 3, 1.4, '#c9a27c', 'opacity=".6" ' + N) +
    [[56, 46], [72, 41], [96, 46], [84, 51], [108, 50]].map(([x, y], i) =>
      `<rect x="${x}" y="${y}" width="6" height="5" rx="1.5" fill="${i % 2 ? '#e9dcc0' : '#d9b77f'}" stroke="#5a3a22" stroke-width=".8"/>`).join('') +
    ['M70,34 l14,-9', 'M76,36 l15,-4', 'M73,31 l8,-11', 'M80,33 l13,-10'].map(d =>
      line(d, '#6fa63a', 2.8) + line(d, '#cfe8a8', 1)).join('') +
    shadow(140, 118, 16, 4) + E(138, 114, 17, 6, '#fdfcf8') +
    [[130, 113], [137, 111], [144, 114]].map(([x, y]) =>
      Pa(`M${x - 5},${y} a5,3.5 0 0 1 10,0 Z`, '#f6d544', 'stroke="#c9a52a" stroke-width=".8"')).join('');
}

function hoe() {
  return shadow(82, 112, 70, 7) +
    '<rect x="10" y="78" width="140" height="30" rx="12" fill="#a8773f"/>' +
    '<rect x="10" y="70" width="140" height="32" rx="12" fill="#d3a467"/>' +
    line('M24,80 C60,76 100,84 140,78 M20,92 C60,88 104,96 138,90', '#bb8c52', 1, N) +
    E(134, 66, 14, 5.5, '#fdfcf8') + E(134, 65.5, 10.5, 3.8, '#c53a2c', N) +
    Pa('M18,92 C22,70 50,62 58,80 C46,94 30,98 18,92 Z', '#5e9c48') + line('M22,90 C34,82 44,76 56,80', '#3f7a32', 1.2) +
    Pa('M30,80 C36,62 62,60 66,74 C56,84 40,86 30,80 Z', '#6aa852') + line('M33,79 C44,72 54,69 64,74', '#3f7a32', 1.2) +
    within(14, 50, 90, 22, 6, 21).map(([a, b]) =>
      line(`M${a.toFixed(1)},${b.toFixed(1)} q3,-3 6,0 t6,0`, '#fffdf7', 1.3)).join('') +
    [40, 52, 64, 76].map(x =>
      Pa(`M${x},88 c6,-20 30,-20 34,-2 c-10,7 -24,8 -34,2 Z`, '#f8eae4') +
      line(`M${x + 3},86 c8,-12 22,-12 28,-2`, '#efb7a6', 2)).join('') +
    [94, 106, 118].map(x =>
      Pa(`M${x},84 c4,-16 22,-16 26,-2 c-8,6 -18,7 -26,2 Z`, '#f28a5b') +
      line(`M${x + 6},80 l8,-6 M${x + 11},82 l8,-6`, '#fde2d3', 1.3)).join('') +
    Pa('M128,94 c-2,-6 6,-10 10,-6 c4,4 0,10 -5,9 c-3,0 -5,-1 -5,-3 Z', '#a9cc5c');
}

function dubu() {
  return shadow(84, 106, 66, 6) +
    Pa('M14,96 L34,74 L148,74 L128,96 Z', '#6f4a2e') +
    Pa('M14,96 L128,96 L128,102 L14,102 Z', '#55371f') +
    Pa('M128,96 L148,74 L148,80 L128,102 Z', '#4a2f1a') +
    line('M30,86 L120,86 M40,80 L136,80', '#7f5838', 0.8) +
    steam(66, 40) + steam(82, 38) +
    Pa('M40,62 L56,48 L112,48 L96,62 Z', '#fffaf0') +
    Pa('M40,62 L96,62 L96,90 L40,90 Z', '#f3ead4') +
    Pa('M96,62 L112,48 L112,76 L96,90 Z', '#e2d5b8') +
    line('M58.7,62 V90 M77.3,62 V90 M58.7,62 L74.7,48 M77.3,62 L93.3,48', '#d1c19f', 1.2) +
    within(18, 68, 76, 26, 12, 4).map(([a, b]) => E(a.toFixed(1), b.toFixed(1), 0.7, 0.5, '#e2d4b6', N)).join('') +
    Pa('M20,90 c2,-8 10,-10 16,-6 c4,4 2,10 -4,10 c-6,1 -12,0 -12,-4 Z', '#d4452d') +
    line('M24,88 l5,-2 M30,91 l4,-1', '#f0b27a', 1.4) +
    shadow(138, 103, 15, 4) + E(136, 98, 15, 6, '#fdfcf8') + E(136, 97.5, 11.5, 4.2, '#3b1d10', N) +
    within(6, 136, 97.5, 8, 2.6, 9).map(([a, b, k]) =>
      E(a.toFixed(1), b.toFixed(1), 1.4, 0.8, k > 0.4 ? '#6aa84f' : '#c0392b', N)).join('');
}

function jokbal() {
  const slices = [[86, 76], [68, 78], [104, 79], [50, 84], [120, 86]];
  return plate(80, 94, 70, 24) +
    Pa('M20,94 C16,74 40,64 60,70 C52,84 40,96 20,94 Z', '#8cc163') + line('M24,90 C34,82 44,76 58,71', '#6a9e45', 1.2) +
    Pa('M140,92 C148,74 128,62 108,68 C114,80 124,94 140,92 Z', '#7fb35a') + line('M136,88 C130,80 122,72 110,69', '#5f9140', 1.2) +
    slices.map(([x, y]) => {
      const d = `M${x - 17},${y + 3} C${x - 17},${y - 11} ${x + 16},${y - 14} ${x + 17},${y} C${x + 16},${y + 11} ${x - 15},${y + 12} ${x - 17},${y + 3} Z`;
      return Pa(d, '#6b3217') + Pa(d, '#b3683a', N + ' ' + around(x, y, 0.78)) +
        Pa(d, '#d9a689', N + ' ' + around(x + 1, y + 1, 0.52)) +
        line(`M${x - 12},${y - 3} q8,-8 20,-7`, '#e9b48c', 1.6, 'opacity=".75"');
    }).join('') +
    [[30, 104], [40, 108], [118, 106]].map(([x, y]) => E(x, y, 4.5, 2.6, '#f5eed8', 'stroke="#d9cfb0" stroke-width=".8"')).join('') +
    [[52, 106], [108, 108]].map(([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="3" fill="#cfe3a8" stroke="#4f8a3c" stroke-width="1.6"/>`).join('') +
    shadow(140, 116, 11, 3) + E(138, 112, 11, 4.4, '#fdfcf8') + E(138, 111.6, 8, 3, '#f0c4b5', N);
}

function bindaetteok() {
  return E(134, 52, 18, 6, '#eac66a') +
    Pa('M116,52 C118,64 126,70 134,70 C142,70 150,64 152,52 Z', '#d9ad45') +
    E(134, 52, 18, 6, '#eac66a') + E(134, 52.5, 15, 4.6, '#f4f0e4', N) +
    plate(76, 96, 64, 22) +
    Pa('M24,78 L24,86 C24,100 128,100 128,86 L128,78 Z', '#a8662a') +
    E(76, 78, 52, 17, '#d99a3e') + E(76, 77, 44, 13.5, '#e4ad57', N) +
    within(10, 76, 77, 40, 12, 31).map(([a, b]) =>
      Pa(`M${a.toFixed(1)},${b.toFixed(1)} c2,-3 6,-3 7,0 c-1,3 -5,3 -7,0 Z`, '#c8452d', N)).join('') +
    within(9, 76, 77, 40, 12, 32).map(([a, b]) =>
      line(`M${a.toFixed(1)},${b.toFixed(1)} l6,-1.5`, '#5d9c47', 2.2)).join('') +
    within(7, 76, 77, 40, 12, 33).map(([a, b]) =>
      line(`M${a.toFixed(1)},${b.toFixed(1)} q3,-4 7,-2`, '#f1e4b0', 1.6)).join('') +
    line('M76,78 L40,67 M76,78 L116,89', '#9b5d26', 1.6) +
    shadow(141, 112, 12, 3) + E(140, 108, 12, 5, '#fdfcf8') + E(140, 107.5, 9, 3.6, '#4a2814', N) +
    line('M136,107 a3,2 0 0 1 6,0 M141,108.5 a3,2 0 0 1 5,0', '#f4efe2', 1.2);
}

function kalguksu() {
  const clam = (x, y) => Pa(`M${x - 8},${y} C${x - 8},${y - 9} ${x + 8},${y - 9} ${x + 8},${y} Z`, '#cdbb9f') +
    line(`M${x - 4},${y} L${x - 2},${y - 6} M${x},${y} V${y - 7} M${x + 4},${y} L${x + 2},${y - 6}`, '#8f7d63', 0.9);
  return steam(60, 30) + steam(80, 28) + steam(100, 30) +
    shadow(82, 110, 50, 8) +
    Pa('M62,102 L64,108 L98,108 L100,102 Z', '#b98f3f') +
    Pa('M20,54 C22,86 50,104 80,104 C110,104 138,86 140,54 Z', '#d6ae55') +
    Pa('M120,60 C118,84 104,98 86,102 C110,100 130,86 134,60 Z', '#b8903e', N) +
    line('M32,62 C34,78 44,90 56,96', '#f2d993', 3.2, 'opacity=".85"') +
    E(80, 54, 60, 16, '#e6c46e') + E(80, 55, 54, 13, '#efdfb4', N) +
    [[34, 52], [40, 58], [48, 47], [70, 60], [90, 50]].map(([x, y]) => {
      const d = `M${x},${y} q8,-5 16,0 t16,0 t16,0`;
      return line(d, '#dcc792', 4) + line(d, '#fbf1d6', 2.6);
    }).join('') +
    [[60, 52], [112, 56], [100, 62]].map(([x, y]) =>
      Pa(`M${x - 6},${y} a6,5 0 0 1 12,0 Z`, '#eef3cf', 'stroke="#5e8f3a" stroke-width="1.8"')).join('') +
    clam(46, 64) + clam(122, 52) + clam(86, 64) +
    within(8, 80, 55, 44, 10, 41).map(([a, b]) =>
      line(`M${a.toFixed(1)},${b.toFixed(1)} q2,-2 4,0 t4,0`, '#2f3b2c', 1.3)).join('');
}

function naengmyeon() {
  return shadow(82, 108, 50, 7) +
    Pa('M22,50 L32,96 C36,106 124,106 128,96 L138,50 Z', '#c3c8cd') +
    Pa('M118,54 L112,98 C120,98 124,96 126,94 L134,54 Z', '#a3a9af', N) +
    line('M36,56 L44,96', '#f1f3f5', 4, 'opacity=".9"') + line('M50,58 L54,98', '#e6e9ec', 2) +
    E(80, 50, 58, 15, '#dfe3e6') + E(80, 51, 53, 12.5, '#e7dcc4', N) +
    within(9, 80, 52, 48, 10, 51).map(([a, b]) =>
      `<rect x="${a.toFixed(1)}" y="${b.toFixed(1)}" width="8" height="6" rx="2" fill="#ffffff" opacity=".8" stroke="#cdd6da" stroke-width=".8"/>`).join('') +
    [0, 1, 2, 3, 4, 5].map(k =>
      E(80, 48 - k * 0.6, 30 - k * 4, 9 - k * 1.2, 'none', `stroke="${k % 2 ? '#a79788' : '#85766a'}" stroke-width="2.2"`)).join('') +
    ['M60,44 l-12,-6', 'M62,47 l-14,-3', 'M100,44 l12,-6'].map(d => line(d, '#6fa63a', 2.6) + line(d, '#cfe8a8', 0.9)).join('') +
    Pa('M96,40 c6,-8 18,-6 20,0 c-6,3 -14,3 -20,0 Z', '#f6eed2') +
    Pa('M44,44 c6,-6 16,-6 20,-1 c-6,4 -14,4 -20,1 Z', '#9c5546') + line('M48,42 q6,-3 12,-1', '#bf7566', 1.2) +
    E(80, 36, 12, 8, '#fbf8f1') + E(80, 36, 5.5, 4, '#f2b33a', N) + E(78.5, 34.8, 1.6, 1, '#fff2c0', N);
}

function gopchang() {
  const tube = d => line(d, '#8f4d1d', 12) + line(d, '#d99a4e', 8, N) + line(d, '#f4d290', 2.2, 'opacity=".9" transform="translate(-1 -2)"');
  return line('M56,46 c-5,-6 5,-10 0,-16 c-5,-6 5,-10 0,-16', '#bdb5aa', 2.2, 'opacity=".6"') +
    line('M96,44 c-5,-6 5,-10 0,-16 c-5,-6 5,-10 0,-16', '#bdb5aa', 2.2, 'opacity=".6"') +
    shadow(80, 108, 64, 9) +
    E(80, 82, 68, 28, '#2b2927') + E(80, 80, 59, 23, '#3d3a36', N) +
    line('M30,70 C50,58 110,58 130,70', '#625e58', 2, 'opacity=".8"') +
    [[46, 70], [104, 92], [64, 96]].map(([x, y]) =>
      `<rect x="${x}" y="${y}" width="10" height="8" rx="2" fill="#f2cf6a" stroke="${OL}" stroke-width=".9"/>`).join('') +
    line('M98,66 a10,6 0 0 1 18,4', '#f3e7c9', 3) + line('M30,88 a10,6 0 0 1 16,-6', '#f3e7c9', 3) +
    tube('M36,80 q10,-14 24,-4') + tube('M66,68 q12,6 22,-6') + tube('M92,84 q10,-10 22,0') +
    tube('M46,94 q12,8 26,0') + tube('M84,98 q10,4 18,-4') +
    ['M60,86 l12,-4', 'M88,74 l10,4', 'M112,96 l10,-6', 'M40,72 l10,-2'].map(d => line(d, '#4f8a3c', 2.4)).join('');
}

/* at: the place, [lon, lat]. d: where the drawing's centre sits on the page
   (% of width, % of height) and how wide it is (vw); m: the same on a phone. */
const DISHES = [
  { ko: '칼국수', place: 'Namdaemun Market', art: kalguksu,    at: [126.9774, 37.5593], d: [47, 13, 11.5], m: [15, 38, 27] },
  { ko: '냉면',   place: 'Ojang-dong',       art: naengmyeon,  at: [126.9977, 37.5654], d: [61, 9, 10.5],  m: [50, 36, 25] },
  { ko: '빈대떡', place: 'Gwangjang Market', art: bindaetteok, at: [126.99841, 37.57045], d: [75, 11, 11.5], m: [85, 38, 27] },
  { ko: '곱창',   place: 'Hwanghak-dong',    art: gopchang,    at: [127.01679, 37.5701], d: [89, 22, 11.5], m: [87, 56, 25] },
  { ko: '손두부', place: 'Junggok-dong',     art: dubu,        at: [127.0835, 37.5605],  d: [90, 72, 11],   m: [84, 91, 27] },
  { ko: '떡볶이', place: 'Sindang-dong',     art: tteokbokki,  at: [127.01118, 37.56204], d: [91, 46, 12],  m: [87, 73, 25] },
  { ko: '족발',   place: 'Jangchung-dong',   art: jokbal,      at: [127.00298, 37.56039], d: [72, 87, 12],  m: [50, 93, 27] },
  { ko: '순대',   place: 'Sillim-dong',      art: sundae,      at: [126.92429, 37.48233], d: [52, 89, 11.5], m: [16, 91, 27] },
  { ko: '짜장면', place: 'Daerim-dong',      art: jjajang,     at: [126.8955, 37.4935],  d: [32, 80, 11],   m: [13, 74, 25] },
  { ko: '회',     place: 'Noryangjin',       art: hoe,         at: [126.937489, 37.514693], d: [26, 56, 12.5], m: [13, 56, 26] },
];

const SVGNS = 'http://www.w3.org/2000/svg';
const phone = () => window.matchMedia('(max-width: 760px)').matches;

/** The abstract map, the dishes around it, and an arrow from each to its place. */
export async function makeHero(host) {
  if (!host) return;
  const hero = host.closest('#hero') || host.parentElement;
  // a hand-drawn wobble, shared by every drawing, the map and the arrows
  host.innerHTML = `
    <svg class="hero-map" aria-hidden="true">
      <defs><filter id="marker" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4"/>
        <feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
        <clipPath id="seoul-clip"></clipPath></defs>
      <g class="land" filter="url(#marker)"><g class="land-ink"></g><g class="land-fill"></g>
        <g class="river" clip-path="url(#seoul-clip)"></g></g>
      <g class="arrows" filter="url(#marker)"></g>
    </svg>` +
    DISHES.map((d, i) => `
    <figure class="dish" style="--i:${i};--dx:${d.d[0]}%;--dy:${d.d[1]}%;--dw:${d.d[2]};--mx:${d.m[0]}%;--my:${d.m[1]}%;--mw:${d.m[2]};--dur:${6 + (i * 7) % 5}s">
      <div class="dish-in">
        <svg viewBox="0 0 160 130" aria-hidden="true">
          <g stroke="${OL}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" filter="url(#marker)">${d.art()}</g>
        </svg>
        <figcaption><span class="dish-ko" lang="ko">${d.ko}</span>
          <span class="dish-place">@&nbsp;${d.place.replace(' ', '&nbsp;')}</span></figcaption>
      </div>
    </figure>`).join('');

  const svg = d3.select(host).select('svg.hero-map');
  const [geo, water] = await Promise.all([
    fetch('data/seoul_dongs.geojson').then(r => r.json()),
    fetch('data/seoul_river.json').then(r => r.json()).catch(() => ({ river: [] })),
  ]);
  // d3 reads a ring's winding to know which side is inside; a ring wound the
  // other way would cover the whole globe, so each is turned if it needs to be
  const river = { type: 'MultiPolygon', coordinates: water.river.map(r => {
    const ring = r.concat([r[0]]);
    return d3.geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI ? [ring.reverse()] : [ring];
  }) };
  const figs = [...host.querySelectorAll('.dish')];

  function layout() {
    const W = hero.clientWidth, H = hero.clientHeight;
    svg.attr('width', W).attr('height', H).attr('viewBox', `0 0 ${W} ${H}`);
    // the map's box: right of the title on a wide screen, under it on a phone
    const box = phone()
      ? [[W * 0.1, H * 0.5], [W * 0.9, H * 0.81]]
      : [[W * 0.37, H * 0.25], [W * 0.82, H * 0.80]];
    const proj = d3.geoMercator().fitExtent(box, geo);
    const path = d3.geoPath(proj);
    // every neighbourhood drawn twice: a thick ink line, then the fill on top,
    // so only the city's outer edge keeps its line
    svg.select('.land-ink').selectAll('path').data(geo.features).join('path').attr('d', path);
    svg.select('.land-fill').selectAll('path').data(geo.features).join('path').attr('d', path);
    svg.select('#seoul-clip').selectAll('path').data(geo.features).join('path').attr('d', path);
    svg.select('.river').selectAll('path').data([river]).join('path').attr('d', path);

    // arrows: from the edge of each drawing to its place, bowed a little
    // (measured from the layout, not the screen, so the entrance and the
    // gentle floating never move an arrow)
    const arrows = DISHES.map((d, i) => {
      const [tx, ty] = proj(d.at);
      const f = figs[i];
      // the drawing and its label together, so no arrow crosses the words
      const art = { width: f.offsetWidth * 0.9, height: f.offsetHeight };
      const cx = f.offsetLeft, cy = f.offsetTop;
      let dx = tx - cx, dy = ty - cy;
      const len = Math.hypot(dx, dy) || 1; dx /= len; dy /= len;
      // leave the drawing where the line to the place crosses its box
      const t = Math.min(Math.abs((art.width / 2) / (dx || 1e-6)), Math.abs((art.height / 2) / (dy || 1e-6))) + 4;
      const sx = cx + dx * t, sy = cy + dy * t;
      const ex = tx - dx * 8, ey = ty - dy * 8;
      const bow = (cx < tx ? -1 : 1) * Math.min(60, len * 0.18);
      const qx = (sx + ex) / 2 - dy * bow, qy = (sy + ey) / 2 + dx * bow;
      let hx = ex - qx, hy = ey - qy; const hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
      const head = a => {
        const c = Math.cos(a), s = Math.sin(a);
        return [ex - (hx * c - hy * s) * 9, ey - (hx * s + hy * c) * 9];
      };
      const [l, r] = [head(0.5), head(-0.5)];
      return { d: `M${sx},${sy} Q${qx},${qy} ${ex},${ey}`, h: `M${l[0]},${l[1]} L${ex},${ey} L${r[0]},${r[1]}`, tx, ty, i };
    });
    const g = svg.select('.arrows').selectAll('g.a').data(arrows).join(enter => {
      const n = enter.append('g').attr('class', 'a');
      n.append('path').attr('class', 'shaft').attr('pathLength', 1);
      n.append('path').attr('class', 'head').attr('pathLength', 1);
      n.append('circle').attr('class', 'spot');
      return n;
    });
    g.style('--i', a => a.i);
    g.select('.shaft').attr('d', a => a.d);
    g.select('.head').attr('d', a => a.h);
    g.select('.spot').attr('cx', a => a.tx).attr('cy', a => a.ty).attr('r', 4);
  }

  layout();
  new ResizeObserver(() => layout()).observe(hero);
  const go = () => requestAnimationFrame(() => { layout(); host.classList.add('is-in'); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);
  setTimeout(go, 1500);
}
