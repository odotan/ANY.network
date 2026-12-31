// What the controls have on a phone or a tablet that a computer has in its menus.
import { h } from '../core/dom.js';
import { home, homeItems } from '../core/home.js';
import { openMenu } from '../ui/menu.js';
import { glyph } from '../art/glyphs.js';
import { lastItems } from './home-menu.js';
import { shell } from './shell.js';
import { wm } from './wm.js';

const tile = ({ t, glyph: g, run, sub }) => h('button.tile', { type: 'button', onclick: e => { if (sub) return openMenu(sub, { anchor: e.currentTarget, up: true }); shell.close(); run(); } }, h('span.rd', glyph(g)), h('span', h('b', t)));
export const homeTiles = () => [{ t: 'Open apps', glyph: 'windows', run: () => shell.overview() }, ...home ? homeItems().map(i => ({ ...i, glyph: 'desk' })) : [{ t: 'Settings', glyph: 'controls', run: () => wm.open('settings') }], ...lastItems()].map(tile);
