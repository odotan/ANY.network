// The three dots in the corner of every window: all that its app can do, and where the window stands.
import { h } from '../core/dom.js';
import { openMenu } from '../ui/menu.js';
import { glyph } from '../art/glyphs.js';
import { appIcon } from '../art/app-icons.js';
import { menus } from './bar.js';
import { wm, allApps } from './wm.js';
import { ORDER } from './home-apps.js';
import { lastItems } from './home-menu.js';
import { mate, pair, alone, wide } from './places.js';
import { shell } from './shell.js';

/** Another window or app, to stand beside this one. */
const beside = win => {
  const open = wm.wins.filter(w => w !== win), rest = allApps().filter(a => !a.action && !(a.single && wm.of(a.id).length)).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
  return [...open.map(w => ({ t: w.title || w.app.name, glyph: 'windows', run: () => pair(win, w) })), open.length && '-', ...rest.map(a => ({ t: a.name, run: () => { const w = wm.open(a.id); if (w && w !== win) pair(win, w); } }))].filter(Boolean);
};
const lines = win => [...menus().map(([t, items]) => ({ t, sub: items })), '-',
  wide() && (mate(win) ? { t: 'Full screen', glyph: 'grow', run: () => alone(win) } : { t: 'Side by side', glyph: 'columns', sub: () => beside(win) }),
  { t: 'Open apps', glyph: 'windows', run: () => shell.overview() }, { t: 'Close window', glyph: 'x', run: () => win.close() }, '-', ...lastItems()].filter(Boolean);
export const more = win => h('button.win-more', { type: 'button', title: 'Menu', 'aria-label': 'Menu', 'aria-haspopup': 'menu', onclick: e => { win.focus(); openMenu(lines(win), { anchor: e.currentTarget }); } }, glyph('more'));
