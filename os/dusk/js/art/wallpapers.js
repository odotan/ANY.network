// Our own pictures, drawn by code: each has a day and a night version.
const W = 1600, H = 1000;
import { SCENES, upright } from './scenes.js';
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
const wrap = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;
const grad = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const glow = (id, c, a = 1) => `<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;

/** A smooth hill line from left to right. */
function hill(r, y, rise, steps) {
  const p = Array.from({ length: steps + 1 }, (_, i) => [i * W / steps, y + (r() - .5) * rise]);
  let d = `M0 ${H}L0 ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < steps; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1], m = (x0 + x1) / 2; d += `C${m} ${y0.toFixed(1)} ${m} ${y1.toFixed(1)} ${x1} ${y1.toFixed(1)}`; }
  return { d: d + `L${W} ${H}z`, at: x => { const i = Math.min(steps - 1, Math.floor(x / W * steps)), t = (x - p[i][0]) / (W / steps), s = t * t * (3 - 2 * t); return p[i][1] * (1 - s) + p[i + 1][1] * s; } };
}

function meadow(night) {
  const r = rng(77);
  const sky = night ? [[0, '#0a1233'], [.45, '#2a2f6e'], [.72, '#7a4f8f'], [1, '#e08a7a']] : [[0, '#3f9be6'], [.45, '#8fd0f5'], [.75, '#ffe9c4'], [1, '#ffd2a0']];
  const lay = night ? ['#6a4f8c', '#4c417d', '#33336a', '#212757', '#151b41', '#0c1130'] : ['#a9d3d6', '#7fc2b2', '#5bae8c', '#3f9a6d', '#2b8158', '#1c6447'];
  let s = `<rect width="${W}" height="${H}" fill="url(#sky)"/>`;
  if (night) for (let i = 0; i < 150; i++) s += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * 470).toFixed(0)}" r="${(.5 + r() * 1.300).toFixed(1)}" fill="#fff" opacity="${(.25 + r() * .7).toFixed(2)}"/>`;
  s += night ? `<circle cx="1180" cy="230" r="230" fill="url(#gl)"/><path d="M1168 180a52 52 0 1 0 60 72 44 44 0 0 1-60-72z" fill="#fff6e2"/>`
    : `<circle cx="1130" cy="400" r="420" fill="url(#gl)"/><circle cx="1130" cy="400" r="70" fill="#fffaf0"/>`;
  for (const [x, y, w] of [[220, 190, 1], [620, 120, .7], [1330, 150, .85], [900, 270, .5]]) s += `<g transform="translate(${x} ${y}) scale(${w})" fill="${night ? '#a88fc0' : '#fff'}" opacity="${night ? .16 : .85}"><rect x="-120" y="0" width="260" height="38" rx="19"/><rect x="-60" y="-30" width="150" height="60" rx="30"/><rect x="-10" y="16" width="230" height="30" rx="15"/></g>`;
  const ys = [520, 590, 660, 745, 835, 925], rise = [120, 110, 100, 100, 90, 60];
  lay.forEach((c, i) => {
    const l = hill(r, ys[i], rise[i], 5 + (i % 3));
    s += `<path d="${l.d}" fill="${c}"/><path d="${l.d}" fill="url(#lit)" opacity="${night ? .1 : .3}"/>`;
    if (i === 2) { // a lake, with the light on it
      s += `<path d="M560 742c160-34 420-40 640-14 110 14 150 34 60 46-230 30-560 30-700 6-60-10-60-26 0-38z" fill="${night ? '#5b5596' : '#c4ecf7'}"/><path d="M1080 742h120M1050 756h190M1100 770h90" stroke="${night ? '#ffd9a8' : '#fff'}" stroke-width="4" stroke-linecap="round" opacity=".8"/>`;
      s += `<g transform="translate(860 742)"><path d="M0-34-18 0H0zM3-24V0h13z" fill="${night ? '#ffe2b8' : '#fff'}"/><path d="M-26 3h50c-3 9-9 12-15 12h-20c-6 0-12-3-15-12z" fill="${night ? '#f2a86a' : '#ef6f5c'}"/></g>`;
    }
    if (i > 0 && i < 5) { // trees and small lit houses, bigger as they come closer
      const z = .3 + i * .22;
      for (let k = 0; k < 13; k++) {
        const x = r() * W, y = l.at(x) + 6 * z, home = k % 4 === 0;
        s += home ? `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${z.toFixed(2)})"><path d="M-20 0v-24L0-42l20 18V0z" fill="${night ? '#1a1c46' : '#fff4e2'}"/><path d="M-25-21 0-45l25 24-4 3L0-37l-21 19z" fill="${night ? '#0d1030' : '#e0664f'}"/><rect x="-7" y="-19" width="13" height="13" rx="2" fill="${night ? '#ffd27a' : '#7db8d8'}"/>${night ? '<circle cx="0" cy="-12" r="44" fill="url(#lamp)"/>' : ''}</g>`
          : `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${(z * (.8 + r() * .6)).toFixed(2)})"><rect x="-3" y="-16" width="6" height="18" fill="${night ? '#0a0d28' : '#7a5238'}"/><ellipse cx="0" cy="-42" rx="19" ry="31" fill="${lay[Math.min(5, i + 1)]}"/><ellipse cx="-5" cy="-50" rx="9" ry="18" fill="#fff" opacity="${night ? .05 : .16}"/></g>`;
      }
    }
  });
  for (let k = 0; k < 90; k++) { const x = r() * W, y = 905 + r() * 95; s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(2 + r() * 4).toFixed(1)}" fill="${night ? ['#6f74c8', '#c98fc0', '#ffd27a'][k % 3] : ['#fff', '#ffd45c', '#ff8f7a', '#c9a6ff'][k % 4]}" opacity="${night ? .55 : .95}"/>`; }
  return wrap(grad('sky', sky) + grad('lit', [[0, '#fff', .55], [.35, '#fff', 0]]) + glow('gl', night ? '#ffe3b0' : '#fff3cf', night ? .35 : .9) + glow('lamp', '#ffcf7a', .5), s);
}

function ribbons(night) {
  const c = night ? ['#ff6f61', '#8f5fe8', '#2f7be8', '#16b3a6', '#f5a83c'] : ['#ff9a86', '#b79bff', '#7cb8ff', '#74ddd0', '#ffd27a'];
  let s = `<rect width="${W}" height="${H}" fill="url(#bg)"/>`, d = '';
  c.forEach((col, i) => {
    const y = 130 + i * 165, k = i % 2 ? -1 : 1;
    d += grad('r' + i, [[0, col, .95], [.5, night ? '#0b1020' : '#fff', night ? .25 : .55], [1, col, .95]], 1, .25);
    s += `<path d="M-100 ${y + 180 * k}C300 ${y - 320 * k} 640 ${y + 380 * k} 980 ${y}S1500 ${y - 260 * k} 1750 ${y + 60 * k}v170C1500 ${y - 60 * k} 1330 ${y + 330 * k} 980 ${y + 190}S300 ${y - 90 * k} -100 ${y + 400 * k}z" fill="url(#r${i})" opacity=".88"/><path d="M-100 ${y + 180 * k}C300 ${y - 320 * k} 640 ${y + 380 * k} 980 ${y}S1500 ${y - 260 * k} 1750 ${y + 60 * k}" fill="none" stroke="#fff" stroke-width="3" opacity="${night ? .35 : .9}"/>`;
  });
  return wrap(grad('bg', night ? [[0, '#141a33'], [1, '#080b18']] : [[0, '#fff8f0'], [1, '#dfe9ff']], 1, 1) + d, s);
}

function tide(night) {
  const r = rng(12), c = night ? ['#07304a', '#0a4a63', '#0f6a7c', '#1b8f95', '#4ab8ac', '#9fe0cc'] : ['#0d7fb0', '#1fa3c4', '#52c3d2', '#93dcdc', '#cdeee2', '#fff1d4'];
  let s = `<rect width="${W}" height="${H}" fill="${night ? '#041c30' : '#0a6496'}"/>`;
  c.forEach((col, i) => { const l = hill(r, 150 + i * 150, 230, 4 + i % 2); s += `<path d="${l.d}" fill="#02121f" opacity=".16" transform="translate(0 -16)"/><path d="${l.d}" fill="${col}"/><path d="${l.d}" fill="none" stroke="#fff" stroke-width="${3 + i}" opacity="${night ? .25 : .7}"/>`; });
  return wrap('', s);
}

function plain(night) {
  return wrap(grad('p', night ? [[0, '#1c2840'], [1, '#0d1424']] : [[0, '#c8d3ea'], [1, '#93a9d4']], .6, 1) + glow('a', night ? '#3d5a96' : '#ffffff', .8), `<rect width="${W}" height="${H}" fill="url(#p)"/><circle cx="380" cy="180" r="760" fill="url(#a)"/>`);
}

import { system } from '../core/system.js';
export const WALLPAPERS = { ...SCENES, meadow: ['Meadow', meadow], ribbons: ['Ribbons', ribbons], tide: ['Tide', tide], plain: ['Still', plain] };
const made = new Map();
/** The address of a picture: art('meadow', true) is Meadow at night. */
export function art(id, night) {
  const key = id + night + upright();
  if (!made.has(key)) made.set(key, 'data:image/svg+xml,' + encodeURIComponent((WALLPAPERS[id] || WALLPAPERS.meadow)[1](night)));
  return made.get(key);
}
/** The address for a picture file: our own art, or a picture you added. */
export function pictureSrc(data) {
  const k = system.kept?.(data); if (k) return k;
  const m = /^art:(\w+)-(light|dark)$/.exec(data || '');
  return m ? art(m[1], m[2] === 'dark') : /^data:image\/(png|jpeg|webp|gif|svg\+xml)[;,]/.test(data || '') ? data : '';
}
