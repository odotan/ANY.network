// Our own line drawings, on a 24 by 24 grid, all with the same stroke.
import { svg } from '../core/dom.js';
export const P = {
  power: 'M12 4v7.5M7.6 6.9a7 7 0 1 0 8.8 0', leave: 'M13 5H6v14h7M10.500 12H20M16.500 8.500 20 12l-3.500 3.500',
  cloud: 'M7.2 18.5h9.6a3.9 3.9 0 0 0 .7-7.7A5.6 5.6 0 0 0 6.7 10a4.3 4.3 0 0 0 .5 8.5zM9.4 14l2 2 3.6-3.8', cloudup: 'M7.2 18.5h9.6a3.9 3.9 0 0 0 .7-7.7A5.6 5.6 0 0 0 6.7 10a4.3 4.3 0 0 0 .5 8.5zM12 16.3v-4.6M10 13.5l2-2 2 2', cloudoff: 'M9 6.7a5.6 5.6 0 0 1 8.5 4.1 3.9 3.9 0 0 1 2 6.3M16.6 18.5H7.2a4.3 4.3 0 0 1-.5-8.5M4.5 4.5l15 15',
  min: 'M5.5 12h13', grow: 'M6.5 11V6.5H11M17.5 13v4.5H13',
  back: 'M14.5 5.5 8 12l6.5 6.5', fwd: 'M9.5 5.5 16 12l-6.5 6.5', up: 'M5.5 14.5 12 8l6.5 6.5', down: 'M5.5 9.5 12 16l6.5-6.5',
  plus: 'M12 5v14M5 12h14', x: 'M6.5 6.5l11 11M17.5 6.5l-11 11', check: 'M5 12.5l4.5 4.5L19 7.5', more: 'M5.5 12h.01M12 12h.01M18.5 12h.01',
  find: 'M10.8 17.1a6.3 6.3 0 1 0 0-12.6 6.3 6.3 0 0 0 0 12.6zM15.6 15.6 20 20',
  icons: 'M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z', list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01', columns: 'M4 5.5h16v13H4zM9.4 5.5v13M14.7 5.5v13',
  side: 'M4 5.5h16v13H4zM9.5 5.5v13', share: 'M12 15V4.5M8 8l4-3.8L16 8M7.5 11H6v8.5h12V11h-1.5', tag: 'M4.5 12.2V5h7.2l7.8 7.8-7.1 7.1zM8.3 8.6h.01',
  folder: 'M3.8 18V6.5h5.6l2 2.3h8.8V18z', file: 'M6.5 3.8h7l4 4.2v12.2h-11zM13.3 4v4.2h4', picture: 'M4 5.5h16v13H4zM4.5 16l4.8-4.6 3.8 3.4 2.4-2 4 3.6M15.6 9.2h.01',
  home: 'M4 11.5 12 5l8 6.5M6.2 10v8.8h11.6V10M10.2 18.8v-5h3.6v5', desk: 'M3.8 5h16.4v11H3.8zM12 16v3.5M8.3 19.5h7.4', clock: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 7.5V12l3 2',
  get: 'M12 4.5V15M8 11.2l4 3.9 4-3.9M5.5 19.2h13', group: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19c0-3.4 2.4-5.3 5.5-5.3s5.5 1.9 5.5 5.3M15 5.4a3 3 0 0 1 0 5.4M17.4 14.4c2 .8 3.1 2.4 3.1 4.6',
  bin: 'M5.5 8h13l-1.4 11.5H6.9zM4 8h16M9 5h6', computer: 'M4.5 5.5h15v9.5h-15zM2.8 18.5h18.4', wifi: 'M3.8 10a12 12 0 0 1 16.4 0M6.7 13.2a7.8 7.8 0 0 1 10.6 0M9.6 16.3a3.6 3.6 0 0 1 4.8 0M12 19.2h.01',
  wire: 'M5 5.5h14v8H5zM12 13.5v5M7 18.5h10M9 9.5h.01M12 9.5h.01M15 9.5h.01', offline: 'M4 4l16 16M3.8 10a12 12 0 0 1 5-2.8M12.5 6.7a12 12 0 0 1 7.7 3.3M9.6 16.3a3.6 3.6 0 0 1 4.8 0M12 19.2h.01',
  tooth: 'M7 8l10 8-5 4.2V3.8L17 8 7 16', moon: 'M19.3 14.4A8 8 0 0 1 9.6 4.7a8 8 0 1 0 9.7 9.7z', sun: 'M12 16.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4zM12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.2 1.2M17.2 17.2l1.2 1.2M5.6 18.4l1.2-1.2M17.2 6.8l1.2-1.2',
  sound: 'M4.5 9.7v4.6h3l4.3 3.7V6L7.5 9.7zM15 9.4a3.8 3.8 0 0 1 0 5.2M17.4 7a7.2 7.2 0 0 1 0 10', mute: 'M4.5 9.7v4.6h3l4.3 3.7V6L7.5 9.7zM15.5 9.8l4.4 4.4M19.9 9.8l-4.4 4.4',
  controls: 'M8 10.4h8a3.2 3.2 0 0 0 0-6.4H8a3.2 3.2 0 0 0 0 6.4zM8 20h8a3.2 3.2 0 0 0 0-6.4H8A3.2 3.2 0 0 0 8 20zM8 7.2h.01M16 16.8h.01', bell: 'M6 16.5c1.2-1.2 1.4-2.8 1.4-5.2a4.6 4.6 0 0 1 9.2 0c0 2.4.2 4 1.4 5.2zM10.3 19.5h3.4',
  look: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 4v16M12 8.5h5.8M12 13h7M12 17h5', dock: 'M3.8 5h16.4v14H3.8zM7.5 15.8h9', windows: 'M8 8.5h12v10.2H8zM5 15.5H4V5h11.5v1', corners: 'M4 8.5V4.5h4M20 8.5V4.5h-4M4 15.5v4h4M20 15.5v4h-4',
  keyboard: 'M3 7h18v10.5H3zM6.4 10.4h.01M9.6 10.4h.01M12.8 10.4h.01M16 10.4h.01M8 14.2h8', info: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 11.2v5M12 8h.01', lock: 'M6 11h12v8.5H6zM8.5 11V8.3a3.5 3.5 0 0 1 7 0V11',
  bold: 'M8 5.5h4.8a3.1 3.1 0 0 1 0 6.2H8zM8 11.7h5.6a3.4 3.4 0 0 1 0 6.8H8z', italic: 'M10.5 5.5h6M7.5 18.5h6M13.8 5.5l-3.6 13', heading: 'M6.5 5.5v13M17.5 5.5v13M6.5 12h11', bullets: 'M9.5 7h10M9.5 12h10M9.5 17h10M5 7h.01M5 12h.01M5 17h.01', todo: 'M4.5 6h4v4h-4zM12 8h8M4.5 14h4v4h-4zM12 16h8',
  reload: 'M19 12a7 7 0 1 1-2.2-5.1M19.2 4.2v3.6h-3.6', eye: 'M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6zM12 14.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z', undo: 'M8.5 5 4.8 8.7l3.7 3.7M5.2 8.7h8.6a5 5 0 0 1 0 10H9', brush: 'M19.5 4.5 10.8 13M10.6 12.8c-2.8-.6-4.6 1-4.8 3.4-.1 1.2-.7 2-1.9 2.6 4.2 1.4 8.6.6 8.6-3.2 0-1.2-.8-2.3-1.9-2.8z', eraser: 'M9.5 19 4 13.5 13 4.5 20 11.5 12.5 19zM8.5 9l7 7M9.5 19H20', full: 'M13.5 5H19v5.5M10.5 19H5v-5.5M19 5l-6 6M5 19l6-6', out: 'M11 5.5H5.5v13h13V13M13.5 4.5h6v6M19.5 4.5 11 13', zoomin: 'M10.8 17.1a6.3 6.3 0 1 0 0-12.6 6.3 6.3 0 0 0 0 12.6zM15.6 15.6 20 20M10.8 8.3v5M8.3 10.8h5', zoomout: 'M10.8 17.1a6.3 6.3 0 1 0 0-12.6 6.3 6.3 0 0 0 0 12.6zM15.6 15.6 20 20M8.3 10.8h5', code: 'M8.5 7.5 4 12l4.5 4.5M15.5 7.5 20 12l-4.5 4.5', bolt: 'M13 3.5 6 13.5h5.5L11 20.5l7-10h-5.5z', sort: 'M7 5v14M4 16l3 3 3-3M13.5 7H20M13.5 12h5M13.5 17h3', copy: 'M8.5 8.5h11v11h-11zM5.5 15.5h-1v-11h11v1',
};
export const glyph = (name, cls = '') => svg(`<svg class="gl ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[name] || P.more}"/></svg>`);
export const hasGlyph = name => name in P;

/** A hexagon with soft corners, as path text: flat side up, or with turn = .5 standing on its point. */
export function hexagon(x, y, r, soft = r * .24, turn = 0) {
  const at = k => [x + r * Math.cos((k + turn) * Math.PI / 3), y + r * Math.sin((k + turn) * Math.PI / 3)], f = n => +n.toFixed(2);
  return [0, 1, 2, 3, 4, 5].map(k => {
    const p = at(k), [a, b] = [at(k + 5), at(k + 1)].map(q => p.map((v, i) => f(v + (q[i] - v) * soft / r)));
    return `${k ? 'L' : 'M'}${a}Q${p.map(f)} ${b}`;
  }).join('') + 'z';
}
/** The six places around the middle one, from the top, clockwise. */
export const around = (x, y, far) => [0, 1, 2, 3, 4, 5].map(k => [x + far * Math.sin(k * Math.PI / 3), y - far * Math.cos(k * Math.PI / 3)]);

/** Our sign: one cell of the ANY network, standing on its point. */
export const sign = (x, y, r) => hexagon(x, y, r, r * .22, .5);
export const LOGO = sign(12, 12, 11);
export const logo = (cls = '') => svg(`<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO}"/></svg>`);
