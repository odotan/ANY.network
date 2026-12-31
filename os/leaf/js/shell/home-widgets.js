// The widgets a home screen can have. Each is a piece of glass that draws itself anew with draw().
// Which of them stand there, and where, says home-dress.js of each look.
import { h, fill } from '../core/dom.js';
import { remoteOn } from '../core/home.js';
import { system } from '../core/system.js';
import { glass } from '../ui/glass.js';
import { WIDGETS } from './panels.js';
import { wm } from './wm.js';

const widget = (id, draw, open) => { const el = glass(h('button.widget.w-' + id, { type: 'button', onclick: open })); let was; el.draw = () => { const now = id === 'clock' ? Date.now() : new Date().toDateString(); if (now === was && id === 'month') return; was = now; draw(el); }; el.draw(); return el; };
const text = html => new DOMParser().parseFromString(html.replace(/<\/(h2|li|div|p)>|<br>/g, '$&\n'), 'text/html').body.textContent.split('\n').map(s => s.trim()).filter(Boolean);
/** The first note, as the Notes app shows it. */
function note(el) {
  const n = [...system.load('notes') || []].sort((a, b) => !!b.pin - !!a.pin || b.at - a.at)[0], key = n ? n.id + n.html : ''; if (el.key === key) return; el.key = key; el.note = n?.id;
  const [title, ...rest] = n ? text(n.html) : []; fill(el, h('small', 'Notes'), h('b.nt-title', title || LANG('New note')), rest.slice(0, 3).map(t => h('span.nt-line', t)));
}
const day = () => wm.open('calendar');
export const clockWidget = () => widget('clock', WIDGETS.clock, day);
export const monthWidget = () => widget('month', WIDGETS.month, day);
export const noteWidget = () => { const el = widget('note', note, () => wm.open('notes', el.note)); return el; };
