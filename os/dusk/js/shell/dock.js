// The dock: magnifies under the pointer, bounces, reorders, holds minimized
// windows, and shows small live pictures of an app's windows.
import { h, $, clamp, drag, onContext, animate, px, later } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { files } from '../core/files.js';
import { openMenu, menuOpen } from '../ui/menu.js';
import { glass } from '../ui/glass.js';
import { ask } from '../ui/dialog.js';
import { play } from '../core/sound.js';
import { appIcon, trashIcon, thingIcon } from '../art/app-icons.js';
import { wm, getApp, thumb, dockSide, narrow } from './wm.js';
import { shell } from './shell.js';

const made = new Map();
let dock, row, tip, hot = false, dragging = false, peekTimer, peek;

function item(key, name, icon, act, menu) {
  const el = h('button.dock-item', { type: 'button', 'aria-label': name, data: { key }, onclick: e => { if (!dragging) { hidePeek(); act(e); } }, onpointerenter: e => { if (e.pointerType !== 'touch') { hidePeek(); label(el, name); } } }, h('span.dock-ic', icon));
  onContext(el, () => { label(null); hidePeek(); openMenu(menu(), { anchor: el, up: dockSide() === 'bottom' }); });
  el.setName = n => { name = n; el.setAttribute('aria-label', n); };
  return el;
}
const setPins = pins => settings.set('pins', pins);

function appItem(id) {
  const app = getApp(id);
  const el = item('app:' + id, app.name, appIcon(id), () => app.id === 'files' && !wm.of('files').length ? wm.open('files') : wm.activate(id), () => {
    const pins = settings.get('pins'), pinned = pins.includes(id), wins = wm.of(id), on = wm.isRunning(id);
    return [...wins.map(w => ({ t: w.title || app.name, tick: w === wm.active, run: () => w.focus() })), wins.length && '-', app.dockMenu?.(), app.dockMenu && '-',
      !app.action && !app.single && on && { t: 'New window', run: () => wm.open(id) },
      id !== 'files' && { t: 'Keep in dock', tick: pinned, run: () => setPins(pinned ? pins.filter(p => p !== id) : [...pins, id]) }, '-',
      wins.length > 0 && { t: 'Show all windows', run: () => shell.overview(id) },
      on && { t: wm.isHidden(id) ? 'Show' : 'Hide', run: () => wm.isHidden(id) ? wm.unhide(id) : wm.hide(id) },
      on && id !== 'files' ? { t: 'Quit', run: () => wm.quit(id) } : !on && { t: 'Open', run: () => wm.open(id) }].flat().filter(Boolean);
  });
  el.append(h('i.dock-dot'));
  el.dataset.drop = ''; el._drop = ids => ids.forEach(f => shell.openFile(f, id));
  el.addEventListener('pointerenter', e => { clearTimeout(peekTimer); if (e.pointerType !== 'touch') peekTimer = setTimeout(() => showPeek(el, id), 420); });
  el.addEventListener('pointerdown', e => { if (e.button === 0 && e.pointerType !== 'touch') reorder(e, el, id); });
  return el;
}
/** Drag along the dock to move an app, or out of it to take it away. */
function reorder(e, el, id) {
  let out = false, x0 = e.clientX, y0 = e.clientY;
  const side = dockSide(), flat = side === 'bottom';
  drag(e, {
    move(ev, dx, dy) {
      dragging = true; label(null); hidePeek(); cool(); el.classList.add('held');
      const away = flat ? y0 - ev.clientY : side === 'left' ? ev.clientX - x0 : x0 - ev.clientX;
      out = away > 110 && id !== 'files' && settings.get('pins').includes(id);
      el.style.translate = `${ev.clientX - x0}px ${ev.clientY - y0}px`; label(out ? el : null, 'Remove');
      if (away > 60) return;
      const pins = [...settings.get('pins')], i = pins.indexOf(id);
      const other = [...row.children].find(c => c !== el && c.dataset.key?.startsWith('app:') && (r => flat ? ev.clientX > r.left + 8 && ev.clientX < r.right - 8 : ev.clientY > r.top + 8 && ev.clientY < r.bottom - 8)(c.getBoundingClientRect()));
      const j = other ? pins.indexOf(other.dataset.key.slice(4)) : -1;
      if (j < 0 || i === 0 || j === 0 || i === j) return;
      const was = el.getBoundingClientRect();
      if (i < 0) pins.splice(j, 0, id); else pins.splice(j, 0, pins.splice(i, 1)[0]);
      setPins(pins); el.style.translate = '';
      const is = el.getBoundingClientRect(); x0 += is.left - was.left + (ev.clientX - x0 - (was.left - is.left)) * 0; x0 = is.left + is.width / 2; y0 = is.top + is.height / 2;
      el.style.translate = `${ev.clientX - x0}px ${ev.clientY - y0}px`;
    },
    end(ev, moved) {
      if (!moved) return;
      el.classList.remove('held'); el.style.translate = ''; label(null);
      if (out) { setPins(settings.get('pins').filter(p => p !== id)); play('drop'); }
      setTimeout(() => { dragging = false; }, 0);
    },
  });
}
function winItem(w) {
  const el = item('win:' + w.id, w.title || w.app.name, h('span.dock-win', thumb(w, 60, 46), h('span.dock-badge', appIcon(w.app.id))), () => w.restore(), () => [{ t: 'Open', run: () => w.restore() }, { t: 'Close', run: () => w.close() }]);
  return el;
}
function downloads() {
  const el = item('downloads', 'Downloads', thingIcon({ kind: 'folder' }), () => stack(el), () => [{ t: 'Open in Files', run: () => wm.open('files', 'downloads') }]);
  el.dataset.drop = ''; el._drop = (ids, copy) => copy ? files.copy(ids, 'downloads') : files.move(ids, 'downloads');
  return el;
}
function stack(el) {
  const list = files.in('downloads').sort((a, b) => b.changed - a.changed).slice(0, 8);
  openMenu([...list.map(n => ({ t: n.name, glyph: n.kind === 'folder' ? 'folder' : n.kind === 'image' ? 'picture' : 'file', run: () => shell.openFile(n.id) })), !list.length && { t: 'Nothing here yet', off: true }, '-', { t: 'Open in Files', run: () => wm.open('files', 'downloads') }], { anchor: el, up: dockSide() === 'bottom' });
}
function trash() {
  const el = item('trash', 'Trash', trashIcon(false), () => wm.open('files', 'trash'), () => [{ t: 'Open', run: () => wm.open('files', 'trash') }, { t: 'Empty trash…', off: !files.in('trash').length, run: emptyTrash }]);
  el.dataset.drop = ''; el._drop = ids => { files.trash(ids); play('drop'); };
  return el;
}
export async function emptyTrash() {
  const n = files.in('trash').length;
  if (n && await ask({ icon: 'files', title: `Erase ${n === 1 ? 'the item' : `the ${n} items`} in the trash?`, text: 'You can’t undo this.', yes: 'Erase', risk: true })) { files.emptyTrash(); play('drop'); }
}

function draw() {
  const pins = settings.get('pins').filter(getApp), run = wm.running.filter(id => !pins.includes(id) && getApp(id));
  const want = [...pins, ...run].map(id => ['app:' + id, () => appItem(id)]);
  want.push(['line', () => h('span.dock-line', { data: { key: 'line' }, oncontextmenu(e) { e.preventDefault(); dockMenu(e); } })]);
  wm.wins.filter(w => w.min).forEach(w => want.push(['win:' + w.id, () => winItem(w)]));
  want.push(['downloads', downloads], ['trash', trash]);
  const keep = new Set(want.map(w => w[0]));
  for (const [k, el] of made) if (!keep.has(k)) { made.delete(k); el.remove(); }
  want.forEach(([k, make], i) => {
    if (!made.has(k)) { const el = make(); made.set(k, el); el.classList.add('new'); setTimeout(() => el.classList.remove('new'), 260); }
    const el = made.get(k);
    if (row.children[i] !== el) row.insertBefore(el, row.children[i] || null);
    if (k.startsWith('app:')) { const id = k.slice(4); el.classList.toggle('on', wm.isRunning(id) && !getApp(id).action); el.classList.toggle('dim', wm.isHidden(id)); }
  });
  const full = files.in('trash').length > 0, t = made.get('trash');
  if (t.full !== full) { t.full = full; t.querySelector('.dock-ic').replaceChildren(trashIcon(full)); }
}
const dockMenu = e => openMenu([{ t: 'Hide the dock', tick: settings.get('dockHide'), run: () => settings.flip('dockHide') }, { t: 'Magnification', tick: settings.get('dockGrow') > 0, run: () => settings.set('dockGrow', settings.get('dockGrow') ? 0 : 84) }, { t: 'Position on screen', sub: [['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']].map(([v, t]) => ({ t, tick: settings.get('dockSide') === v, run: () => settings.set('dockSide', v) })) }, '-', { t: 'Dock settings…', run: () => wm.open('settings', 'dock') }], { x: e.clientX, y: e.clientY, up: dockSide() === 'bottom' });

/** Size falls off like a soft bump around the pointer. */
function grow(e) {
  if (e.pointerType === 'touch' || dragging || narrow() || menuOpen()) return;
  const S = size(), M = Math.max(S, settings.get('dockGrow')), flat = dockSide() === 'bottom', kids = [...row.children];
  if (M <= S) return;
  const p = flat ? e.clientX : e.clientY, reach = S * 2.6;
  dock.classList.add('hot');
  // measured at rest, so that icons do not run away from the pointer
  if (!hot) { hot = kids.map(k => { const r = k.getBoundingClientRect(); return flat ? r.left + r.width / 2 : r.top + r.height / 2; }); }
  if (hot.length !== kids.length) { cool(); return; }
  kids.forEach((k, i) => { const d = Math.abs(p - hot[i]); if (k.dataset.key !== 'line') k.style.setProperty('--w', px(S + (M - S) * (d < reach ? Math.cos(d / reach * Math.PI / 2) ** 2 : 0))); });
}
function cool() { hot = false; dock.classList.remove('hot'); for (const k of row.children) k.style.removeProperty('--w'); }
const size = () => { const n = row.children.length || 14, room = dockSide() === 'bottom' ? innerWidth : innerHeight - 40; return narrow() ? 46 : Math.min(settings.get('dockSize'), (room - 60) / n - 5); };

function label(el, text) {
  if (!el || menuOpen()) { tip.hidden = true; return; }
  tip.textContent = text; tip.hidden = false;
  requestAnimationFrame(() => { const r = el.getBoundingClientRect(), s = dockSide(); tip.style.left = px(s === 'bottom' ? clamp(r.left + r.width / 2 - tip.offsetWidth / 2, 4, innerWidth - tip.offsetWidth - 4) : s === 'left' ? r.right + 12 : r.left - tip.offsetWidth - 12); tip.style.top = px(s === 'bottom' ? r.top - tip.offsetHeight - 9 : r.top + r.height / 2 - 14); });
}
function hidePeek() { clearTimeout(peekTimer); peek?.remove(); peek = null; }
function showPeek(el, id) {
  hidePeek(); const wins = wm.of(id).filter(w => !w.min).slice(0, 5);
  if (!settings.get('dockPeek') || !wins.length || dragging || menuOpen() || !el.matches(':hover')) return;
  label(null);
  peek = glass(h('div.dock-peek', { onpointerleave: hidePeek }, wins.map(w => h('button.peek-win', { type: 'button', onclick: () => { hidePeek(); w.focus(); } }, thumb(w, 170, 110), h('span', w.title || w.app.name), h('span.peek-x', { role: 'button', 'aria-label': 'Close window', onclick: e => { e.stopPropagation(); hidePeek(); w.close(); } }, '×')))));
  document.body.append(peek);
  const r = el.getBoundingClientRect(), s = dockSide(), b = dock.getBoundingClientRect();
  peek.style.left = px(s === 'bottom' ? clamp(r.left + r.width / 2 - peek.offsetWidth / 2, 6, innerWidth - peek.offsetWidth - 6) : s === 'left' ? b.right + 40 : b.left - peek.offsetWidth - 40);
  peek.style.top = px(s === 'bottom' ? Math.min(r.top, b.top) - peek.offsetHeight - 8 : clamp(r.top - 30, 40, innerHeight - peek.offsetHeight - 10));
  animate(peek, [{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 140 });
}

export function startDock() {
  dock = $('#dock'); row = h('div.dock-row', { role: 'toolbar', 'aria-label': 'Dock' }); dock.append(glass(h('div.dock-glass'), { stretch: true }), row);
  tip = glass(h('div.dock-tip', { hidden: true })); document.body.append(tip);
  dock.addEventListener('mousedown', e => e.preventDefault());
  dock.addEventListener('pointermove', grow);
  dock.addEventListener('pointerleave', e => { cool(); label(null); clearTimeout(peekTimer); setTimeout(() => { if (peek && !peek.matches(':hover')) hidePeek(); }, 160); });
  const lay = () => { dock.dataset.side = dockSide(); dock.style.setProperty('--dock', px(size())); dock.classList.toggle('hides', settings.get('dockHide')); };
  for (const id of ['dockSize', 'dockSide', 'dockHide']) settings.on(id, () => { cool(); lay(); });
  const redraw = () => { draw(); lay(); };
  settings.on('pins', redraw); wm.onChange(redraw); files.onChange(redraw); addEventListener('resize', redraw); redraw();
  wm.onBounce(id => { const ic = made.get('app:' + id)?.querySelector('.dock-ic'); if (ic) { const [x, y] = { bottom: [0, -1], left: [1, 0], right: [-1, 0] }[dockSide()], up = `${x * 26}px ${y * 26}px`; animate(ic, [{ translate: '0 0', easing: 'cubic-bezier(.2,.6,.4,1)' }, { translate: up, easing: 'cubic-bezier(.6,0,.8,.4)' }, { translate: '0 0', easing: 'cubic-bezier(.2,.6,.4,1)' }, { translate: up, easing: 'cubic-bezier(.6,0,.8,.4)' }, { translate: '0 0' }], { duration: 820 }); } });
  wm.dockSpot = w => { const el = made.get('win:' + w.id) || made.get('app:' + w.app.id) || dock; return el.getBoundingClientRect(); };
}
