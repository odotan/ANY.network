// Overview (⌃↑): every window side by side, and all desktops along the top.
import { h, $, fill, drag, px, animate, clamp, swallowClick } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { onKeys } from '../core/keys.js';
import { glass } from '../ui/glass.js';
import { glyph } from '../art/glyphs.js';
import { appIcon } from '../art/app-icons.js';
import { art } from '../art/wallpapers.js';
import { wm, thumb, getApp } from './wm.js';
import { isDark } from './panels.js';
import { shell } from './shell.js';

let el, off, onlyApp;
/** Packs boxes of any shape into rows, as large as will fit. */
export function pack(list, W, H, gap) {
  let best = null;
  for (let rows = 1; rows <= Math.max(1, list.length); rows++) {
    const per = Math.ceil(list.length / rows), lines = []; for (let i = 0; i < list.length; i += per) lines.push(list.slice(i, i + per));
    const rh = (H - gap * (lines.length - 1)) / lines.length;
    const k = Math.min(...lines.map(l => Math.min(rh / Math.max(...l.map(b => b.h)), (W - gap * (l.length - 1)) / l.reduce((s, b) => s + b.w, 0))), .82);
    if (!best || k > best.k) best = { k, lines };
  }
  const { k, lines } = best, hs = lines.map(l => Math.max(...l.map(b => b.h)) * k), all = hs.reduce((a, b) => a + b, 0) + gap * (lines.length - 1);
  let y = (H - all) / 2; const out = [];
  lines.forEach((l, i) => { const w = l.reduce((s, b) => s + b.w * k, 0) + gap * (l.length - 1); let x = (W - w) / 2; for (const b of l) { out.push({ id: b.id, x, y: y + (hs[i] - b.h * k) / 2, w: b.w * k, h: b.h * k }); x += b.w * k + gap; } y += hs[i] + gap; });
  return out;
}
export function closeOverview() { if (!el) return; off(); const e = el; el = null; document.body.classList.remove('overviewing'); animate(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 }).then(() => e.remove()); }

function draw(first) {
  const wins = wm.shown().concat(onlyApp ? wm.of(onlyApp).filter(w => w.space !== wm.spaces[wm.current] && !w.min) : []).filter(w => !onlyApp || w.app.id === onlyApp);
  const small = innerWidth < 700, top = onlyApp ? 50 : small ? 130 : 196, area = { x: small ? 14 : 50, y: top, w: innerWidth - (small ? 28 : 100), h: innerHeight - top - (small ? 110 : 120) };
  const spots = pack(wins.map(w => ({ id: w.id, w: w.el.offsetWidth || w.w, h: w.el.offsetHeight || w.h })).sort((a, b) => a.id - b.id), area.w, area.h, small ? 26 : 44);
  const strip = !onlyApp && glass(h('div.ov-top', wm.spaces.map((s, i) => {
    const pic = h('span.pic', h('img', { src: art(settings.get('wallpaper'), isDark()), alt: '' }));
    const k = (small ? 92 : 148) / innerWidth;
    wm.shown(s).reverse().forEach(w => { const t = thumb(w, w.el.offsetWidth * k || w.w * k, 9999); t.style.left = px((w.full ? 0 : w.x) * k); t.style.top = px((w.full ? 0 : w.y) * k); pic.append(t); });
    const b = h('button.ov-space', { type: 'button', class: i === wm.current ? 'at' : '', data: { space: i }, onclick: () => { wm.go(i); closeOverview(); } }, pic, h('span', s.full ? s.full.app.name : `Desktop ${wm.spaces.filter((v, j) => !v.full && j <= i).length}`));
    if (wm.spaces.length > 1) { const x = glass(h('span.ov-x', { role: 'button', 'aria-label': s.full ? 'Leave full screen' : 'Remove desktop', onclick: e => { e.stopPropagation(); wm.removeSpace(i); draw(); } }, glyph('x'))); x.style.opacity = .92; b.append(x); }
    return b;
  }), h('button.ov-add', { type: 'button', 'aria-label': 'Add a desktop', title: 'Add a desktop', onclick: () => { wm.addSpace(); draw(); } }, glyph('plus'))));
  fill(el, strip, spots.map(s => {
    const w = wm.wins.find(v => v.id === s.id);
    const b = h('div.ov-win', { role: 'button', tabIndex: 0, 'aria-label': `${w.app.name}: ${w.title}`, style: { left: px(area.x + s.x), top: px(area.y + s.y), width: px(s.w), height: px(s.h) },
      onclick: () => { closeOverview(); w.focus(); }, onkeydown: e => { if (e.key === 'Enter') { closeOverview(); w.focus(); } } }, thumb(w, s.w, s.h), h('span.ov-name', h('i.ic', appIcon(w.app.id)), w.title || w.app.name), glass(h('button.ov-x', { type: 'button', 'aria-label': 'Close window', onclick: async e => { e.stopPropagation(); if (await w.close()) el && draw(); } }, glyph('x'))));
    b.addEventListener('pointerdown', e => { let over; if (e.button || e.target.closest('.ov-x')) return; drag(e, { move: (ev, dx, dy) => { b.style.translate = `${dx}px ${dy}px`; b.style.scale = clamp(1 - Math.max(0, area.y - ev.clientY) / 260, .35, 1); b.style.zIndex = 9; b.style.pointerEvents = 'none'; over?.classList.remove('drop'); over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.ov-space'); over?.classList.add('drop'); }, end: (ev, moved) => { if (!moved) return; swallowClick(60); setTimeout(() => el && draw(), 0); if (over) wm.sendTo(w, wm.spaces[over.dataset.space]); } }); });
    if (first) { const r = w.el.getBoundingClientRect(); if (r.width) animate(b, [{ transform: `translate(${r.left - area.x - s.x}px,${r.top - area.y - s.y}px) scale(${r.width / s.w})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }], { duration: 300 }); }
    return b;
  }), !wins.length && h('div.empty', { style: { color: '#fff' } }, h('b', { style: { color: '#fff' } }, 'No windows here'), 'Open an app from the dock.'));
}
shell.overview = app => {
  if (el) { closeOverview(); return; }
  shell.close(); wm.backFromAway(); onlyApp = app;
  el = h('div', { id: 'overview', role: 'dialog', 'aria-label': 'Overview', onclick: e => { if (e.target === el || e.target.closest('.empty')) closeOverview(); } });
  document.body.append(el); document.body.classList.add('overviewing'); draw(true);
  animate(el, [{ backgroundColor: 'rgb(8 14 28 / 0)' }, {}], { duration: 220 });
  off = onKeys(e => {
    if (e.key === 'Escape') closeOverview();
    else if (e.ctrlKey && e.key.startsWith('Arrow')) { if (e.key === 'ArrowLeft') { wm.go(wm.current - 1); draw(); } else if (e.key === 'ArrowRight') { wm.go(wm.current + 1); draw(); } else closeOverview(); }
    else if (e.key === 'F3') closeOverview();
    else if (e.key.startsWith('Arrow')) { const f = [...el.querySelectorAll('.ov-win')], i = f.indexOf(document.activeElement); f[(i + (/Right|Down/.test(e.key) ? 1 : -1) + f.length) % f.length]?.focus(); }
    else return false;
    return true;
  });
};
