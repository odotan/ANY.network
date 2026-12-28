// The one glass. glass(el) turns any element into a see-through surface that
// lights up at its rim and, where the browser can, bends what is behind it.
import { svg, later } from '../core/dom.js';
import { settings } from '../core/settings.js';

const chromium = !!(navigator.userAgentData?.brands?.some(b => b.brand === 'Chromium') || window.chrome) && !/firefox/i.test(navigator.userAgent);
const canBend = chromium && !/android|iphone|ipad/i.test(navigator.userAgent) && typeof ResizeObserver === 'function';
const EDGE = 26, SHIFT = 30;           // how wide the bent rim is, and how far it bends
const lenses = new Map(), watched = new Map();
let shelf, count = 0;

/** A picture whose colors say how far each point is moved: red sideways, green up and down. */
function map(w, h, r) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), img = g.createImageData(w, h), d = img.data;
  const edge = Math.min(EDGE, w / 2.4, h / 2.4); r = Math.min(r, w / 2, h / 2);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const qx = Math.abs(x + .5 - w / 2) - (w / 2 - r), qy = Math.abs(y + .5 - h / 2) - (h / 2 - r);
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
    const inside = r - len - Math.min(Math.max(qx, qy), 0);
    let nx = 0, ny = 0;
    if (inside < edge) {
      if (len > 0) { nx = ox / len; ny = oy / len; } else if (qx > qy) nx = 1; else ny = 1;
      const t = 1 - Math.max(0, inside) / edge, f = 1 - Math.sqrt(Math.max(0, 1 - t * t));
      nx *= f * Math.sign(x + .5 - w / 2); ny *= f * Math.sign(y + .5 - h / 2);
    }
    d[i] = 127.5 - 127.5 * nx; d[i + 1] = 127.5 - 127.5 * ny; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}
function lens(w, h, r) {
  const id = 'lens' + ++count, blur = lensBlur();
  shelf ||= document.body.appendChild(svg('<svg width="0" height="0" style="position:absolute" aria-hidden="true"></svg>'));
  const f = svg(`<svg><filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="${blur}" result="b"/><feDisplacementMap in="b" in2="m" scale="${SHIFT * 2}" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`).firstElementChild;
  f.firstElementChild.setAttribute('href', map(w, h, r));
  shelf.append(f);
  return { id, f };
}
const lensBlur = () => (1.5 + settings.get('glass') / 100 * 9).toFixed(1);

function fit(el) {
  const o = watched.get(el);
  if (!el.isConnected) { o?.seen && forget(el); return; }
  o.seen = true;
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
  if (!w || !h || w * h > 1.4e6 || !settings.get('bend')) { el.style.removeProperty('--lens'); return; }
  const r = Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
  if (o.stretch) {               // the dock: it changes size all the time, so its lens stretches
    o.lens ||= lens(w, h, r);
    for (const part of [o.lens.f, o.lens.f.firstElementChild]) { part.setAttribute('width', w); part.setAttribute('height', h); }
    (o.settle ||= later(() => o.lens && o.lens.f.firstElementChild.setAttribute('href', map(Math.round(el.offsetWidth), Math.round(el.offsetHeight), r)), 160))();
    el.style.setProperty('--lens', `url(#${o.lens.id})`);
    return;
  }
  const key = `${w} ${h} ${r}`;
  let l = lenses.get(key);
  if (!l) { l = lens(w, h, r); if (lenses.size > 30) { const [k, old] = lenses.entries().next().value; old.f.remove(); lenses.delete(k); } }
  else lenses.delete(key);
  lenses.set(key, l);
  el.style.setProperty('--lens', `url(#${l.id})`);
}
const watcher = canBend ? new ResizeObserver(list => list.forEach(e => fit(e.target))) : null;
function forget(el) { watcher.unobserve(el); watched.get(el)?.lens?.f.remove(); watched.delete(el); }

export function glass(el, opts = {}) {
  el.classList.add('glass');
  if (watcher) { watched.set(el, { ...opts }); watcher.observe(el); }
  return el;
}

function applyGlass() {
  const g = settings.get('glass') / 100, root = document.documentElement.style;
  root.setProperty('--g-a', `${Math.round(6 + g * 86)}%`);
  root.setProperty('--g-dense', `${Math.round(48 + g * 48)}%`);
  root.setProperty('--g-see', `${Math.round(30 + g * 66)}%`);
  root.setProperty('--g-blur', `${(5 + g * 24).toFixed(1)}px`);
  for (const l of lenses.values()) l.f.remove();
  lenses.clear();
  for (const [el, o] of watched) { o.lens?.f.remove(); o.lens = null; if (el.isConnected) fit(el); }
}
settings.on('glass', applyGlass, true);
settings.on('bend', applyGlass);
settings.on('round', () => setTimeout(applyGlass, 0));
