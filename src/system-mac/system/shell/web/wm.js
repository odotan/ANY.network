// The window manager's side of the desktop. KWin moves and draws the windows; this
// gives the rest of the desktop the same wm it knows from the browser.
import * as web from '/js/shell/wm.js?web';
import { h, emitter, px } from '/js/core/dom.js';
import { settings } from '/js/core/settings.js';
import { say, number, part } from './link.js';
export * from '/js/shell/wm.js?web';

const changed = emitter(), bounce = emitter();
const seen = new Map(), closed = [];
let list = [], active = null, front = 'files', apps = new Map();
export const own = { win: null };          // in an app's page: the window this page fills

/* Installed Linux apps stand beside ours, under names that start with x: */
export function readApps() { apps = new Map(JSON.parse(host.apps).map(a => [a.id, { ...a, native: true, about: a.about || a.name, menus: () => nativeMenus }])); changed.emit(); }
const other = id => host.editOther(id);
const nativeMenus = {
  File: [{ t: 'New', k: '⌘N', run: () => other('new') }, { t: 'Open…', k: '⌘O', run: () => other('open') }, '-', { t: 'Save', k: '⌘S', run: () => other('save') }, { t: 'Print…', k: '⌘P', run: () => other('print') }],
  Edit: [{ t: 'Undo', k: '⌘Z', run: () => other('undo') }, { t: 'Redo', k: '⇧⌘Z', run: () => other('redo') }, '-', { t: 'Cut', k: '⌘X', run: () => other('cut') }, { t: 'Copy', k: '⌘C', run: () => other('copy') }, { t: 'Paste', k: '⌘V', run: () => other('paste') }, { t: 'Select all', k: '⌘A', run: () => other('selectAll') }, '-', { t: 'Find…', k: '⌘F', run: () => other('find') }],
};
// A real browser takes the place of our small one, under the same name and icon in the dock
const isBrowser = id => /^x:(org\.mozilla\.)?firefox$/i.test(id), browser = () => [...apps.keys()].find(isBrowser);
const webApp = () => { const real = browser(); return real && { ...web.getApp('web'), launch: real, native: true, about: 'The web, with Firefox.', source: undefined, menus: () => nativeMenus }; };
export const getApp = id => ((id === 'web' || isBrowser(id || '')) && webApp()) || web.getApp(id) || apps.get(id) || (id?.startsWith('x:') ? { id, name: id.slice(2).split('.').at(-1).replace(/^./, c => c.toUpperCase()), native: true, about: '', menus: () => nativeMenus } : undefined);
export const allApps = () => [...web.allApps().map(a => a.id === 'web' ? webApp() || a : a), ...[...apps.values()].filter(a => !isBrowser(a.id))];
export const narrow = () => part === 'app' && innerWidth < 700;
export const dockSide = () => settings.get('dockSide');

const TILE = { left: 'Window Quick Tile Left', right: 'Window Quick Tile Right', top: 'Window Quick Tile Top', bottom: 'Window Quick Tile Bottom', tl: 'Window Quick Tile Top Left', tr: 'Window Quick Tile Top Right', bl: 'Window Quick Tile Bottom Left', br: 'Window Quick Tile Bottom Right', fill: 'Window Maximize', center: 'Window Move Center' };
const space = { el: { append() {} } };
class RealWin {
  constructor(d) { this.id = d.id; this.space = space; this.el = Object.assign(document.createElement('div'), { isReal: true }); this.see(d); }
  see(d) { this.d = d; this.title = d.title; this.min = d.min; this.full = d.full; this.page = d.page; this.el.style.zIndex = d.z; this.x = d.x; this.y = d.y; this.w = d.w; this.h = d.h; }
  get app() { return getApp(this.d.app); }
  get zone() { return this.d.max ? 'fill' : null; }
  do(what, arg = '') { host.windowDo(this.id, what, arg); }
  focus() { this.do(this.min ? 'restore' : 'focus'); } restore() { this.do('restore'); } minimize() { this.do('minimize'); }
  async close() { this.do('close'); return true; }
  zoom() { this.do('zoom'); } untile() { if (this.d.max) this.do('zoom'); } toggleFull() { this.do('full'); }
  tile(z) { if (TILE[z] && !(z === 'fill' && this.d.max)) this.do('kwin', TILE[z]); } center() { this.do('kwin', TILE.center); }
}
function read() {
  const now = JSON.parse(host.windows), ids = new Set(now.map(w => w.id));
  for (const id of seen.keys()) if (!ids.has(id)) seen.delete(id);
  for (const d of now) seen.has(d.id) ? seen.get(d.id).see(d) : seen.set(d.id, new RealWin(d));
  list = [...seen.values()].filter(w => w.app);
  const on = list.find(w => w.d.active);
  if (on) { active = on; front = on.app.id; }
  // While a panel of ours has the keys, the app under it stays the one in front
  else if (!document.body.classList.contains('asking')) { active = null; if (!list.some(w => w.app.id === front && !w.min)) front = 'files'; }
  if (active && !list.includes(active)) active = null;
  if (own.win) own.win.el.classList.toggle('active', !!list.find(w => w.page === number)?.d.active);
  changed.emit();
}
host.windowsChanged.connect(read); host.appsChanged.connect(readApps);

export const wm = {
  onChange: changed.on, onBounce: bounce.on, dockSpot: null,
  get active() { return own.win || active; }, get wins() { return own.win ? list.map(w => w.page === number ? own.win : w) : list; },
  get frontApp() { return own.win ? own.win.app.id : front; }, spaces: [space], current: 0, isAway: false,
  isRunning: id => id === 'files' || list.some(w => w.app.id === id), get running() { return [...new Set(['files', ...list.map(w => w.app.id)])]; }, isHidden: () => false,
  of: id => wm.wins.filter(w => w.app.id === id), shown: () => wm.wins.filter(w => !w.min).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex),
  start() {}, narrow: false,
  open(id, arg) {
    const app = getApp(id); if (!app) return null;
    if (app.action) { app.action(); return null; }
    if (app.native) { bounce.emit(id); host.launch(app.launch || id, []); return null; }
    const have = wm.of(id);
    if (app.single && have.length) { if (have[0] === own.win) own.win.onarg?.(arg); else { have[0].focus(); if (arg != null) say({ to: have[0].page, arg }); } return have[0]; }
    bounce.emit(id);
    const [w, hh] = app.size || [720, 480], [minw, minh] = app.min || [300, 220];
    host.openApp(id, JSON.stringify({ name: app.name, arg: arg ?? null, w, h: hh, minw, minh }));
    return null;
  },
  activate(id) { const l = wm.of(id); const up = l.filter(w => !w.min); if (up.length) up.sort((a, b) => a.el.style.zIndex - b.el.style.zIndex).forEach(w => w.focus()); else if (l.length) l.at(-1).restore(); else wm.open(id); },
  focusTop() {}, blur() {}, async quit(id) { for (const w of wm.of(id)) await w.close(); return true; }, async closeAll(id) { return wm.quit(id); },
  hide(id) { wm.of(id).forEach(w => w.minimize()); }, hideOthers(id) { list.filter(w => w.app.id !== id).forEach(w => w.minimize()); }, unhide() {}, showAll() { list.filter(w => w.min).forEach(w => w.restore()); },
  reopen() { return false; }, canReopen: false,
  cycle() { const l = wm.shown().filter(w => w.app.id === wm.frontApp); if (l.length > 1) l.at(-1).focus(); },
  toDesktop() { host.kwin('Show Desktop'); }, backFromAway() {}, go(i) { host.kwin(i < 0 ? 'Switch One Desktop to the Left' : 'Switch One Desktop to the Right'); }, addSpace() {}, removeSpace() {}, sendTo() {}, saveNow() {}, restore: () => true,
};
export function thumb(win, maxW, maxH) {
  const k = Math.min(maxW / (win.w || 700), maxH / (win.h || 480), 1);
  return h('div.thumb', { 'aria-hidden': true, style: { width: px(win.w * k), height: px(win.h * k) } }, h('img', { alt: '', src: `any://window/${encodeURIComponent(win.id)}?${Date.now()}`, style: { width: '100%', height: '100%', 'border-radius': '6px' } }));
}
export const nudge = () => changed.emit();
readApps(); read();
