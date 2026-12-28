// Shared parts. Every button, switch, slider, field and pop-up on the desktop
// and in every app is made here, so the same thing always looks and acts the same.
import { h, fill } from '../core/dom.js';
import { glyph } from '../art/glyphs.js';
import { label as keyLabel } from '../core/keys.js';
import { openMenu } from './menu.js';

export const button = (text, onclick, kind = '', more = {}) => h('button.btn', { class: kind, type: 'button', onclick, ...more }, text);
/** A round tool with a drawing. The tip says what it does and its shortcut. */
export function tool(name, tip, onclick, more = {}) {
  const { keys, text, ...rest } = more;
  return h('button.tool', { type: 'button', title: keys ? `${tip} (${keyLabel(keys)})` : tip, 'aria-label': tip, onclick, ...rest }, text ? h('span', text) : glyph(name));
}
/** Tools that belong together share one piece of glass. */
export const tools = (...kids) => h('div.tools.glass-s', kids);

export function seg(options, value, onpick, label) {
  const el = h('div.seg', { role: 'radiogroup', 'aria-label': label });
  el.set = v => fill(el, options.map(([id, text]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(id === v), onclick() { el.set(id); onpick(id); } }, text)));
  el.set(value);
  return el;
}
export function toggle(value, onflip, label) {
  const el = h('button.switch', { type: 'button', role: 'switch', 'aria-label': label, onclick() { el.set(el.getAttribute('aria-checked') !== 'true'); onflip(el.getAttribute('aria-checked') === 'true'); } }, h('i'));
  el.set = v => el.setAttribute('aria-checked', String(!!v));
  el.set(value);
  return el;
}
export function slider({ min = 0, max = 100, step = 1, value, ends = [], label, onslide }) {
  const input = h('input', { type: 'range', min, max, step, 'aria-label': label });
  const paint = () => input.style.setProperty('--at', `${(input.value - min) / (max - min) * 100}%`);
  input.value = value; paint();
  input.addEventListener('input', () => { paint(); onslide(+input.value); });
  const el = h('div.slide', ends[0], input, ends[1]);
  el.set = v => { if (+input.value !== v) { input.value = v; paint(); } };
  return el;
}
export function search(placeholder, oninput, more = {}) {
  const input = h('input', { type: 'search', placeholder, 'aria-label': placeholder, spellcheck: false, autocomplete: 'off', oninput: () => oninput(input.value), onkeydown(e) { if (e.key === 'Escape' && input.value) { input.value = ''; oninput(''); e.stopPropagation(); } }, ...more });
  const el = h('label.field', glyph('find'), input);
  el.input = input;
  return el;
}
/** A button that shows the chosen option and opens a menu of all of them. */
export function pick(options, value, onpick, label) {
  const text = h('span');
  const el = h('button.pick', { type: 'button', 'aria-label': label, 'aria-haspopup': 'menu', onclick() {
    openMenu(options.map(([id, t]) => ({ t, tick: id === now, run() { el.set(id); onpick(id); } })), { anchor: el });
  } }, text, glyph('down'));
  let now;
  el.set = v => { now = v; text.textContent = options.find(o => o[0] === v)?.[1] ?? ''; };
  el.set(value);
  return el;
}
export const empty = (title, text) => h('div.empty', h('b', title), text && h('span', text));
