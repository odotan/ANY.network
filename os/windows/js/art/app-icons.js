// Our own icons, all made of one glass.
//
// The rules, so that every new icon belongs to the family:
//   Grid      128 by 128. The tile is our "pebble", from 6 to 122.
//   Light     one lamp, top left. Rims shine there and, fainter, at the bottom right.
//   Glass     a plate blurs what stands behind it, tints it, and has a bright rim.
//   Drawing   one idea, two or three big shapes, nothing thinner than 5 units.
//   Night     the same drawing on a deeper tile, so it glows and doesn't glare.
import { h } from '../core/dom.js';
import { hexagon, around } from './glyphs.js';
import { LETTERS } from './letters.js';

const TILE = 'M64 6c35 0 46.4 2.6 52 10.4C120.6 23 122 37 122 64s-1.4 41-6 47.6C110.4 119.4 99 122 64 122s-46.4-2.6-52-10.4C7.4 105 6 91 6 64s1.4-41 6-47.6C17.6 8.6 29 6 64 6z';
let n = 0;                                    // every gradient and mask needs a name of its own
const id = () => 'a' + (++n).toString(36);

const line2 = (a, b, x2 = 0, y2 = 1, extra = '') => { const i = id(); return [i, `<linearGradient id="${i}" x1="0" y1="0" x2="${x2}" y2="${y2}" ${extra}>${[a, b].flat().map((s, k, l) => `<stop offset="${s[0]}" stop-color="${s[1]}" stop-opacity="${s[2] ?? 1}"/>`).join('')}</linearGradient>`]; };
const rimPaint = (strong = 1) => line2([[0, '#fff', strong], [.32, '#fff', .16 * strong], [.68, '#fff', .1 * strong]], [[1, '#fff', .75 * strong]], 1, 1);

/** Shapes, as path text, so that anything can also be a mask. */
const rr = (x, y, w, hh, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${hh - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${hh - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`;
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`;
const fill = (d, c, more = '') => `<path d="${d}" fill="${c}" ${more}/>`;
const pen = (d, c, w, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const soft = (inner, by = 4) => { const i = id(); return `<filter id="${i}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${by}"/></filter><g filter="url(#${i})">${inner}</g>`; };
const shade = (d, by = 3.5, a = .34, dy = 4, c = '#04102c') => soft(`<path d="${d}" fill="${c}" fill-opacity="${a}" transform="translate(0 ${dy})"/>`, by);

/** A solid piece with some light on it: paper, paint, a sun. */
function solid(d, a, b, { rim = .8, drop = .26 } = {}) {
  const [g, gd] = line2([[0, a]], [[1, b]], .35, 1), [r, rd] = rimPaint(rim);
  return `${drop ? shade(d, 2.6, drop, 3) : ''}<defs>${gd}${rd}</defs>${fill(d, `url(#${g})`)}${pen(d, `url(#${r})`, 1.5)}`;
}
/** A plate of glass. behind is what stands behind it: it shows through, blurred. */
function plate(d, behind, { tint = '#ffffff', top = .82, low = .4, blur = 5, drop = .3, rim = 1 } = {}) {
  const c = id(), [g, gd] = line2([[0, tint, top]], [[1, tint, low]], .3, 1), [r, rd] = rimPaint(rim), [s, sd] = line2([[0, '#fff', .5]], [[.45, '#fff', 0]], .2, 1);
  return `${drop ? shade(d, 4, drop, 5) : ''}<defs>${gd}${rd}${sd}<clipPath id="${c}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${c})">${soft(behind, blur)}${fill(d, `url(#${g})`)}${fill(d, `url(#${s})`)}</g>${pen(d, `url(#${r})`, 1.9)}`;
}
/** The tile every app stands on. */
function tile([a, b, glow = '#ffffff'], art, { lift = .34 } = {}) {
  const [g, gd] = line2([[0, a]], [[1, b]], .45, 1), c = id(), l = id(), u = id(), [r, rd] = rimPaint(.95);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="256" height="256"><defs>${gd}${rd}<clipPath id="${c}"><path d="${TILE}"/></clipPath>
<radialGradient id="${l}" cx=".2" cy=".08" r=".85"><stop stop-color="${glow}" stop-opacity="${lift}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>
<radialGradient id="${u}" cx=".85" cy="1.05" r=".7"><stop stop-color="${glow}" stop-opacity="${lift * .7}"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs>
${fill(TILE, `url(#${g})`)}<g clip-path="url(#${c})">${fill(TILE, `url(#${l})`)}${fill(TILE, `url(#${u})`)}${art}${soft(pen(TILE, '#fff', 5, 'stroke-opacity=".34"'), 2.6)}</g>${pen(TILE, `url(#${r})`, 2.2, 'transform="translate(1.1 1.1) scale(.9828)"')}${pen(TILE, '#000', 1, 'stroke-opacity=".2"')}</svg>`;
}
/** Text from outlines, centered at x. */
function letters(kind, text, x, y, size, c) {
  const k = size / 100, set = LETTERS[kind], w = [...text].reduce((s, ch) => s + (set[ch]?.[0] || 0), 0) * k; let at = x - w / 2;
  return [...text].map(ch => { const [adv, d] = set[ch] || [0, '']; const o = `<path d="${d}" fill="${c}" transform="translate(${at.toFixed(2)} ${y}) scale(${k})"/>`; at += adv * k; return o; }).join('');
}

/** The bright colors of the ANY family, from the top, clockwise: each lighter at the top. */
const ANY = [['#6f8cff', '#3a5cf2'], ['#ff8dff', '#e94fe9'], ['#ff8a80', '#f24a4b'], ['#ffd57a', '#f2ae2c'], ['#3fdd9f', '#12a869'], ['#62cfff', '#139fe6']];

export const ICONS = {
  /* Colored sheets standing in a pocket of frosted glass */
  files(night) {
    const back = solid('M25 45a9 9 0 0 1 9-9h15c4 0 6 1.4 8 4l3 4h34a9 9 0 0 1 9 9v38a9 9 0 0 1-9 9H34a9 9 0 0 1-9-9z', night ? '#2c5fc4' : '#2f7af0', night ? '#173a86' : '#1650c4', { rim: .6 });
    const sheets = `<g transform="rotate(-7 50 50)">${solid(rr(35, 24, 40, 50, 6), '#ffd873', '#ffb43c')}</g><g transform="rotate(6 78 50)">${solid(rr(57, 28, 38, 48, 6), '#ffffff', '#dfeaff')}${pen('M66 41h20M66 50h13', '#8fb0ea', 4.5)}</g>`;
    return tile(night ? ['#24539e', '#0c1f52'] : ['#a4dcff', '#3f8bf5'], back + sheets + plate('M21 66a8 8 0 0 1 8-8h70a8 8 0 0 1 8 8l-3.5 28a10 10 0 0 1-10 9h-59a10 10 0 0 1-10-9z', sheets + back, { top: .8, low: .34, tint: night ? '#cfe2ff' : '#ffffff' }));
  },
  /* Four different pieces that fit together */
  apps(night) {
    const p = [[rr(23, 23, 44, 44, 14), '#ff8f7d', '#ee4b52'], [disc(85, 45, 22), '#ffd66b', '#f79a22'], [disc(43, 85, 22), '#6fe0b0', '#16a37c'], [rr(61, 61, 44, 44, 14), '#86b9ff', '#2f6cf0']];
    const under = p.map(([d, a, b]) => solid(d, a, b, { rim: 0, drop: 0 })).join('');
    return tile(night ? ['#3a4356', '#151a26'] : ['#ffffff', '#ccd7e8'], p.map(([d, a, b]) => plate(d, under, { tint: a, top: .5, low: .1, blur: 3.5, drop: .22 })).join(''), { lift: night ? .2 : .6 });
  },
  /* A sail in the sun, behind a wave of glass */
  web(night) {
    const sun = solid(disc(90, 38, 14), night ? '#fff3d0' : '#fff6cf', night ? '#ffd27a' : '#ffc84a', { drop: 0 });
    const boat = solid('M59 22c2-2.6 5-1.6 5 1.8V74H31c-3.5 0-4.6-3-2.7-5.6z', '#ffffff', '#dcebff') + solid('M71 40c0-3 3-4 5-1.6L95 68c1.8 2.8.6 6-2.6 6H71z', '#ff9b84', '#f0574e') + solid('M22 80h86c-3 15-12 22-24 22H46c-12 0-21-7-24-22z', '#ffffff', '#c9dcf7');
    return tile(night ? ['#185a86', '#06173d'] : ['#8ff0ea', '#1489dc'], sun + boat + plate('M-4 88c11-8 22-8 33 0s23 8 35 0 24-8 35 0 22 8 33 0v44H-4z', boat, { tint: night ? '#3f9fe0' : '#7fd4ff', top: .5, low: .8, blur: 4, drop: .18 }));
  },
  /* A sheet of glass over yesterday's note, with its corner turned */
  notes(night) {
    const under = `<g transform="rotate(-9 60 66)">${solid(rr(28, 26, 66, 72, 10), night ? '#ff9f4a' : '#ff9d5c', night ? '#d9632a' : '#f4702f')}</g>`;
    const d = 'M40 22h56a10 10 0 0 1 10 10v48L84 104H40a10 10 0 0 1-10-10V32a10 10 0 0 1 10-10z';
    return tile(night ? ['#a3681a', '#40210a'] : ['#ffe79a', '#f9ab22'], under + plate(d, under, { top: .93, low: .7, tint: '#fffdf4' }) + pen('M45 42h46M45 57h46M45 72h27', night ? '#c07a1c' : '#e0952a', 6) + solid('M106 80H92a8 8 0 0 0-8 8v16z', '#ffd873', '#f2a02a', { drop: .3 }));
  },
  /* A pen of glass that has just drawn a line */
  write(night) {
    const lines = pen('M26 34h52M26 51h38M26 68h26', night ? '#7f8ea8' : '#a9b7cc', 7) + pen('M26 95c9-9 15-9 19-1s10 7 17-3', '#2f6fe4', 7);
    const p = (d, ...o) => `<g transform="rotate(42 78 60)">${plate(d, `<g transform="rotate(-42 78 60)">${lines}</g>`, ...o)}</g>`, s = (d, ...o) => `<g transform="rotate(42 78 60)">${solid(d, ...o)}</g>`;
    return tile(night ? ['#46536b', '#161c29'] : ['#ffffff', '#ccd8ea'], lines + s('M69 88h22l-8.6 19c-1 2.2-3.8 2.2-4.8 0z', '#ffe9c4', '#f0bd7a') + s('M76.5 103h7l-2.1 4.3c-.8 1.4-2 1.4-2.8 0z', '#34435c', '#17202f', { drop: 0, rim: 0 }) + p(rr(69, 24, 22, 66, 5), { tint: '#4d8dff', top: .82, low: .72 }) + s('M69 24a8 8 0 0 1 8-8h6a8 8 0 0 1 8 8v6H69z', '#ff9d8c', '#ee5a55'), { lift: night ? .2 : .6 });
  },
  /* Today */
  calendar(night, { day = new Date().getDate(), month = new Date().getMonth() } = {}) {
    const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][month], num = letters('big', String(day), 64, 98, 64, night ? '#f4f7fc' : '#1d2635');
    return tile(night ? ['#3b4558', '#131823'] : ['#ffffff', '#dbe3ef'], num + plate('M0 0h128v43H0z', solid(disc(20, 8, 34), '#ff9a6b', '#ff7a4a', { drop: 0 }), { tint: '#f0453f', top: .86, low: .96, drop: .24, rim: .5 }) + letters('small', m, 64, 34.5, 25, '#fff'), { lift: night ? .18 : .6 });
  },
  /* The sun going down behind two hills of glass */
  pictures(night) {
    const sun = solid(disc(74, 50, 23), night ? '#ffe9b0' : '#fff7c9', night ? '#ff9f5c' : '#ffb52e', { drop: 0 });
    const far = 'M-6 92c18-26 34-34 50-20 18 15 28 36 50 56H-6z', near = 'M20 128c14-34 36-54 58-46 20 7 34 24 58 34v16H20z';
    return tile(night ? ['#6a3f9c', '#1d1547'] : ['#ffb88a', '#f2577e'], sun + plate(far, sun, { tint: night ? '#8f6be8' : '#ffd9c9', top: .72, low: .5, blur: 6 }) + plate(near, sun + solid(far, night ? '#8f6be8' : '#ffc4b0', night ? '#5a3cc0' : '#ff8f8a', { drop: 0, rim: 0 }), { tint: night ? '#4a7de8' : '#ffffff', top: night ? .66 : .74, low: .5, blur: 6 }));
  },
  /* One stroke of many colors, and the brush that made it */
  draw(night) {
    const [g, gd] = line2([[0, '#ffd257'], [.34, '#ff7a5c'], [.66, '#ff5f9e']], [[1, '#5cb8ff']], 1, .5), d = 'M24 92c2-30 20-38 28-24s-2 34 14 34 18-22 34-26';
    const stroke = `<defs>${gd}</defs>${shade('M20 78h88v24H20z', 5, .18, 4)}${pen(d, `url(#${g})`, 15)}${pen(d, '#fff', 3.5, 'stroke-opacity=".5" transform="translate(-2.5 -3)"')}`;
    const t = (s, x = '') => `<g transform="rotate(40 80 48)${x}">${s}</g>`;
    return tile(night ? ['#5a3fb8', '#1a1048'] : ['#d3c0ff', '#7650ea'], stroke + t(solid('M71 66h18c1 13-3 21-9 29-6-8-10-16-9-29z', '#ffb0a0', '#ec4a55')) + t(solid(rr(70, 55, 20, 13, 3), '#f4f7fc', '#a9b6ca')) + t(plate('M73 57 70.5 22c-.4-6 4-10 9.5-10s9.9 4 9.5 10L87 57z', `<g transform="rotate(-40 80 48)">${stroke}</g>`, { top: .92, low: .62 })));
  },
  /* Four keys */
  calculator(night) {
    const k = [[25, 25], [67, 25], [25, 67], [67, 67]], glow = solid(disc(98, 98, 26), '#ffb95c', '#f2801e', { drop: 0, rim: 0 }), t = '#1d2635';
    return tile(night ? ['#2f3949', '#0b0f17'] : ['#65748c', '#222b3a'], k.slice(0, 3).map(([x, y]) => plate(rr(x, y, 36, 36, 11), glow, { top: .96, low: .74, tint: '#f4f8ff' })).join('') + solid(rr(67, 67, 36, 36, 11), '#ffb95c', '#f0761c') + pen('M43 34v18M34 43h18', t, 5.5) + pen('M76 43h18', t, 5.5) + pen('M36.5 78.5l13 13M49.5 78.5l-13 13', t, 5.5) + pen('M76.5 80.5h17M76.5 89.5h17', '#fff', 5.5), { lift: .26 });
  },
  /* A prompt that glows inside a dark pane */
  terminal(night) {
    const t = pen('M40 46l18 18-18 18', '#5df2a4', 10) + pen('M67 83h22', '#ffffff', 9);
    return tile(night ? ['#24344c', '#060a12'] : ['#54708f', '#141d2e'], plate(rr(20, 24, 88, 80, 17), solid(disc(34, 34, 30), '#3ce0a0', '#1a9f86', { drop: 0, rim: 0 }), { tint: '#070c16', top: .74, low: .92, blur: 14, rim: .8 }) + soft(t, 5) + t, { lift: .26 });
  },
  /* A pulse through a lens */
  activity(night) {
    const d = 'M12 68h23l11-28 17 52 13-36 7 12h33', wave = pen(d, night ? '#7ff5cc' : '#0b7a5c', 7.5);
    return tile(night ? ['#13705c', '#04211f'] : ['#c9ffe9', '#1fbd90'], wave + plate(disc(64, 64, 37), '', { top: night ? .34 : .6, low: .14, tint: '#ffffff' }) + `<g>${pen(d, night ? '#b6ffe6' : '#07604a', 8)}</g>`);
  },
  /* Three sliders with glass knobs */
  settings(night) {
    const rows = [[38, 76, '#5b9bff', '#2466ea'], [64, 45, '#ffc15c', '#f0871e'], [90, 66, '#6fdf9a', '#1fa35c']], track = rows.map(([y, x, a, b]) => fill(rr(22, y - 5.5, 84, 11, 5.5), night ? '#0a0f18' : '#3a475c', `fill-opacity="${night ? .5 : .3}"`) + solid(rr(22, y - 5.5, x - 22 + 6, 11, 5.5), a, b, { drop: 0, rim: .5 })).join('');
    return tile(night ? ['#55637a', '#1b2230'] : ['#f1f5fb', '#98a7bd'], track + rows.map(([y, x]) => plate(disc(x, y, 12.5), track, { top: .98, low: .7, blur: 3, drop: .36 })).join(''), { lift: night ? .22 : .5 });
  },
  /* ANY OS: the six bright cells of the ANY family, and one of glass that holds them together */
  welcome(night) {
    const cells = around(64, 64, 33).map(([x, y], k) => solid(hexagon(x, y, 18.4), ...ANY[k], { rim: .7, drop: night ? .5 : .24 })).join('') + fill(hexagon(64, 64, 22), '#7a4dff');
    return tile(night ? ['#2c2348', '#0b0814', '#8f7bff'] : ['#ffffff', '#dfe3f2'], cells + plate(hexagon(64, 64, 25.5), cells, { tint: '#ffffff', top: night ? .74 : .8, low: night ? .16 : .24, blur: 5, drop: night ? .5 : .34 }), { lift: night ? .22 : .6 });
  },
  /* A lens over a line of words */
  find(night) {
    const words = pen('M24 44h60M24 62h74M24 80h44', night ? '#7f8ea8' : '#a9b7cc', 8);
    return tile(night ? ['#46536b', '#161c29'] : ['#ffffff', '#ccd8ea'], words + solid('M76 84l8-8 19 19a5.7 5.7 0 0 1-8 8z', '#6fa8ff', '#2460de') + plate(disc(58, 57, 29), words, { tint: '#8fc0ff', top: .5, low: .24, blur: 1.6 }) + pen(disc(58, 57, 29), '#2f6fe4', 6.5), { lift: night ? .2 : .6 });
  },
};

export const paint = { solid, plate, pen, soft, shade, fill, letters, rr, disc, line2, free: art => free(art) };
const made = new Map();
const address = text => 'data:image/svg+xml,' + encodeURIComponent(text);
/** Both looks of an icon. The page shows the one that fits light or dark. */
function pair(key, draw) {
  if (!made.has(key)) made.set(key, [address(draw(false)), address(draw(true))]);
  const [day, night] = made.get(key);
  return h('span.app-ic', { 'aria-hidden': true }, h('img.day', { src: day, alt: '', draggable: false }), h('img.night', { src: night, alt: '', draggable: false }));
}
export function appIcon(name, opts) {
  const draw = ICONS[name] || ICONS.welcome;
  return pair(name === 'calendar' ? 'calendar' + new Date().toDateString() : name, night => draw(night, opts));
}

/* ---- Things in folders: no tile, the same glass and the same light ---- */
const free = art => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="256" height="256">${art}</svg>`;
const PAGE = 'M34 10h41l27 27v71a10 10 0 0 1-10 10H34a10 10 0 0 1-10-10V20a10 10 0 0 1 10-10z';
const page = (night, inner, a = '#ffffff', b = '#e6edf7') => free(solid(PAGE, night ? '#f2f5fa' : a, night ? '#c6d0df' : b, { drop: .34 }) + pen(PAGE, '#1c2840', 1, 'stroke-opacity=".2"') + inner + solid('M75 10l27 27H83a8 8 0 0 1-8-8z', '#ffffff', '#b9c7dc', { drop: .3 }));
const ext = node => { const e = /\.([a-z]{1,4})$/i.exec(node?.name || '')?.[1]?.toUpperCase(); return e && [...e].every(c => LETTERS.small[c]) ? letters('small', e, 63, 108, 17, '#7a889c') : ''; };
export const THINGS = {
  folder(night) {
    const back = solid('M10 34a10 10 0 0 1 10-10h24c4 0 6 1.5 8 4l4 5h52a10 10 0 0 1 10 10v53a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10z', night ? '#3f7fe6' : '#4d93f7', night ? '#1f4fae' : '#1f62d8', { drop: .34 }), sheet = solid(rr(21, 38, 86, 44, 6), '#ffffff', '#dbe7fb');
    return free(back + sheet + plate('M8 56a8 8 0 0 1 8-8h96a8 8 0 0 1 8 8l-3 41a10 10 0 0 1-10 9H21a10 10 0 0 1-10-9z', back + sheet, { tint: night ? '#5b9cff' : '#86bcff', top: .74, low: .78, blur: 4, drop: .2 }));
  },
  text: (night, node) => page(night, pen('M40 54h46M40 69h46M40 84h28', '#a3b2c8', 5.5) + ext(node)),
  web: (night, node) => page(night, pen('M51 54L39 67l12 13M75 54l12 13-12 13', '#1f7be0', 6.5) + ext(node)),
};
export function thingIcon(node) {
  const kind = THINGS[node.id] ? node.id : node.kind === 'folder' ? 'folder' : /\.html?$/i.test(node.name) ? 'web' : 'text', e = node.kind === 'folder' ? '' : /\.\w+$/.exec(node.name)?.[0] || '';
  return pair(kind + e, night => THINGS[kind](night, node));
}
const BIN = 'M23 34h82l-7.5 74a12 12 0 0 1-12 11h-43a12 12 0 0 1-12-11z';
export const trashIcon = full => pair('trash' + full, night => {
  const paper = full ? solid('M30 40l6-22 20-6 14 9 17-8 13 14 1 13z', '#ffffff', '#d5e0ef') + solid('M58 40l4-19 20-4 9 12-3 11z', '#ffd873', '#f5a32e') + solid(disc(54, 78, 21), '#ff9d8c', '#ec5a55', { drop: 0 }) + solid(disc(80, 92, 17), '#8fc0ff', '#3a78ea', { drop: 0 }) : '';
  return free(`${shade(BIN, 5, .3, 4)}<ellipse cx="64" cy="34" rx="42" ry="9" fill="${night ? '#1a2231' : '#51617a'}" fill-opacity=".75"/>${paper}${plate(BIN, paper, { top: .74, low: .44, blur: 5, drop: 0, tint: night ? '#c9d6ea' : '#ffffff' })}${pen('M46 50l4 54M64 50v54M82 50l-4 54', night ? '#4a5a74' : '#8494ad', 4, 'stroke-opacity=".5"')}<path d="M22 34a42 9 0 0 0 84 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M22 34a42 9 0 0 1 84 0" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3.5"/>`);
});
export const iconNames = Object.keys(ICONS);
