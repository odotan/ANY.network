// The pictures of the phone looks, drawn by code like the others. Each fits a tall and a wide screen, day and night.
const size = () => innerHeight > innerWidth ? [780, 1600] : [1600, 1000];
export const upright = () => innerHeight > innerWidth ? '|' : '-';
const picture = (w, h, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;

/** Hills after sunset. The colors are the palette “Midnight After Sunset” on media.io. */
export function dusk(night) {
  const [w, h] = size(), wide = w > h, sky = night ? ['#1B263B', '#4a4659', '#8d6672'] : ['#6D6875', '#B5838D', '#FFB4A2'], hill = night ? ['#6D6875', '#4d4a5c', '#2f3449', '#131b2c'] : ['#E5989B', '#B5838D', '#6D6875', '#1B263B'];
  const line = ([y, a, turn], c) => { let d = `M0 ${h}`; for (let i = 0; i <= 60; i++) { const x = i / 60; d += `L${(x * w).toFixed(1)} ${((y + a * Math.sin(x * (wide ? 7.5 : 4.2) + turn) + a * .45 * Math.sin(x * (wide ? 15 : 8) + turn * 2)) * h).toFixed(1)}`; } return `<path d="${d}L${w} ${h}z" fill="${c}"/>`; };
  let stars = ''; if (night) for (let i = 1, s = 77; i < 90; i++) { const r = () => (s = s * 16807 % 2147483647) / 2147483647; stars += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h * .42).toFixed(0)}" r="${(.8 + r() * 1.5).toFixed(1)}" fill="#fff" opacity="${(.2 + r() * .6).toFixed(2)}"/>`; }
  return picture(w, h, `<rect width="${w}" height="${h}" fill="url(#s)"/>${stars}<circle cx="${w * (wide ? .47 : .8)}" cy="${h * (wide ? .43 : .555)}" r="${wide ? 84 : 80}" fill="${night ? '#ffe6dc' : '#ffd9cd'}"/>${[[.5, .07, 0], [.6, .08, 1.7], [.71, .09, 3.1], [.85, .07, 4.4]].map((p, i) => line(p, hill[i])).join('')}`,
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${sky[0]}"/><stop offset=".28" stop-color="${sky[1]}"/><stop offset=".55" stop-color="${sky[2]}"/></linearGradient>`);
}
export const SCENES = { dusk: ['Dusk', dusk] };
