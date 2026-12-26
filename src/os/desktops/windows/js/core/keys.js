// Keyboard shortcuts the way a PC has them. Shared apps write theirs with the Mac signs;
// here ⌘ and ⌃ both mean Ctrl, ⌥ is Alt, and ⊞ is the Start key (⌘ on a Mac keyboard).
// Because a browser and the computer around it keep some keys for themselves, there are
// stand-ins: Alt for the Start key, Ctrl+Alt with an arrow for Start with an arrow, and
// Alt for Ctrl with N, T and W.
export * from './keys.base.js';
import { parse as read } from './keys.base.js';
import { typing } from './dom.js';
import { isMac } from './system.js';

/** Where a PC uses other keys for the same thing. */
const PC = { '⇧⌘Z': '⌘Y', '⌘Y': 'Space', '⌘[': '⌥←', '⌘]': '⌥→', '⌘↑': '⌥↑' };
const cache = new Map();
export function parse(text) {
  if (cache.has(text)) return cache.get(text);
  const t = PC[text] || text, k = { ...read(t.replace('⊞', '')) };
  const out = { code: k.code === 'KeyDelete' ? 'Delete' : k.code, shift: k.shift, win: t.includes('⊞'), ctrl: k.cmd || k.ctrl, alt: k.alt || (k.cmd && k.ctrl), last: t.replace(/[⊞⌘⇧⌥⌃]/g, '') };
  cache.set(text, out); return out;
}
const KEPT = new Set(['KeyN', 'KeyT', 'KeyW']);                               // the browser's own
const MAC = new Set(['KeyA', 'KeyC', 'KeyV', 'KeyX', 'KeyZ', 'KeyS']);        // on a Mac these stay ⌘A, ⌘C…
export function matches(e, text) {
  const k = parse(text), { metaKey: m, altKey: a, ctrlKey: c } = e;
  if (e.code !== k.code || e.shiftKey !== k.shift) return false;
  if (k.win) {
    if (m) return a === k.alt && c === k.ctrl && !(isMac && MAC.has(k.code));
    if (k.ctrl || k.alt) return false;
    return k.code.startsWith('Arrow') ? c && a : a && !c && k.code !== 'Tab' && k.code !== 'KeyN' && !(isMac && typing(e.target));
  }
  if (m) return isMac && k.ctrl && !c && a === k.alt;
  if (c === k.ctrl && a === k.alt) return true;
  return k.ctrl && !k.alt && a && !c && KEPT.has(k.code);
}
/** How a shortcut is shown. */
export function label(text) {
  const k = parse(text);
  return [k.win && 'Start', k.ctrl && 'Ctrl', k.alt && 'Alt', k.shift && 'Shift', { '⌫': 'Backspace', '⎋': 'Esc', '↩': 'Enter', '⇥': 'Tab' }[k.last] || k.last].filter(Boolean).join('+');
}
