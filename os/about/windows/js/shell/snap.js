// Snapping: halves, corners, the layouts under the Maximize button, the arrows, and
// offering the other windows for the space that is left.
import { h, $, px, animate } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { style } from '../core/style.js';
import { onKeys } from '../core/keys.js';
import { closeMenus, openMenu } from '../ui/menu.js';
import { glass } from '../ui/glass.js';
import { appIcon } from '../art/app-icons.js';
import { wm, ZONES, ZONE_NAMES, zoneRect, thumb, narrow } from './wm.js';
import { pack } from './overview.js';

// Zones are [column, row, columns, rows] on a 2 by 2 grid. Thirds are two thirds of one of its columns.
const T = 2 / 3, F = 1 / 2;
Object.assign(ZONES, { big: [0, 0, 2 * T, 2], rest: [2 * T, 0, T, 2], small: [0, 0, T, 2], bigR: [T, 0, 2 * T, 2], mid: [T, 0, T, 2], q1: [0, 0, F, 2], center: [F, 0, 1, 2], q4: [3 * F, 0, F, 2] });
Object.assign(ZONE_NAMES, { fill: 'Maximize', big: 'Left two thirds', rest: 'Right third', small: 'Left third', bigR: 'Right two thirds', mid: 'Middle third', q1: 'Left quarter', center: 'Middle half', q4: 'Right quarter' });
export const LAYOUTS = [['left', 'right'], ['big', 'rest'], ['small', 'mid', 'rest'], ['left', 'tr', 'br'], ['tl', 'tr', 'bl', 'br'], ['q1', 'center', 'q4']];
const OTHER = { left: ['right'], right: ['left'], tl: ['right'], bl: ['right'], tr: ['left'], br: ['left'] };

export function toggleMax(win) { if (win.full) return win.toggleFull(); if (win.zone === 'fill') win.untile(); else win.tile('fill'); }
export const snapMenu = win => ['left', 'right', 'tl', 'tr', 'bl', 'br'].map(z => ({ t: ZONE_NAMES[z], tick: win.zone === z, run: () => snap(win, z) }));

/** Snaps a window, then offers the others for what is left of the layout. */
export function snap(win, zone, layout) {
  if (win.min) win.restore();
  win.tile(zone);
  offer((layout || [zone, ...(OTHER[zone] || [])]).filter(z => z !== zone));
}
/** Start with an arrow: sides, then corners, and down again. */
export function snapKey(win, to) {
  const z = win.zone;
  if (to === 'left' || to === 'right') { if (z === (to === 'left' ? 'right' : 'left')) return win.untile(); const row = /^t/.test(z || '') ? 't' : /^b[lr]/.test(z || '') ? 'b' : ''; return snap(win, row && z !== row + to[0] ? row + to[0] : to); }
  const half = { tl: 'left', bl: 'left', tr: 'right', br: 'right' }, corner = { left: 'l', right: 'r' }, higher = to === 'up';
  if (corner[z]) snap(win, (higher ? 't' : 'b') + corner[z]);
  else if (half[z] && higher === z.startsWith('b')) win.tile(half[z]);
  else if (higher) win.tile('fill');
  else if (z) win.untile(); else win.minimize();
}
/** The layouts, as small pictures to press. */
export function layoutPick(win, anchor) {
  if (narrow() || win.full) return;
  const box = (zone, list) => { const [c, r, cs, rs] = ZONES[zone]; return h('button', { type: 'button', title: ZONE_NAMES[zone], 'aria-label': ZONE_NAMES[zone], class: win.zone === zone ? 'on' : '', style: { left: `${c * 50}%`, top: `${r * 50}%`, width: `${cs * 50}%`, height: `${rs * 50}%` }, onclick: () => { closeMenus(); snap(win, zone, list); } }, h('i')); };
  openMenu([h('div.layouts', { role: 'group', 'aria-label': 'Snap layouts' }, LAYOUTS.map(l => h('div.layout', l.map(z => box(z, l)))))], { anchor });
}

let panel, off;
export function closeOffer() { off?.(); off = null; panel?.remove(); panel = null; }
function offer(zones) {
  closeOffer();
  const free = zones.filter(z => !wm.shown().some(w => w.zone === z));
  const list = wm.wins.filter(w => w.space === wm.spaces[wm.current] && !w.full && !w.zone).sort((a, b) => (a.min - b.min) || b.el.style.zIndex - a.el.style.zIndex).slice(0, 8);
  if (!settings.get('assist') || narrow() || !free.length || !list.length) return;
  const zone = free[0], r = zoneRect(zone), pad = 26, spots = pack(list.map(w => ({ id: w.id, w: w.w, h: w.h + 34 })), r.w - pad * 2, r.h - pad * 2, 22);
  panel = glass(h('div.offer', { role: 'dialog', 'aria-label': 'Choose a window for this space', style: { left: px(r.x), top: px(r.y), width: px(r.w), height: px(r.h) }, onclick: e => { if (e.target === panel) closeOffer(); } },
    spots.map(s => { const w = list.find(v => v.id === s.id); return h('button.offer-win', { type: 'button', style: { left: px(pad + s.x), top: px(pad + s.y), width: px(s.w) }, onclick: () => { closeOffer(); snap(w, zone, [zone, ...free.slice(1)]); } }, h('span', h('i.ic', appIcon(w.app.id)), h('b', w.title || w.app.name)), thumb(w, s.w, s.h - 30)); })));
  $('#over').append(panel); animate(panel, [{ opacity: 0, scale: .96 }, { opacity: 1, scale: 1 }], { duration: 180 });
  panel.querySelector('button').focus({ preventScroll: true });
  off = onKeys(e => {
    if (e.key === 'Escape') closeOffer(); else if (/^(Arrow|Tab)/.test(e.key) && !e.altKey && !e.metaKey && !e.ctrlKey) { const f = [...panel.children], i = f.indexOf(document.activeElement); f[(i + (/Left|Up/.test(e.key) || e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } else if (e.key === 'Enter' || e.key === ' ') document.activeElement?.click(); else { closeOffer(); return false; }
    return true;
  });
}
style.dropped = (win, zone) => offer(OTHER[zone] || []);
addEventListener('pointerdown', e => { if (panel && !e.target.closest('.offer')) closeOffer(); }, true);
