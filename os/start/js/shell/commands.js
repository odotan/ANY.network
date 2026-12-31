// The one list of commands. An app writes a command once, in its menus; the menus in its
// window, the shortcuts, search and the shortcut sheet are all made from it.
import { typing } from '../core/dom.js';
import { NAME, VERSION } from '../core/system.js';
import { onKeys, matches } from '../core/keys.js';
import { closeMenus, val } from '../ui/menu.js';
import { ask } from '../ui/dialog.js';
import { wm, getApp } from './wm.js';
import { snapKey, snapMenu, toggleMax } from './snap.js';
import { shell } from './shell.js';
import { seeSource } from '../apps/source.js';
import { homeItems, loginItems, endItems } from '../core/home.js';

const edit = cmd => () => { try { document.execCommand(cmd); } catch { /* the browser said no */ } };
export const EDIT = [
  { t: 'Undo', k: '⌘Z', run: edit('undo'), native: true }, { t: 'Redo', k: '⇧⌘Z', run: edit('redo'), native: true }, '-',
  { t: 'Cut', k: '⌘X', run: edit('cut'), native: true }, { t: 'Copy', k: '⌘C', run: edit('copy'), native: true },
  { t: 'Paste', k: '⌘V', native: true, run: () => shell.note('Press Ctrl+V to paste', 'The browser only lets the keyboard paste.') }, { t: 'Select all', k: '⌘A', run: edit('selectAll'), native: true },
];

/** Every menu of a window (or, with none in front, of the desktop): [[title, items]…] */
export function menusOf(app, win) {
  const own = app.menus?.(win) || {}, file = own.File || [];
  const list = [['File', [...file, file.length && '-', { t: 'Close', k: '⌥F4', off: !win, run: () => win.close() }].filter(Boolean)]];
  for (const [name, items] of Object.entries(own)) if (name !== 'File') list.push([name, items]);
  list.push(['Help', [
    { t: 'All shortcuts', run: () => shell.hints(true) }, '-',
    app.source && { t: 'See how it’s made', run: () => seeSource(app) },
    { t: `About ${app.name}`, run: () => ask({ icon: app.id, title: app.name, text: `${app.about} Part of ${NAME} ${VERSION}.`, no: null }) }].filter(Boolean)]);
  return list;
}
/** The menu of the window itself: right-click its title bar, or Alt+Space. */
export const windowMenu = win => [
  { t: 'Restore', off: !win.zone && !win.full, run: () => win.full ? win.toggleFull() : win.untile() },
  { t: 'Minimize', run: () => win.minimize() }, { t: 'Maximize', off: win.zone === 'fill', run: () => toggleMax(win) }, { t: win.full ? 'Leave full screen' : 'Full screen', run: () => win.toggleFull() }, '-',
  { t: 'Snap', sub: snapMenu(win) },
  { t: 'Move to', off: win.full, sub: () => [...wm.spaces.filter(s => !s.full).map((s, i) => ({ t: `Desktop ${i + 1}`, tick: s === win.space, run: () => wm.sendTo(win, s) })), '-', { t: 'New desktop', run: () => wm.sendTo(win, wm.addSpace()) }] }, '-',
  { t: 'Close', k: '⌥F4', run: () => win.close() },
];
const front = () => { const win = wm.active, app = win?.app || getApp('files'); return [app, win]; };

/** All commands that work right now, as one flat list, for search and shortcuts. */
export function commands() {
  const out = [], walk = (items, path) => { for (const i of items.map(val)) { if (!i || i === '-' || !i.t) continue; if (i.sub) walk(val(i.sub), [...path, val(i.t)]); else out.push({ ...i, t: val(i.t), path }); } };
  const [app, win] = front();
  for (const [name, items] of menusOf(app, win)) walk(items, [name]);
  if (win) walk(windowMenu(win), ['Window']);
  walk([{ t: 'Open the last closed window', k: '⇧⌘T', off: !wm.canReopen, run: wm.reopen }, ...homeItems(), ...loginItems(), ...endItems(), { t: 'Lock', run: () => shell.lock() }, { t: 'Sleep', run: () => shell.sleep() }, { t: 'Restart', run: () => shell.restart() }, { t: 'Shut down', run: () => shell.off() }], ['Start']);
  return out;
}
const onWin = fn => () => wm.active && fn(wm.active);
export const GLOBAL = [
  { t: 'Start', k: '⌘⎋', run: () => shell.apps() }, { t: 'Search', k: '⌘Space', run: () => shell.find() }, { t: 'Search', k: '⊞S', run: () => shell.find() },
  { t: 'Files', k: '⊞E', run: () => wm.open('files') }, { t: 'Settings', k: '⊞I', run: () => wm.open('settings') }, { t: 'Quick settings', k: '⊞A', run: () => shell.controls() }, { t: 'Notifications', k: '⊞N', run: () => shell.notices() },
  { t: 'Things you copied', k: '⊞V', run: () => shell.find('clip') }, { t: 'Start button’s menu', k: '⊞X', run: () => shell.power() }, { t: 'Activity', k: '⇧⌘⎋', run: () => wm.open('activity') }, { t: 'Lock', k: '⊞L', run: () => shell.lock() },
  { t: 'Show the desktop', k: '⊞D', run: () => wm.toDesktop() }, { t: 'All windows and desktops', k: '⊞⇥', run: () => shell.overview() }, { t: 'All windows and desktops', k: 'F3', run: () => shell.overview() },
  { t: 'Switch windows', k: '⌥⇥', run: () => shell.switcher(1) }, { t: 'Switch windows back', k: '⇧⌥⇥', run: () => shell.switcher(-1) }, { t: 'Switch windows, in a browser', k: '⌥`', run: () => shell.switcher(1) },
  { t: 'Snap left', k: '⊞←', run: onWin(w => snapKey(w, 'left')) }, { t: 'Snap right', k: '⊞→', run: onWin(w => snapKey(w, 'right')) }, { t: 'Maximize, or the upper corner', k: '⊞↑', run: onWin(w => snapKey(w, 'up')) }, { t: 'Restore, minimize, or the lower corner', k: '⊞↓', run: onWin(w => snapKey(w, 'down')) }, { t: 'Snap layouts', k: '⊞Z', run: onWin(w => w.tileMenu()) },
  { t: 'New desktop', k: '⌃⊞D', run: () => { wm.addSpace(); wm.go(wm.spaces.length - 1); } }, { t: 'Desktop to the left', k: '⌃⊞←', run: () => wm.go(wm.current - 1) }, { t: 'Desktop to the right', k: '⌃⊞→', run: () => wm.go(wm.current + 1) }, { t: 'Close this desktop', k: '⌃⊞F4', run: () => wm.removeSpace(wm.current) },
  { t: 'The window’s menu', k: '⌥Space', run: onWin(w => w.sysMenu()) },
  ...Array.from({ length: 9 }, (_, i) => ({ t: `App ${i + 1} on the taskbar`, k: `⊞${i + 1}`, quiet: i > 0, run: () => shell.nth(i) })),
];
onKeys(e => {
  if (document.querySelector('.dialog-back, #lock')) return false;
  if (['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) return false;
  // A window gets plain keys only when nothing is open over it and no field is being typed in
  const plain = () => !typing(e.target) && !document.querySelector('#over > *, #overview') && wm.active?.keys?.(e) || false;
  if (!(e.metaKey || e.ctrlKey || e.altKey || /^F\d/.test(e.code))) return plain();
  for (const c of [...GLOBAL, ...commands()]) if (c.k && matches(e, c.k)) {
    if (c.native && typing(e.target)) return false;
    if (e.repeat && /^(⌘[WNT]|⌥F4)$/.test(c.k)) return true;
    closeMenus(); if (!val(c.off)) c.run?.();
    return true;
  }
  return plain();
});
