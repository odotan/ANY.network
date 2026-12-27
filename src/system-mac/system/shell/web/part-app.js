// One app in one real window. The app's own window code draws the frame and the
// three buttons; KWin moves it, sizes it and gives it its glass and shadow.
import './look.js';
import '/js/apps/index.js';
import * as web from '/js/shell/wm.js?web';
import { wm, own } from './wm.js';
import { settings } from '/js/core/settings.js';
import { later, $$ } from '/js/core/dom.js';
import { shell } from '/js/shell/shell.js';
import { menus } from '/js/shell/bar.js';
import '/js/shell/desktop.js';
import { say, hear, number } from './link.js';
import { flat, runAt, openMenu } from './menu.js';
import { appIcon } from './app-icons.js';
import { forward } from './forward.js';
forward(shell);
const how = JSON.parse(host.how), id = new URLSearchParams(location.search).get('app');
web.wm.start();
const win = own.win = web.wm.open(id, how.arg ?? undefined, { x: 0, y: 0, w: innerWidth, h: innerHeight });
document.body.classList.add('solo');
win.page = number; win.el.classList.add('active');
const set = win.set.bind(win);
Object.assign(win, {
  set(p) { set(p); if (p.title != null) host.title(p.title || win.app.name); tellSoon(); glassSoon(); },
  place(r) { if ((r.w && r.w !== innerWidth) || (r.h && r.h !== innerHeight)) host.size(Math.round(r.w || innerWidth), Math.round(r.h || innerHeight)); },
  draw() { win.w = innerWidth; win.h = innerHeight; win.el.classList.toggle('slim', innerWidth < 560); win.onresize?.(); },
  move() { host.move(); }, resize(e, d) { e.stopPropagation(); host.stretch(d); },
  minimize() { host.self('minimize', ''); }, zoom() { host.self('zoom', ''); }, toggleFull() { host.self('full', ''); }, center() { host.self('kwin', 'Window Move Center'); }, untile() { host.self('zoom', ''); },
  tile(z) { wm.wins; host.self('kwin', { left: 'Window Quick Tile Left', right: 'Window Quick Tile Right', top: 'Window Quick Tile Top', bottom: 'Window Quick Tile Bottom', tl: 'Window Quick Tile Top Left', tr: 'Window Quick Tile Top Right', bl: 'Window Quick Tile Bottom Left', br: 'Window Quick Tile Bottom Right', fill: 'Window Maximize' }[z]); },
  focus() {},
  async close(force) { if (!force && win.canClose && !(await win.canClose())) return false; win.onclose?.(); say({ to: 'shell', gone: number }); host.close(); return true; },
});
host.title(win.title || win.app.name); win.draw();
addEventListener('resize', () => { win.draw(); glassSoon(); });
host.closeAsked.connect(() => win.close());

/* The window's own picture, for the overview */
const pictureSoon = later(() => {
  const img = new Image(), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, 256, 256); host.icon(c.toDataURL()); };
  img.src = appIcon(id).querySelector(document.documentElement.dataset.mode === 'dark' ? '.night' : '.day').src;
}, 300);
pictureSoon(); new MutationObserver(pictureSoon).observe(document.documentElement, { attributeFilter: ['data-mode'] });

/* Glass: the whole window when it is see-through, otherwise its side list */
const glassSoon = later(() => {
  const r = settings.get('round'), W = innerWidth, H = innerHeight, side = win.el.querySelector('.win-side'), s = side?.offsetWidth;
  host.glass(win.el.classList.contains('see') ? [[0, 0, W, H, r]] : s ? [[0, 0, s, H, r], [r, 0, s - r, H, 0]] : []);
}, 30);
glassSoon(); settings.on('round', glassSoon);

/* The menu bar lives on another page: it gets this app's menus as plain data */
let now = [];
const tell = () => { now = menus().filter(([n], i) => i && n !== 'Window' && n !== 'Help').map(([n, items]) => [n, items().filter(i => i?.t !== 'Close window')]); say({ to: 'shell', menus: { page: number, list: now.map(([n, items]) => [n, flat(items)]) } }); };
const tellSoon = later(tell, 120);
for (const e of ['pointerup', 'keyup', 'focus']) addEventListener(e, tellSoon, true);
hear(m => {
  if (m.ask === 'menus') tell();
  if (m.to !== number) return;
  if (m.run) { const items = now.find(([n]) => n === m.run)?.[1]; if (items) runEdit(items, m.at); tellSoon(); }
  if (m.arg !== undefined) win.onarg?.(m.arg);
});
/** Cut, copy and paste go through the page's own editor, which may read the clipboard. */
const EDITS = { Undo: 'undo', Redo: 'redo', Cut: 'cut', Copy: 'copy', Paste: 'paste', 'Select all': 'selectAll' };
function runEdit(items, at) { const i = items[at[0]]; if (at.length === 1 && i?.native && EDITS[i.t]) host.edit(EDITS[i.t]); else runAt(items, at); }
tell();
