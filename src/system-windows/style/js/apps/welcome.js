// Welcome: what to try first, what is better here, and what is still missing.
import { h, fill } from '../core/dom.js';
import { system, NAME, VERSION, isMac } from '../core/system.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { button, seg } from '../ui/parts.js';
import { defineApp, wm } from '../shell/wm.js';
import { shell } from '../shell/shell.js';
const later = fn => () => setTimeout(fn);
const PAGES = {
  try: [['find', 'Open Start and type', 'Apps, files, settings, even a sum. No need to press the field first.', later(() => shell.find())], ['windows', 'Drag a window to the left edge', 'It fills half the screen, and the others are offered for the right.'], ['maxi', 'Rest on the Maximize button', 'Six layouts to snap a window into.', later(() => wm.active?.tileMenu())], ['folder', 'Look around in Files', 'Press the empty part of the address and type one.', () => wm.open('files')], ['views', 'See every window at once', 'Desktops along the top. Drag windows between them.', later(() => shell.overview())], ['code', 'Open the code of any app', 'In its Help menu: See how it’s made.']],
  better: [['computer', 'Meant for the computer you have', 'No list of approved processors. It is being built for PCs, Intel Macs and M chips.'], ['eye', 'No ads, and nothing to sign in to', 'Start shows your own apps and files, and that is all.'], ['find', 'Search runs the menus', 'Type part of any command and press Enter.'], ['undo', 'Undo for every file change', 'Move, rename, copy and delete can all be taken back.'], ['share', 'Share your whole setup', 'It is a short text. A friend pastes it and has your look.'], ['code', 'Nothing is hidden', 'Every app shows its own code.']],
  missing: system.real ? [['computer', 'Putting it on the computer’s own disk', 'For now it starts from a USB stick or in a virtual machine.'], ['get', 'Every Windows program', 'Many open with a double-click. Press here for which.', () => wm.open('programs')], ['lock', 'Your name and password', 'It opens by itself, with nothing to sign in to.'], ['get', 'An app store', 'Firefox and the Linux apps that come with it are here.']] : [['wire', 'It runs in your browser for now', 'The real system comes from the same code.'], ['get', 'Opening Windows programs', 'That needs the real system. Press here for what works there.', () => wm.open('programs')], ['wifi', 'Wi-Fi and Bluetooth', 'The switches are here, but they can’t reach your radios from a browser.'], ['picture', 'Other sites inside Web', 'Browsers don’t allow it, so they open in a new tab.'], ['keyboard', 'Some shortcuts', `Your browser and computer keep a few. Alt stands in for the Start key${isMac ? ', and on a Mac ⌘ is the Start key' : ''}.`]],
};
function open(win) {
  let at = 'try'; const list = h('div.wel-list');
  const draw = () => fill(list, PAGES[at].map(([g, t, s, run]) => h(run ? 'button.wel-row' : 'div.wel-row', run ? { type: 'button', onclick: run } : {}, h('i', glyph(g)), h('span', h('b', t), h('small', s)), run && glyph('fwd'))));
  win.set({ title: 'Welcome', body: h('div.wel', h('div.wel-top', h('span.ic', appIcon('welcome')), h('div', h('h1', `This is ${NAME}`), h('p', 'With a Start button, a taskbar and your windows where you expect them.'))), h('div.wel-seg', seg([['try', 'Try this'], ['better', 'What’s better'], ['missing', 'Still missing']], at, v => { at = v; draw(); }, 'Pages')), list, h('div.wel-foot', h('small', `Version ${VERSION}`), !system.real && button('Use the whole screen', () => system.fullScreen(true)), button('Start', () => win.close(), 'main'))) }); draw();
}
defineApp({ id: 'welcome', name: 'Welcome', source: 'welcome.js', size: [560, 600], min: [340, 420], single: true, about: 'What to try first.', words: 'help start tour', open });
