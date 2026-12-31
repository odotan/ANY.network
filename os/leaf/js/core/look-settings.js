// The list of settings on a phone or a tablet: without what only windows with a frame can use.
import { DEFAULTS, IDLE } from './look-defaults.js';
const AWAY = new Set(['dockSide', 'dockSize', 'dockGrow', 'dockHide', 'dockPeek', 'barHide', 'deskIcons', 'round', 'titleTap', 'edgeTile', 'tileGap', 'tilePair', 'quitLast', 'reopen', 'cornerTL', 'cornerTR', 'cornerBL', 'cornerBR', 'keyHints', ...IDLE]);
export function suit(PANES, SCHEMA) {
  // They stay in the list, only on no page, so that a computer's choices are kept as they are.
  for (const s of SCHEMA) { if (AWAY.has(s.id)) s.pane = undefined; if (s.id in DEFAULTS) s.def = DEFAULTS[s.id]; }
  for (const id of ['windows', 'corners']) PANES.splice(PANES.findIndex(p => p.id === id), 1);
  Object.assign(PANES.find(p => p.id === 'dock'), { name: 'Home screen', glyph: 'home' });
}
