// Kites: this style's own background, a windy afternoon and the same sky at night.
import { WALLPAPERS } from './wallpapers.js';
const W = 1600, H = 1000;
const grad = (id, a, b, x2 = 0, y2 = 1, m) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop stop-color="${a}"/>${m ? `<stop offset=".55" stop-color="${m}"/>` : ''}<stop offset="1" stop-color="${b}"/></linearGradient>`;
function kites(night) {
  // x, y, size, turn, two pairs of colors, how the tail swings
  const K = [[1140, 330, 1.9, 24, '#ff8a70', '#e23d4e', '#ffc06a', '#f0803a', 1], [470, 250, 1.050, -16, '#ffe07a', '#f2a31c', '#ff9d6a', '#e85a4a', -1], [770, 170, .62, 12, '#8fe3c4', '#1fa083', '#d5f5a4', '#6fbf5c', 1], [1430, 170, .5, -20, '#c4a8ff', '#7a4fe0', '#ffa8d8', '#d8509a', -1], [210, 480, .74, 14, '#9fd0ff', '#2f6fe4', '#b4f0ff', '#3aa6dc', 1]];
  let defs = grad('sky', ...(night ? ['#070d2a', '#5b4a92', 0, 1, '#1b2460'] : ['#1f7fd6', '#e4f3f6', 0, 1, '#7cc4f0'])) + `<radialGradient id="glow"><stop stop-color="${night ? '#ffe3b0' : '#fffbe8'}" stop-opacity="${night ? .5 : .95}"/><stop offset="1" stop-color="${night ? '#ffb070' : '#fff'}" stop-opacity="0"/></radialGradient>`;
  let s = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  let seed = 41; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  if (night) for (let i = 0; i < 170; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * 640).toFixed(0)}" r="${(.5 + r() * 1.3).toFixed(1)}" fill="#fff" opacity="${(.2 + r() * .75).toFixed(2)}"/>`;
  s += `<circle cx="300" cy="${night ? 170 : 820}" r="${night ? 200 : 620}" fill="url(#glow)" opacity=".8"/>${night ? '<circle cx="300" cy="170" r="44" fill="#fff4dc"/>' : ''}`;
  // long flat clouds
  for (const [x, y, w, o] of [[980, 640, 560, .5], [120, 700, 480, .42], [560, 560, 380, .34], [1300, 520, 300, .3]]) s += `<g fill="${night ? '#8f7fd0' : '#fff'}" opacity="${night ? o * .4 : o}"><rect x="${x}" y="${y}" width="${w}" height="44" rx="22"/><rect x="${x + w * .2}" y="${y - 30}" width="${w * .45}" height="60" rx="30"/><rect x="${x + w * .42}" y="${y + 26}" width="${w * .5}" height="34" rx="17"/></g>`;
  // the shore: dunes, the sea, grass
  const [far, sea, d1, d2, grass] = night ? ['#3a3f80', '#2c4a94', '#4a3f7a', '#2a2556', '#1c1a44'] : ['#9fcbe0', '#4fb0d6', '#ffe6b0', '#f4c983', '#7fae5a'];
  s += `<path d="M0 806c260-46 420-30 640-8s520-44 960-16v220H0z" fill="${far}"/><path d="M0 838h1600v170H0z" fill="${sea}"/><path d="M700 852h190M980 868h260M1180 850h120M380 862h150" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="${night ? .35 : .75}"/>`;
  s += `<path d="M0 860c180-26 330 6 520 34s420 6 640-14 300-10 440 10v130H0z" fill="${d1}"/><path d="M0 926c260-34 480 22 760 26s560-54 840-20v90H0z" fill="${d2}"/>`;
  for (let i = 0; i < 46; i++) { const x = r() * W, y = 948 + r() * 60, k = .7 + r() * .7; s += `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})" stroke="${grass}" stroke-width="3" fill="none" stroke-linecap="round">${[-22, -13, -5, 4, 12, 21].map(b => `<path d="M${b * .25} 0Q${(b * .4).toFixed(1)} -20 ${b} ${-(44 - Math.abs(b)).toFixed(0)}"/>`).join('')}</g>`; }
  // people holding the strings
  const hand = [[640, 900], [650, 898], [600, 906], [1120, 896], [560, 908]];
  K.forEach(([x, y, z, a, c1, c2, c3, c4, w], i) => {
    const [hx, hy] = hand[i], g = `translate(${x} ${y}) rotate(${a}) scale(${z})`;
    defs += grad('a' + i, c1, c2, 1, 1) + grad('b' + i, c3, c4, 1, 1);
    s += `<path d="M${x} ${y}Q${(x + hx) / 2 + 70 * w} ${(y + hy) / 2 + 130} ${hx} ${hy}" fill="none" stroke="${night ? '#d9d4ff' : '#ffffff'}" stroke-width="1.6" opacity=".7"/>`;
    if (night) s += `<circle cx="${x}" cy="${y}" r="${170 * z}" fill="url(#glow)" opacity=".7"/>`;
    s += `<g transform="${g}"><path d="M0 116c${26 * w} 40 ${-30 * w} 66 ${-6 * w} 112s${-34 * w} 56 ${-14 * w} 112" fill="none" stroke="${c2}" stroke-width="4" stroke-linecap="round"/>${[[10, 158, 20], [-10, 214, -24], [-22, 268, 18], [-16, 326, -20]].map(([bx, by, t], k) => `<path d="M0 0l-22-11v22zM0 0l22-11v22z" transform="translate(${bx * w} ${by}) rotate(${t})" fill="${k % 2 ? c1 : c4}"/>`).join('')}
<path d="M0-104 74-14 0 116z" fill="url(#a${i})"/><path d="M0-104-74-14 0 116z" fill="url(#b${i})"/><path d="M0-104 74-14H-74z" fill="#fff" opacity=".2"/><path d="M0-104V116M-74-14H74" stroke="#fff" stroke-width="3" opacity=".6"/><path d="M0-104 74-14 0 116-74-14z" fill="none" stroke="#fff" stroke-width="2.5" opacity=".55"/></g>`;
  });
  const who = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${night ? '#15133a' : c}"><circle cx="0" cy="-44" r="8" fill="${night ? '#15133a' : '#7a4a34'}"/><path d="M-9-34h18l4 34h-7l-6-14-6 14h-7z"/><path d="M4-32 20-52" stroke="${night ? '#15133a' : c}" stroke-width="5" stroke-linecap="round"/></g>`;
  s += who(622, 944, '#e2524a', 1.250) + who(574, 948, '#2f6fe4', 1) + who(1102, 932, '#1f8f7a', 1.050);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${s}</svg>`;
}
const shared = { ...WALLPAPERS }; for (const k of Object.keys(shared)) delete WALLPAPERS[k];
Object.assign(WALLPAPERS, { kites: ['Kites', kites] }, shared);
