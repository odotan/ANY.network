// "My OS" in Settings: the look, the other devices, and bringing files in. The list of
// settings gets one more page, and Settings, search and the menus follow by themselves.
import { home } from './home.js';
import { suit } from './look-settings.js';
/** The names of the looks stay as they are in every language. */
export const hold = name => LANG.now === 'en' ? name : `\u2068${name}\u2069`;
export function addHome(PANES, SCHEMA) {
  suit(PANES, SCHEMA); if (!home) return;
  PANES.unshift({ id: 'home', name: 'My OS', glyph: 'desk', tint: '#0b7b79' });
  SCHEMA.unshift({ id: 'desk', pane: 'home', label: 'It feels like', type: 'choice', def: home.look, options: home.home.inOrder().map(([k, l]) => [k, hold(l.name)]), own: true, note: 'Files, windows and settings stay where they are.', words: 'look style switch change interface mac windows language' });
  SCHEMA.splice(1, 0, { id: 'looks', pane: 'home', label: 'Looks widget', type: 'switch', def: true, note: 'On the desktop and the home screen: one press changes the look.', words: 'look style switch change desktop widget' }); SCHEMA.push({ id: 'looksAt', type: 'list', def: [] });
  const devices = SCHEMA.find(s => s.id === 'userName'); if (devices) devices.pane = 'home';
}
