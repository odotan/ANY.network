// The open apps, side by side: a press opens one, a push upwards or the x closes it.
import { h, $, fill, drag, animate, swallowClick } from '../core/dom.js';
import { onKeys } from '../core/keys.js';
import { glass } from '../ui/glass.js';
import { glyph } from '../art/glyphs.js';
import { appIcon } from '../art/app-icons.js';
import { button } from '../ui/parts.js';
import { wm, thumb } from './wm.js';
import { groups, spot, wide } from './places.js';
import { shell } from './shell.js';

let el, off;
export function closeOverview(now) { if (!el) return; off(); const e = el; el = null; document.body.classList.remove('overviewing'); if (now === true) return e.remove(); e.inert = true; animate(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).then(() => e.remove()); }
/** Has these windows leave, one after the other: each may ask first. */
async function shut(list) { for (const w of list) if (!(await w.close())) break; if (el) draw(); }

function card(group) {
  const room = { w: innerWidth * (wide() ? .42 : .7), h: innerHeight * (wide() ? .34 : .62) }, all = group.length > 1 ? { w: innerWidth, h: innerHeight } : spot(group[0]), k = Math.min(room.w / all.w, room.h / all.h);
  const pics = group.map(w => { const hid = w.el.hidden; w.el.hidden = false; const r = spot(w), t = thumb(w, r.w * k, r.h * k); w.el.hidden = hid; return t; });
  const names = group.map(w => w.app.name).join(' · '), go = () => { closeOverview(); group.at(-1).focus(); };
  const c = h('div.sw-card', { role: 'button', tabIndex: 0, 'aria-label': names, onclick: go, onkeydown: e => { if (e.key === 'Enter') go(); if (e.key === 'Delete' || e.key === 'Backspace') shut(group); } },
    h('div.sw-head', group.map(w => h('span', h('i.ic', appIcon(w.app.id)), h('b', w.app.name)))), h('div.sw-pic', pics),
    glass(h('button.sw-x', { type: 'button', title: 'Close window', 'aria-label': 'Close window', onclick: e => { e.stopPropagation(); shut(group); } }, glyph('x'))));
  c.addEventListener('pointerdown', e => { if (e.button || e.target.closest('.sw-x')) return; drag(e, { move: (ev, dx, dy) => { if (dy < 0 || c.style.translate) c.style.translate = `0 ${Math.min(0, dy)}px`; }, end: async (ev, moved, stopped) => {
    const up = -parseFloat(c.style.translate?.split(' ')[1] || 0); if (!up) return; swallowClick(80); if (up > 90 && !stopped) { await animate(c, [{ opacity: 1 }, { translate: `0 ${-innerHeight}px`, opacity: 0 }], { duration: 200 }); c.style.translate = ''; shut(group); } else { c.style.translate = ''; animate(c, [{ translate: `0 ${-up}px` }, { translate: '0 0' }]); } } }); });
  return c;
}
function draw() {
  const list = groups(), row = h('div.sw-row', { class: list.length > 2 ? 'many' : '' }, list.map(card).reverse());
  fill(el, list.length ? [row, list.length > 1 && button('Close all', () => shut(list.flat()), 'sw-all glass-s')] : h('div.empty', h('b', 'Nothing is open'), 'Tap an app to open it.'));
  row.scrollLeft = row.scrollWidth;
}
shell.overview = () => {
  if (el) { closeOverview(); return; }
  shell.close(); document.activeElement?.blur?.();
  el = h('div', { id: 'overview', role: 'dialog', 'aria-label': 'Open apps', onclick: e => { if (e.target.closest('.sw-card, .btn')) return; closeOverview(); wm.blur(); } });
  document.body.append(el); draw(); document.body.classList.add('overviewing'); animate(el, [{ opacity: 0, scale: 1.06 }, { opacity: 1, scale: 1 }], { duration: 200 });
  off = onKeys(e => { if (e.key === 'Escape' || e.key === 'F3') closeOverview(); else if (/^Arrow(Left|Right)$/.test(e.key)) { const f = [...el.querySelectorAll('.sw-card')], i = f.indexOf(document.activeElement); f[(i + (e.key === 'ArrowRight' ? 1 : -1) + f.length) % f.length]?.focus(); } else return false; return true; });
};
