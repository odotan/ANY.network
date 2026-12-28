// The shared file view with the keys, words and right-click menu of a PC.
export * from './fileview.base.js';
import { FileView as Shared, clipFiles } from './fileview.base.js';
import { h } from '../core/dom.js';
import { files, TAGS } from '../core/files.js';
import { closeMenus } from './menu.js';
import { tool } from './parts.js';
import { wm } from '../shell/wm.js';
import { shell } from '../shell/shell.js';

export class FileView extends Shared {
  constructor(o) { super(o.desk ? { ...o, list: () => [files.get('root'), files.get('trash'), ...files.in('desktop')] } : o); }
  draw() {
    super.draw(); if (!this.desk) return;
    const first = ['root', 'trash']; this.items.sort((a, b) => (first.indexOf(b.id) >= 0) - (first.indexOf(a.id) >= 0) || first.indexOf(a.id) - first.indexOf(b.id));   // the rest keeps its order
    this.items.forEach(n => this.el.append(this.el.querySelector(`[data-file="${n.id}"]`)));
  }
  acts() {
    const a = super.acts(), ids = this.ids, bin = this.folder() === 'trash', one = ids.length === 1 && files.get(ids[0]);
    a.trash = bin ? { ...a.trash, t: 'Restore', k: null } : { ...a.trash, t: 'Delete', k: 'Delete' };
    a.erase = { t: 'Delete for good…', off: !bin || !ids.length, run: a.empty.run };
    a.empty = { ...a.empty, t: 'Empty the bin…', k: null }; a.info = { ...a.info, t: 'Properties', k: '⌥↩' }; a.rename = { ...a.rename, k: 'F2' }; a.dup = { ...a.dup, t: 'Make a copy here' };
    a.peek = { ...a.peek, t: 'Preview', k: '⌘Y' }; a.open = { ...a.open, k: '↩' };
    a.path = { t: 'Copy as path', k: '⇧⌘C', off: !one, run: () => { const p = files.path(one.id); navigator.clipboard?.writeText(p).catch(() => {}); shell.clip.add(p); shell.note('Path copied', p, 'files', { brief: true }); } };
    a.place = { t: 'Open its folder', off: !one, run: () => wm.open('files', one.parent) };
    a.file = { ...a.file, t: 'Text file' }; a.make = { t: 'New', off: a.folder.off, sub: [{ ...a.folder, t: 'Folder' }, a.file] };
    return a;
  }
  /** The most used ones as a row of buttons, the rest by name. */
  quick(a) {
    const b = (g, act, tip) => { const el = tool(g, tip || act.t, () => { closeMenus(); act.run(); }, { keys: act.k }); el.disabled = !!act.off; return el; };
    return h('div.quick', b('cut', a.cut), b('copy', a.copy), b('paste', a.paste), b('rename', a.rename), b('bin', a.trash));
  }
  itemMenu() {
    const a = this.acts(), ids = this.ids;
    if (this.desk && ids.length === 1 && ids[0] === 'trash') return [a.open, a.empty];
    if (ids.some(files.isFixed)) return [a.open, '-', a.path, a.info];
    if (this.folder() === 'trash') return [a.trash, '-', a.info, '-', a.empty];
    const tags = h('div.tagrow', Object.entries(TAGS).map(([t, c]) => h('button', { type: 'button', title: t, 'aria-label': `Tag ${t}`, style: { background: c }, class: ids.every(id => files.get(id).tags.includes(t)) ? 'on' : '', onclick: ev => { files.tag(this.ids, t); ev.target.classList.toggle('on'); } })));
    return [this.quick(a), '-', a.open, !a.openWith.off && a.openWith, a.peek, !this.folder() && a.place, '-', a.path, a.dup, a.group.off ? null : a.group, tags, '-', a.info];
  }
  emptyMenu() {
    const a = this.acts(); if (this.folder() === 'trash') return [a.empty];
    return [this.onview && { t: 'View', sub: [['list', 'Details'], ['icons', 'Large icons']].map(([m, t]) => ({ t, tick: this.mode === m, run: () => this.onview(m) })) }, a.sort, '-', a.undo.off ? null : a.undo, a.redo.off ? null : a.redo, a.paste, '-', a.make, ...(this.more?.() || [])];
  }
  keys(e) {
    if (e.target.closest?.('input,textarea')) return false;
    if (e.key === 'Enter') { this.ids.forEach(id => this.open(files.get(id))); return true; }
    if (e.key === 'Delete') { this.folder() === 'trash' ? this.acts().empty.run() : this.toTrash(); return true; }
    if (e.key === 'Backspace') { this.onup?.(); return true; }
    return super.keys(e);
  }
}
