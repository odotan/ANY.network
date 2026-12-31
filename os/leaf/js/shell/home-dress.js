// What stands on the home screen of this look: the time in big digits with the day and a word on
// where it's kept under it, the month on a wide screen, and a field for searching.
import { h, fill } from '../core/dom.js';
import { card, kept as state } from './sign.js';
import { glyph } from '../art/glyphs.js';
import { monthWidget } from './home-widgets.js';
import { time } from './status.js';
import { wm } from './wm.js';

function today(says) {
  const hour = h('b'), day = h('span'), el = h('div.day-big', h('button', { type: 'button', 'aria-label': 'Calendar', onclick: () => wm.open('calendar') }, hour, day), says);
  el.draw = () => { hour.textContent = time().replace(/ [AP]M/, ''); day.textContent = new Date().toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' }); }; el.draw(); return el;
}
export const widgets = (wide, says) => [today(says), wide && monthWidget()].filter(Boolean);
/** Good news is a small sign. Anything else says what can be done about it. */
export const kept = () => { const k = state(); return card() || k && h('button.kept-sign', { type: 'button', onclick: k.go }, glyph(k.glyph), k.title); };
export const FIND = { text: 'Search apps and files', top: true };
