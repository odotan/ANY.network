// The menu bar, and the one list of commands. A command is written once, in an
// app's menus; the menu bar, its shortcut, search and the shortcut sheet all use it.
import { h, $, fill, typing, onContext } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { system, NAME, VERSION } from '../core/system.js';
import { files } from '../core/files.js';
import { onKeys, matches } from '../core/keys.js';
import { openMenu, closeMenus, val } from '../ui/menu.js';
import { ask } from '../ui/dialog.js';
import { glyph, logo } from '../art/glyphs.js';
import { wm, getApp, ZONE_NAMES } from './wm.js';
import { shell } from './shell.js';
import { seeSource } from '../apps/source.js';
import { homeItems, loginLines, endLines, shutDown, home } from '../core/home.js';
import { sign } from './sign.js';

const edit = cmd => () => { try { document.execCommand(cmd); } catch { /* the browser said no */ } };
export const EDIT = [
  { t: 'Undo', k: '⌘Z', run: edit('undo'), native: true }, { t: 'Redo', k: '⇧⌘Z', run: edit('redo'), native: true }, '-',
  { t: 'Cut', k: '⌘X', run: edit('cut'), native: true }, { t: 'Copy', k: '⌘C', run: edit('copy'), native: true },
  { t: 'Paste', k: '⌘V', native: true, run: () => shell.note('Press ⌘V to paste', 'The browser only lets the keyboard paste.') }, { t: 'Select all', k: '⌘A', run: edit('selectAll'), native: true },
];

function systemMenu() {
  const recent = shell.recent().map(id => files.get(id)).filter(Boolean);
  return [
    { t: `About ${NAME}`, run: () => wm.open('settings', 'about') }, '-',
    { t: 'System settings…', run: () => wm.open('settings') }, ...homeItems(), ...loginLines(),
    { t: 'Recent items', off: !recent.length, sub: recent.map(n => ({ t: n.name, run: () => shell.openFile(n.id) })) }, '-',
    { t: 'Force quit…', k: '⌥⌘⎋', run: () => wm.open('activity') }, '-',
    { t: 'Sleep', run: shell.sleep }, { t: 'Restart…', run: async () => { if (await ask({ title: 'Restart now?', text: 'Your windows come back as they are.', yes: 'Restart' })) { wm.saveNow(); files.saveNow(); system.restart(); } } }, home && { t: 'Shut down', run: shutDown }, '-',
    { t: 'Lock screen', k: '⌃⌘Q', run: shell.lock }, ...endLines(),
  ].filter(Boolean);
}
function appMenu(app, win) {
  return [
    { t: `About ${app.name}`, run: () => ask({ icon: app.id, title: app.name, text: `${app.about} Part of ${NAME} ${VERSION}.`, no: null }) },
    { t: 'See how it’s made', off: !app.source, run: () => seeSource(app) }, '-',
    { t: 'Settings…', k: '⌘,', run: () => app.id === 'settings' ? null : wm.open('settings', app.pane) }, '-',
    { t: `Hide ${app.name}`, k: '⌘H', off: !wm.of(app.id).length, run: () => wm.hide(app.id) }, { t: 'Hide others', k: '⌥⌘H', run: () => wm.hideOthers(app.id) }, { t: 'Show all', run: wm.showAll }, '-',
    { t: `Quit ${app.name}`, k: '⌘Q', off: app.id === 'files' && !wm.of('files').length, run: () => wm.quit(app.id) },
  ];
}
function windowMenu(app, win) {
  const off = !win, list = wm.of(app.id);
  return [
    { t: 'Minimize', k: '⌘M', off, run: () => win.minimize() }, { t: 'Zoom', off, run: () => win.zoom() }, { t: 'Fill', k: '⌃⌥F', off, run: () => win.tile('fill') }, { t: 'Center', k: '⌃⌥C', off, run: () => win.center() }, '-',
    { t: 'Move and resize', off, sub: [...Object.entries(ZONE_NAMES).filter(([z]) => z !== 'fill').map(([z, t]) => ({ t, k: { left: '⌃⌥←', right: '⌃⌥→', top: '⌃⌥↑', bottom: '⌃⌥↓', tl: '⌃⌥1', tr: '⌃⌥2', bl: '⌃⌥3', br: '⌃⌥4' }[z], off, run: () => win.tile(z) })), '-', { t: 'Return to previous size', k: '⌃⌥R', off: off || !win?.zone, run: () => win.untile() }] },
    { t: win?.full ? 'Leave full screen' : 'Full screen', k: '⌃⌘F', off, run: () => win.toggleFull() }, '-',
    { t: 'Overview', k: '⌃↑', run: () => shell.overview() }, { t: 'Windows of this app', k: '⌃↓', run: () => shell.overview(app.id) }, { t: 'Show desktop', k: 'F11', run: wm.toDesktop },
    { t: 'Desktop to the left', k: '⌃←', off: !wm.current, run: () => wm.go(wm.current - 1) }, { t: 'Desktop to the right', k: '⌃→', off: wm.current >= wm.spaces.length - 1, run: () => wm.go(wm.current + 1) },
    { t: 'Next window', k: '⌘`', off: list.length < 2, run: () => wm.cycle() }, { t: 'Open the last closed window', k: '⇧⌘T', off: !wm.canReopen, run: wm.reopen }, '-',
    ...list.map(w => ({ t: w.title || app.name, tick: w === win, run: () => w.focus() })),
  ];
}
const helpMenu = () => [{ t: 'Find a command…', k: '⇧⌘/', run: () => shell.find('actions') }, { t: 'All shortcuts', run: () => shell.hints(true) }, { t: 'Welcome', run: () => wm.open('welcome') }];

/** Every menu of the app in front: [[title, items]…] */
export function menus() {
  const app = getApp(wm.frontApp) || getApp('files'), win = wm.active?.app === app ? wm.active : null, own = app.menus?.(win) || {};
  const list = [[app.name, () => appMenu(app, win)]];
  const file = own.File || [];
  list.push(['File', () => [...file, file.length && '-', { t: 'Close window', k: '⌘W', off: !win, run: () => win.close() }].filter(Boolean)]);
  list.push(['Edit', () => own.Edit || EDIT]);
  for (const [name, items] of Object.entries(own)) if (name !== 'File' && name !== 'Edit') list.push([name, () => items]);
  list.push(['Window', () => windowMenu(app, win)], ['Help', helpMenu]);
  return list;
}
/** The same menus as one flat list, for search and shortcuts. */
export function commands() {
  const out = [], walk = (items, path) => { for (const i of items.map(val)) { if (!i || i === '-' || !i.t) continue; if (i.sub) walk(val(i.sub), [...path, val(i.t)]); else out.push({ ...i, t: val(i.t), path }); } };
  for (const [name, items] of [['System', systemMenu], ...menus()]) walk(items(), [name]);
  return out;
}
export const GLOBAL = [
  { t: 'Find', k: '⌘Space', run: () => shell.find() }, { t: 'Overview', k: 'F3', run: () => shell.overview() }, { t: 'Apps', k: 'F4', run: () => shell.apps() },
  { t: 'Force quit', k: '⌥⌘⎋', run: () => wm.open('activity') }, { t: 'Switch apps', k: '⌘⇥', run: () => shell.switcher(1) }, { t: 'Switch apps back', k: '⇧⌘⇥', run: () => shell.switcher(-1) },
  { t: 'Show or hide the dock', k: '⌥⌘D', run: () => settings.flip('dockHide') },
];
onKeys(e => {
  if (document.querySelector('.dialog-back, #lock')) return false;
  if (['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) return false;
  // A window gets plain keys only when nothing is open over it and no field is being typed in
  const plain = () => !typing(e.target) && !document.querySelector('#over > *, #overview') && wm.active?.keys?.(e) || false;
  if (!(e.metaKey || e.ctrlKey || e.altKey || /^F\d/.test(e.code))) return plain();
  for (const c of [...GLOBAL, ...commands()]) if (c.k && matches(e, c.k)) {
    if (c.native && typing(e.target)) return false;
    if (e.repeat && /⌘[WQNT]$/.test(c.k)) return true;
    closeMenus(); if (!val(c.off)) c.run?.();
    return true;
  }
  return plain();
});

let titles = [], at = -1;
function openAt(i) {
  const list = [['', systemMenu], ...menus()]; if (!list[i]) return;
  closeMenus(); at = i; titles[i].classList.add('at');
  openMenu(list[i][1](), { anchor: titles[i], onclose() { titles.forEach(t => t.classList.remove('at')); at = -1; }, side: d => openAt((i + d + list.length) % list.length) });
}
const title = (i, content, cls, label) => h('button.bar-title', { type: 'button', class: cls, 'aria-label': label, 'aria-haspopup': 'menu', tabIndex: -1,
  onpointerdown(e) { e.preventDefault(); if (e.pointerType === 'touch') e.target.releasePointerCapture?.(e.pointerId); const was = at; if (was === i) closeMenus(); else openAt(i); },
  onpointerenter() { if (at >= 0 && at !== i) openAt(i); } }, content);

let shownFor = '';
function drawMenus() {
  const list = menus(), key = list.map(m => m[0]).join('|');
  if (key === shownFor) return; shownFor = key; closeMenus();
  titles = [title(0, logo('bar-logo'), 'sign', 'System menu'), ...list.map(([n], i) => title(i + 1, n, i ? '' : 'app'))];
  fill($('#bar-left'), titles);
}
function drawStatus() {
  const b = system.battery, on = settings.get('wifi') && system.online;
  const icon = (name, tip, run) => h('button.bar-item', { type: 'button', title: tip, 'aria-label': tip, onclick: run }, glyph(name));
  const now = new Date(), t = now.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hourCycle: settings.get('clock24') ? 'h23' : 'h12' });
  fill($('#bar-right'),
    settings.get('quiet') && icon('moon', 'Do not disturb is on', () => settings.flip('quiet')),
    sign(), b && h('button.bar-item.batt', { type: 'button', title: `Battery ${Math.round(b.level * 100)}%${b.charging ? ', charging' : ''}`, onclick: () => shell.controls() }, h('span.hide-narrow', `${Math.round(b.level * 100)}%`), h('i', { class: b.charging ? 'on' : '' }, h('b', { style: { width: `${Math.max(8, b.level * 100)}%` } }))),
    icon(on ? 'wifi' : 'offline', on ? system.network || 'Online' : 'Offline', e => shell.networks ? shell.networks(e.currentTarget) : shell.controls()),
    icon('find', 'Find', () => shell.find()), icon('controls', 'Controls', () => shell.controls()),
    h('button.bar-item.clock', { type: 'button', 'aria-label': 'Notifications and widgets', onclick: () => shell.notices() }, h('span.hide-narrow', now.toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short' })), h('span', t)));
}
export function startBar() {
  const bar = $('#bar');
  bar.append(h('div', { id: 'bar-left', role: 'menubar' }), h('div', { id: 'bar-right' }));
  bar.addEventListener('mousedown', e => e.preventDefault());
  onContext(bar, e => openMenu([{ t: 'Menu bar settings…', run: () => wm.open('settings', 'dock') }], { x: e.clientX, y: e.clientY }));
  wm.onChange(drawMenus); drawMenus(); drawStatus(); home?.onState(drawStatus);
  setInterval(drawStatus, 5000); system.changed.on(drawStatus);
  for (const id of ['clock24', 'wifi', 'quiet']) settings.on(id, drawStatus);
}
