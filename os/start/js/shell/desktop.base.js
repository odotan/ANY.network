// The desktop itself: wallpaper, files on it, peeking, opening files, screen corners.
import { h, $, fill, animate, onContext } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { files } from '../core/files.js';
import { onKeys, matches } from '../core/keys.js';
import { system } from '../core/system.js';
import { FileView, when, sizeText, kindName } from '../ui/fileview.js';
import { ask } from '../ui/dialog.js';
import { button, tool } from '../ui/parts.js';
import { glass } from '../ui/glass.js';
import { art, pictureSrc } from '../art/wallpapers.js';
import { fileIcon } from './find.js';
import { wm } from './wm.js';
import { isDark, widgetMenu } from './panels.js';
import { shell } from './shell.js';
import { home, homeItems } from '../core/home.js';
import { bringIn, dropped, pickFiles, saveOut } from '../core/bring.js';
import { show } from '../apps/viewer.js';
import { style } from '../core/style.js';

let recent = system.load('recent') || [];
shell.recent = () => recent;
shell.openFile = (id, app) => {
  const n = files.get(id); if (!n) return;
  if (n.kind !== 'folder') { recent = [id, ...recent.filter(x => x !== id)].slice(0, 10); system.save('recent', recent); }
  if (files.isIn(id, 'trash') && id !== 'trash') { shell.note(`“${n.name}” is in the bin`, 'Restore it to open it.', 'files', { acts: [['Restore', () => files.putBack([id])]] }); return; }
  if (n.kind === 'folder') wm.open('files', id);
  else if (!app && style.runs?.(n.name)) return;
  else wm.open(app || (n.kind === 'image' ? 'pictures' : n.kind === 'file' ? 'viewer' : /\.html?$/i.test(n.name) ? 'web' : 'write'), { file: id });
};
/** What is inside a file, to look at. */
function inside(n) {
  if (n.kind === 'image') return h('img', { src: pictureSrc(n.data), alt: n.name });
  if (n.kind === 'folder') return h('div.big', h('span.ic', fileIcon(n)), h('b', n.name), h('span', `${files.in(n.id).length} items`));
  if (n.kind === 'file') return h('div.view', show(n));
  return h('pre.can-select', n.data);
}
let peeking;
shell.peek = (ids, view) => {
  if (peeking) return peeking();
  let list = ids.length > 1 ? ids : view ? view.items.map(n => n.id) : ids, at = Math.max(0, list.indexOf(ids[0]));
  const el = glass(h('div.peekview', { role: 'dialog', 'aria-label': 'Peek' }));
  const draw = () => { const n = files.get(list[at]); fill(el, h('div.peek-top', tool('x', 'Close', () => peeking()), tool('back', 'Previous', () => step(-1), { disabled: at === 0 }), tool('fwd', 'Next', () => step(1), { disabled: at === list.length - 1 }), h('b', n.name), button('Open', () => { peeking(); shell.openFile(n.id); })), h('div.peek-in', inside(n))); };
  const step = d => { const j = at + d; if (j < 0 || j >= list.length) return; at = j; if (view && ids.length === 1) { view.pick([list[at]]); view.see(); } draw(); };
  draw(); $('#over').append(el); animate(el, [{ opacity: 0, scale: .8 }, { opacity: 1, scale: 1 }], { duration: 180 });
  const off = onKeys(e => { if (e.key === ' ' || e.key === 'Escape' || matches(e, '⌘Y')) peeking(); else if (/^Arrow(Right|Down)$/.test(e.key)) step(1); else if (/^Arrow(Left|Up)$/.test(e.key)) step(-1); else if (e.key === 'Enter') { peeking(); shell.openFile(list[at]); } else return false; return true; });
  const outside = e => { if (!el.contains(e.target)) peeking?.(); };
  setTimeout(() => addEventListener('pointerdown', outside, true));
  peeking = () => { peeking = null; off(); removeEventListener('pointerdown', outside, true); animate(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: .85 }], { duration: 130 }).then(() => el.remove()); };
};
shell.info = id => {
  const n = files.get(id), row = (a, b) => h('p', { style: { display: 'flex', 'justify-content': 'space-between', gap: '16px', margin: '2px 0', 'text-align': 'left' } }, h('span', { style: { color: 'var(--ink-2)' } }, a), h('span.can-select', b));
  ask({ icon: 'files', title: n.name, no: null, yes: 'Done', sound: false, body: h('div', { style: { width: '100%' } }, row('Kind', kindName(n)), row('Size', n.kind === 'folder' ? `${sizeText(files.size(id))}, ${files.in(id).length} items` : sizeText(files.size(id))), row('Where', files.path(n.parent || 'root') || '/'), row('Made', when(n.made)), row('Changed', when(n.changed)), n.tags.length > 0 && row('Tags', n.tags.join(', '))) });
};

/** Files dropped in from the real computer. Big pictures are made smaller so they can be kept. */
async function bring(list, folder) {
  if (home) return bringIn(list, folder);
  let n = 0;
  for (const f of [...list].slice(0, 40)) {
    if (/^image\//.test(f.type)) { const data = await shrink(f); if (data) { files.add(folder, { name: f.name, kind: 'image', data }); n++; } }
    else if (f.size < 400000 && (/^text\//.test(f.type) || /\.(txt|md|csv|json|js|css|html?|py|c|h|sh|yml|xml|svg)$/i.test(f.name))) { files.add(folder, { name: f.name, kind: 'text', data: await f.text() }); n++; }
    else if (!style.runs?.(f.name)) shell.note(`“${f.name}” didn’t come in`, 'This preview takes pictures and text files.', 'files');
  }
  if (n) shell.note(n === 1 ? '1 file came in' : `${n} files came in`, `They are in ${files.get(folder).name}.`, 'files', { brief: true });
}
function shrink(file) {
  return new Promise(done => { const url = URL.createObjectURL(file), img = new Image(); img.onload = () => { const k = Math.min(1, 1400 / Math.max(img.width, img.height)), c = h('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); done(c.toDataURL(file.type === 'image/png' && file.size < 300000 ? 'image/png' : 'image/jpeg', .84)); }; img.onerror = () => done(null); img.src = url; });
}

export let deskView;
export function startDesktop() {
  const img = h('img', { alt: '' }); $('#wall').append(img);
  const paint = () => { const w = settings.get('wallpaper'), f = w.startsWith('file:') && files.get(w.slice(5)); img.src = f ? pictureSrc(f.data) : art(w, isDark()); };
  settings.on('wallpaper', paint); settings.on('mode', () => setTimeout(paint)); shell.paintWall = paint; paint();

  deskView = new FileView({ folder: () => 'desktop', desk: true, open: n => shell.openFile(n.id) });
  deskView.more = () => ['-', home && { t: 'Bring files in…', run: () => pickFiles('desktop') }, ...homeItems(), '-', { t: 'Change background…', run: () => wm.open('settings', 'wallpaper') }, widgetMenu(), { t: 'Taskbar settings…', run: () => wm.open('settings', 'dock') }, { t: 'Open in Terminal', run: () => wm.open('terminal') }];
  $('#desk').append(deskView.el, h('div', { id: 'deskwidgets' }));
  deskView.el.addEventListener('pointerdown', () => { if (wm.isAway) wm.backFromAway(); wm.blur(); });
  settings.on('deskIcons', v => deskView.el.classList.toggle('bare', !v), true);

  addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  addEventListener('drop', e => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); const t = e.target.closest?.('[data-drop]'), to = t?._folder?.() || 'desktop'; bring(home ? dropped(e.dataTransfer) : e.dataTransfer.files, to === 'trash' || to === 'root' ? 'desktop' : to); });
  files.full = () => { files.full = null; shell.note('This browser’s storage is full', 'New changes last until you close this page. Empty the bin or remove some pictures.', 'files'); };

  corners(); edges();
}
/** Push the pointer into a corner of the screen to do what Settings says. */
function corners() {
  const act = { overview: () => shell.overview(), desktop: wm.toDesktop, apps: () => shell.apps(), notices: () => shell.notices(), find: () => shell.find(), lock: () => shell.lock() };
  let was = null;
  addEventListener('pointermove', e => { if (e.pointerType === 'touch' || e.buttons) return; const x = e.clientX, y = e.clientY, c = (y <= 1 ? 'T' : y >= innerHeight - 2 ? 'B' : '') + (x <= 1 ? 'L' : x >= innerWidth - 2 ? 'R' : ''); if (c.length === 2) { if (was !== c) { was = c; act[settings.get('corner' + c)]?.(); } } else was = null; });
}
/** Brings back a hidden dock or menu bar when the pointer is at its edge. */
function edges() {
  const root = document.body.classList;
  settings.on('barHide', v => root.toggle('bar-hide', v), true);
  addEventListener('pointermove', e => {
    const side = settings.get('dockSide'), near = { bottom: innerHeight - e.clientY, left: e.clientX, right: innerWidth - e.clientX }[side], keep = settings.get('dockSize') + 30;
    root.toggle('dock-out', near <= 2 || (root.contains('dock-out') && near < keep));
    root.toggle('bar-out', e.clientY <= 1 || (root.contains('bar-out') && e.clientY < 34) || !!document.querySelector('.bar-title.at'));
  });
}
