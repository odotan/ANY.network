// The desktop on a phone. One window fills the screen, the apps and the files on the desktop
// are the home screen, and three buttons at the bottom do the rest. The same in both looks.
import { h, $, fill, onContext } from '../core/dom.js';
import { homeItems, home } from '../core/home.js';
import { glass } from '../ui/glass.js';
import { openMenu, closeMenus } from '../ui/menu.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { pickFiles } from '../core/bring.js';
import { settings } from '../core/settings.js';
import { wm, allApps, narrow } from './wm.js';
import { menus } from './phone-menus.js';
import { shell } from './shell.js';

const body = document.body, isHome = () => body.classList.contains('phone-home');

function goHome() { closeMenus(); shell.close?.(); wm.backFromAway(); wm.blur(); body.classList.add('phone-home'); draw(); }
const deskMenu = () => [...homeItems(), home && { t: 'My other devices…', glyph: 'share', run: () => wm.open('settings', 'home') }, home && { t: 'Bring files in…', glyph: 'get', run: () => pickFiles('desktop') }, '-',
  { t: 'Change wallpaper…', glyph: 'picture', run: () => wm.open('settings', 'wallpaper') }, { t: settings.get('mode') === 'dark' ? 'Light' : 'Dark', glyph: 'look', run: () => settings.set('mode', document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark') }, { t: 'Settings', glyph: 'controls', run: () => wm.open('settings') }].filter(Boolean);
function menu(e) {
  const anchor = e.currentTarget, win = !isHome() && wm.active;
  openMenu(win ? menus().map(([t, items]) => ({ t, sub: items })) : deskMenu(), { anchor, up: true });
}
const btn = (g, t, run) => h('button.ph-btn', { type: 'button', onclick: run }, glyph(g), h('span', t));
const bar = glass(h('nav', { id: 'phonebar', 'aria-label': 'Phone' }, btn('list', 'Menu', menu), btn('home', 'Home', goHome), btn('windows', 'Open', () => { closeMenus(); if (!wm.wins.length) return shell.note('Nothing is open', 'Tap an app to open it.', 'welcome', { brief: true }); body.classList.remove('phone-home'); shell.overview(); })));
const grid = h('div.ph-apps'), top = h('div.ph-home', h('button.ph-find', { type: 'button', onclick: () => shell.find() }, glyph('find'), 'Search'), grid, h('b.ph-head', 'On the desktop'));
let shown = '';
function draw() {
  if (!narrow()) return; const list = allApps().filter(a => a.id !== 'apps'), key = list.map(a => a.id).join(); if (key === shown) return; shown = key;
  fill(grid, list.map(a => h('button.ph-app', { type: 'button', onclick: () => { body.classList.remove('phone-home'); wm.activate(a.id); } }, h('span.ic', appIcon(a.id)), h('span', a.name))));
}
/** After the desktop has started. */
export function startPhone() {
  $('#desk').prepend(top); body.append(bar); draw(); addEventListener('resize', draw);
  onContext($('#desk'), e => narrow() && openMenu(deskMenu(), { x: e.clientX, y: e.clientY }));
  if (narrow()) goHome();
  wm.onChange(() => { if (isHome() && wm.active) body.classList.remove('phone-home'); });
}
