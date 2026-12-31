// The looks on the desktop and on every home screen: a small picture of each, and a press changes to it.
// It can be taken off and put back, in Settings and where the menus list the looks.
import { h, $, fill, drag, px, onContext } from '../core/dom.js';
import { home, lookLines, middle } from '../core/home.js';
import { settings } from '../core/settings.js';
import { hold } from '../core/home-settings.js';
import { glass } from '../ui/glass.js';
import { openMenu } from '../ui/menu.js';

const shown = () => !!home && settings.get('looks'), off = { t: 'Remove widget', run: () => settings.set('looks', false) };
lookLines.push(() => ({ t: 'Looks widget', tick: settings.get('looks'), run: () => settings.flip('looks') }));
/** One picture for each look, the one that fits this device first. */
const row = () => { const api = home.home; return api.inOrder().map(([id, l]) => h('button.lk-one', { type: 'button', title: l.like, 'aria-label': l.like, 'aria-pressed': String(id === home.look), onclick: e => { if (id !== home.look) api.switchTo(id, middle(e)); } }, h('span', h('img', { src: `../pictures/${id}.webp`, alt: '', draggable: false })), h('b', hold(l.name)))); };
/** The widget, or nothing while it is taken off. */
export function looks() { if (!shown()) return null; const el = glass(h('div.lk', { role: 'group', 'aria-label': 'Looks' }, row())); onContext(el, e => openMenu([off], { x: e.clientX, y: e.clientY })); return el; }
/** Keeps it in a place that something else gives it. */
export function looksIn(box) { const draw = () => { const el = looks(); fill(box, el); box.hidden = !el; }; draw(); settings.on('looks', draw); }
/** On the desktop: at place() until somebody drags it somewhere else. */
export function looksOnDesk(place) {
  const box = h('div', { id: 'desklooks' }); $('#desk').append(box); let el;
  const put = () => { if (!el) return; const [x, y] = settings.get('looksAt'), at = Number.isFinite(x) ? { left: px(Math.min(x, innerWidth - 80)), top: px(Math.min(y, innerHeight - 90)) } : place(); Object.assign(el.style, { left: 'auto', right: 'auto', top: 'auto' }, at); };
  const draw = () => { el = looks(); fill(box, el); put(); el?.addEventListener('pointerdown', e => { if (e.button) return; const l = el.offsetLeft, t = el.offsetTop; drag(e, { move: (ev, dx, dy) => Object.assign(el.style, { right: 'auto', left: px(l + dx), top: px(Math.max(4, t + dy)) }), end: (ev, moved) => { if (moved) { el.classList.add('moved'); setTimeout(() => el.classList.remove('moved')); settings.set('looksAt', [Math.round(el.offsetLeft), Math.round(el.offsetTop)]); } } }); });
    el?.addEventListener('click', e => { if (el.classList.contains('moved')) { e.stopPropagation(); e.preventDefault(); } }, true); };
  draw(); settings.on('looks', draw); for (const id of ['looksAt', 'widgets', 'widgetSpots']) settings.on(id, put); addEventListener('resize', put);
}
