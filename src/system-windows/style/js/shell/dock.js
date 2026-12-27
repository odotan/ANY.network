// The taskbar. It stands where the shared desktop keeps its dock and gives it the same
// things: startDock(), emptyTrash() and a place for a minimized window to go to.
import { h, $, fill, clamp, drag, onContext, animate, px, later } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { system } from '../core/system.js';
import { style } from '../core/style.js';
import { files } from '../core/files.js';
import { openMenu, closeMenus, menuOpen } from '../ui/menu.js';
import { glass } from '../ui/glass.js';
import { ask } from '../ui/dialog.js';
import { play } from '../core/sound.js';
import { appIcon } from '../art/app-icons.js';
import { glyph, logo } from '../art/glyphs.js';
import { wm, getApp, thumb, narrow } from './wm.js';
import { shell } from './shell.js';

export const BAR = 48;
style.area = () => ({ x: 0, y: 0, w: innerWidth, h: innerHeight - (settings.get('dockHide') ? 0 : BAR) });

const made = new Map();
let bar, row, tray, peek, wait, dragging = false;
const pins = () => settings.get('pins').filter(getApp);
const setPins = v => settings.set('pins', v);
const windowsOf = id => wm.of(id).sort((a, b) => a.id > b.id ? 1 : -1);

/* ---- An app on the taskbar ---- */
function press(id) {
  hidePeek(); const list = windowsOf(id);
  if (!list.length) wm.open(id);
  else if (list.length > 1) showPeek(made.get(id), id, true);
  else if (list[0] === wm.active && !wm.isAway) list[0].minimize(); else { wm.backFromAway(); list[0].focus(); }
}
shell.nth = i => { const id = order()[i]; if (id) press(id); };
const order = () => [...pins(), ...wm.running.filter(id => !pins().includes(id) && getApp(id))];

function jumpList(id) {
  const app = getApp(id), list = windowsOf(id), pinned = pins().includes(id);
  const kind = { write: 'text', pictures: 'image', files: 'folder' }[id], recent = kind && shell.recent().map(files.get).filter(n => n?.kind === kind).slice(0, 6);
  return [recent?.length > 0 && { head: 'Recent' }, ...(recent || []).map(n => ({ t: n.name, glyph: kind === 'image' ? 'picture' : 'file', run: () => shell.openFile(n.id) })),
    ...(id === 'files' ? [{ head: 'Places' }, ...['documents', 'downloads', 'pictures'].map(f => ({ t: files.get(f).name, glyph: 'folder', run: () => wm.open('files', f) }))] : []), '-',
    { t: app.name, glyph: 'windows', off: app.single && list.length > 0, run: () => wm.open(id) },
    { t: pinned ? 'Unpin from the taskbar' : 'Pin to the taskbar', glyph: 'pin', run: () => setPins(pinned ? settings.get('pins').filter(p => p !== id) : [...settings.get('pins'), id]) },
    list.length > 0 && '-', list.length > 0 && { t: list.length > 1 ? 'Close all windows' : 'Close window', glyph: 'x', run: () => wm.closeAll(id) }].filter(Boolean);
}
function appButton(id) {
  const app = getApp(id);
  const el = h('button.tb-app', { type: 'button', title: '', 'aria-label': app.name, data: { app: id, drop: '' },
    onclick: () => { if (!dragging) press(id); }, onauxclick: e => { if (e.button === 1 && !app.single) wm.open(id); } }, h('span.tb-ic', appIcon(id)), h('i.tb-line'));
  onContext(el, () => { hidePeek(); openMenu(jumpList(id), { anchor: el, up: true }); });
  el._drop = ids => ids.forEach(f => shell.openFile(f, id));
  el.addEventListener('pointerenter', e => { clearTimeout(wait); if (e.pointerType !== 'touch') wait = setTimeout(() => showPeek(el, id), peek ? 90 : 420); });
  el.addEventListener('pointerleave', () => { clearTimeout(wait); leavePeek(); });
  el.addEventListener('pointerdown', e => { if (e.button === 0 && e.pointerType !== 'touch') reorder(e, el, id); });
  return el;
}
/** Drag along the taskbar to change the order. A running app that is dragged gets pinned there. */
function reorder(e, el, id) {
  let x0 = e.clientX;
  drag(e, {
    move(ev) {
      dragging = true; hidePeek(); el.classList.add('held'); el.style.translate = `${ev.clientX - x0}px 0`;
      const other = [...row.children].find(c => c !== el && (r => ev.clientX > r.left + 6 && ev.clientX < r.right - 6)(c.getBoundingClientRect())); if (!other) return;
      const list = pins(), i = list.indexOf(id), j = list.indexOf(other.dataset.app); if (j < 0 || i === j) return;
      if (i >= 0) list.splice(i, 1); list.splice(j, 0, id); setPins(list); el.style.translate = '';
      const r = el.getBoundingClientRect(); x0 = r.left + r.width / 2; el.style.translate = `${ev.clientX - x0}px 0`;
    },
    end(ev, moved) { if (!moved) return; el.classList.remove('held'); el.style.translate = ''; setTimeout(() => { dragging = false; }); },
  });
}

/* ---- Small live pictures of an app's windows ---- */
const see = w => { document.body.classList.toggle('looking', !!w); for (const v of wm.wins) v.el.classList.toggle('looked-at', v === w); };
function hidePeek() { clearTimeout(wait); peek?.remove(); peek = null; see(null); }
const leavePeek = later(() => { if (peek && !peek.matches(':hover') && !row.matches(':hover')) hidePeek(); }, 220);
function showPeek(el, id, asked) {
  const list = windowsOf(id); peek?.remove(); peek = null; see(null);
  if (dragging || menuOpen() || (!asked && (!settings.get('dockPeek') || !el.matches(':hover')))) return;
  const name = getApp(id).name;
  peek = glass(h('div.tb-peek', { onpointerleave: () => { see(null); leavePeek(); } }, !list.length ? h('span.tb-name', name) : list.slice(0, 6).map(w => h('div.tb-win', { role: 'button', tabIndex: 0, class: w === wm.active ? 'at' : '', onpointerenter: () => { if (!w.min) see(w); }, onclick: () => { hidePeek(); wm.backFromAway(); w.focus(); } },
    h('span.tb-head', h('i.ic', appIcon(id)), h('b', w.title || name), h('button.tool', { type: 'button', 'aria-label': 'Close window', onclick: async e => { e.stopPropagation(); see(null); await w.close(); windowsOf(id).length ? showPeek(el, id, true) : hidePeek(); } }, glyph('x'))), thumb(w, 190, 120)))));
  document.body.append(peek);
  const r = el.getBoundingClientRect(); peek.style.left = px(clamp(r.left + r.width / 2 - peek.offsetWidth / 2, 6, Math.max(6, innerWidth - peek.offsetWidth - 6))); peek.style.bottom = px(BAR + 8);
  animate(peek, [{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 130 });
}
addEventListener('pointerdown', e => { if (peek && !e.target.closest('.tb-peek, .tb-app')) hidePeek(); }, true);

/* ---- The bin ---- */
export async function emptyTrash() {
  const n = files.in('trash').length;
  if (n && await ask({ icon: 'files', title: `Delete ${n === 1 ? 'this item' : `these ${n} items`} for good?`, text: 'You can’t undo this.', yes: 'Delete', risk: true })) { files.emptyTrash(); play('drop'); }
}

/* ---- Drawing it ---- */
function drawApps() {
  const want = order(), keep = new Set(want);
  for (const [id, el] of made) if (!keep.has(id)) { made.delete(id); el.remove(); }
  want.forEach((id, i) => {
    if (!made.has(id)) made.set(id, appButton(id));
    const el = made.get(id); if (row.children[i] !== el) row.insertBefore(el, row.children[i] || null);
    const n = wm.of(id).length; el.classList.toggle('open', n > 0); el.classList.toggle('many', n > 1); el.classList.toggle('at', wm.active?.app.id === id && !wm.isAway);
  });
}
function drawTray() {
  const b = system.battery, on = settings.get('wifi') && system.online, now = new Date();
  const time = now.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hourCycle: settings.get('clock24') ? 'h23' : 'h12' });
  const tip = [on ? 'Online' : 'Offline', `Volume ${settings.get('volume')}%`, b && `Battery ${Math.round(b.level * 100)}%`].filter(Boolean).join('\n');
  fill(tray,
    shell.networks && h('button.bar-item.tb-net', { type: 'button', title: on ? system.network || 'Online' : 'Offline', 'aria-label': 'Networks', onclick: e => shell.networks(e.currentTarget) }, glyph(on ? 'wifi' : 'offline')),
    h('button.bar-item.tb-quick', { type: 'button', title: tip, 'aria-label': 'Quick settings', onclick: () => shell.controls() }, !shell.networks && glyph(on ? 'wifi' : 'offline'), glyph(settings.get('volume') ? 'sound' : 'mute'),
      b && h('span.batt', h('i', { class: b.charging ? 'on' : '' }, h('b', { style: { width: `${Math.max(8, b.level * 100)}%` } })))),
    h('button.bar-item.tb-clock', { type: 'button', title: now.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }), 'aria-label': 'Notifications and calendar', onclick: () => shell.notices() }, h('span', time), h('span', now.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }))),
    h('button.bar-item.tb-bell', { type: 'button', title: settings.get('quiet') ? 'Do not disturb is on' : 'Notifications', 'aria-label': 'Notifications', onclick: () => shell.notices() }, glyph(settings.get('quiet') ? 'moon' : 'bell')),
    h('button.tb-desk', { type: 'button', title: 'Show the desktop', 'aria-label': 'Show the desktop', onclick: () => wm.toDesktop() }));
}
const barMenu = e => openMenu([
  { t: 'Icons in the middle', tick: settings.get('barAlign') === 'middle', run: () => settings.set('barAlign', settings.get('barAlign') === 'middle' ? 'left' : 'middle') },
  { t: 'Hide the taskbar', tick: settings.get('dockHide'), run: () => settings.flip('dockHide') }, '-',
  { t: 'Show the desktop', run: wm.toDesktop }, { t: 'Activity', run: () => wm.open('activity') }, { t: 'Taskbar settings…', run: () => wm.open('settings', 'dock') }], { x: e.clientX, y: e.clientY, up: true });

export function startDock() {
  bar = $('#dock'); row = h('div.tb-apps', { role: 'toolbar', 'aria-label': 'Apps' }); tray = h('div.tb-tray');
  const start = h('button.bar-item.tb-btn.tb-start', { type: 'button', title: 'Start', 'aria-label': 'Start', onclick: () => shell.apps() }, logo('tb-logo'));
  onContext(start, () => shell.power(start));
  const find = h('button.bar-item.tb-btn.tb-find', { type: 'button', title: 'Search', 'aria-label': 'Search', onclick: () => shell.find() }, glyph('find'), h('span', 'Search'));
  const views = h('button.bar-item.tb-btn.tb-views', { type: 'button', title: 'All windows and desktops', 'aria-label': 'All windows and desktops', onclick: () => shell.overview() }, glyph('views'));
  // #bar-right is the name the shared panels look for: a press on a .bar-item in it opens or closes its own panel.
  bar.append(glass(h('div.tb-glass')), h('div.tb', { id: 'bar-right' }, h('div.tb-mid', start, find, views, row), tray));
  bar.addEventListener('mousedown', e => e.preventDefault());
  onContext(bar, barMenu);
  bar.dataset.side = 'bottom';
  const lay = () => { bar.dataset.align = settings.get('barAlign'); bar.dataset.find = settings.get('barFind'); views.hidden = !settings.get('barViews') || narrow(); bar.classList.toggle('hides', settings.get('dockHide')); document.body.classList.toggle('bar-hides', settings.get('dockHide')); };
  for (const id of ['barAlign', 'barFind', 'barViews', 'dockHide']) settings.on(id, lay);
  settings.on('pins', drawApps); wm.onChange(drawApps); addEventListener('resize', () => { lay(); hidePeek(); });
  for (const id of ['clock24', 'wifi', 'quiet', 'volume']) settings.on(id, drawTray); system.changed.on(drawTray); setInterval(drawTray, 5000);
  lay(); drawApps(); drawTray();
  wm.dockSpot = w => (made.get(w.app.id) || bar).getBoundingClientRect();
  startKey();
}
/** The Start key pressed and let go by itself opens Start. */
function startKey() {
  let alone = false;
  addEventListener('keydown', e => { alone = e.key === 'Meta' && !e.repeat && !e.ctrlKey && !e.altKey && !e.shiftKey ? performance.now() : 0; }, true);
  addEventListener('pointerdown', () => { alone = 0; }, true);
  addEventListener('keyup', e => { if (e.key === 'Meta' && alone && performance.now() - alone < 700 && !$('#lock, .dialog-back')) { closeMenus(); shell.apps(); } alone = 0; }, true);
}
