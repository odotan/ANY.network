// Every menu: menu bar, right click, dock and pop-ups.
// An item: {t:'New folder', k:'⇧⌘N', run, off:true, tick:true, sub:[…], glyph, dot}
// or '-' for a line, {head:'…'} for a small title, or an element.
import { h, clamp, px, animate } from '../core/dom.js';
import { glyph } from '../art/glyphs.js';
import { label, onKeys } from '../core/keys.js';
import { glass } from './glass.js';

let open = [];            // the open menu and its submenus
let ctx = null;
export const val = v => typeof v === 'function' ? v() : v;
export const menuOpen = () => open.length > 0;

export function closeMenus() {
  if (!open.length) return;
  for (const m of open) m.el.remove();
  open = []; const c = ctx; ctx = null;
  c?.offKeys(); c?.onclose?.();
}
function shut(level) { while (open.length > level) { const m = open.pop(); m.el.remove(); } }

export function openMenu(items, { x, y, anchor, up, onclose, side } = {}) {
  closeMenus();
  ctx = { onclose, side, at: Date.now(), offKeys: onKeys(keys) };
  const r = anchor?.getBoundingClientRect();
  if (r) { x = r.left; y = up ? r.top - 6 : r.bottom + 4; }
  return build(items, { x, y, up, wide: r?.width });
}

function build(items, { x, y, up, wide, from }) {
  const level = open.length, m = { items: [], at: -1, from };
  const el = m.el = glass(h('div.menu', { role: 'menu', onpointerleave() { if (!open[level + 1]) mark(m, -1); } }));
  for (const it of items.map(val)) {
    if (!it) continue;
    if (it === '-') { if (el.lastChild && el.lastChild.tagName !== 'HR') el.append(h('hr')); continue; }
    if (it.nodeType) { el.append(it); continue; }
    if (it.head) { el.append(h('div.mi.head', h('span.tick'), it.head)); continue; }
    const off = !!val(it.off), i = m.items.length, tick = val(it.tick);
    const row = h('div.mi', { role: tick != null ? 'menuitemcheckbox' : 'menuitem', 'aria-disabled': String(off), 'aria-checked': tick != null ? String(!!tick) : null, 'aria-haspopup': it.sub ? 'menu' : null,
      onpointerenter(e) { if (e.pointerType !== 'touch') { mark(m, i); if (it.sub && !off) expand(m, i); } },
      onclick(e) { e.stopPropagation(); choose(m, i); },
      onpointerup(e) { if (e.pointerType === 'mouse' && Date.now() - ctx?.at > 350 && ctx.held) { e.stopPropagation(); choose(m, i); } } },
    h('span.tick', tick ? '✓' : ''), it.dot && h('span.dot', { style: { background: it.dot } }), it.glyph && glyph(it.glyph), h('span.t', val(it.t)), it.k && h('span.k', label(it.k)), it.sub && glyph('fwd'));
    m.items.push({ it, row, off }); el.append(row);
  }
  if (el.lastChild?.tagName === 'HR') el.lastChild.remove();
  document.body.append(el);
  const w = el.offsetWidth, hh = el.offsetHeight, W = innerWidth, H = innerHeight;
  if (from) { const r = from.getBoundingClientRect(); x = r.right - 3; y = r.top - 5; if (x + w > W - 4) x = Math.max(4, r.left - w + 3); }
  if (up) y -= hh;
  el.style.left = px(clamp(x, 4, Math.max(4, W - w - 4))); el.style.top = px(clamp(y, 4, Math.max(4, H - hh - 4)));
  if (wide) el.style.minWidth = px(Math.max(wide, 150));
  open.push(m);
  animate(el, [{ opacity: 0, scale: .97 }, { opacity: 1, scale: 1 }], { duration: 110 });
  return el;
}
function mark(m, i) {
  if (m.at === i) return;
  m.items[m.at]?.row.classList.remove('at');
  m.at = i;
  const level = open.indexOf(m);
  if (open.length > level + 1 && open[level + 1].from !== m.items[i]?.row) shut(level + 1);
  const it = m.items[i];
  if (it && !it.off) { it.row.classList.add('at'); it.row.scrollIntoView?.({ block: 'nearest' }); }
}
function expand(m, i) { const it = m.items[i]; if (!it?.it.sub || it.off) return; const level = open.indexOf(m); if (open[level + 1]?.from === it.row) return; shut(level + 1); build(val(it.it.sub), { from: it.row }); }
async function choose(m, i) {
  const it = m.items[i];
  if (!it || it.off || ctx?.busy) return;
  if (it.it.sub) { mark(m, i); expand(m, i); return; }
  ctx.busy = true;
  // the chosen line blinks once, as people expect
  it.row.classList.remove('at'); await new Promise(r => setTimeout(r, 45)); it.row.classList.add('at'); await new Promise(r => setTimeout(r, 55));
  closeMenus(); it.it.run?.();
}
function keys(e) {
  const m = open.at(-1); if (!m) return false;
  const step = d => { let i = m.at; for (let n = 0; n < m.items.length; n++) { i = (i + d + m.items.length) % m.items.length; if (!m.items[i].off) break; } mark(m, i); };
  if (e.key === 'ArrowDown') step(1); else if (e.key === 'ArrowUp') step(m.at < 0 ? 0 : -1);
  else if (e.key === 'Home') { m.at = -1; step(1); } else if (e.key === 'End') { mark(m, -1); m.at = 0; step(-1); }
  else if (e.key === 'ArrowRight') { if (m.items[m.at]?.it.sub) { expand(m, m.at); const s = open.at(-1); if (s !== m) mark(s, 0); } else ctx.side?.(1); }
  else if (e.key === 'ArrowLeft') { if (open.length > 1) shut(open.length - 1); else ctx.side?.(-1); }
  else if (e.key === 'Enter' || e.key === ' ') choose(m, m.at);
  else if (e.key === 'Escape') closeMenus();
  else if (e.key === 'Tab') closeMenus();
  else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) { const i = m.items.findIndex(x => !x.off && String(val(x.it.t)).toLowerCase().startsWith(e.key.toLowerCase())); if (i >= 0) mark(m, i); }
  else return ['Meta', 'Control', 'Alt', 'Shift'].includes(e.key) ? false : (closeMenus(), false);
  return true;
}
addEventListener('pointerdown', e => { if (open.length && !e.target.closest?.('.menu, .bar-title')) { closeMenus(); } }, true);
addEventListener('pointermove', e => { if (ctx && e.buttons) ctx.held = true; }, true);
addEventListener('pointerup', () => setTimeout(() => { if (ctx) ctx.held = false; }), true);
addEventListener('blur', () => { if (document.activeElement?.tagName !== 'IFRAME') closeMenus(); });
addEventListener('resize', closeMenus);
