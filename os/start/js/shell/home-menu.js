// The menu of a home screen on a phone or a tablet, the same in every look.
import { homeItems, loginItems, endItems, shutDown, home } from '../core/home.js';
import { pickFiles } from '../core/bring.js';
import { settings } from '../core/settings.js';
import { wm } from './wm.js';

/** Closing the OS, and the way out of it: the last lines of every such menu. */
export const lastItems = () => home ? [{ t: 'Shut down', glyph: 'power', run: shutDown }, ...endItems()] : [];
export const homeMenu = () => [...homeItems().map(i => ({ ...i, glyph: 'windows' })), ...loginItems(), home && { t: 'Bring files in…', glyph: 'get', run: () => pickFiles('desktop') }, '-',
  { t: 'Change wallpaper…', glyph: 'picture', run: () => wm.open('settings', 'wallpaper') }, { t: settings.get('mode') === 'dark' ? 'Light' : 'Dark', glyph: 'look', run: () => settings.set('mode', document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark') }, { t: 'Settings', glyph: 'controls', run: () => wm.open('settings') }, '-', ...lastItems()].filter(Boolean);
