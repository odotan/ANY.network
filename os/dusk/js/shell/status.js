// The line at the top: the time on the left, the network and the battery on the right. A press or a
// pull down opens what is behind each side: notices on the left, controls on the right.
import { h, $, fill, drag, swallowClick } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { system } from '../core/system.js';
import { closeMenus } from '../ui/menu.js';
import { glyph } from '../art/glyphs.js';
import { shell } from './shell.js';

const clock = h('button.bar-item.clock', { type: 'button', 'aria-label': 'Notifications and widgets', onclick: () => shell.notices() }), signs = h('button.bar-item.signs', { type: 'button', 'aria-label': 'Controls', title: 'Controls', onclick: () => shell.controls() });
export const time = (at = new Date()) => at.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hourCycle: settings.get('clock24') ? 'h23' : 'h12' });
function draw() {
  const b = system.battery, on = settings.get('wifi') && system.online; fill(clock, h('span', time().replace(/ [AP]M/, '')));
  fill(signs, settings.get('quiet') && glyph('moon'), glyph(on ? 'wifi' : 'offline'), b && h('span.batt', { title: `Battery ${Math.round(b.level * 100)}%${b.charging ? ', charging' : ''}` }, h('i', { class: b.charging ? 'on' : '' }, h('b', { style: { width: `${Math.max(8, b.level * 100)}%` } }))));
}
/** each(): told every time the line is drawn, for a clock elsewhere. */
export function startStatus(each) {
  const bar = $('#bar'), all = () => { draw(); each(); };
  bar.append(h('div', { id: 'bar-right' }, clock, h('button.bar-item.look', { type: 'button', title: 'Find', 'aria-label': 'Find', onclick: () => shell.find() }, glyph('find')), signs));
  bar.addEventListener('mousedown', e => e.preventDefault());
  bar.addEventListener('pointerdown', e => { let done = false; const left = e.clientX < innerWidth / 2; drag(e, { move(ev, dx, dy) { if (done || dy < 26) return; done = true; swallowClick(400); closeMenus(); left ? shell.notices() : shell.controls(); } }); });
  setInterval(all, 5000); system.changed.on(all); for (const id of ['clock24', 'wifi', 'quiet']) settings.on(id, all); all();
}
