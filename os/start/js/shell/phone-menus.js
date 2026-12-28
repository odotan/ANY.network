// The menus of the app in front, for the phone's Menu button.
import { menusOf } from './commands.js';
import { wm, getApp } from './wm.js';
export const menus = () => { const win = wm.active; return menusOf(win?.app || getApp('files'), win).map(([t, items]) => [t, () => items]); };
