// Icons without a tile: here an app is its own thing on the desktop, not a picture on a
// pebble. Same lamp, same glass and same helpers as the shared icons (see app-icons.js).
import { ICONS, THINGS, paint } from './app-icons.js';
import { P, hexagon, around } from './glyphs.js';
const { solid, plate, pen, soft, shade, fill, letters, rr, disc, line2, free } = paint;

Object.assign(P, {
  maxi: 'M6 6h12v12H6z', menu: 'M4.5 7h15M4.5 12h15M4.5 17h15', cut: 'M8 16.6 17 4M16 16.6 7 4M6.4 20.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.800zM17.6 20.400a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.800z',
  paste: 'M9 5H6v15.500h12V5h-3M9 3.500h6v3.500H9zM9 11.500h6M9 15.500h4', rename: 'M10 7H4v10h6M14 7h6v10h-6M12 4v16M10 4h4M10 20h4',
  left: 'M19.5 12H5M10.5 6.5 5 12l5.5 5.5', right: 'M4.5 12H19M13.5 6.5 19 12l-5.5 5.5', top: 'M12 19.500V5M6.5 10.5 12 5l5.5 5.5',
  gear: 'M12 15.200a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.400zM10.4 3.800h3.200l.5 2.3 1.8 1 2.2-.8 1.6 2.8-1.7 1.600v2.100l1.7 1.6-1.6 2.8-2.2-.8-1.8 1-.5 2.300h-3.200l-.5-2.3-1.8-1-2.2.8-1.6-2.800L6 13.100v-2.200L4.3 9.300l1.6-2.8 2.2.8 1.8-1z',
  power: 'M12 3.800v8M7.6 6.600a7.2 7.2 0 1 0 8.8 0', pin: 'M9 4h6l-.7 6.2 3 3.300H6.700l3-3.300zM12 13.500V20.5', views: 'M4 7h9.500v10H4zM16.5 7H20v10h-3.5',
});

const INK = '#22304a';
/** A tooth-edged wheel. */
const cog = (x, y, out, cut, teeth) => Array.from({ length: teeth }, (_, i) => { const a = i / teeth * Math.PI * 2, s = Math.PI / teeth, p = (r, t) => `${(x + r * Math.sin(t)).toFixed(1)} ${(y - r * Math.cos(t)).toFixed(1)}`; return `${i ? 'L' : 'M'}${p(cut, a - s * .98)}L${p(out, a - s * .52)}A${out} ${out} 0 0 1 ${p(out, a + s * .52)}L${p(cut, a + s * .98)}`; }).join('') + 'z';
const FOLD = ['#ffd15c', '#f2a81f', '#c97a10'];
const folder = (night, inside) => {
  const [a, b, c] = night ? ['#f0bd4a', '#d18c18', '#94590c'] : FOLD;
  const back = solid('M10 32a10 10 0 0 1 10-10h25c4 0 6 1.5 8 4l4 5h51a10 10 0 0 1 10 10v55a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10z', b, c, { drop: .34 });
  return back + inside + plate('M8 55a8 8 0 0 1 8-8h96a8 8 0 0 1 8 8l-3 42a10 10 0 0 1-10 9H21a10 10 0 0 1-10-9z', back + inside, { tint: a, top: .88, low: .9, blur: 4, drop: .2 });
};
const sheet = solid(rr(21, 36, 86, 44, 6), '#ffffff', '#e6edf9');

Object.assign(ICONS, {
  files: night => free(folder(night, `<g transform="rotate(-4 60 50)">${solid(rr(22, 32, 46, 50, 6), '#8fc3ff', '#3f86ee')}</g>${solid(rr(58, 28, 46, 52, 6), '#ffffff', '#dfe8f8')}${pen('M68 40h26', '#9db2d6', 5)}`)),
  /* A round window with a boat going by */
  web(night) {
    const c = disc(64, 64, 52), [g, gd] = line2([[0, night ? '#2a7fb4' : '#a4f0f2']], [[1, night ? '#0b2f66' : '#2b9be8']], .3, 1);
    const boat = solid(disc(88, 42, 11), '#fff6cf', '#ffc84a', { drop: 0 }) + solid('M60 26c2-2.6 5-1.6 5 1.800V74H34c-3.5 0-4.6-3-2.7-5.600z', '#ffffff', '#dcebff') + solid('M71 42c0-3 3-4 5-1.600L95 68c1.8 2.8.6 6-2.6 6H71z', '#ff9b84', '#f0574e') + solid('M24 80h82c-3 14-11 20-22 20H46c-11 0-19-6-22-20z', '#ffffff', '#c9dcf7');
    return free(`${shade(c, 4, .36, 4)}<defs>${gd}<clipPath id="round${night ? 1 : 0}"><path d="${c}"/></clipPath></defs>${fill(c, `url(#${g})`)}<g clip-path="url(#round${night ? 1 : 0})">${boat}${plate('M-4 88c11-8 22-8 33 0s23 8 35 0 24-8 35 0 22 8 33 0v44H-4z', boat, { tint: night ? '#3f9fe0' : '#5cc0ff', top: .5, low: .85, blur: 4, drop: .18 })}</g>${pen(c, night ? '#dbe8fb' : '#ffffff', 7)}${pen(disc(64, 64, 55.5), '#12406e', 1.2, 'stroke-opacity=".4"')}`);
  },
  notes(night) {
    const under = `<g transform="rotate(-8 60 66)">${solid(rr(16, 18, 84, 88, 9), '#ff9d5c', '#ee6a30')}</g>`, d = 'M32 12h70a9 9 0 0 1 9 9v60L86 108H32a9 9 0 0 1-9-9V21a9 9 0 0 1 9-9z';
    return free(under + solid(d, night ? '#f6d774' : '#ffeb94', night ? '#dba928' : '#ffcb3d', { drop: .3 }) + pen('M40 36h54M40 54h54M40 72h32', night ? '#9a6a10' : '#b97f14', 6.5) + solid('M111 81H95a9 9 0 0 0-9 9v18z', '#fff6cf', '#e9ac2e', { drop: .3 }));
  },
  write(night) {
    const page = solid(rr(16, 8, 80, 112, 10), night ? '#f0f4fb' : '#ffffff', night ? '#c4cfe0' : '#dfe8f5', { drop: .34 }) + pen(rr(16, 8, 80, 112, 10), '#1c2840', 1, 'stroke-opacity=".2"') + pen('M32 32h46M32 50h46M32 68h26', '#9fb0c9', 7) + pen('M32 96c8-9 13-9 17-1s8 6 14-4', '#2f6fe4', 6.5);
    const g = s => `<g transform="rotate(40 88 66)">${s}</g>`;
    return free(page + g(solid('M77 92h20l-8 18c-1 2-3 2-4 0z', '#ffe9c4', '#f0bd7a') + solid(rr(77, 28, 20, 66, 4), '#6fa8ff', '#2460de', { drop: .36 }) + solid('M77 32a8 8 0 0 1 8-8h4a8 8 0 0 1 8 8v6H77z', '#ff9d8c', '#ee5a55')));
  },
  calendar(night, { day = new Date().getDate(), month = new Date().getMonth() } = {}) {
    const m = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][month], all = rr(12, 16, 104, 100, 14);
    return free(solid(all, night ? '#39445a' : '#ffffff', night ? '#1b2231' : '#dfe6f1', { drop: .36 }) + pen(all, '#1c2840', 1, 'stroke-opacity=".22"') + solid('M12 30a14 14 0 0 1 14-14h76a14 14 0 0 1 14 14v16H12z', '#5b9bff', '#2561dc', { drop: 0 }) + letters('small', m, 64, 39, 21, '#fff') + letters('big', String(day), 64, 102, 58, night ? '#f4f7fc' : '#1d2635') + [38, 90].map(x => solid(rr(x - 4, 6, 8, 20, 4), '#f4f7fc', '#a5b3c9')).join(''));
  },
  pictures(night) {
    const f = rr(8, 20, 112, 88, 13), inn = rr(15, 27, 98, 74, 8), i = night ? 'pn' : 'pd', [g, gd] = line2([[0, night ? '#4a3f9c' : '#7fd0ff']], [[1, night ? '#e0788f' : '#ffe2c0']], 0, 1), sun = solid(disc(86, 48, 11), '#fff6cf', '#ffc24a', { drop: 0 });
    return free(`${solid(f, '#ffffff', night ? '#c3cddd' : '#dde6f3', { drop: .36 })}${pen(f, '#1c2840', 1, 'stroke-opacity=".2"')}<defs>${gd}<clipPath id="${i}"><path d="${inn}"/></clipPath></defs>${fill(inn, `url(#${g})`)}<g clip-path="url(#${i})">${sun}${solid('M0 96l34-38 30 32 16-14 44 40H0z', night ? '#7a6bd0' : '#5fc79a', night ? '#352f7c' : '#1f8f6a', { drop: 0, rim: .4 })}${solid('M-6 112c24-24 46-24 70-10 20 11 40 4 60-6v24H-6z', night ? '#3a57b8' : '#3f9af0', night ? '#1a2a6c' : '#1f62d8', { drop: 0, rim: .4 })}</g>`);
  },
  draw(night) {
    const pal = 'M64 14c34 0 56 20 56 46 0 18-13 26-28 25-10-.6-16 2-15 10 1 9-4 17-15 17C32 112 8 92 8 63 8 34 32 14 64 14z', dot = (x, y, r, a, b) => solid(disc(x, y, r), a, b, { drop: .2 });
    const g = s => `<g transform="rotate(38 92 74)">${s}</g>`;
    return free(solid(pal, night ? '#d9a878' : '#ffdcb2', night ? '#8f5a34' : '#dc9a62', { drop: .36 }) + dot(34, 52, 9.5, '#ff8d80', '#e8443f') + dot(56, 36, 9.5, '#ffe07a', '#f2ae1c') + dot(82, 38, 9.5, '#7fe0a4', '#1fa35c') + dot(34, 80, 9.5, '#86b9ff', '#2f6cf0') + g(solid('M85 92h14c1 9-2 15-7 21-5-6-8-12-7-21z', '#c9a0ff', '#7b45e0') + solid(rr(84, 82, 16, 12, 2), '#f4f7fc', '#a9b6ca') + solid(rr(87, 22, 10, 62, 5), '#5a6b88', INK)));
  },
  calculator(night) {
    const b = rr(22, 6, 84, 116, 14), k = (x, y, c, d) => solid(rr(x, y, 17, 15, 4.5), c, d, { drop: .16, rim: .6 });
    return free(solid(b, night ? '#4a5870' : '#6d7f9b', night ? '#151c29' : '#2b374b', { drop: .38 }) + plate(rr(31, 16, 66, 24, 6), '', { tint: '#c9f2e4', top: .96, low: .8, drop: 0 }) + pen('M76 28h13M83 21.500v13', '#175a49', 4.5) + [50, 70, 90].map(y => [31, 55.5, 80].map((x, i) => i === 2 ? k(x, y, '#ffb95c', '#ef7a1c') : k(x, y, '#ffffff', '#cbd6e6')).join('')).join(''));
  },
  terminal(night) {
    const b = rr(7, 16, 114, 96, 13), t = pen('M28 56l16 14-16 14', '#5df2a4', 9) + pen('M54 88h24', '#ffffff', 8);
    return free(solid(b, night ? '#33435c' : '#4c5f7c', '#0b1220', { drop: .4 }) + fill('M7 29a13 13 0 0 1 13-13h88a13 13 0 0 1 13 13v8H7z', '#dfe8f6', `fill-opacity="${night ? .32 : .55}"`) + [106, 94, 82].map((x, i) => fill(disc(x, 27, 3.5), i ? '#ffffff' : '#ff6b60')).join('') + soft(t, 4) + t);
  },
  activity(night) {
    const b = rr(7, 14, 114, 84, 12), d = 'M18 60h18l9-22 14 42 11-30 6 10h34', wave = pen(d, '#7ff5cc', 7);
    return free(solid('M50 96h28l5 18H45z', '#dbe4f1', '#93a3bb') + solid(rr(36, 110, 56, 9, 4.5), '#f2f6fc', '#a5b3c9') + solid(b, '#f6f9fd', '#b5c2d6', { drop: .36 }) + solid(rr(14, 21, 100, 70, 7), night ? '#0f4a42' : '#157a66', '#04211f', { drop: 0, rim: .4 }) + soft(wave, 4) + wave);
  },
  /* A window that came in a box, ready to run */
  programs(night) {
    const win = rr(20, 8, 88, 70, 9), [a, b] = night ? ['#cfdaec', '#8296b6'] : ['#ffffff', '#d5e0f2'];
    const box = 'M10 58h108l-7 52a10 10 0 0 1-10 9H27a10 10 0 0 1-10-9z', back = solid(win, a, b, { drop: .3 }) + solid('M20 24V17a9 9 0 0 1 9-9h70a9 9 0 0 1 9 9v7z', '#8a7bff', '#5a3fe6', { drop: 0 }) + [92, 80].map(x => fill(disc(x, 16, 3.2), '#ffffff')).join('') + pen('M34 38h44M34 50h30', '#9db2d6', 5.5);
    return free(back + plate(box, back, { tint: night ? '#c98a4a' : '#ffbf7a', top: .9, low: .96, blur: 4, drop: .34 }) + solid(disc(64, 90, 19), '#5fe0a0', '#12a062', { drop: .3 }) + solid('M58 80.500c0-1.600 1.700-2.500 3-1.700l14 9c1.300.8 1.300 2.700 0 3.500l-14 9c-1.300.8-3-.1-3-1.700z', '#ffffff', '#e6fff2', { drop: .12 }));
  },
  settings(night) {
    const c = cog(64, 64, 55, 42, 8);
    return free(solid(c, night ? '#8fa2c0' : '#a9bbd6', night ? '#3d4b64' : '#50627f', { drop: .4 }) + plate(disc(64, 64, 29), solid(c, '#a9bbd6', '#50627f', { drop: 0 }), { tint: '#eaf2ff', top: .9, low: .5, blur: 3, drop: .3 }) + solid(disc(64, 64, 14), '#6fa8ff', '#2460de', { drop: .2 }));
  },
  welcome(night) {
    const cells = around(64, 64, 41).map(([x, y], k) => solid(hexagon(x, y, 22.8), ...[['#6f8cff', '#3a5cf2'], ['#ff8dff', '#e94fe9'], ['#ff8a80', '#f24a4b'], ['#ffd57a', '#f2ae2c'], ['#3fdd9f', '#12a869'], ['#62cfff', '#139fe6']][k], { drop: .34 })).join('') + fill(hexagon(64, 64, 27), '#7a4dff');
    return free(cells + plate(hexagon(64, 64, 31), cells, { tint: '#ffffff', top: .82, low: night ? .2 : .3, blur: 6, drop: .4 }));
  },
});
Object.assign(THINGS, {
  folder: night => free(folder(night, sheet)),
  /* This PC: a screen with our sky on it */
  root(night) {
    const b = rr(6, 14, 116, 80, 11), [g, gd] = line2([[0, night ? '#2f55c0' : '#6fc2ff']], [[1, night ? '#101c4c' : '#2f6fe4']], .4, 1), s = rr(13, 21, 102, 66, 6), i = night ? 'rn' : 'rd';
    return free(`${solid('M50 92h28l5 20H45z', '#dbe4f1', '#93a3bb')}${solid(rr(34, 108, 60, 9, 4.5), '#f2f6fc', '#a5b3c9')}${solid(b, '#f6f9fd', '#b5c2d6', { drop: .36 })}<defs>${gd}<clipPath id="${i}"><path d="${s}"/></clipPath></defs>${fill(s, `url(#${g})`)}<g clip-path="url(#${i})">${solid('M86 26l16 15-16 24-15-24z', '#ff9b84', '#f0574e', { drop: .2 })}${pen('M86 65c-10 8-20 2-30 14', '#ffffff', 3)}${solid('M0 92c30-22 60-20 128 0z', '#7fe0b0', '#1f9f78', { drop: 0 })}</g>`);
  },
  drive: night => free(solid('M24 34h80l16 42H8z', '#f4f7fc', '#b9c6da', { drop: 0 }) + solid(rr(8, 70, 112, 34, 9), night ? '#aebcd2' : '#dfe7f3', night ? '#5d6c86' : '#8c9bb4', { drop: .4 }) + pen('M24 87h44', INK, 6, 'stroke-opacity=".5"') + solid(disc(101, 87, 5.5), '#8ff5b8', '#1fb866', { drop: 0 })),
});
