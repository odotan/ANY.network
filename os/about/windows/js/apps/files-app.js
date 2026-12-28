// Files, the way a PC shows them: an address you can press or type, a row of commands, a
// tree at the left, details in the middle and a preview at the right.
import { h, fill } from '../core/dom.js';
import { files } from '../core/files.js';
import { system } from '../core/system.js';
import { settings } from '../core/settings.js';
import { glyph } from '../art/glyphs.js';
import { thingIcon } from '../art/app-icons.js';
import { pictureSrc } from '../art/wallpapers.js';
import { tool, search, button } from '../ui/parts.js';
import { openMenu } from '../ui/menu.js';
import { FileView, kindName, sizeText, when } from '../ui/fileview.js';
import { fileIcon } from '../shell/find.js';
import { defineApp, wm } from '../shell/wm.js';
import { deskView } from '../shell/desktop.js';
import { shell } from '../shell/shell.js';

const QUICK = ['desktop', 'documents', 'downloads', 'pictures', 'shared'];
const SMALL = { recent: ['Recent', 'clock'], root: ['This PC', 'computer'], home: ['', 'home'], desktop: ['Desktop', 'desk'], documents: ['Documents', 'file'], downloads: ['Downloads', 'get'], pictures: ['Pictures', 'picture'], shared: ['Shared', 'group'], trash: ['Bin', 'bin'] };
const ROOM = 5e6;                                     // what a browser usually gives a page to keep things in
const look = { mode: 'list', side: true, preview: true, ...system.load('filesLook') };
const items = n => `${n} ${n === 1 ? 'item' : 'items'}`;
const nameOf = id => id === 'home' ? settings.get('userName') : id.startsWith('tag:') ? `Tag: ${id.slice(4)}` : SMALL[id]?.[0] || files.get(id)?.name || '';

function open(win, arg) {
  let at = typeof arg === 'string' && (files.get(arg) || arg === 'recent' || arg.startsWith('tag:')) ? arg : 'root', back = [], ahead = [], query = '', ready = false; const wide = new Set(['root']);
  const virtual = () => at === 'recent' || at.startsWith('tag:') || !!query;
  const list = () => query ? files.all().filter(n => n.name.toLowerCase().includes(query.toLowerCase()) && (at === 'recent' || at === 'root' || at.startsWith('tag:') || files.isIn(n.id, at))) : at === 'recent' ? files.all().filter(n => n.kind !== 'folder').sort((a, b) => b.changed - a.changed).slice(0, 20) : at.startsWith('tag:') ? files.all().filter(n => n.tags.includes(at.slice(4))) : files.in(at);
  const view = win.view = new FileView({ folder: () => virtual() ? null : at, list, mode: look.mode, open: n => n.kind === 'folder' && !files.isIn(n.id, 'trash') ? go(n.id) : shell.openFile(n.id), onselect: () => ready && picked() });
  view.onview = setMode; view.onup = up;
  const goBack = () => { if (back.length) { ahead.push(at); show(back.pop()); } }, goAhead = () => { if (ahead.length) { back.push(at); show(ahead.pop()); } };
  const bBack = tool('left', 'Back', goBack, { keys: '⌘[' }), bFwd = tool('right', 'Forward', goAhead, { keys: '⌘]' }), bUp = tool('top', 'Up one folder', up, { keys: '⌘↑' });
  const find = search('Search', q => { query = q; draw(); }), address = h('div.fa-address'), cmds = h('div.fa-cmds'), tree = h('div.fa-tree'), pane = h('div.fa-pane'), foot = h('div.fa-foot'), middle = h('div.fa-mid');

  function go(id) { if (id === at && !query) return; back.push(at); ahead = []; show(id); }
  function show(id) { at = files.get(id) || id === 'recent' || id?.startsWith('tag:') ? id : 'root'; query = find.input.value = ''; find.input.placeholder = `Search ${nameOf(at)}`; view.sel.clear(); for (const n of files.get(at) ? files.chain(at).slice(0, -1) : []) wide.add(n.id); draw(); }
  function up() { const p = files.get(at)?.parent; if (p) { const from = at; go(p); view.pick([from]); } }
  function keep() { system.save('filesLook', look); }
  function setMode(m) { look.mode = m; keep(); draw(); }

  /** The address: each part is a button, the arrow after it lists what is inside, and a press on the empty end lets you type. */
  function drawAddress() {
    const parts = files.get(at) ? files.chain(at) : [files.get('root')];
    const drop = (el, id) => { el.dataset.drop = ''; el._drop = (ids, copy) => copy ? files.copy(ids, id) : files.move(ids, id); el._folder = () => id; return el; };
    fill(address, glyph(SMALL[at]?.[1] || 'folder'), parts.map((n, i) => { const inside = n.id === 'root' ? ['home', 'trash'].map(files.get) : files.in(n.id).filter(k => k.kind === 'folder'); return [drop(h('button.part', { type: 'button', class: i === parts.length - 1 ? 'last' : '', onclick: () => go(n.id) }, nameOf(n.id)), n.id), inside.length > 0 && h('button.arrow', { type: 'button', 'aria-label': `Inside ${nameOf(n.id)}`, onclick: e => openMenu(inside.map(k => ({ t: nameOf(k.id), glyph: SMALL[k.id]?.[1] || 'folder', run: () => go(k.id) })), { anchor: e.currentTarget }) }, glyph('fwd'))]; }), !files.get(at) && [glyph('fwd'), h('button.part', { type: 'button' }, nameOf(at))], h('span.rest', { onclick: typeAddress }), tool('reload', 'Refresh', () => draw()));
  }
  function typeAddress() {
    const i = h('input', { value: files.get(at) ? files.path(at) : '', 'aria-label': 'Address', spellcheck: false }); let over = false;
    const end = yes => { if (over) return; over = true; const n = yes && files.find(i.value, 'home'); if (yes && !n) shell.note('That folder isn’t here', i.value, 'files', { brief: true }); if (!n) drawAddress(); else if (n.kind === 'folder') { go(n.id); drawAddress(); } else { shell.openFile(n.id); drawAddress(); } };
    i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); }); i.addEventListener('blur', () => end(false)); fill(address, glyph('folder'), i); i.focus(); i.select();
  }
  function drawTree() {
    const row = (id, deep = 0, kids) => { const g = SMALL[id]?.[1] || 'folder', on = wide.has(id), b = h('div.tree-row', { class: at === id && !query && (!deep || !QUICK.includes(id)) ? 'at' : '', role: 'treeitem', tabIndex: -1, style: { 'padding-left': `${4 + deep * 14}px` }, onclick: e => { if (!e.target.closest('.twist')) { go(id); win.el.classList.remove('side-open'); } } }, h('button.twist', { type: 'button', 'aria-label': on ? 'Close' : 'Open', style: { visibility: kids?.length ? '' : 'hidden' }, onclick: () => { on ? wide.delete(id) : wide.add(id); drawTree(); } }, glyph(on ? 'down' : 'fwd')), glyph(g), h('span', nameOf(id))); if (files.get(id)) { b.dataset.drop = ''; b._drop = (ids, copy) => copy ? files.copy(ids, id) : files.move(ids, id); b._folder = () => id; } return b; };
    const branch = (id, deep) => { const kids = id === 'root' ? [files.get('home')] : files.in(id).filter(k => k.kind === 'folder').sort((a, b) => a.name.localeCompare(b.name)); return [row(id, deep, kids), wide.has(id) && kids.map(k => branch(k.id, deep + 1))]; };
    fill(tree, row('recent'), QUICK.map(id => row(id)), h('hr'), branch('root', 0), h('hr'), row('trash'));
  }
  function drawCmds() {
    const a = view.acts(), b = (g, act, tip) => { const el = tool(g, tip || act.t, act.run, { keys: act.k }); el.disabled = !!act.off; return el; }, named = (g, t, items) => h('button.cmd', { type: 'button', 'aria-haspopup': 'menu', onclick: e => openMenu(items(), { anchor: e.currentTarget }) }, glyph(g), h('span', t), glyph('down'));
    const bin = at === 'trash';
    fill(cmds, bin ? [button('Empty the bin', () => view.acts().empty.run()), button('Restore', () => view.acts().trash.run(), '', { disabled: a.trash.off })] : [Object.assign(named('plus', 'New', () => view.acts().make.sub), { disabled: a.make.off }), h('i.bar'), b('cut', a.cut), b('copy', a.copy), b('paste', a.paste), b('rename', a.rename), b('bin', a.trash)], h('i.bar'),
      named('sort', 'Sort', () => view.acts().sort.sub), named('list', 'View', () => [{ t: 'Details', k: '⌘1', tick: look.mode === 'list', run: () => setMode('list') }, { t: 'Large icons', k: '⌘2', tick: look.mode === 'icons', run: () => setMode('icons') }, '-', { t: 'Tree', tick: look.side, run: () => flip('side') }, { t: 'Preview', k: '⌥P', tick: look.preview, run: () => flip('preview') }]),
      tool('more', 'See more', e => { const x = view.acts(); openMenu([x.undo, x.redo, '-', x.all, x.tags, x.path, '-', x.info, '-', { t: 'Settings…', run: () => wm.open('settings', 'dock') }], { anchor: e.currentTarget }); }));
  }
  function flip(k) { look[k] = !look[k]; keep(); draw(); }
  /** This PC: the drive with the room left on it, and the folders everyone has. */
  function drawPC() {
    const all = system.machine?.disk || ROOM, used = system.machine?.disk ? all - system.machine.free : system.used(), share = Math.min(100, used / all * 100), tile = (id, big, sub, extra) => h('button.pc-tile', { type: 'button', ondblclick: () => go(id), onclick: e => { e.currentTarget.focus(); if (e.detail === 0 || matchMedia('(pointer: coarse)').matches) go(id); } }, h('span.ic', big), h('span', h('b', id === 'home' ? 'Local disk (C:)' : nameOf(id)), extra, sub && h('small', sub)));
    fill(middle, h('div.pc', h('h3', 'Drives'), h('div.pc-grid', tile('home', thingIcon({ id: 'drive', name: '', kind: 'folder' }), `${sizeText(Math.max(0, all - used))} free of ${sizeText(all)}`, h('i.meter', h('i', { class: share > 90 ? 'full' : '', style: { width: `${Math.max(2, share)}%` } })))), h('h3', 'Folders'), h('div.pc-grid', QUICK.map(id => tile(id, fileIcon(files.get(id)), items(files.in(id).length))))));
  }
  function picked() {
    const ids = view.ids, n = view.items?.length || 0, one = ids.length === 1 && files.get(ids[0]), pc = at === 'root' && !query;
    drawCmds();
    fill(foot, h('span', items(pc ? QUICK.length + 1 : n)), ids.length > 0 && h('span', `${ids.length} selected${ids.some(i => files.get(i).kind === 'folder') ? '' : `, ${sizeText(ids.reduce((s, i) => s + files.size(i), 0))}`}`), h('span.gap'), tool('list', 'Details', () => setMode('list'), { class: look.mode === 'list' ? 'on' : '' }), tool('icons', 'Large icons', () => setMode('icons'), { class: look.mode === 'icons' ? 'on' : '' }));
    pane.hidden = !look.preview || pc; if (pane.hidden) return;
    if (!one) { fill(pane, h('div.empty', h('span', ids.length ? `${ids.length} items selected` : 'Select a file to preview it.'))); return; }
    const row = (a, b) => h('p', h('span', a), h('span.can-select', b));
    fill(pane, one.kind === 'image' ? h('img.pv', { src: pictureSrc(one.data), alt: one.name }) : one.kind === 'text' ? h('pre.pv.can-select', one.data.slice(0, 1500)) : h('span.pv.ic', fileIcon(one)), h('b', one.name), row('Type', kindName(one)), row('Size', one.kind === 'folder' ? items(files.in(one.id).length) : sizeText(files.size(one.id))), row('Changed', when(one.changed)), one.tags.length > 0 && row('Tags', one.tags.join(', ')), button('Open', () => view.open(one)));
  }
  function draw() {
    bBack.disabled = !back.length; bFwd.disabled = !ahead.length; bUp.disabled = !files.get(at)?.parent; tree.hidden = !look.side;
    drawAddress(); drawTree(); view.mode = look.mode; view.draw(); if (at === 'root' && !query) drawPC(); else fill(middle, view.el);
    win.set({ title: query ? `${query}, search in ${nameOf(at)}` : nameOf(at) }); picked();
  }
  win.set({ title: nameOf(at), left: [innerWidth < 700 && tool('side', 'Places', () => win.el.classList.toggle('side-open')), bBack, bFwd, bUp, address, find], body: [cmds, h('div.fa', tree, middle, pane), foot] });
  Object.assign(win, { save: () => at, go, setMode, find, flip, typeAddress, nav: { back: goBack, fwd: goAhead, up }, keys: e => view.keys(e) });
  const off = files.onChange(() => win.el.isConnected && draw()), was = view.off; win.onclose = () => { off(); was(); };
  ready = true; show(at); setTimeout(() => view.el.focus({ preventScroll: true }));
}

defineApp({
  id: 'files', name: 'Files', source: 'files-app.js', size: [900, 540], min: [420, 300], best: [1200, 800], pane: 'dock',
  about: 'Your folders and files, with an address you can type, a preview, and undo for everything.', words: 'folders documents browse',
  open,
  /** Without a window, the menus work on the desktop. */
  menus(win) {
    const v = win?.view || deskView, a = v?.acts(); if (!a) return {}; const off = !win, n = win?.nav, go = id => () => win ? win.go(id) : wm.open('files', id);
    return {
      File: [{ t: 'New window', k: '⌘N', run: () => wm.open('files') }, { ...a.folder, t: 'New folder' }, { ...a.file, t: 'New text file' }, a.group, '-', a.open, a.openWith, a.peek, a.info, '-', a.rename, a.dup, a.tags, '-', a.trash, a.empty],
      Edit: [a.undo, a.redo, '-', a.cut, a.copy, a.paste, a.all, a.path],
      View: [{ t: 'Details', k: '⌘1', off, run: () => win.setMode('list') }, { t: 'Large icons', k: '⌘2', off, run: () => win.setMode('icons') }, a.sort, '-', { t: 'Show or hide the preview', k: '⌥P', off, run: () => win.flip('preview') }, { t: 'Show or hide the tree', off, run: () => win.flip('side') }, { t: 'Search here', k: '⌘F', off, run: () => win.find.input.focus() }, { t: 'Type an address', k: '⌘L', off, run: () => win.typeAddress() }],
      Go: [{ t: 'Back', k: '⌘[', off, run: n?.back }, { t: 'Forward', k: '⌘]', off, run: n?.fwd }, { t: 'Up one folder', k: '⌘↑', off, run: n?.up }, '-', ...['recent', ...QUICK, 'root', 'trash'].map(id => ({ t: nameOf(id), run: go(id) }))],
    };
  },
});
