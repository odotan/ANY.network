// Welcome: what to try first, what is better here, and what is still missing.
import { h, fill } from '../core/dom.js';
import { system, NAME, VERSION, isMac } from '../core/system.js';
import { label } from '../core/keys.js';
import { settings } from '../core/settings.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { button, seg } from '../ui/parts.js';
import { defineApp, wm } from '../shell/wm.js';
import { shell } from '../shell/shell.js';
import { tips } from '../shell/tips.js';
import { home, canWhole } from '../core/home.js';
const alt = isMac ? '⌥' : 'Alt';
const PAGES = {
  try: [['find', `Press ${label('⌘Space')} or ${alt}${isMac ? ' ' : '+'}Space`, 'Apps, files, sums, and every menu command.', () => shell.find()], ['windows', 'Drag a window to an edge', 'It fills half the screen. A corner gives a quarter.'], ['eye', 'Pick a file and press Space', 'You see inside without opening it.', () => wm.open('files', 'documents')], ['desk', 'See every window at once', 'Desktops along the top. Drag windows between them.', () => shell.overview()], ['look', 'Slide the glass', 'From clear to solid, in Controls at the top right.', () => shell.controls()], ['code', 'Open the code of any app', 'It is in the app’s own menu: See how it’s made.']],
  better: [['computer', 'Meant for any computer', 'Golden Gate leaves every Intel Mac behind. This is being built for Intel Macs, M chips and PCs.'], ['find', 'Search runs the menus', 'Type part of any command and press Return.'], ['copy', 'Cut and paste files', 'Cut moves them. Undo works for everything you do with files.'], ['windows', 'See windows from the dock', 'Rest on an app for small live pictures of its windows.'], ['dock', 'Tiled windows move together', 'Resize one and its neighbor follows.'], ['share', 'Share your whole setup', 'It is a short text. A friend pastes it and has your look.'], ['code', 'Nothing is hidden', 'Every app shows its own code.']],
  missing: system.real ? [['computer', 'Putting it on the computer’s own disk', 'For now it starts from a USB stick or in a virtual machine.'], ['lock', 'Your name and password', 'It opens by itself, with nothing to sign in to.'], ['get', 'An app store', 'Firefox and the Linux apps that come with it are here.'], ['get', 'Apps made for a Mac', 'Being looked at. Few with windows open yet.']] : [['wire', 'It runs in your browser for now', 'The real system comes next, from the same code.'], ['wifi', 'Wi-Fi and Bluetooth', 'The switches are here, but they can’t reach your radios from a browser.'], ['picture', 'Other sites inside Web', 'Browsers don’t allow it, so they open in a new tab.'], ['get', 'Real apps', 'Linux apps come with the real system, and some Mac apps after that.'], ['keyboard', 'Some shortcuts', `Your browser keeps a few for itself. ${alt} works in place of ${isMac ? '⌘' : 'Ctrl'}.`]],
};
function open(win) {
  let at = 'try'; const list = h('div.wel-list');
  const draw = () => fill(list, tips(at, PAGES[at]).map(([g, t, s, run]) => h(run ? 'button.wel-row' : 'div.wel-row', run ? { type: 'button', onclick: run } : {}, h('i', glyph(g)), h('span', h('b', t), h('small', s)), run && glyph('fwd'))));
  win.set({ see: true, flat: true, title: '', right: [], body: h('div.wel', h('div.wel-top', h('span.ic', appIcon('welcome')), h('h1', `This is ${NAME}`), h('p', 'It works the way you already know, on any computer.')), h('div.wel-seg', seg([['try', 'Try this'], ['better', 'What’s better'], ['missing', 'Still missing']], at, v => { at = v; draw(); }, 'Pages')), list, h('div.wel-foot', h('small', `${NAME} ${VERSION}`), !system.real && canWhole() && button('Use the whole screen', () => system.fullScreen(true)), button('Start', () => win.close(), 'main'))) }); draw(); const off = home?.onState(draw); win.onclose = () => off?.();
}
defineApp({ id: 'welcome', name: 'Welcome', source: 'welcome.js', size: [520, 620], min: [340, 420], single: true, about: 'What to try first.', words: 'help start tour', open });
