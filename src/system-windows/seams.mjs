// The few places where the shared desktop has to ask the style something.
// Each is an exact text in ANY OS (../system-mac/desktop), replaced while building. The build stops when one no longer
// fits. ANY OS can take them in as they are: with an empty style nothing changes there.
const useStyle = from => [from, `${from}\nimport { style } from '${'../core/style.js'}';`];
export const SEAMS = {
  'js/core/system.js': [
    [/VERSION = '[^']+'/, "VERSION = '%VERSION%'"],
    ["const KEY = 'ours:';", "const KEY = 'any-start:';"],
  ],
  'js/core/settings.js': [
    ["import { system } from './system.js';", "import { system } from './system.js';\nimport { shape } from './shape.js';"],
    ['export const PANES = [', 'export const PANES = shape.panes(['],
    ["glyph: 'info', tint: '#48566a' },\n];", "glyph: 'info', tint: '#48566a' },\n]);"],
    ['export const SCHEMA = [', 'export const SCHEMA = shape.settings(['],
    ["def: [['clock', 0], ['month', 1]] },\n];", "def: [['clock', 0], ['month', 1]] },\n]);"],
  ],
  'js/core/files.js': [
    ["root: 'This computer', home: 'Home'", "root: 'This PC', home: 'Home'"],
    ["trash: 'Trash' };", "trash: 'Bin' };"],
    ["done('Move to trash', before)", "done('Delete', before)"], ["done('Put back', before)", "done('Restore', before)"],
  ],
  'js/shell/wm.js': [
    useStyle("import { glyph } from '../art/glyphs.js';"),
    ['export function area() {', 'export function area() {\n  if (style.area) return style.area();'],
    ['    if (state) this.place(state); else this.placeNew(', '    style.dress?.(this, { grab });\n    if (state) this.place(state); else this.placeNew('],
    ["    this.el.classList.toggle('slim',", "    this.el.dataset.zone = this.full ? 'full' : this.zone || '';\n    this.el.classList.toggle('slim',"],
    ['if (!pairs.length) this.zone = null; touch();', 'if (!pairs.length) { this.zone = null; this.draw(); } touch();'],
    ['if (zone) this.tile(zone, true);', 'if (zone) { this.tile(zone, true); style.dropped?.(this, zone); }'],
    ['animate(this.el, pour(', 'animate(this.el, (style.pour || pour)(', 2],
    [": b ? 'bottom' : null;", ": b && !style.noBottom ? 'bottom' : null;"],
  ],
  'js/shell/panels.js': [
    ['function show(name, el, keys, onclose) {', 'export function show(name, el, keys, onclose) {'],
    ['When your browser takes a shortcut for itself, press ⌥ (Alt) in place of ⌘.', 'Your browser or computer keeps some of these for itself. Alt then stands in for the Start key, and Ctrl+Alt with an arrow.'],
  ],
  'js/shell/find.js': [
    ['function results(q, kind) {', 'export function results(q, kind) {'],
    ['Return copies it again', 'Enter copies it again'], ["sub: 'Return copies it'", "sub: 'Enter copies it'"], ["'On. Return turns it off' : 'Off. Return turns it on'", "'On. Enter turns it off' : 'Off. Enter turns it on'"],
  ],
  'js/shell/desktop.js': [
    useStyle("import { shell } from './shell.js';"),
    ["  else wm.open(app || (n.kind === 'image'", "  else if (!app && style.runs?.(n.name)) return;\n  else wm.open(app || (n.kind === 'image'"],
    ["    else shell.note(`“${f.name}” didn’t come in`", "    else if (!style.runs?.(f.name)) shell.note(`“${f.name}” didn’t come in`"],
    ['is in the trash`, \'Put it back to open it.\', \'files\', { acts: [[\'Put back\'', 'is in the bin`, \'Restore it to open it.\', \'files\', { acts: [[\'Restore\''],
    ['Empty the trash or remove', 'Empty the bin or remove'],
    ["'Change wallpaper…'", "'Change background…'"], ["{ t: 'Desktop settings…', run: () => wm.open('settings', 'dock') }", "{ t: 'Taskbar settings…', run: () => wm.open('settings', 'dock') }, { t: 'Open in Terminal', run: () => wm.open('terminal') }"],
  ],
  'js/shell/overview.js': [["'Open an app from the dock.'", "'Open an app from Start.'"]],
  'js/ui/fileview.js': [
    // A real disk is larger than a browser's
    [': `${(n / 1e6).toFixed(1)} MB`', ': n < 1e9 ? `${(n / 1e6).toFixed(1)} MB` : `${(n / 1e9).toFixed(1)} GB`'],
    ['The trash is empty', 'The bin is empty'],
    ["'Formatted text' : 'Text';", "'Formatted text' : /\\.(exe|msi)$/i.test(n.name) ? 'Program' : n.kind === 'file' ? 'File' : 'Text';"],
    ['Drop files here, or press ⇧⌘N for a new folder.', 'Drop files here, or press Ctrl+Shift+N for a new folder.'],
    ["ghost.classList.toggle('copying', ev.altKey)", "ghost.classList.toggle('copying', ev.altKey || ev.ctrlKey)"],
    ['target(ev)?._drop?.(ids, ev.altKey)', 'target(ev)?._drop?.(ids, ev.altKey || ev.ctrlKey)'],
  ],
  'js/art/glyphs.js': [
    // ANY OS is one hexagon now, the flower of seven is ANY network. Goes when the shared desktop has the new sign too
    ['/** A hexagon with soft corners, flat side up, as path text. The ANY sign and its icon are both made of it. */\nexport function hexagon(x, y, r, soft = r * .24) {\n  const at = k => [x + r * Math.cos(k * Math.PI / 3), y + r * Math.sin(k * Math.PI / 3)], f = n => +n.toFixed(2);\n', '/** A hexagon with soft corners, as path text: flat side up, or with turn = .5 standing on its point. */\nexport function hexagon(x, y, r, soft = r * .24, turn = 0) {\n  const at = k => [x + r * Math.cos((k + turn) * Math.PI / 3), y + r * Math.sin((k + turn) * Math.PI / 3)], f = n => +n.toFixed(2);\n'],
    ['// Our sign: six cells of the ANY network with one in the middle, the computer that holds them.\nexport const LOGO = around(12, 12, 7.7).map(([x, y]) => hexagon(x, y, 3.85)).join(\'\') + hexagon(12, 12, 3.85);\n', '/** Our sign: one cell of the ANY network, standing on its point. */\nexport const sign = (x, y, r) => hexagon(x, y, r, r * .22, .5);\nexport const LOGO = sign(12, 12, 11);\n'],['const P = {', 'export const P = {']],
  'js/art/app-icons.js': [
    ['const ICONS = {', 'export const ICONS = {'], ['const THINGS = {', 'export const THINGS = {'],
    ["const kind = node.kind === 'folder' ? 'folder' :", "const kind = THINGS[node.id] ? node.id : node.kind === 'folder' ? 'folder' :"],
    ["e = kind === 'folder' ? ''", "e = node.kind === 'folder' ? ''"],
    ['const made = new Map();\nconst address', 'export const paint = { solid, plate, pen, soft, shade, fill, letters, rr, disc, line2, free: art => free(art) };\nconst made = new Map();\nconst address'],
  ],
  'js/apps/terminal.js': [
    useStyle("import { shell } from '../shell/shell.js';"),
    ['sh = makeShell({ clear: () => fill(out), exit: () => win.close() });', 'sh = (style.shell || (s => s))(makeShell({ clear: () => fill(out), exit: () => win.close() }));'],
    ["h('span', '$')", "h('span', style.prompt ?? '$')"], ["' $ '", "(style.prompt ?? ' $') + ' '", 2],
    ["title: '~', right", 'title: sh.where, right'],
  ],
  'js/apps/notes.js': [['Press ⌘N', 'Press Ctrl+N'], ['Turn on dark in Controls', 'Turn on dark in Quick settings']],
  'js/apps/web.js': [["text.startsWith('/') || text.startsWith('~')", "text.startsWith('/') || text.startsWith('~') || /^[a-z]:\\\\/i.test(text)"]],
  'js/apps/write.js': [["|| 'the trash'}", "|| 'the bin'}"]],
  'js/apps/activity.js': [["`Quit ${app.name}?`, text: 'Force quit closes it at once, and text that isn’t saved is lost.', yes: 'Quit', more: 'Force quit'", "`End ${app.name}?`, text: 'Force it to end closes it at once, and text that isn’t saved is lost.', yes: 'End', more: 'Force it to end'"], ["button('Quit app', stop)", "button('End app', stop)"]],
  'js/apps/settings-app.js': [
    ["isMac ? 'Your browser keeps some ⌘ shortcuts for itself. Press ⌥ in place of ⌘ and they work.' : 'Ctrl stands for the Mac’s ⌘. Your browser keeps some Ctrl shortcuts for itself. Press Alt in place of Ctrl and they work.'", "`The Start key is the one with ${isMac ? '⌘' : 'a logo'} on it, beside Alt. Your browser or computer keeps some shortcuts for itself. Alt then stands in for the Start key, and Ctrl+Alt with an arrow.`"],
  ],
};
