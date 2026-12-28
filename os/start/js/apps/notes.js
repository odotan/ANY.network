// Notes: a list on the left, the note on the right, saved as you type.
import { h, fill, later } from '../core/dom.js';
import { system } from '../core/system.js';
import { inWords } from '../core/start-files.js';
import { tool, tools, search, empty } from '../ui/parts.js';
import { when } from '../ui/fileview.js';
import { onContext } from '../core/dom.js';
import { openMenu } from '../ui/menu.js';
import { defineApp, wm } from '../shell/wm.js';
import { EDIT } from '../shell/bar.js';
import { remoteOn } from '../core/home.js';

const TAGS_OK = new Set(['B', 'I', 'U', 'H2', 'UL', 'OL', 'LI', 'DIV', 'P', 'BR']);
/** Keeps only simple formatting, also from pasted pages. */
function tidy(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = from => [...from.childNodes].flatMap(n => { if (n.nodeType === 3) return [document.createTextNode(n.data)]; if (n.nodeType !== 1 || /^(SCRIPT|STYLE)$/.test(n.tagName)) return []; const kids = walk(n), tag = { STRONG: 'B', EM: 'I', H1: 'H2', H3: 'H2' }[n.tagName] || n.tagName; if (!TAGS_OK.has(tag)) return kids; const el = document.createElement(tag); for (const c of ['todo', 'did']) if (n.classList.contains(c)) el.classList.add(c); el.append(...kids); return [el]; });
  return walk(doc.body);
}
const START = [{ id: 1, html: '<h2>Things to try</h2><ul class="todo"><li>Drag a window to the edge</li><li class="did">Open Notes</li><li>Turn on dark in Quick settings</li></ul><div>Tap the circle beside a line to tick it.</div>', at: Date.now(), pin: true }, { id: 2, html: '<h2>For the picnic</h2><div>Blanket, lemons, bread, the good knife</div>', at: Date.now() - 864e5 }];
for (const n of START) n.html = inWords(n.html);
let notes = system.load('notes') || (system.save('notes', START), START);
const keep = later(() => system.save('notes', notes), 300);
const views = new Set(), redraw = me => views.forEach(v => v !== me && v());
remoteOn('notes', v => { notes = v || notes; redraw(); });

function open(win, arg) {
  let at = notes.find(n => n.id === arg)?.id ?? notes[0]?.id, q = '';
  const list = h('div'), page = h('div.note.can-select', { contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Note', spellcheck: false }), none = empty('No note here', 'Press Ctrl+N to start one.');
  const now = () => notes.find(n => n.id === at), text = n => { const d = new DOMParser().parseFromString(n.html.replace(/<\/(h2|li|div|p)>|<br>/g, '$&\n'), 'text/html').body.textContent.split('\n').map(s => s.trim()).filter(Boolean); return d; };
  const box = search('Search', v => { q = v; draw(); });
  function draw() { const l = notes.filter(n => text(n).join(' ').toLowerCase().includes(q.toLowerCase())).sort((a, b) => !!b.pin - !!a.pin || b.at - a.at); fill(list, l.map(n => { const [t, s] = text(n), b = h('button.note-row', { type: 'button', class: n.id === at ? 'at' : '', onclick: () => { show(n.id); win.el.classList.remove('side-open'); } }, h('b', t || 'New note'), h('small', when(n.at).split(',')[0], n.pin && ' · Pinned'), h('span', s || '')); onContext(b, e => openMenu([{ t: n.pin ? 'Unpin' : 'Pin to the top', run: () => { n.pin = !n.pin; keep(); redraw(); } }, { t: 'Delete', run: () => remove(n.id) }], { x: e.clientX, y: e.clientY })); return b; })); }
  function show(id) { at = id; const n = now(); page.hidden = !n; none.hidden = !!n; if (n) fill(page, tidy(n.html)); win.set({ title: n ? text(n)[0] || 'New note' : 'Notes' }); draw(); }
  const store = () => { const n = now(); if (!n) return; n.html = page.innerHTML; n.at = Date.now(); keep(); win.set({ title: text(n)[0] || 'New note' }); draw(); redraw(refresh); };
  const refresh = () => { draw(); if (document.activeElement !== page) show(now() ? at : notes[0]?.id); };
  function make() { const n = { id: Date.now(), html: '', at: Date.now() }; notes = [n, ...notes]; keep(); show(n.id); redraw(refresh); page.focus(); }
  function remove(id = at) { notes = notes.filter(n => n.id !== id); keep(); if (id === at) show(notes[0]?.id); redraw(); }
  const cmd = (c, v) => () => { page.focus(); document.execCommand(c, false, v); store(); };
  const todo = () => { page.focus(); document.execCommand('insertUnorderedList'); getSelection().anchorNode?.parentElement?.closest('ul')?.classList.add('todo'); store(); };
  page.addEventListener('input', store);
  page.addEventListener('paste', e => { e.preventDefault(); const w = h('div', tidy(e.clipboardData.getData('text/html') || '')); if (w.childNodes.length) document.execCommand('insertHTML', false, w.innerHTML); else document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
  page.addEventListener('click', e => { const li = e.target.closest('.todo > li'); if (li && e.clientX < li.getBoundingClientRect().left + 4) { li.classList.toggle('did'); store(); } });
  win.set({ side: [box, h('div', { style: { height: '10px' } }), list], left: innerWidth < 700 && tools(tool('side', 'All notes', () => win.el.classList.toggle('side-open'))), right: [h('span.hide-slim', tools(tool('heading', 'Heading', cmd('formatBlock', 'h2')), tool('bold', 'Bold', cmd('bold'), { keys: '⌘B' }), tool('italic', 'Italic', cmd('italic'), { keys: '⌘I' }))), tools(tool('todo', 'Checklist', todo, { keys: '⇧⌘L' }), tool('bullets', 'List', cmd('insertUnorderedList'))), tools(tool('plus', 'New note', make, { keys: '⌘N' }))], body: [page, none], scroll: page });
  win.barEl.addEventListener('mousedown', e => e.target.closest('.tools') && e.preventDefault());
  Object.assign(win, { note: { make, remove, cmd, todo }, save: () => at, onclose: () => views.delete(refresh) }); views.add(refresh); show(at);
}
defineApp({ id: 'notes', name: 'Notes', source: 'notes.js', size: [720, 470], min: [420, 260], about: 'Quick notes and checklists.', words: 'write memo checklist todo', open,
  menus: win => { const n = win?.note, off = !n; return { File: [{ t: 'New note', k: '⌘N', run: () => n ? n.make() : wm.open('notes') }, { t: 'New window', k: '⌥⌘N', run: () => wm.open('notes') }, { t: 'Delete note', k: '⇧⌘⌫', off, run: () => n.remove() }], Edit: EDIT, Format: [{ t: 'Heading', k: '⇧⌘H', off, run: n?.cmd('formatBlock', 'h2') }, { t: 'Text', k: '⇧⌘B', off, run: n?.cmd('formatBlock', 'div') }, { t: 'Bold', k: '⌘B', off, run: n?.cmd('bold') }, { t: 'Italic', k: '⌘I', off, run: n?.cmd('italic') }, { t: 'Checklist', k: '⇧⌘L', off, run: n?.todo }] }; } });
