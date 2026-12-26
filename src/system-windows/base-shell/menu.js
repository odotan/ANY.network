// Menus. An app's window ends at its frame, so its menus are drawn by the shell's
// page, which covers the screen; the choice comes back here.
import * as web from '/js/ui/menu.js?web';
import { say, hear, part, number } from './link.js';
export const val = web.val;
const me = part + number;
let waiting = null, turn = 0;

/** A menu as plain data. Things that run stay here, found again by their place. */
export function flat(items) {
  return items.map(val).map(i => {
    if (!i) return null; if (i === '-') return '-'; if (i.head) return { head: i.head };
    if (i.nodeType) return { html: i.outerHTML };
    return { t: val(i.t), k: i.k, off: !!val(i.off), tick: i.tick == null ? undefined : !!val(i.tick), dot: i.dot, glyph: i.glyph, sub: i.sub && flat(val(i.sub)) };
  });
}
export function runAt(items, path) {
  let i = val(items.map(val)[path[0]]);
  for (const p of path.slice(1)) i = typeof p === 'string' ? i.querySelectorAll('button')[+p.slice(1)] : val(val(i.sub)[p]);
  if (i?.nodeType) i.click(); else i?.run?.();
}
/** Plain data back into a menu whose choices call pick(path). */
export function live(items, pick, at = []) {
  return items.map((i, n) => {
    if (!i || i === '-' || i.head) return i;
    if (i.html) { const t = document.createElement('template'); t.innerHTML = i.html; const el = t.content.firstElementChild; [...el.querySelectorAll('button')].forEach((b, j) => { b.onclick = () => { web.closeMenus(); pick([...at, n, 'b' + j]); }; }); return el; }
    return { ...i, sub: i.sub && live(i.sub, pick, [...at, n]), run: () => pick([...at, n]) };
  });
}
const here = part === 'shell';
export const menuOpen = () => here ? web.menuOpen() : !!waiting;
export function closeMenus() { if (here) return web.closeMenus(); if (waiting) { say({ to: 'shell', shut: me }); const w = waiting; waiting = null; w.onclose?.(); } }
export function openMenu(items, o = {}) {
  if (here) return web.openMenu(items, o);
  closeMenus();
  const r = o.anchor?.getBoundingClientRect(), id = ++turn; waiting = { items, id, onclose: o.onclose };
  say({ to: 'shell', menu: { from: me, page: number, id, items: flat(items), x: r ? r.left : o.x, y: r ? (o.up ? r.top - 6 : r.bottom + 4) : o.y, up: o.up } });
}
if (!here) hear(m => {
  if (m.to !== me || !waiting || m.id !== waiting.id) return;
  const w = waiting; waiting = null; w.onclose?.();
  if (m.pick) runAt(w.items, m.pick);
});
