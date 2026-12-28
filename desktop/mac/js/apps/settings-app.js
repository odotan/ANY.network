// Settings: drawn from the one list in core/settings.js.
import { h, fill } from '../core/dom.js';
import { settings, SCHEMA, PANES, ACCENTS } from '../core/settings.js';
import { files } from '../core/files.js';
import { system, NAME, VERSION, PREVIEW, isMac } from '../core/system.js';
import { label } from '../core/keys.js';
import { glyph } from '../art/glyphs.js';
import { appIcon } from '../art/app-icons.js';
import { WALLPAPERS, art, pictureSrc } from '../art/wallpapers.js';
import { button, seg, toggle, slider, pick, search, tool, tools } from '../ui/parts.js';
import { ask } from '../ui/dialog.js';
import { defineApp, wm } from '../shell/wm.js';
import { commands, GLOBAL } from '../shell/bar.js';
import { isDark } from '../shell/panels.js';
import { score } from '../shell/find.js';
import { shell } from '../shell/shell.js';
import { homePane } from './home-pane.js';
import { home } from '../core/home.js';

/** One setting, as a line with its control. It follows the setting when it changes elsewhere. */
function control(s, offs) {
  const now = settings.get(s.id), set = v => settings.set(s.id, v), follow = el => { offs.push(settings.on(s.id, v => el.set(v))); return el; };
  if (s.type === 'switch') return follow(toggle(now, set, s.label));
  if (s.type === 'choice') return follow(s.menu ? pick(s.options, now, set, s.label) : seg(s.options, now, set, s.label));
  if (s.type === 'slider') return follow(slider({ ...s, value: now, onslide: set }));
  if (s.type === 'accent') { const el = h('div.dots', { role: 'radiogroup', 'aria-label': s.label }); el.set = v => fill(el, Object.entries(ACCENTS).map(([k, c]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(k === v), title: k[0].toUpperCase() + k.slice(1), 'aria-label': k, style: { background: c }, onclick: () => set(k) }))); el.set(now); return follow(el); }
  if (s.type === 'text') { const i = h('input', { value: now, 'aria-label': s.label, maxLength: 40, onchange: () => set(i.value.trim() || s.def) }); i.set = v => { i.value = v; }; offs.push(settings.on(s.id, i.set)); return h('span.field', i); }
  if (s.type === 'wallpaper') { const el = h('div.walls'); const mine = () => files.all().filter(n => n.kind === 'image' && !n.data.startsWith('art:')); el.set = v => fill(el, Object.entries(WALLPAPERS).map(([k, [name]]) => h('button', { type: 'button', 'aria-pressed': String(k === v), onclick: () => set(k) }, h('span', h('img', { src: art(k, false), alt: '' }), h('img', { src: art(k, true), alt: '' })), name)), mine().map(n => h('button', { type: 'button', 'aria-pressed': String('file:' + n.id === v), onclick: () => set('file:' + n.id) }, h('span', h('img', { src: pictureSrc(n.data), alt: '' })), n.name))); el.set(now); return follow(el); }
  return null;
}
const line = (s, offs) => { const wide = ['wallpaper'].includes(s.type); return h('div.set-row', { class: wide ? 'wide' : '' }, h('span', s.label, s.note && h('small', s.note)), control(s, offs)); };
const card = (...k) => h('div.set-card', k);

const EXTRA = {
  home: homePane,
  look: () => [h('p.set-note', 'Light and dark also change the wallpaper: every picture has a day and a night.')],
  wallpaper: () => [h('p.set-note', 'Drop a picture from your computer onto the desktop and it shows up here too.')],
  keyboard: () => [card(h('div.keys-table', [...GLOBAL, ...commands()].filter((c, i, l) => c.k && l.findIndex(x => x.k === c.k && x.t === c.t) === i).map(c => h('p', h('span', c.t), h('kbd', label(c.k)))))), h('p.set-note', isMac ? 'Your browser keeps some ⌘ shortcuts for itself. Press ⌥ in place of ⌘ and they work.' : 'Ctrl stands for the Mac’s ⌘. Your browser keeps some Ctrl shortcuts for itself. Press Alt in place of Ctrl and they work.')],
  share: () => {
    const box = h('textarea.setup', { 'aria-label': 'Setup', spellcheck: false, value: settings.toText() }); settings.onAny(() => { if (box.isConnected && document.activeElement !== box) box.value = settings.toText(); });
    return [h('p.set-note', 'Your whole look and every choice, as text anyone can read. Send it to a friend, or paste theirs here. Your name and files are not in it.'), card(box, h('div.set-row', button('Copy my setup', async () => { await system.copyText(settings.toText()); shell.note('Copied', 'Paste it to anyone who uses ' + NAME + '.', 'settings', { brief: true }); }, 'main'), button('Use this text', () => { const n = settings.fromText(box.value); shell.note(n ? 'Setup in use' : 'That isn’t a setup', n ? `${n} settings read.` : 'It should start with { and end with }.', 'settings', { brief: true }); }), button('Back to how it came', async () => { if (await ask({ icon: 'settings', title: 'Put every setting back?', text: 'Your files and notes stay.', yes: 'Put back' })) settings.reset(); })))];
  },
  about: () => [h('div.about', h('span.ic', appIcon('welcome')), h('h2', NAME), h('p', `Version ${VERSION}`), h('p.set-note', 'One of the ANY family. It belongs to everyone who uses it.')), card(h('div.set-row', h('span', 'Runs on'), h('span', home ? `Your browser, ANY OS desktop ${home.version}` : PREVIEW ? 'Your browser, as a preview' : 'Linux')), h('div.set-row', h('span', 'Screen'), h('span', `${innerWidth} by ${innerHeight}`)), h('div.set-row', h('span', 'Kept in this browser'), h('span', system.keeps ? `${files.all().length} files` : 'Not possible here'))), card(h('div.set-row', h('span', 'Start over', h('small', home ? 'Erases your files, notes and settings here, and in the mailbox if you have a phrase.' : 'Erases the files, notes and settings of this preview.')), button('Erase everything…', async () => { if (await ask({ icon: 'settings', title: home ? 'Erase your whole desktop?' : 'Erase everything in this preview?', text: 'All files, notes, drawings and settings go away. You can’t undo this.', yes: 'Erase', risk: true })) { wm.saveNow = files.saveNow = () => {}; system.eraseAll(); system.restart(); } }, 'risk')))],
};
function open(win, arg) {
  let at = PANES.some(p => p.id === arg) ? arg : PANES[0].id, offs = [], q = '';
  const side = h('div'), body = h('div.set'), box = search('Search', v => { q = v; draw(); });
  const fromList = () => PANES.map(p => ({ p, s: q ? Math.max(score(p.name, q), ...SCHEMA.filter(s => s.pane === p.id).map(s => Math.max(score(s.label, q), score(s.words || '', q)))) : 1 })).filter(x => x.s > 0);
  function draw() {
    const l = fromList(); if (q && l.length && !l.some(x => x.p.id === at)) at = l[0].p.id;
    fill(side, l.map(({ p }) => h('button.side-row.set-side', { type: 'button', class: p.id === at ? 'at' : '', onclick: () => { at = p.id; win.el.classList.remove('side-open'); draw(); } }, h('i', { style: { background: p.tint } }, glyph(p.glyph)), h('span', p.name))));
    offs.forEach(f => f()); offs = []; const list = SCHEMA.filter(s => s.pane === at);
    fill(body, list.length > 0 && at !== 'about' && card(list.map(s => line(s, offs))), EXTRA[at]?.(), at === 'about' && card(list.map(s => line(s, offs)))); body.scrollTop = 0;
    win.set({ title: PANES.find(p => p.id === at).name });
  }
  win.set({ side: [box, h('div', { style: { height: '10px' } }), side], left: innerWidth < 700 && tools(tool('side', 'All settings', () => win.el.classList.toggle('side-open'))), right: [], body, scroll: body });
  Object.assign(win, { onarg: a => { if (PANES.some(p => p.id === a)) { at = a; q = box.input.value = ''; draw(); } }, save: () => at, onclose: () => offs.forEach(f => f()), box }); draw();
}
defineApp({ id: 'settings', name: 'Settings', source: 'settings-app.js', size: [740, 540], min: [440, 340], best: [820, 900], single: true, about: 'Everything you can change, in one place.', words: 'preferences options system control panel', open,
  menus: win => ({ View: [{ t: 'Search settings', k: '⌘F', off: !win, run: () => win.box.input.focus() }, '-', ...PANES.map(p => ({ t: p.name, run: () => wm.open('settings', p.id) }))] }) });
