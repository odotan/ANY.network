// Keyboard shortcuts. A shortcut is written the Mac way ('⇧⌘N') and works with:
//   ⌘ on a Mac keyboard, Ctrl on a PC keyboard, and always also ⌥ / Alt in place
//   of ⌘, because a browser keeps some ⌘ and Ctrl shortcuts for itself.
// Keys are matched by their place on the keyboard, so they work in any language.
import { typing } from './dom.js';
import { isMac } from './system.js';

const NAMED = { '←': 'ArrowLeft', '→': 'ArrowRight', '↑': 'ArrowUp', '↓': 'ArrowDown', '⌫': 'Backspace', '⎋': 'Escape', '↩': 'Enter', '⇥': 'Tab', Space: 'Space', ',': 'Comma', '.': 'Period', '`': 'Backquote', '[': 'BracketLeft', ']': 'BracketRight', '/': 'Slash', '-': 'Minus', '+': 'Equal' };
const cache = new Map();

export function parse(text) {
  if (cache.has(text)) return cache.get(text);
  let rest = text; const k = { cmd: false, shift: false, alt: false, ctrl: false };
  for (;;) {
    const m = { '⌘': 'cmd', '⇧': 'shift', '⌥': 'alt', '⌃': 'ctrl' }[rest[0]];
    if (!m) break;
    k[m] = true; rest = rest.slice(1);
  }
  k.code = NAMED[rest] || (/^\d$/.test(rest) ? 'Digit' + rest : /^F\d+$/.test(rest) ? rest : 'Key' + rest);
  cache.set(text, k);
  return k;
}

// While you type, ⌥ makes letters on a Mac, so there it stands in for ⌘ only on these.
const WHILE_TYPING = new Set(['KeyW', 'KeyQ', 'KeyN', 'KeyT', 'KeyM', 'KeyH', 'Space', 'Tab', 'Backquote', 'Comma', 'KeyS']);

export function matches(e, text) {
  const k = parse(text);
  if (e.code !== k.code || e.shiftKey !== k.shift) return false;
  const { metaKey: m, altKey: a, ctrlKey: c } = e;
  if (m === k.cmd && a === k.alt && c === k.ctrl) return true;
  if (!k.cmd) return false;
  if (!isMac && c && !m && !k.ctrl && a === k.alt) return true;
  if (a && !m && !k.alt && c === k.ctrl) return !typing(e.target) || WHILE_TYPING.has(e.code);
  return false;
}

/** How a shortcut is shown: the Mac signs, or words on a PC. */
export function label(text) {
  if (isMac) return text;
  const k = parse(text), last = text.replace(/[⌘⇧⌥⌃]/g, '');
  return [(k.cmd || k.ctrl) && 'Ctrl', (k.alt || (k.cmd && k.ctrl)) && 'Alt', k.shift && 'Shift', { '⌫': 'Backspace', '⎋': 'Esc', '↩': 'Enter', '⇥': 'Tab' }[last] || last].filter(Boolean).join('+');
}

// Listeners run from the newest to the oldest, and stop when one returns true.
const layers = [];
export function onKeys(fn) {
  layers.push(fn);
  return () => { const i = layers.indexOf(fn); if (i >= 0) layers.splice(i, 1); };
}
addEventListener('keydown', e => {
  if (e.isComposing) return;
  for (const fn of [...layers].reverse()) if (fn(e)) { e.preventDefault(); e.stopPropagation(); return; }
}, true);
