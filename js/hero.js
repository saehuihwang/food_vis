/* The opening page: ten dishes, each a line drawing over a dab of mustard,
   its Korean name written by hand and the place known for it underneath.
   Every drawing sits in the same 120 x 100 box. "P" marks a shape filled with
   the paper colour, so whatever it sits in front of is hidden. */

const P = 'fill="var(--paper)"';

// a tube drawn as an ink line with a paper core: the grilled offal
const tube = d => `<path d="${d}" stroke-width="10"/><path d="${d}" stroke-width="5.5" stroke="var(--paper)" class="core"/>`;
const steam = (x, y) => `<path d="M${x},${y} c-5,-5 5,-9 0,-14 c-5,-5 5,-9 0,-14"/>`;

const DISHES = [
  {
    ko: '순대', place: 'Sillim-dong',
    art: `
      <ellipse cx="60" cy="74" rx="50" ry="14"/>
      <path d="M96,34 L82,60"/><circle cx="97" cy="32" r="2.2"/>
      ${[[30, 62], [46, 58], [62, 57], [78, 60]].map(([x, y]) => `
        <ellipse cx="${x}" cy="${y}" rx="11" ry="10" ${P}/>
        <ellipse cx="${x}" cy="${y}" rx="7" ry="6.2"/>
        <path d="M${x - 3},${y - 1} l1,1 M${x + 2},${y - 2} l1,1 M${x},${y + 2} l1,1"/>`).join('')}
      <ellipse cx="98" cy="70" rx="8" ry="3.5" ${P}/>
      <path d="M95,69.5 l1,0.5 M99,70 l1,0.5"/>`,
  },
  {
    ko: '떡볶이', place: 'Sindang-dong',
    art: `
      ${steam(48, 36)}${steam(64, 34)}
      <ellipse cx="60" cy="72" rx="50" ry="16"/>
      <path d="M22,70 C26,60 44,58 60,60 C80,58 98,62 98,70 C96,78 74,82 58,80 C40,81 22,78 22,70 Z"/>
      <path d="M78,52 L100,56 L90,70 Z" ${P}/>
      <path d="M82,56 q4,2 8,1 M86,60 q3,2 7,0"/>
      ${[[26, 62, -14], [42, 66, 8], [50, 56, -26], [64, 66, -4], [36, 72, 4]].map(([x, y, a]) =>
        `<rect x="${x}" y="${y}" width="26" height="9" rx="4.5" transform="rotate(${a} ${x + 13} ${y + 4.5})" ${P}/>`).join('')}
      <ellipse cx="88" cy="72" rx="10" ry="7.5" ${P}/>
      <ellipse cx="88" cy="72" rx="4.5" ry="3.5"/>
      <path d="M30,60 l3,-2 M72,62 l3,1 M56,76 l3,-1"/>`,
  },
  {
    ko: '짜장면', place: 'Daerim-dong',
    art: `
      <path d="M14,46 C16,72 34,86 60,86 C86,86 104,72 106,46"/>
      <path d="M45,86 L47,92 L73,92 L75,86"/>
      <ellipse cx="60" cy="46" rx="46" ry="12"/>
      <path d="M22,48 q4,-4 8,0 t8,0 M82,48 q4,-4 8,0 t8,0"/>
      <path d="M32,47 C36,32 52,27 62,31 C74,27 88,34 90,47" ${P}/>
      <rect x="45" y="36" width="4" height="4" rx="1"/>
      <rect x="61" y="35" width="4" height="4" rx="1"/>
      <rect x="73" y="39" width="4" height="4" rx="1"/>
      <path d="M54,27 l9,-5 M58,29 l10,-2 M57,24 l5,-8"/>`,
  },
  {
    ko: '회', place: 'Noryangjin',
    art: `
      <rect x="8" y="58" width="104" height="26" rx="13"/>
      <path d="M14,70 C18,48 42,42 46,58 C36,68 24,72 14,70 Z"/>
      <path d="M16,69 C26,62 34,56 44,57 M24,65 l2,-6 M32,61 l3,-6"/>
      ${[30, 42, 54, 66].map(x => `
        <path d="M${x},70 c5,-18 24,-18 28,-2 c-8,6 -20,7 -28,2 Z" ${P}/>
        <path d="M${x + 7},64 q8,-7 16,-1"/>`).join('')}
      <path d="M94,68 c-2,-6 6,-10 10,-6 c4,4 0,10 -5,9 c-3,0 -5,-1 -5,-3 Z"/>`,
  },
  {
    ko: '손두부', place: 'Junggok-dong',
    art: `
      ${steam(44, 30)}${steam(60, 28)}
      <ellipse cx="54" cy="76" rx="46" ry="12"/>
      <path d="M26,50 L38,40 L84,40 L72,50 Z" ${P}/>
      <path d="M72,50 L84,40 L84,66 L72,76 Z" ${P}/>
      <rect x="26" y="50" width="46" height="26" ${P}/>
      <path d="M41,50 L41,76 M56,50 L56,76 M41,50 L53,40 M56,50 L68,40"/>
      <path d="M86,72 q2,10 12,10 q10,0 12,-10"/>
      <ellipse cx="98" cy="72" rx="12" ry="4.5"/>
      <path d="M94,72 l2,-1 M100,73 l2,-1"/>`,
  },
  {
    ko: '족발', place: 'Jangchung-dong',
    art: `
      <ellipse cx="60" cy="72" rx="50" ry="16"/>
      <path d="M84,64 C88,54 102,54 106,62 C110,70 100,78 92,76 C86,75 81,71 84,64 Z" ${P}/>
      <circle cx="95" cy="65" r="3.5"/>
      ${[[28, 62], [44, 57], [60, 55], [76, 60]].map(([x, y]) => `
        <path d="M${x - 13},${y + 2} C${x - 13},${y - 10} ${x + 13},${y - 12} ${x + 14},${y} C${x + 13},${y + 10} ${x - 12},${y + 11} ${x - 13},${y + 2} Z" ${P}/>
        <path d="M${x - 8},${y + 1} C${x - 7},${y - 6} ${x + 8},${y - 7} ${x + 9},${y}"/>
        <path d="M${x - 3},${y + 4} q4,-3 8,0"/>`).join('')}`,
  },
  {
    ko: '빈대떡', place: 'Gwangjang Market',
    art: `
      <path d="M12,56 L12,62 C12,74 96,74 96,62 L96,56"/>
      <path d="M12,56 C12,44 30,40 54,40 C78,40 96,44 96,56 C96,66 78,72 54,72 C30,72 12,66 12,56 Z" ${P}/>
      <path d="M54,56 L26,46 M54,56 L88,62"/>
      <path d="M34,56 q3,-4 6,0 t6,0 M62,46 q3,-4 6,0 t6,0 M64,64 q3,-3 6,0"/>
      <path d="M44,47 l6,2 M76,54 l6,-1 M30,62 l5,1"/>
      <path d="M92,76 q2,8 10,8 q8,0 10,-8"/>
      <ellipse cx="102" cy="76" rx="10" ry="4" ${P}/>
      <path d="M97,76 a3,2 0 0 1 6,0 M103,77 a3,2 0 0 1 6,0"/>`,
  },
  {
    ko: '칼국수', place: 'Namdaemun Market',
    art: `
      ${steam(40, 32)}${steam(58, 30)}
      <path d="M12,48 C14,72 36,88 60,88 C84,88 106,72 108,48"/>
      <path d="M46,88 L48,93 L72,93 L74,88"/>
      <ellipse cx="60" cy="48" rx="48" ry="13"/>
      <path d="M24,50 q10,-8 20,0 t20,0 M27,54 q10,-8 20,0 t20,0 M52,44 q8,-6 16,0"/>
      <path d="M70,44 a6,6 0 0 1 12,0 Z M80,50 a6,6 0 0 1 12,0 Z" ${P}/>
      <path d="M34,44 q3,-3 6,0 t6,0"/>
      <path d="M98,42 L116,26"/>
      <ellipse cx="91" cy="44" rx="8" ry="4.5" transform="rotate(-20 91 44)" ${P}/>`,
  },
  {
    ko: '냉면', place: 'Ojang-dong',
    art: `
      <path d="M14,42 L22,80 C26,88 94,88 98,80 L106,42"/>
      <path d="M24,72 C40,77 80,77 96,72"/>
      <ellipse cx="60" cy="42" rx="46" ry="12"/>
      <path d="M42,44 C38,34 82,34 78,44 C74,50 46,50 42,44 Z M48,43 C46,37 74,37 72,43 M54,42 C54,38 66,38 66,42"/>
      <rect x="22" y="38" width="9" height="9" rx="1.5" transform="rotate(14 26 42)" ${P}/>
      <rect x="88" y="37" width="9" height="9" rx="1.5" transform="rotate(-18 92 41)" ${P}/>
      <path d="M50,31 C52,24 68,24 70,31 C68,35 52,35 50,31 Z" ${P}/>
      <circle cx="60" cy="30" r="3.4"/>
      <path d="M72,34 l10,-6 M74,37 l10,-4"/>`,
  },
  {
    ko: '곱창', place: 'Hwanghak-dong',
    art: `
      ${steam(46, 30)}${steam(70, 28)}
      <ellipse cx="60" cy="64" rx="52" ry="22"/>
      <ellipse cx="60" cy="64" rx="45" ry="17"/>
      ${tube('M28,62 q9,-12 20,-3')}
      ${tube('M54,54 q10,5 18,-6')}
      ${tube('M70,66 q9,-9 18,0')}
      ${tube('M36,72 q10,6 20,0')}
      <ellipse cx="66" cy="74" rx="7" ry="4" ${P}/>
      <path d="M85,56 a5,3 0 1 1 0.1,0"/>`,
  },
];

/** Draw the dishes into the opening page, and draw their lines on. */
export function makeHero(host) {
  if (!host) return;
  // a little wobble, so the lines read as drawn by hand rather than plotted
  const defs = `<defs><filter id="hand" x="-5%" y="-5%" width="110%" height="110%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7"/>
      <feDisplacementMap in="SourceGraphic" scale="2.4"/></filter></defs>`;
  host.innerHTML = DISHES.map((d, i) => `
    <figure class="dish" style="--i:${i}">
      <svg viewBox="0 0 120 100" aria-hidden="true">
        ${i === 0 ? defs : ''}
        <path class="dab" d="${dab(i)}"/>
        <g class="art" filter="url(#hand)">${d.art}</g>
      </svg>
      <figcaption><span class="dish-ko" lang="ko">${d.ko}</span>
        <span class="dish-place">${d.place}</span></figcaption>
    </figure>`).join('');
  host.querySelectorAll('.art :is(path, ellipse, circle, rect)').forEach(el => {
    el.setAttribute('pathLength', '1');
  });
  // the drawings ink on once the page has its fonts, one after the other
  const go = () => requestAnimationFrame(() => host.classList.add('is-drawn'));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);
  setTimeout(go, 1500);
}

/** A loose dab of colour behind each drawing, a different shape every time. */
function dab(i) {
  let s = (i + 1) * 9301;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const cx = 56 + rnd() * 10, cy = 58 + rnd() * 8;
  const pts = d3.range(9).map(k => {
    const a = (k / 9) * Math.PI * 2;
    const r = 0.82 + rnd() * 0.3;
    return [cx + Math.cos(a) * 40 * r, cy + Math.sin(a) * 26 * r];
  });
  return d3.line().curve(d3.curveCatmullRomClosed.alpha(0.5))(pts);
}
