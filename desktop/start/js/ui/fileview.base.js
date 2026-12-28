// Files on screen: the desktop and the Files app both use this one view, so
// picking, dragging, renaming and right-clicking work the same in both.
import { h, $$, fill, drag, px, onContext } from '../core/dom.js';
import { files, TAGS } from '../core/files.js';
import { play } from '../core/sound.js';
import { openMenu } from './menu.js';
import { shell } from '../shell/shell.js';
import { fileIcon } from '../shell/find.js';
import { emptyTrash } from '../shell/dock.js';

export let clipFiles = { ids: [], cut: false };
export const when = t => { const d = new Date(t), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return (days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' })) + d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(/^/, ', '); };
export const sizeText = n => n < 1000 ? `${n} bytes` : n < 1e6 ? `${(n / 1000).toFixed(1).replace('.0', '')} KB` : n < 1e9 ? `${(n / 1e6).toFixed(1).replace('.0', '')} MB` : `${(n / 1e9).toFixed(1).replace('.0', '')} GB`;
export const kindName = n => n.kind === 'folder' ? 'Folder' : n.kind === 'image' ? 'Picture' : /\.html?$/i.test(n.name) ? 'Web page' : /\.md$/i.test(n.name) ? 'Formatted text' : /\.(exe|msi)$/i.test(n.name) ? 'Program' : n.kind === 'file' ? 'File' : 'Text';
const SORTS = { name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }), kind: (a, b) => kindName(a).localeCompare(kindName(b)) || SORTS.name(a, b), changed: (a, b) => b.changed - a.changed, size: (a, b) => files.size(b.id) - files.size(a.id) };

export class FileView {
  /** folder(): where new files go. list(): what to show. open(node): what a double-click does. */
  constructor({ folder, list, open, mode = 'icons', onselect, desk, drop }) {
    Object.assign(this, { folder, open, mode, onselect, desk }); this.list = list || (() => files.in(folder()));
    this.sel = new Set(); this.sort = 'name'; this.anchor = null;
    this.el = h('div.fv', { tabIndex: -1, data: { drop: '' } });
    this.el._drop = (ids, copy) => { const to = folder(); if (!to) return; const moved = copy ? files.copy(ids, to) : files.move(ids, to); if (moved.length) { this.sel = new Set(moved); play('pop'); } this.draw(); };
    this.el._folder = folder;
    this.el.addEventListener('pointerdown', e => this.press(e));
    this.el.addEventListener('dblclick', e => { const n = this.at(e); if (n && !e.target.closest('input')) this.open(n); });
    onContext(this.el, e => { const n = this.at(e); if (n && !this.sel.has(n.id)) this.pick([n.id]); if (!n) this.pick([]); openMenu(n ? this.itemMenu() : this.emptyMenu(), { x: e.clientX, y: e.clientY }); });
    this.off = files.onChange(() => this.el.isConnected && this.draw()); this.draw();
  }
  at(e) { const el = e.target.closest?.('[data-file]'); return el && this.el.contains(el) ? files.get(el.dataset.file) : null; }
  get ids() { return [...this.sel].filter(id => files.get(id)); }
  pick(ids, quiet) { this.sel = new Set(ids); $$('[data-file]', this.el).forEach(el => el.classList.toggle('sel', this.sel.has(el.dataset.file))); if (ids.length) this.anchor = ids[0]; if (!quiet) this.onselect?.(this.ids); }

  draw() {
    for (const id of this.sel) if (!files.get(id)) this.sel.delete(id);
    const items = this.items = [...this.list()].sort((a, b) => (this.sort === 'name' ? (b.kind === 'folder') - (a.kind === 'folder') : 0) || SORTS[this.sort](a, b));
    const base = n => ({ data: n.kind === 'folder' ? { file: n.id, drop: '' } : { file: n.id }, class: [this.sel.has(n.id) && 'sel', clipFiles.cut && clipFiles.ids.includes(n.id) && 'cut'].filter(Boolean).join(' ') });
    const dots = n => n.tags.length ? h('span.fdots', n.tags.map(t => h('i', { title: t, style: { background: TAGS[t] } }))) : null;
    const wire = (el, n) => { if (n.kind === 'folder') { el._drop = (ids, copy) => { copy ? files.copy(ids, n.id) : files.move(ids, n.id); play('pop'); }; el._folder = () => n.id; } return el; };
    this.el.className = 'fv ' + this.mode + (this.desk ? ' desk' : '');
    if (this.mode === 'list') fill(this.el, h('div.fhead', [['name', 'Name'], ['changed', 'Changed'], ['size', 'Size'], ['kind', 'Kind']].map(([k, t]) => h('button', { type: 'button', class: this.sort === k ? 'on' : '', onclick: () => { this.sort = k; this.draw(); } }, t))), items.map(n => wire(h('div.frow', base(n), h('span.fname', h('span.fic', fileIcon(n)), h('span.fn', n.name), dots(n)), h('span', when(n.changed)), h('span', n.kind === 'folder' ? `${files.in(n.id).length} items` : sizeText(files.size(n.id))), h('span', kindName(n))), n)));
    else fill(this.el, items.map(n => wire(h('div.fitem', base(n), h('span.fic', fileIcon(n)), h('span.fn', dots(n), n.name)), n)));
    if (!items.length && !this.desk) this.el.append(h('div.empty', h('b', this.folder() === 'trash' ? 'The bin is empty' : 'Nothing here'), h('span', this.folder() && this.folder() !== 'trash' ? 'Drop files here, or press Ctrl+Shift+N for a new folder.' : '')));
    this.onselect?.(this.ids);
  }
  press(e) {
    if (e.target.closest('input,button')) return;
    this.el.focus({ preventScroll: true });
    const n = this.at(e); if (e.button) return;
    const many = e.metaKey || e.ctrlKey;
    if (!n) { if (!many && !e.shiftKey) this.pick([]); if (e.pointerType !== 'touch') this.lasso(e, many ? this.ids : []); return; }
    const was = this.sel.has(n.id); let wait = false;
    if (e.shiftKey && this.anchor) { const l = this.items.map(i => i.id), a = l.indexOf(this.anchor), b = l.indexOf(n.id), keep = this.anchor; this.pick(l.slice(Math.min(a, b), Math.max(a, b) + 1)); this.anchor = keep; }
    else if (many) this.pick(was ? this.ids.filter(i => i !== n.id) : [...this.ids, n.id]);
    else if (!was) this.pick([n.id]); else wait = true;
    if (e.pointerType === 'touch') { drag(e, { end: (ev, moved, stopped) => { if (!moved && !stopped && ev.timeStamp - e.timeStamp < 400) this.open(n); } }); return; }
    dragFiles(e, this.ids, () => { if (wait) this.pick([n.id]); });
  }
  lasso(e, start) {
    const box = this.el.getBoundingClientRect(), mark = h('div.lasso'); let on = false;
    drag(e, {
      move: ev => {
        if (!on) { on = true; this.el.append(mark); }
        const x0 = e.clientX, y0 = e.clientY, l = Math.min(x0, ev.clientX), t = Math.min(y0, ev.clientY), r = Math.max(x0, ev.clientX), b = Math.max(y0, ev.clientY);
        Object.assign(mark.style, { left: px(l - box.left), top: px(t - box.top + this.el.scrollTop), width: px(r - l), height: px(b - t) });
        this.pick([...new Set([...start, ...$$('[data-file]', this.el).filter(el => { const q = (el.querySelector('.fic') || el).getBoundingClientRect(); return q.left < r && q.right > l && q.top < b && q.bottom > t; }).map(el => el.dataset.file)])]);
      }, end: () => mark.remove(),
    });
  }
  rename(id = this.ids[0]) {
    const n = files.get(id), el = this.el.querySelector(`[data-file="${id}"] .fn`); if (!n || !el || files.isFixed(id)) return;
    const input = h('input.frename', { value: n.name, 'aria-label': 'New name', spellcheck: false });
    let over = false; const end = ok => { if (over) return; over = true; if (ok) files.rename(id, input.value); this.draw(); this.el.focus({ preventScroll: true }); };
    input.addEventListener('blur', () => end(true)); input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') end(true); if (e.key === 'Escape') end(false); });
    fill(el, input); input.focus(); const dot = n.name.lastIndexOf('.'); input.setSelectionRange(0, n.kind !== 'folder' && dot > 0 ? dot : n.name.length);
  }
  newFolder() { const n = files.add(this.folder() || 'documents', { name: LANG('New folder'), kind: 'folder' }); this.pick([n.id]); this.draw(); this.rename(n.id); }
  newFile() { const n = files.add(this.folder() || 'documents', { name: LANG('New text.txt') }); this.pick([n.id]); this.draw(); this.rename(n.id); }
  toTrash() { const l = this.ids.filter(id => !files.isFixed(id)); if (l.length) { files.trash(l); play('drop'); } }
  copy(cut) { clipFiles = { ids: this.ids, cut }; this.draw(); }
  async paste() { if (!clipFiles.ids.length || !this.folder()) return; const got = clipFiles.cut ? files.move(clipFiles.ids, this.folder()) : files.copy(clipFiles.ids, this.folder()); if (clipFiles.cut) clipFiles = { ids: [], cut: false }; this.pick(got); this.draw(); }
  groupIn() { const l = this.ids; const f = files.add(this.folder(), { name: LANG('New folder with items'), kind: 'folder' }); files.move(l, f.id); this.pick([f.id]); this.draw(); this.rename(f.id); }

  /** The commands for what is picked. The Files menus and the right-click menu are both made of these. */
  acts() {
    const ids = this.ids, one = ids.length === 1 && files.get(ids[0]), none = !ids.length, fixed = ids.some(files.isFixed), bin = this.folder() === 'trash', here = this.folder() && !bin && this.folder() !== 'root';
    return {
      open: { t: 'Open', k: '⌘O', off: none, run: () => ids.forEach(id => this.open(files.get(id))) },
      openWith: { t: 'Open with', off: !one || one.kind === 'folder', sub: [['write', 'Write'], ['pictures', 'Pictures'], ['web', 'Web']].filter(([a]) => one && (a === 'pictures' ? one.kind === 'image' : one.kind !== 'image')).map(([a, t]) => ({ t, run: () => shell.openFile(one.id, a) })) },
      peek: { t: one ? `Peek at “${one.name.slice(0, 24)}”` : 'Peek', k: '⌘Y', off: none, run: () => shell.peek(ids, this) },
      info: { t: 'Get info', k: '⌘I', off: !one, run: () => shell.info(one.id) },
      rename: { t: 'Rename', off: !one || fixed || bin, run: () => this.rename() },
      dup: { t: 'Duplicate', k: '⌘D', off: none || fixed || bin, run: () => this.pick(files.duplicate(ids)) },
      group: { t: `New folder with ${ids.length} items`, k: '⌃⌘N', off: ids.length < 2 || fixed || !here, run: () => this.groupIn() },
      trash: bin ? { t: 'Put back', k: '⌘⌫', off: none, run: () => files.putBack(ids) } : { t: 'Move to trash', k: '⌘⌫', off: none || fixed, run: () => this.toTrash() },
      empty: { t: 'Empty trash…', k: '⇧⌘⌫', off: !files.in('trash').length, run: emptyTrash },
      cut: { t: 'Cut', k: '⌘X', native: true, off: none || fixed || bin, run: () => this.copy(true) }, copy: { t: 'Copy', k: '⌘C', native: true, off: none, run: () => this.copy(false) },
      paste: { t: clipFiles.ids.length > 1 ? `Paste ${clipFiles.ids.length} items` : 'Paste', k: '⌘V', native: true, off: !clipFiles.ids.length || !here, run: () => this.paste() },
      all: { t: 'Select all', k: '⌘A', native: true, run: () => this.pick(this.items.map(n => n.id)) },
      undo: { t: files.undoLabel ? `Undo: ${files.undoLabel.toLowerCase()}` : 'Undo', k: '⌘Z', native: true, off: !files.undoLabel, run: () => files.undo() }, redo: { t: files.redoLabel ? `Redo: ${files.redoLabel.toLowerCase()}` : 'Redo', k: '⇧⌘Z', native: true, off: !files.redoLabel, run: () => files.redo() },
      folder: { t: 'New folder', k: '⇧⌘N', off: !here, run: () => this.newFolder() }, file: { t: 'New text file', k: '⌥⌘N', off: !here, run: () => this.newFile() },
      tags: { t: 'Tags', off: none, sub: Object.keys(TAGS).map(t => ({ t, dot: TAGS[t], tick: !none && ids.every(id => files.get(id).tags.includes(t)), run: () => files.tag(ids, t) })) },
      sort: { t: 'Sort by', sub: [['name', 'Name'], ['kind', 'Kind'], ['changed', 'Last changed'], ['size', 'Size']].map(([k, t]) => ({ t, tick: this.sort === k, run: () => { this.sort = k; this.draw(); } })) },
    };
  }
  itemMenu() { const a = this.acts(); if (this.folder() === 'trash') return [a.trash, '-', a.info, '-', a.empty]; const tagRow = h('div.tagrow', Object.entries(TAGS).map(([t, c]) => h('button', { type: 'button', title: t, 'aria-label': `Tag ${t}`, style: { background: c }, class: this.ids.every(id => files.get(id).tags.includes(t)) ? 'on' : '', onclick: ev => { files.tag(this.ids, t); ev.target.classList.toggle('on'); } }))); return [a.open, !a.openWith.off && a.openWith, '-', a.trash, '-', a.info, a.rename, a.dup, a.peek, a.group.off ? null : a.group, '-', a.cut, a.copy, a.paste, '-', tagRow]; }
  emptyMenu() { const a = this.acts(); return [...(this.folder() === 'trash' ? [a.empty] : [a.folder, a.file, '-', a.paste, a.undo.off ? null : a.undo]), '-', a.sort, ...(this.more?.() || [])]; }

  keys(e) {
    if (e.target.closest?.('input,textarea')) return false;
    const list = this.items.map(n => n.id), i = list.indexOf(this.ids.at(-1));
    if (e.key === 'Enter') { this.rename(); return true; }
    if (e.key === ' ') { if (this.ids.length) shell.peek(this.ids, this); return true; }
    if (e.key === 'Escape') { this.pick([]); return true; }
    if (e.key.startsWith('Arrow') && !e.metaKey && !e.ctrlKey) { this.step(e.key, e.shiftKey, list, i); return true; }
    if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) { clearTimeout(this.tt); this.typed = (this.typed || '') + e.key.toLowerCase(); this.tt = setTimeout(() => { this.typed = ''; }, 700); const n = this.items.find(x => x.name.toLowerCase().startsWith(this.typed)); if (n) { this.pick([n.id]); this.see(); } return true; }
    return false;
  }
  step(key, more, list = this.items.map(n => n.id), i = list.indexOf(this.ids.at(-1))) {
    let cols = 1; if (this.mode === 'icons') { const k = $$('[data-file]', this.el), top = k[0]?.offsetTop; cols = this.desk ? 1 : Math.max(1, k.findIndex(x => x.offsetTop !== top)); if (k.every(x => x.offsetTop === top)) cols = k.length || 1; }
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[key], j = i < 0 ? 0 : i + d;
    if (j >= 0 && j < list.length) { more ? this.pick([...this.ids.filter(x => x !== list[j]), list[j]]) : this.pick([list[j]]); this.see(); }
  }
  see() { this.el.querySelector(`[data-file="${this.ids.at(-1)}"]`)?.scrollIntoView?.({ block: 'nearest' }); }
}

/** Carries files under the pointer to anything that takes them: folders, windows, the dock, the trash. */
export function dragFiles(e, ids, click) {
  let ghost, over;
  const target = ev => { const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-drop]'); return t && !ids.includes(t.dataset.file) ? t : null; };
  drag(e, {
    move(ev) {
      if (!ghost) { ghost = h('div.fghost', ids.slice(0, 4).map((id, i) => h('span.fic', { style: { rotate: `${(i - 1) * 5}deg` } }, fileIcon(files.get(id)))), ids.length > 1 && h('b', String(ids.length))); document.body.append(ghost); document.body.classList.add('carrying'); }
      ghost.style.translate = `${ev.clientX - 26}px ${ev.clientY - 22}px`; ghost.classList.toggle('copying', ev.altKey || ev.ctrlKey);
      const t = target(ev); if (t !== over) { over?.classList.remove('drop'); over = t; over?.classList.add('drop'); }
    },
    end(ev, moved, stopped) {
      ghost?.remove(); over?.classList.remove('drop'); document.body.classList.remove('carrying');
      if (!moved) { click?.(); return; }
      if (!stopped) target(ev)?._drop?.(ids, ev.altKey || ev.ctrlKey);
    },
  });
}
