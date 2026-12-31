// The home screen of a phone or a tablet: widgets, the apps, and the ones used most at the bottom.
// The second page holds the files on the desktop. One window fills the screen, or two share it.
import { h, $, fill, animate, onContext, calm } from '../core/dom.js';
import { home, remoteOn } from '../core/home.js';
import { settings } from '../core/settings.js';
import { files } from '../core/files.js';
import { system } from '../core/system.js';
import { glass } from '../ui/glass.js';
import { openMenu, closeMenus } from '../ui/menu.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { closeFind } from './find.js';
import { deskView } from './desktop.js';
import { homeMenu } from './home-menu.js';
import { closeOverview } from './overview.js';
import { startPlaces, seen, wide } from './places.js';
import { startStatus } from './status.js';
import { startHomeBar } from './home-bar.js';
import { widgets, kept, FIND } from './home-dress.js';
import { DOCK, ORDER } from './home-apps.js';
import { looksIn } from './looks-widget.js';
import { shell } from './shell.js';
import { wm, allApps, getApp } from './wm.js';

const body = document.body, pages = h('div.hs-pages'), dots = h('div.hs-dots'), dock = glass(h('nav.hs-dock', { 'aria-label': 'Dock' })), grid = h('div.hs-apps'), says = h('div'), changes = h('div.hs-looks'), top = h('div.hs-widgets');
const first = h('section.hs-main', top, says, grid, changes), find = glass(h('button.hs-find', { type: 'button', onclick: () => shell.find() }, glyph('find'), h('span', FIND.text))), foot = h('div.hs-foot', dots, find, dock);
let pressed = null;
const app = (id, name) => { const a = getApp(id), b = h('button.hs-app', { type: 'button', 'aria-label': a.name, data: { id }, onclick: () => { pressed = b; wm.activate(id); } }, h('span.ic', appIcon(id)), name && h('span.nm', a.name)); onContext(b, () => openMenu(appMenu(a), { anchor: b })); return b; };
const appMenu = a => [{ t: 'Open', run: () => wm.activate(a.id) }, !a.action && !a.single && { t: 'New window', run: () => wm.open(a.id) }, ...wm.of(a.id).map(w => ({ t: w.title || a.name, glyph: 'windows', run: () => w.focus() })), wm.of(a.id).length && { t: 'Close all', run: () => wm.closeAll(a.id) }].filter(Boolean);

/** What stands in a window as wide as this one. */
function draw() {
  const list = DOCK[wide() ? 'wide' : 'phone'], rest = allApps().filter(a => a.id !== 'apps' && (wide() || !list.includes(a.id))).sort((a, b) => (ORDER.indexOf(a.id) + 99) % 99 - (ORDER.indexOf(b.id) + 99) % 99);
  fill(dock, list.map(id => id === '-' ? h('i.hs-line') : app(id))); fill(grid, rest.map(a => app(a.id, true)));
  top.hidden = !settings.get('widgets'); fill(top, top.hidden ? [] : widgets(wide(), says)); if (!says.isConnected || top.hidden) top.after(says);
  if (FIND.top && wide()) says.parentNode === first ? says.before(find) : grid.before(find); else foot.insertBefore(find, dock); told();
}
const told = () => { fill(says, kept()); says.hidden = !says.firstChild; };
/** The pages: a dot for each, and none when the desktop holds nothing. */
function marks() { const two = files.in('desktop').length > 0, at = Math.round(Math.abs(pages.scrollLeft) / (pages.clientWidth || 1)); pages.lastChild.hidden = !two; fill(dots, two && ['Apps', 'On the desktop'].map((t, i) => h('button', { type: 'button', title: t, 'aria-label': t, class: i === at ? 'at' : '', onclick: () => go(i) }))); }
const go = i => pages.scrollTo({ left: i * pages.clientWidth * (getComputedStyle(pages).direction === 'rtl' ? -1 : 1), behavior: calm() ? 'auto' : 'smooth' });

/** A window grows out of its app, and goes back into it. */
const shape = b => { const W = innerWidth, H = innerHeight, r = b?.isConnected && b.querySelector('.ic').getBoundingClientRect() || { left: W / 2 - 40, top: H * .6, width: 80 }, m = Math.min(W, H), k = r.width / m; return { transformOrigin: '0 0', transform: `translate(${r.left}px, ${r.top}px) scale(${k})`, clipPath: `inset(0 ${W - m}px ${H - m}px 0 round ${m * .24}px)` }; };
const full = { transformOrigin: '0 0', transform: 'none', clipPath: 'inset(0 0 0 0 round 0px)' };
const place = () => { const id = seen()[0]?.app.id; return [...document.querySelectorAll('.hs-app')].find(b => b.dataset.id === id && b.offsetWidth && b.getBoundingClientRect().left < innerWidth && b.getBoundingClientRect().right > 0); };
let going = false;
async function goHome({ from } = {}) {
  if (going) return; closeMenus(); closeFind(); shell.close(); document.activeElement?.blur?.(); if (document.querySelector('#overview')) { closeOverview(); wm.blur(); return; }
  if (!seen().length) return go(0);
  going = true; body.classList.add('leaving'); await animate($('#spaces'), [from ? { ...full, transformOrigin: '50% 50%', transform: from } : full, { ...shape(place()), opacity: 1, offset: .8 }, { ...shape(place()), opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.3,.7,.2,1)' });
  wm.blur(); body.classList.remove('leaving', 'pushing'); going = false;
}
/** After the desktop has started. */
export function startHome() {
  pages.append(first, h('section.hs-files', h('b.hs-head', 'On the desktop'), deskView.el)); $('#desk').append(h('div.hs', pages, foot));
  const each = () => { if (body.classList.contains('at-home')) for (const w of top.children) w.draw?.(); };
  startStatus(each); startHomeBar(goHome); looksIn(changes); draw(); marks(); setInterval(each, 1000);
  let was = wide(), tall = innerHeight > innerWidth; addEventListener('resize', () => { if (wide() !== was) { was = wide(); draw(); } if (innerHeight > innerWidth !== tall) { tall = !tall; shell.paintWall(); } marks(); });
  settings.on('widgets', draw); home?.onState(told); files.onChange(marks); remoteOn('files', marks); pages.addEventListener('scroll', marks, { passive: true });
  onContext(pages, e => { if (!e.target.closest('.fv')) openMenu(homeMenu(), { x: e.clientX, y: e.clientY }); });
  // Pulled down anywhere on the first page, it searches.
  let y = null; first.addEventListener('touchstart', e => { y = first.scrollTop > 0 ? null : e.touches[0].clientY; }, { passive: true }); first.addEventListener('touchend', e => { if (y !== null && e.changedTouches[0].clientY - y > 70 && !document.querySelector('.menu')) shell.find(); y = null; }, { passive: true });
  let shut = true; startPlaces(); wm.toDesktop = goHome;
  wm.onChange(() => { const now = !seen().length; if (now === shut) return; shut = now; if (!now && !going) animate($('#spaces'), [{ ...shape(pressed || place()), opacity: .3 }, { ...full, opacity: 1 }], { duration: 300 }); pressed = null; });
  wm.blur();
}
