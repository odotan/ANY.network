// The shell of this style: the taskbar, and everything that opens over the windows. It covers
// the screen, but the pointer passes through wherever nothing of ours is drawn.
import './look.js';
import '/js/apps/index.js';
import { wm } from './wm.js';
import { $, $$ } from '/js/core/dom.js';
import { settings } from '/js/core/settings.js';
import { startBar } from '/js/shell/bar.js';
import { startDock, BAR } from '/js/shell/dock.js';
import '/js/shell/desktop.js';
import '/js/shell/find.js';
import { shell } from '/js/shell/shell.js';
import { say, hear } from './link.js';
import { live, openMenu, closeMenus, menuOpen } from './menu.js';
import { openReal } from './forward.js';
import { system } from './system.js';
import './networks.js';
import { machineKeys } from './machine.js';
openReal(shell);
shell.overview = () => host.kwin('Overview');
shell.off = () => { shell.close(); host.power('off'); };
shell.restart = () => { shell.close(); host.power('restart'); };
shell.sleep = () => { shell.lock(); host.power('sleep'); };

/* Menus of windows are drawn here, because a window ends at its frame */
let asked;
hear(m => {
  if (m.to !== 'shell') return;
  if (m.call) shell[m.call]?.(...m.args);
  if (m.shut && asked === m.shut) closeMenus();
  if (m.menu) {
    const { from, page, id, items, x, y, up } = m.menu, w = page && wm.wins.find(v => v.page === page); asked = from; let picked = null;
    openMenu(live(items, at => { picked = at; say({ to: from, id, pick: at }); }), { x: x + (w ? w.x : 0), y: y + (w ? w.y : 0), up, onclose() { asked = null; setTimeout(() => picked || say({ to: from, id }), 160); } });
  }
});
startBar(); startDock();
host.shortcut.connect(name => ({ ...machineKeys, find: () => shell.find(), apps: () => shell.apps(), lock: () => shell.lock(), notices: () => shell.notices(), controls: () => shell.controls(), dock: () => settings.flip('dockHide'), force: () => wm.open('activity'), settings: () => wm.open('settings'),
  quit: () => wm.active?.close(), hide: () => wm.active?.minimize(), minimize: () => wm.active?.minimize() }[name]?.()));

/* The machine's own volume, light and radios follow the controls, and the other way round */
for (const id of ['volume', 'brightness', 'wifi', 'bluetooth']) settings.on(id, v => { if (system.machine[id] !== v) host.set(id, v); });
const follow = () => { for (const id of ['volume', 'brightness', 'wifi']) if (system.machine[id] != null && !document.querySelector('.controls:active')) settings.set(id, system.machine[id]); };
system.changed.on(follow); follow();

/* Windows stop at the taskbar */
settings.on('dockHide', v => host.reserve('bottom', v ? 0 : BAR), true);

/* Tell the window manager where our glass is, and where the pointer is ours */
const box = (el, r) => { const b = el.getBoundingClientRect(); return b.width > 1 && b.height > 1 ? [b.left, b.top, b.width, b.height, r ?? (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0)] : null; };
const shows = el => el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false;
let was = '', until = 0, running = false, keys = false;
const busy = () => menuOpen() || $('#over').children.length || $('.dialog-back, #lock, #asleep');
function measure() {
  const wide = busy() || $('.tb-peek'), glass = $$('.glass').filter(e => shows(e) && !e.closest('#lock')).map(e => box(e)).filter(Boolean);
  const touch = wide ? [[0, 0, innerWidth, innerHeight]] : [box($('#dock'), 0), ...$$('#banners > *').map(e => box(e))].filter(Boolean);
  if (settings.get('dockHide')) touch.push([0, innerHeight - 2, innerWidth, 2]);
  const key = JSON.stringify([glass, touch]);
  if (key !== was) { was = key; host.glass(glass); host.touch(touch); until = performance.now() + 350; }
  const want = !!busy();
  if (want !== keys) { keys = want; document.body.classList.toggle('asking', want); host.focusable(want); }
  if (performance.now() < until) requestAnimationFrame(measure); else running = false;
}
const look = (ms = 500) => { until = performance.now() + ms; if (!running) { running = true; requestAnimationFrame(measure); } };
new MutationObserver(() => look()).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
for (const e of ['pointermove', 'transitionrun', 'resize', 'animationstart']) addEventListener(e, () => look(300), true);
look(3000);

/* Windows sink into their place on the taskbar */
wm.onChange(() => requestAnimationFrame(() => { for (const w of wm.wins) { const r = wm.dockSpot?.(w); if (r) host.dockSpot(w.id, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)); } }));
if (!system.load('met')) { system.save('met', true); setTimeout(() => wm.open('welcome'), 900); }
