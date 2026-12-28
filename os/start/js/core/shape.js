// The settings of this style: the shared list, with some left out, some worded for a
// taskbar, and a few of its own. The Settings app, search and "Share my setup" follow.
const HIDE = { dockSide: 'bottom', dockSize: 22, dockGrow: 0, barHide: true };   // the shared desktop still reads them
const CHANGE = {
  glass: { def: 74, note: 'How much of what is behind shows through the taskbar, Start and menus.' },
  bend: { def: false }, round: { def: 9 },
  wallpaper: { label: 'Background', def: 'kites' },
  dockHide: { label: 'Hide the taskbar until the pointer is at the edge' },
  dockPeek: { label: 'Show small pictures of open windows over the taskbar' },
  widgets: { def: false },
  titleTap: { def: 'fill', options: [['fill', 'Maximize'], ['min', 'Minimize']] },
  edgeTile: { label: 'Snap windows when I drag them to an edge or a corner', words: 'snap tile split' },
  tileGap: { label: 'Space between snapped windows', def: 0 }, tilePair: { label: 'Resize snapped neighbors together' },
  quitLast: { pane: undefined, def: true },
  cornerBR: { def: 'none' },
  keyHints: { label: 'Show the shortcuts when I hold the Start key' },
  pins: { def: ['files', 'web', 'write', 'notes', 'calendar', 'pictures', 'terminal', 'settings'] },
};
const ADD = [
  ['dockHide', { id: 'barAlign', pane: 'dock', label: 'Taskbar icons', type: 'choice', def: 'middle', options: [['left', 'Left'], ['middle', 'Middle']], words: 'start button position center align' }],
  ['dockHide', { id: 'barFind', pane: 'dock', label: 'Search on the taskbar', type: 'choice', def: 'box', options: [['box', 'Box'], ['icon', 'Icon'], ['off', 'Hidden']], words: 'search' }],
  ['dockHide', { id: 'barViews', pane: 'dock', label: 'Show the button for all windows and desktops', type: 'switch', def: true, words: 'task view overview' }],
  ['deskIcons', { id: 'startRecent', pane: 'dock', label: 'Show recent files in Start', type: 'switch', def: true, words: 'recommended' }],
  ['tileGap', { id: 'assist', pane: 'windows', label: 'When I snap a window, offer the others for the space that is left', type: 'switch', def: true, words: 'snap assist suggest' }],
  ['pins', { id: 'startPins', type: 'list', def: ['files', 'web', 'write', 'notes', 'calendar', 'pictures', 'draw', 'calculator', 'terminal', 'programs', 'settings', 'welcome'] }],
];
const NAMES = { look: 'Colors and glass', wallpaper: 'Background', dock: 'Taskbar and Start', windows: 'Windows and snapping' };
export const shape = {
  panes: list => list.map(p => NAMES[p.id] ? { ...p, name: NAMES[p.id] } : p),
  settings(list) {
    const out = list.map(s => s.id in HIDE ? { ...s, pane: undefined, own: true, def: HIDE[s.id] } : { ...s, ...CHANGE[s.id] });
    for (const [before, s] of ADD) out.splice(out.findIndex(x => x.id === before), 0, s);
    return out;
  },
};
