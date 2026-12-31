// Where this desktop is kept, as one small sign: in the menu bar, beside the clock of the taskbar,
// and on the home screen of a phone. A press goes to what can be done about it.
import { h } from '../core/dom.js';
import { home } from '../core/home.js';
import { glyph } from '../art/glyphs.js';
import { wm } from './wm.js';

/** What to say about a file on its way, or nothing. */
export const onItsWay = now => !now ? '' : now.way === 'out' ? `Sending “${now.name}”, ${now.done}%` : `Getting “${now.name}”, ${now.done}%`;
/** { glyph, title, text, loud, go }: loud is worth a word, not only a sign. */
export function kept() {
  const api = home?.home; if (!api?.storage) return null;
  const s = api.state, go = () => wm.open('settings', 'home');
  if (!api.signedIn) return { glyph: 'cloudoff', title: 'Only on this device', text: 'Save it online, and open it anywhere.', loud: true, go: () => api.show('account') };
  if (s.state === 'away') return { glyph: 'cloudoff', title: 'No internet', text: 'What you do here goes online later.', loud: true, go };
  if (s.state === 'stuck') return { glyph: 'cloudoff', title: 'Not saved online yet', text: 'It tries again by itself.', loud: true, go };
  if (s.now) return { glyph: 'cloudup', title: onItsWay(s.now), text: 'You can go on working.', loud: true, go };
  if (api.noPaper) return { glyph: 'cloud', title: 'Not backed up yet', text: api.passkeys.length ? 'If your passkey is lost now, your data can’t be recovered. Write down 12 words.' : 'Only this device opens your OS now. Write down 12 words.', loud: true, go: () => api.show('backup') };
  return s.state === 'same' ? { glyph: 'cloud', title: 'Saved online', go } : { glyph: 'cloudup', title: 'Saving', go };
}
/** The sign for a bar. While there is no login, or no backup of it, it says so in words. */
export function sign() { const k = kept(), open = k && (!home.home.signedIn || home.home.noPaper && k.title === 'Not backed up yet'); return k && h('button.bar-item.kept', { type: 'button', class: open ? 'new' : '', title: k.title, 'aria-label': k.title, onclick: k.go }, glyph(k.glyph), open && h('span.hide-narrow', k.title)); }
/** The same on the home screen of a phone, only while there is something to say. */
export function card() { const k = kept(); return k?.loud ? h('button.ph-kept', { type: 'button', onclick: k.go }, glyph(k.glyph), h('span', h('b', k.title), h('small', k.text))) : ''; }
