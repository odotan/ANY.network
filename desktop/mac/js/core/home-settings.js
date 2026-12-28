// "My desktop" in Settings: the look, the other devices, and bringing files in. The list of
// settings gets one more page, and Settings, search and the menus follow by themselves.
import { home } from './home.js';
export function addHome(PANES, SCHEMA) {
  if (!home) return;
  PANES.unshift({ id: 'home', name: 'My desktop', glyph: 'desk', tint: '#1c2840' });
  SCHEMA.unshift({ id: 'desk', pane: 'home', label: 'It feels like', type: 'choice', def: home.look, options: Object.entries(home.home.LOOKS).map(([k, l]) => [k, l.name]), own: true, note: 'Files, windows and settings stay where they are.', words: 'look style switch change interface mac windows' });
  const devices = SCHEMA.find(s => s.id === 'userName'); if (devices) devices.pane = 'home';
}
