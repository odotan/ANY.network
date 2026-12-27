// The shell: menu bar, dock and everything that opens over the windows. It covers
// the screen, but the pointer passes through wherever nothing of ours is drawn.
import './look.js';
import '/js/apps/index.js';
import * as web from '/js/shell/wm.js?web';
import { wm, nudge } from './wm.js';
import { $, $$, h } from '/js/core/dom.js';
import { settings } from '/js/core/settings.js';
import { startBar } from '/js/shell/bar.js';
import { startDock } from '/js/shell/dock.js';
import '/js/shell/desktop.js';
import '/js/shell/find.js';
import { shell } from '/js/shell/shell.js';
import { glass } from '/js/ui/glass.js';
import { glyph } from '/js/art/glyphs.js';
import { say, hear } from './link.js';
import { live, openMenu, closeMenus, menuOpen } from './menu.js';
import { openReal } from './forward.js';
import { system } from './system.js';
import './networks.js';
openReal(shell);
shell.overview = () => host.kwin('Overview');
const sleep = shell.sleep; shell.sleep = () => { shell.lock(); host.power('sleep'); };

/* Menus of our apps come from the page the app runs in */
const known = new Map();
for (const a of web.allApps()) a.menus = win => Object.fromEntries((known.get(win?.page) || []).map(([name, items]) => [name, live(items, at => say({ to: win.page, run: name, at }))]));
let asked;
hear(m => {
  if (m.to !== 'shell') return;
  if (m.menus) { known.set(m.menus.page, m.menus.list); wmTouched(); }
  if (m.gone) known.delete(m.gone);
  if (m.call) shell[m.call]?.(...m.args);
  if (m.shut && asked === m.shut) closeMenus();
  if (m.menu) {
    const { from, page, id, items, x, y, up } = m.menu, w = page && wm.wins.find(v => v.page === page); asked = from; let picked = null;
    openMenu(live(items, at => { picked = at; say({ to: from, id, pick: at }); }), { x: x + (w ? w.x : 0), y: y + (w ? w.y : 0), up, onclose() { asked = null; setTimeout(() => picked || say({ to: from, id }), 160); } });
  }
});
let poke; const wmTouched = () => { clearTimeout(poke); poke = setTimeout(nudge, 30); };

startBar(); startDock();
say({ ask: 'menus' });

/* The keyboard's own keys for sound and light, and the small picture of how far they went */
const osd = glass(h('div.osd', { 'aria-hidden': true })); let osdGone;
const level = (sign, now) => { osd.replaceChildren(glyph(sign), h('i', h('b', { style: { width: `${now}%` } }))); document.body.append(osd); clearTimeout(osdGone); osdGone = setTimeout(() => osd.remove(), 1400); };
const step = (id, by, sign) => { const v = Math.max(id === 'brightness' ? 1 : 0, Math.min(100, settings.get(id) + by)); settings.set(id, v); level(sign, v); };
const nudgeSound = by => { if (system.machine.muted) host.set('muted', false); step('volume', by, 'sound'); }, nudgeLight = by => step('brightness', by, 'sun');

/* A computer has to be told once which time zone it is in */
settings.on('zone', z => { if (z !== system.machine.zone) host.set('zone', z); });
if (/^(Etc\/)?(UTC|GMT|Universal)?$/.test(system.machine.zone || '')) setTimeout(() => shell.note('Is the clock right?', 'Tell this computer which time zone it is in.', 'settings', { acts: [['Set the time zone', () => wm.open('settings', 'dock')]] }), 9000);
host.shortcut.connect(name => ({ find: () => shell.find(), apps: () => shell.apps(), lock: () => shell.lock(), notices: () => shell.notices(), controls: () => shell.controls(), dock: () => settings.flip('dockHide'), force: () => wm.open('activity'), settings: () => wm.open('settings'),
  louder: () => nudgeSound(6), quieter: () => nudgeSound(-6), mute: () => { const m = !system.machine.muted; host.set('muted', m); level('sound', m ? 0 : settings.get('volume')); },
  brighter: () => nudgeLight(6), dimmer: () => nudgeLight(-6), keysUp: () => host.set('keys', 1), keysDown: () => host.set('keys', -1),
  quit: () => wm.quit(wm.frontApp), hide: () => wm.hide(wm.frontApp), minimize: () => wm.active?.minimize() }[name]?.()));

/* The machine's own volume, light and radios follow the controls, and the other way round */
for (const id of ['volume', 'brightness', 'wifi', 'bluetooth']) settings.on(id, v => { if (system.machine[id] !== v) host.set(id, v); });
const follow = () => { for (const id of ['volume', 'brightness', 'wifi']) if (system.machine[id] != null && !document.querySelector('.controls:active')) settings.set(id, system.machine[id]); };
system.changed.on(follow); follow();

/* Room for the menu bar and the dock, so that windows stop there */
const room = () => { const t = settings.get('dockHide') ? 0 : settings.get('dockSize') + 26, s = settings.get('dockSide'); host.reserve('top', settings.get('barHide') ? 0 : 30); for (const e of ['bottom', 'left', 'right']) host.reserve(e, e === s ? t : 0); };
for (const id of ['dockSize', 'dockSide', 'dockHide', 'barHide']) settings.on(id, room); room();

/* Tell the window manager where our glass is, and where the pointer is ours */
const box = (el, r) => { const b = el.getBoundingClientRect(); return b.width > 1 && b.height > 1 ? [b.left, b.top, b.width, b.height, r ?? (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0)] : null; };
const shows = el => el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false;
let was = '', until = 0, running = false, keys = false;
function measure() {
  const wide = menuOpen() || $('#over').children.length || $('.dialog-back, #lock, #asleep, .dock-peek');
  const glass = [...$$('.glass').filter(e => shows(e) && !e.closest('#lock')).map(e => box(e)), box($('#bar'), 0)].filter(Boolean);
  const touch = wide ? [[0, 0, innerWidth, innerHeight]] : [box($('#bar'), 0), ...[box($('#dock'), 0)].filter(Boolean).map(([x, y, w, hh]) => { const s = settings.get('dockSide'), m = $('#dock').classList.contains('hot') ? 40 : 0; return s === 'bottom' ? [x, y - m, w, innerHeight - y + m, 0] : s === 'left' ? [0, y, x + w + m, hh, 0] : [x - m, y, innerWidth - x + m, hh, 0]; }), ...$$('#banners > *').map(e => box(e))].filter(Boolean);
  if (settings.get('dockHide')) touch.push(settings.get('dockSide') === 'bottom' ? [0, innerHeight - 2, innerWidth, 2] : [settings.get('dockSide') === 'left' ? 0 : innerWidth - 2, 0, 2, innerHeight]);
  if (settings.get('barHide')) touch.push([0, 0, innerWidth, 2]);
  const key = JSON.stringify([glass, touch]);
  if (key !== was) { was = key; host.glass(glass); host.touch(touch); until = performance.now() + 350; }
  const want = !!(menuOpen() || $('#over').children.length || $('.dialog-back, #lock, #asleep'));
  if (want !== keys) { keys = want; document.body.classList.toggle('asking', want); host.focusable(want); }
  if (performance.now() < until) requestAnimationFrame(measure); else running = false;
}
const look = (ms = 500) => { until = performance.now() + ms; if (!running) { running = true; requestAnimationFrame(measure); } };
new MutationObserver(() => look()).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
for (const e of ['pointermove', 'transitionrun', 'resize', 'animationstart']) addEventListener(e, () => look(300), true);
look(3000);

/* Windows pour into their place in the dock */
wm.onChange(() => requestAnimationFrame(() => { for (const w of wm.wins) { const r = wm.dockSpot?.(w); if (r) host.dockSpot(w.id, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)); } }));
if (!system.load('met')) { system.save('met', true); setTimeout(() => wm.open('welcome'), 900); }

/* Linux apps go light and dark with us */
const dark = () => host.set('dark', document.documentElement.dataset.mode === 'dark'); dark();
new MutationObserver(dark).observe(document.documentElement, { attributeFilter: ['data-mode'] });
