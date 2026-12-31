// The one list of every setting. The Settings app, search, the quick controls
// and "share my setup" are all made from this list.
import { emitter, later } from './dom.js';
import { system } from './system.js';
import { remoteOn } from './home.js';
import { addHome } from './home-settings.js';

export const ACCENTS = { fern: '#2A6B4F', lake: '#2f6fe4', teal: '#0f8f8c', moss: '#3f8f4a', honey: '#c98612', coral: '#df5a49', rose: '#d1477f', plum: '#8653c9', slate: '#65707f' };

const CORNER = [['none', 'Nothing'], ['overview', 'Overview'], ['desktop', 'Show desktop'], ['apps', 'Apps'], ['notices', 'Notifications'], ['find', 'Find'], ['lock', 'Lock screen']];

export const PANES = [
  { id: 'look', name: 'Look', glyph: 'look', tint: '#8653c9' },
  { id: 'wallpaper', name: 'Wallpaper', glyph: 'picture', tint: '#0f8f8c' },
  { id: 'dock', name: 'Desktop and dock', glyph: 'dock', tint: '#48566a' },
  { id: 'windows', name: 'Windows', glyph: 'windows', tint: '#2f6fe4' },
  { id: 'corners', name: 'Screen corners', glyph: 'corners', tint: '#c98612' },
  { id: 'keyboard', name: 'Keyboard', glyph: 'keyboard', tint: '#65707f' },
  { id: 'sound', name: 'Sound and notices', glyph: 'bell', tint: '#d1477f' },
  { id: 'share', name: 'Share my setup', glyph: 'share', tint: '#3f8f4a' },
  { id: 'about', name: 'About', glyph: 'info', tint: '#48566a' },
];

// type: choice, switch, slider, accent, wallpaper, text
export const SCHEMA = [
  { id: 'mode', pane: 'look', label: 'Appearance', type: 'choice', def: 'auto', options: [['light', 'Light'], ['dark', 'Dark'], ['auto', 'Automatic']], words: 'light dark theme night' },
  { id: 'accent', pane: 'look', label: 'Color', type: 'accent', def: 'lake', words: 'accent colour highlight' },
  { id: 'glass', pane: 'look', label: 'Glass', type: 'slider', def: 40, min: 0, max: 100, ends: ['Clear', 'Solid'], note: 'Text always sits on a surface you can read, also at Clear.', words: 'transparency liquid blur translucent tint' },
  { id: 'bend', pane: 'look', label: 'Bend light at the edges of glass', type: 'switch', def: true, note: 'Works in Chrome, Edge and Brave. Other browsers show frosted glass.', words: 'refraction liquid lens' },
  { id: 'round', pane: 'look', label: 'Window corners', type: 'slider', def: 12, min: 0, max: 24, ends: ['Square', 'Round'], words: 'radius rounded' },
  { id: 'text', pane: 'look', label: 'Text size', type: 'slider', def: 100, min: 90, max: 130, step: 5, ends: ['Smaller', 'Larger'], words: 'font zoom big' },
  { id: 'borders', pane: 'look', label: 'Show borders', type: 'switch', def: false, note: 'Draws a clear line around windows, buttons and panels.', words: 'contrast accessibility outline' },

  { id: 'wallpaper', pane: 'wallpaper', label: 'Wallpaper', type: 'wallpaper', def: 'meadow', words: 'background picture desktop' },

  { id: 'dockSide', pane: 'dock', label: 'Dock position', type: 'choice', def: 'bottom', options: [['left', 'Left'], ['bottom', 'Bottom'], ['right', 'Right']] },
  { id: 'dockSize', pane: 'dock', label: 'Size', type: 'slider', def: 52, min: 32, max: 80, ends: ['Small', 'Large'], words: 'dock' },
  { id: 'dockGrow', pane: 'dock', label: 'Magnification', type: 'slider', def: 84, min: 0, max: 128, ends: ['Off', 'Large'], words: 'dock genie grow hover' },
  { id: 'dockHide', pane: 'dock', label: 'Hide the dock until the pointer is at the edge', type: 'switch', def: false, words: 'autohide' },
  { id: 'dockPeek', pane: 'dock', label: 'Show small pictures of open windows over the dock', type: 'switch', def: true, words: 'preview hover thumbnails' },
  { id: 'barHide', pane: 'dock', label: 'Hide the menu bar until the pointer is at the top', type: 'switch', def: false, words: 'autohide menubar' },
  { id: 'deskIcons', pane: 'dock', label: 'Show files on the desktop', type: 'switch', def: true },
  { id: 'widgets', pane: 'dock', label: 'Show widgets on the desktop', type: 'switch', def: true, words: 'clock calendar' },
  { id: 'clock24', pane: 'dock', label: '24-hour clock', type: 'switch', def: true, words: 'time' },
  // A browser already knows where it is; a computer has to be told once
  ...(system.real ? [{ id: 'zone', pane: 'dock', label: 'Time zone', type: 'choice', menu: true, own: true, def: system.machine.zone || 'UTC', options: [...new Set(['UTC', system.machine.zone || 'UTC', ...Intl.supportedValuesOf('timeZone')])].sort().map(z => [z, z.replaceAll('_', ' ')]), words: 'clock hour country city' }] : []),

  { id: 'titleTap', pane: 'windows', label: 'Double-click a window’s title bar to', type: 'choice', def: 'zoom', options: [['zoom', 'Zoom'], ['fill', 'Fill'], ['min', 'Minimize']] },
  { id: 'edgeTile', pane: 'windows', label: 'Drag windows to screen edges to tile', type: 'switch', def: true, words: 'snap split' },
  { id: 'tileGap', pane: 'windows', label: 'Space between tiled windows', type: 'slider', def: 8, min: 0, max: 24, ends: ['None', 'Wide'], words: 'margins gap' },
  { id: 'tilePair', pane: 'windows', label: 'Resize tiled neighbors together', type: 'switch', def: true, words: 'linked split' },
  { id: 'quitLast', pane: 'windows', label: 'Quit an app when its last window closes', type: 'switch', def: false, words: 'close red button' },
  { id: 'reopen', pane: 'windows', label: 'Open the same windows after a restart', type: 'switch', def: true, words: 'restore session' },

  { id: 'cornerTL', pane: 'corners', label: 'Top left', type: 'choice', menu: true, def: 'none', options: CORNER },
  { id: 'cornerTR', pane: 'corners', label: 'Top right', type: 'choice', menu: true, def: 'none', options: CORNER },
  { id: 'cornerBL', pane: 'corners', label: 'Bottom left', type: 'choice', menu: true, def: 'none', options: CORNER },
  { id: 'cornerBR', pane: 'corners', label: 'Bottom right', type: 'choice', menu: true, def: 'desktop', options: CORNER },

  { id: 'keyHints', pane: 'keyboard', label: 'Show the shortcuts when I hold ⌘', type: 'switch', def: true, words: 'cheat sheet' },

  { id: 'volume', pane: 'sound', label: 'Volume', type: 'slider', def: 50, min: 0, max: 100, ends: ['Quiet', 'Loud'], words: 'audio' },
  { id: 'sounds', pane: 'sound', label: 'Play sounds for actions', type: 'switch', def: true, words: 'effects' },
  { id: 'quiet', pane: 'sound', label: 'Do not disturb', type: 'switch', def: false, words: 'focus notifications silence' },

  { id: 'userName', pane: 'about', label: 'Your name', type: 'text', def: LANG('Friend'), own: true },
  { id: 'brightness', label: 'Brightness', type: 'slider', def: 100, min: 30, max: 100, own: true },
  { id: 'wifi', label: 'Wi-Fi', type: 'switch', def: true, own: true },
  { id: 'bluetooth', label: 'Bluetooth', type: 'switch', def: false, own: true },
  { id: 'pins', type: 'list', def: ['files', 'apps', 'web', 'notes', 'write', 'calendar', 'pictures', 'draw', 'calculator', 'terminal', 'activity', 'settings'] },
  { id: 'widgetSpots', type: 'list', def: [['clock', 0], ['month', 1]] },
];

addHome(PANES, SCHEMA);
const DEF = Object.fromEntries(SCHEMA.map(s => [s.id, s.def]));
const now = { ...DEF, ...clean(system.load('settings')) };
const all = emitter(), one = {};
const keep = later(() => system.save('settings', changedOnly()), 200);

remoteOn('settings', v => { const next = { ...DEF, ...clean(v), desk: now.desk }; for (const s of SCHEMA) if (JSON.stringify(next[s.id]) !== JSON.stringify(now[s.id])) { now[s.id] = next[s.id]; one[s.id]?.emit(now[s.id]); all.emit(s.id, now[s.id]); } });
function changedOnly() { return Object.fromEntries(Object.entries(now).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(DEF[k]))); }

/** Lets through only settings we know, with values that fit. */
export function clean(from) {
  const out = {};
  for (const s of SCHEMA) {
    const v = from?.[s.id];
    if (v === undefined || v === null) continue;
    if (s.type === 'switch' && typeof v === 'boolean') out[s.id] = v;
    else if (s.type === 'slider' && Number.isFinite(v)) out[s.id] = Math.min(s.max, Math.max(s.min, v));
    else if (s.type === 'choice' && s.options.some(o => o[0] === v)) out[s.id] = v;
    else if (s.type === 'accent' && ACCENTS[v]) out[s.id] = v;
    else if (s.type === 'text' && typeof v === 'string') out[s.id] = v.slice(0, 40);
    else if (s.type === 'wallpaper' && typeof v === 'string' && /^[\w:-]{1,60}$/.test(v)) out[s.id] = v;
    else if (s.type === 'list' && Array.isArray(v) && v.length < 60) out[s.id] = v;
  }
  return out;
}

export const settings = {
  get: id => now[id],
  set(id, value) {
    if (JSON.stringify(now[id]) === JSON.stringify(value)) return;
    now[id] = value; keep();
    one[id]?.emit(value); all.emit(id, value);
  },
  flip(id) { settings.set(id, !now[id]); },
  on(id, fn, start) { const off = (one[id] ||= emitter()).on(fn); if (start) fn(now[id]); return off; },
  onAny: fn => all.on(fn),
  isDefault: () => !Object.keys(changedOnly()).length,
  reset() { for (const s of SCHEMA) settings.set(s.id, s.def); },
  /** A setup is plain text anyone can read, change and pass on. */
  toText() {
    const own = new Set(SCHEMA.filter(s => s.own).map(s => s.id));
    return JSON.stringify(Object.fromEntries(SCHEMA.filter(s => !own.has(s.id) && s.type !== 'list').map(s => [s.id, now[s.id]])), null, 2);
  },
  fromText(text) {
    let got; try { got = clean(JSON.parse(text)); } catch { return 0; }
    const own = new Set(SCHEMA.filter(s => s.own).map(s => s.id));
    const ids = Object.keys(got).filter(id => !own.has(id));
    for (const id of ids) settings.set(id, got[id]);
    return ids.length;
  },
};
