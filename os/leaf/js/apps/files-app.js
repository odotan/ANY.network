// Files: finding, sorting and moving everything you keep.
import { h, fill } from '../core/dom.js';
import { files, TAGS } from '../core/files.js';
import { glyph } from '../art/glyphs.js';
import { tool, tools, search, button } from '../ui/parts.js';
import { FileView, dragFiles, kindName, sizeText, when } from '../ui/fileview.js';
import { fileIcon } from '../shell/find.js';
import { emptyTrash } from '../shell/dock.js';
import { defineApp, wm } from '../shell/wm.js';
import { deskView } from '../shell/desktop.js';
import { shell } from '../shell/shell.js';
import { system } from '../core/system.js';

const PLACES = [['recent', 'Recent', 'clock'], ['desktop', 'Desktop', 'desk'], ['documents', 'Documents', 'file'], ['downloads', 'Downloads', 'get'], ['pictures', 'Pictures', 'picture'], ['shared', 'Shared', 'group']];
let mode = system.load('filesView') || 'icons';

function open(win, arg) {
  let at = typeof arg === 'string' && (files.get(arg) || arg === 'recent' || arg.startsWith('tag:')) ? arg : 'home', back = [], ahead = [], query = '', ready = false;
  const virtual = () => at === 'recent' || at.startsWith('tag:') || !!query;
  const list = () => query ? files.all().filter(n => n.name.toLowerCase().includes(query.toLowerCase()) && (['home', 'root', 'recent'].includes(at) || at.startsWith('tag:') || files.isIn(n.id, at))) : at === 'recent' ? files.all().filter(n => n.kind !== 'folder').sort((a, b) => b.changed - a.changed).slice(0, 20) : at.startsWith('tag:') ? files.all().filter(n => n.tags.includes(at.slice(4))) : files.in(at);
  const view = win.view = new FileView({ folder: () => virtual() ? null : at, list, mode, open: n => n.kind === 'folder' && !files.isIn(n.id, 'trash') ? go(n.id) : shell.openFile(n.id), onselect: () => ready && drawFoot() });
  const side = h('div'), foot = h('div.crumbs'), body = h('div', { style: { flex: 1, display: 'flex', 'flex-direction': 'column', 'min-height': 0 } }), cols = h('div.cols-view');
  const bBack = tool('back', 'Back', () => { ahead.push(at); show(back.pop()); }, { keys: '⌘[' }), bFwd = tool('fwd', 'Forward', () => { back.push(at); show(ahead.pop()); }, { keys: '⌘]' });
  const views = { icons: tool('icons', 'Icons', () => setMode('icons'), { keys: '⌘1' }), list: tool('list', 'List', () => setMode('list'), { keys: '⌘2' }), columns: tool('columns', 'Columns', () => setMode('columns'), { keys: '⌘3' }) };
  const find = search('Search', q => { query = q; draw(); });
  const name = () => query ? `“${query}”` : at === 'recent' ? 'Recent' : at.startsWith('tag:') ? at.slice(4) : files.get(at)?.name || 'Home';

  ready = true;
  function go(id) { if (id === at) return; back.push(at); ahead = []; show(id); }
  function show(id) { at = files.get(id) || id === 'recent' || id?.startsWith('tag:') ? id : 'home'; query = find.input.value = ''; view.sel.clear(); draw(); }
  function setMode(m) { mode = m; system.save('filesView', m); draw(); }
  function draw() {
    for (const [k, b] of Object.entries(views)) b.classList.toggle('on', k === mode);
    bBack.disabled = !back.length; bFwd.disabled = !ahead.length;
    const row = (id, t, g, tint) => { const b = h('button.side-row', { type: 'button', class: at === id && !query ? 'at' : '', style: tint ? { '--tint': tint } : {}, onclick: () => { go(id); win.el.classList.remove('side-open'); } }, g, h('span', t)); if (files.get(id)) { b.dataset.drop = ''; b._drop = (ids, copy) => copy ? files.copy(ids, id) : files.move(ids, id); b._folder = () => id; } return b; };
    fill(side, h('div.side-head', 'Favorites'), PLACES.map(([id, t, g]) => row(id, t, glyph(g))), h('div.side-head', 'Places'), row('home', 'Home', glyph('home')), row('root', 'This computer', glyph('computer')), row('trash', 'Trash', glyph('bin')),
      h('div.side-head', 'Tags'), Object.entries(TAGS).map(([t, c]) => row('tag:' + t, t, h('i', { style: { width: '11px', height: '11px', 'border-radius': '50%', background: c, margin: '0 3px', flex: 'none' } }))));
    if (mode === 'columns' && !virtual()) { drawCols(); fill(body, cols); } else { view.mode = mode === 'columns' ? 'list' : mode; view.draw(); fill(body, view.el, at === 'trash' && files.in('trash').length > 0 && h('div.crumbs', 'Things here are kept until you erase them.', h('span.right', button('Empty trash', emptyTrash)))); }
    win.set({ title: name() }); drawFoot();
  }
  function drawFoot() {
    const ids = view.ids, n = view.items?.length || 0;
    fill(foot, !virtual() && files.chain(at).slice(1).map((c, i) => [i > 0 && glyph('fwd'), h('button', { type: 'button', onclick: () => go(c.id) }, c.name)]), h('span.right', ids.length ? `${ids.length} of ${n} picked, ${sizeText(ids.reduce((s, id) => s + files.size(id), 0))}` : `${n} ${n === 1 ? 'item' : 'items'}`));
  }
  /** Columns: each folder opens to the right of the one it is in. */
  function drawCols() {
    const chain = files.chain(at).slice(1), picked = view.ids.length === 1 && files.get(view.ids[0]);
    view.items = files.in(at);
    fill(cols, chain.map((c, i) => { const col = h('div.col', { data: { drop: '' } }, files.in(c.id).sort((a, b) => (b.kind === 'folder') - (a.kind === 'folder') || a.name.localeCompare(b.name)).map(n => { const r = h('button.crow', { type: 'button', data: { file: n.id }, class: view.sel.has(n.id) ? 'sel' : chain[i + 1]?.id === n.id ? 'path' : '', onpointerdown: e => e.button === 0 && e.pointerType !== 'touch' && dragFiles(e, [n.id]), onclick: () => { if (n.kind === 'folder') { go(n.id); } else { if (c.id !== at) { back.push(at); at = c.id; } view.sel = new Set([n.id]); draw(); } }, ondblclick: () => n.kind !== 'folder' && shell.openFile(n.id) }, h('span.fic', fileIcon(n)), h('span', n.name), n.kind === 'folder' && glyph('fwd')); if (n.kind === 'folder') { r.dataset.drop = ''; r._drop = ids => files.move(ids, n.id); } return r; })); col._drop = (ids, copy) => copy ? files.copy(ids, c.id) : files.move(ids, c.id); return col; }),
      picked && picked.kind !== 'folder' && h('div.peekcol', h('span.fic', fileIcon(picked)), h('b', picked.name), h('span', { style: { color: 'var(--ink-2)' } }, `${kindName(picked)}, ${sizeText(files.size(picked.id))}`), h('small', when(picked.changed)), button('Open', () => shell.openFile(picked.id))));
    requestAnimationFrame(() => { cols.scrollLeft = 1e5; });
  }
  win.set({ title: name(), side, left: [tools(tool('side', 'Places', () => win.el.classList.toggle('side-open'), { data: { list: '' } })), tools(bBack, bFwd)], right: [h('span.hide-narrow', tools(views.icons, views.list, views.columns)), h('span.hide-slim', tools(tool('tag', 'Tags', e => import('../ui/menu.js').then(m => m.openMenu(view.acts().tags.off ? [{ t: 'Pick a file first', off: true }] : view.acts().tags.sub, { anchor: e.currentTarget || e.target })))), ), find], body: [body, foot] });
  view.el.addEventListener('scroll', () => win.barEl.classList.toggle('under', view.el.scrollTop > 4));
  Object.assign(win, { save: () => at, keys: e => view.keys(e), go, setMode, find, onclose: view.off, nav: { back: () => back.length && bBack.click(), fwd: () => ahead.length && bFwd.click(), up: () => { const p = files.get(at)?.parent; if (p) go(p); } } });
  const off = files.onChange(() => win.el.isConnected && draw()); const was = view.off; win.onclose = () => { off(); was(); };
  draw(); setTimeout(() => view.el.focus({ preventScroll: true }));
}

defineApp({
  id: 'files', name: 'Files', source: 'files-app.js', size: [820, 500], min: [430, 280], best: [1100, 760], pane: 'dock',
  about: 'Folders, tags, columns and peeking, with undo for everything.', words: 'folders documents finder browse',
  open,
  /** Without a window, the menus work on the desktop. */
  menus(win) {
    const v = win?.view || deskView, a = v?.acts(); if (!a) return {}; const off = !win, n = win?.nav;
    const go = id => () => win ? win.go(id) : wm.open('files', id);
    return {
      File: [{ t: 'New window', k: '⌘N', run: () => wm.open('files') }, a.folder, a.group, a.file, '-', a.open, a.openWith, a.info, a.peek, '-', a.rename, a.dup, a.tags, '-', a.trash, a.empty],
      Edit: [a.undo, a.redo, '-', a.cut, a.copy, a.paste, a.all],
      View: [{ t: 'As icons', k: '⌘1', off, run: () => win.setMode('icons') }, { t: 'As a list', k: '⌘2', off, run: () => win.setMode('list') }, { t: 'As columns', k: '⌘3', off, run: () => win.setMode('columns') }, '-', a.sort, '-', { t: 'Show or hide the sidebar', k: '⌥⌘S', off, run: () => win.toggleSide() }, { t: 'Search here', k: '⌘F', off, run: () => win.find.input.focus() }],
      Go: [{ t: 'Back', k: '⌘[', off, run: n?.back }, { t: 'Forward', k: '⌘]', off, run: n?.fwd }, { t: 'Folder above', k: '⌘↑', off, run: n?.up }, '-', { t: 'Recent', k: '⇧⌘F', run: go('recent') }, { t: 'Documents', k: '⇧⌘O', run: go('documents') }, { t: 'Desktop', k: '⇧⌘D', run: go('desktop') }, { t: 'Downloads', k: '⌥⌘L', run: go('downloads') }, { t: 'Home', k: '⇧⌘H', run: go('home') }, { t: 'This computer', k: '⇧⌘C', run: go('root') }, { t: 'Trash', run: go('trash') }],
    };
  },
});
