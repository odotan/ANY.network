// Write: plain text and simple formatting marks, saved as you type.
import { h, fill, later } from '../core/dom.js';
import { files } from '../core/files.js';
import { system } from '../core/system.js';
import { tool, tools, pick } from '../ui/parts.js';
import { ask } from '../ui/dialog.js';
import { defineApp, wm } from '../shell/wm.js';
import { EDIT } from '../shell/bar.js';
import { shell } from '../shell/shell.js';

/** Formatted text to page elements. Makes elements, never HTML, so a file can't run anything. */
export function format(text) {
  const inline = s => { const out = []; let rest = s, m; while ((m = /(\*\*(.+?)\*\*|`(.+?)`|_(.+?)_)/.exec(rest))) { out.push(rest.slice(0, m.index), m[2] ? h('b', m[2]) : m[3] ? h('code', m[3]) : h('i', m[4])); rest = rest.slice(m.index + m[0].length); } return [...out, rest]; };
  const out = []; let list = null;
  for (const line of text.split('\n')) {
    const li = /^\s*(?:([-*])|(\d+)[.)])\s+(.*)/.exec(line);
    if (li) { const tag = li[1] ? 'ul' : 'ol'; if (list?.tagName.toLowerCase() !== tag) out.push(list = h(tag)); list.append(h('li', inline(li[3]))); continue; }
    list = null; const hd = /^(#{1,3})\s+(.*)/.exec(line);
    if (hd) out.push(h('h' + hd[1].length, inline(hd[2]))); else if (/^---+$/.test(line)) out.push(h('hr')); else if (line.trim()) out.push(h('p', inline(line)));
  }
  return out;
}
function open(win, arg = {}) {
  let id = arg.file && files.get(arg.file) ? arg.file : null, size = arg.size || (arg.code ? 13 : 16), shown = !!arg.shown;
  const locked = !!arg.locked, node = () => files.get(id);
  const area = h('textarea.write', { spellcheck: false, readOnly: locked, 'aria-label': 'Text', class: arg.code ? 'code' : '', value: id ? node().data : arg.text || '' });
  const page = h('div.page.can-select'), count = h('span.right'), foot = h('div.crumbs', h('span'), count), findBar = h('div.findbar', { hidden: true });
  const isMd = () => /\.md$/i.test(node()?.name || '');
  const name = () => node()?.name || arg.name || 'Untitled';
  const store = later(() => { if (id && node()) files.write(id, area.value); }, 400);
  const facts = () => { const t = area.value.trim(); count.textContent = arg.code ? `${area.value.split('\n').length} lines` : `${t ? t.split(/\s+/).length : 0} words`; foot.firstChild.textContent = locked ? 'You can read and copy this.' : id ? `In ${files.get(node()?.parent)?.name || 'the trash'}. Saved as you type.` : 'Not saved yet'; };
  const set = () => { win.set({ title: name() }); win.dirty(!id && !locked && !!area.value.trim()); facts(); eye.hidden = !isMd(); area.hidden = shown && isMd(); page.hidden = !area.hidden; if (!page.hidden) fill(page, format(area.value)); eye.classList.toggle('on', shown); };
  const zoom = d => { size = Math.max(10, Math.min(34, d ? size + d : 16)); area.style.fontSize = page.style.fontSize = size + 'px'; };
  async function save(as) {
    if (locked) return false; if (id && !as) { files.write(id, area.value); return true; }
    let to = 'documents'; const names = await ask({ icon: 'write', title: 'Save this text', yes: 'Save', field: name() === 'Untitled' ? (area.value.trim().split('\n')[0].replace(/[#*]/g, '').trim().slice(0, 40) || 'Untitled') + '.txt' : name(), body: h('div', 'In ', pick([['documents', 'Documents'], ['desktop', 'Desktop'], ['shared', 'Shared']], to, v => { to = v; }, 'Folder')) });
    if (!names) return false; id = files.add(to, { name: /\.\w{1,5}$/.test(names) ? names : names + '.txt', data: area.value }).id; set(); return true;
  }
  function openFind() {
    const q = h('input', { placeholder: 'Find', 'aria-label': 'Find', spellcheck: false }), r = h('input', { placeholder: 'Replace with', 'aria-label': 'Replace with', spellcheck: false }), n = h('small');
    const next = back => { const t = area.value.toLowerCase(), s = q.value.toLowerCase(); if (!s) return; n.textContent = `${t.split(s).length - 1} found`; let i = back ? t.lastIndexOf(s, area.selectionStart - 1) : t.indexOf(s, area.selectionEnd); if (i < 0) i = back ? t.lastIndexOf(s) : t.indexOf(s); if (i < 0) return; area.focus(); area.setSelectionRange(i, i + s.length); area.scrollTop = Math.max(0, area.value.slice(0, i).split('\n').length * size * 1.6 - area.clientHeight / 2); };
    q.addEventListener('keydown', e => { if (e.key === 'Enter') { next(e.shiftKey); e.preventDefault(); } if (e.key === 'Escape') { findBar.hidden = true; area.focus(); } });
    fill(findBar, h('span.field', q), n, tool('up', 'Previous', () => next(true)), tool('down', 'Next', () => next()), !locked && h('span.field', r), !locked && h('button.btn', { type: 'button', onclick: () => { if (!q.value) return; const parts = area.value.split(new RegExp(q.value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')); area.value = parts.join(r.value); n.textContent = `${parts.length - 1} replaced`; changed(); } }, 'Replace all'), tool('x', 'Close', () => { findBar.hidden = true; }));
    findBar.hidden = false; q.value = area.value.slice(area.selectionStart, area.selectionEnd).slice(0, 60); q.focus(); q.select();
  }
  const changed = () => { win.dirty(!id && !locked && !!area.value.trim()); facts(); store(); };
  area.addEventListener('input', changed);
  area.addEventListener('keydown', e => { if (e.key === 'Tab' && !e.metaKey && !e.altKey && !e.ctrlKey && !locked) { e.preventDefault(); document.execCommand('insertText', false, '  '); } });
  const eye = tool('eye', 'Show formatted', () => { shown = !shown; set(); }, { keys: '⇧⌘P' });
  win.set({ title: name(), left: [], right: [tools(eye, tool('zoomout', 'Smaller', () => zoom(-1), { keys: '⌘-' }), tool('zoomin', 'Larger', () => zoom(1), { keys: '⌘+' }), locked && tool('copy', 'Copy all', async () => { await system.copyText(area.value); shell.note('Copied', `All of ${name()}.`, 'write', { brief: true }); }))], body: [findBar, area, page, foot] });
  area.addEventListener('scroll', () => win.barEl.classList.toggle('under', false));
  Object.assign(win, { doc: { save, openFind, zoom, name, flip: () => { shown = !shown; set(); }, isMd, locked }, onfocus: () => !area.hidden && area.focus({ preventScroll: true }), save: () => ({ ...arg, file: id, text: id || locked ? (locked ? area.value : null) : area.value, size, shown }) });
  win.canClose = async () => { if (id) { files.write(id, area.value); return true; } if (locked || !area.value.trim()) return true; const a = await ask({ icon: 'write', title: 'Keep this text?', text: 'It hasn’t been saved as a file.', yes: 'Save…', more: 'Don’t save' }); return a === 'more' || (a === 'yes' && await save()); };
  const off = files.onChange(() => { if (id && !node()) { id = null; } if (id && document.activeElement !== area && node().data !== area.value) area.value = node().data; set(); }); win.onclose = off;
  zoom(0); size = arg.size || (arg.code ? 13 : 16); area.style.fontSize = page.style.fontSize = size + 'px'; set(); win.onarg = null;
}
defineApp({
  id: 'write', name: 'Write', source: 'write.js', size: [640, 520], min: [320, 220], best: [820, 2000], about: 'Plain text, saved as you type.', words: 'text editor document word textedit code', open,
  menus: win => { const d = win?.doc, off = !d; return {
    File: [{ t: 'New', k: '⌘N', run: () => wm.open('write') }, { t: 'Open…', k: '⌘O', run: () => shell.find('files') }, '-', { t: 'Save', k: '⌘S', off: off || d.locked, run: () => d.save() }, { t: 'Save a copy…', k: '⇧⌘S', off: off || d.locked, run: () => d.save(true) }],
    Edit: [...EDIT, '-', { t: 'Find and replace…', k: '⌘F', off, run: () => d.openFind() }],
    View: [{ t: 'Show formatted', k: '⇧⌘P', off: off || !d.isMd(), run: () => d.flip() }, { t: 'Larger', k: '⌘+', off, run: () => d.zoom(1) }, { t: 'Smaller', k: '⌘-', off, run: () => d.zoom(-1) }, { t: 'Normal size', k: '⌘0', off, run: () => d.zoom(0) }],
  }; },
});
