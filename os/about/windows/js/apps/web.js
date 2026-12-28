// Web: tabs and an address field. Pages from your own files open here. Other sites
// can't be shown inside a browser page, so for now they open in a new tab outside.
import { h, fill } from '../core/dom.js';
import { files } from '../core/files.js';
import { glyph } from '../art/glyphs.js';
import { appIcon } from '../art/app-icons.js';
import { tool, tools } from '../ui/parts.js';
import { defineApp, wm } from '../shell/wm.js';
import { EDIT } from '../shell/bar.js';

const GOOD = [['Wikipedia', 'https://www.wikipedia.org/', '#6b7788'], ['OpenStreetMap', 'https://www.openstreetmap.org/', '#3f9a56'], ['Internet Archive', 'https://archive.org/', '#c98612'], ['Project Gutenberg', 'https://www.gutenberg.org/', '#df5a49'], ['kernel.org', 'https://www.kernel.org/', '#2f6fe4'], ['Free software', 'https://www.fsf.org/', '#8653c9']];
/** What was typed: a file, a web address, or words to search for. */
export function aim(text) {
  text = text.trim(); if (!text) return { kind: 'start' };
  if (text.startsWith('/') || text.startsWith('~') || /^[a-z]:\\/i.test(text)) { const n = files.find(text); if (n && n.kind === 'text') return { kind: 'file', id: n.id }; }
  if (/^https?:\/\/\S+$/i.test(text)) return { kind: 'site', url: text };
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text)) return { kind: 'site', url: 'https://' + text };
  return { kind: 'site', url: 'https://duckduckgo.com/?q=' + encodeURIComponent(text), words: text };
}
function open(win, arg = {}) {
  let tabs = arg.tabs?.length ? arg.tabs.map(t => ({ ...t })) : [], at = Math.min(arg.at || 0, Math.max(0, tabs.length - 1));
  const bar = h('input', { type: 'text', placeholder: 'Search or type an address', 'aria-label': 'Address', spellcheck: false, autocomplete: 'off', autocapitalize: 'off' }), strip = h('div.web-tabs', { role: 'tablist' }), page = h('div.web-page');
  const now = () => tabs[at], here = () => now().past[now().i];
  const name = p => p.kind === 'start' ? 'Start' : p.kind === 'file' ? files.get(p.id)?.name || 'Gone' : p.words || (() => { try { return new URL(p.url).hostname.replace(/^www\./, ''); } catch { return p.url; } })();
  const go = p => { const t = now(); t.past = [...t.past.slice(0, t.i + 1), p]; t.i++; draw(); };
  const add = (p = { kind: 'start' }) => { tabs.push({ past: [p], i: 0 }); at = tabs.length - 1; draw(); if (p.kind === 'start') bar.focus({ preventScroll: true }); };
  const shut = i => { tabs.splice(i, 1); if (!tabs.length) { win.close(); return; } if (at >= i && at) at--; at = Math.min(at, tabs.length - 1); draw(); };
  const step = d => { const t = now(); if (t.past[t.i + d]) { t.i += d; draw(); } };
  const b1 = tool('back', 'Back', () => step(-1), { keys: '⌘[' }), b2 = tool('fwd', 'Forward', () => step(1), { keys: '⌘]' });
  function draw() {
    const p = here(), t = now(); b1.disabled = !t.i; b2.disabled = t.i >= t.past.length - 1;
    bar.value = p.kind === 'start' ? '' : p.kind === 'file' ? files.get(p.id) ? files.path(p.id) : '' : p.words || p.url; strip.hidden = tabs.length < 2;
    fill(strip, tabs.map((x, i) => h('div.web-tab', { role: 'tab', 'aria-selected': String(i === at), class: i === at ? 'at' : '', onclick: () => { at = i; draw(); } }, tool('x', 'Close tab', e => { e.stopPropagation(); shut(i); }), h('span', name(x.past[x.i])))));
    win.set({ title: name(p) });
    if (p.kind === 'start') fill(page, h('div.web-start', h('h1', 'Where to?'), h('div.web-good', GOOD.map(([n, url, c]) => h('button', { type: 'button', onclick: () => go({ kind: 'site', url }) }, h('i', { style: { background: c } }, n[0]), n))), files.all().some(n => /\.html?$/i.test(n.name)) && [h('h2', 'Your own pages'), h('div.web-good', files.all().filter(n => /\.html?$/i.test(n.name)).slice(0, 6).map(n => h('button', { type: 'button', onclick: () => go({ kind: 'file', id: n.id }) }, h('i', { style: { background: '#1277c9' } }, glyph('code')), n.name)))]));
    else if (p.kind === 'file') { const n = files.get(p.id); if (n) { const f = h('iframe', { title: n.name, sandbox: '' }); f.srcdoc = `<meta charset="utf-8"><style>body{font:16px/1.6 Inter,sans-serif;margin:28px;max-width:720px;color:#14181f;background:#fff}</style>${n.data}`; fill(page, f); } else fill(page, h('div.empty', h('b', 'This file is gone'))); }
    else fill(page, h('div.web-out', h('span.ic', appIcon('web')), h('h2', name(p)), h('p', 'Inside your browser, this window can’t show other sites. On the real system it will.'), h('a.btn.main', { href: p.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open it in a new tab', glyph('out')), h('small.can-select', p.url)));
  }
  bar.addEventListener('keydown', e => { if (e.key === 'Enter') { go(aim(bar.value)); bar.blur(); } if (e.key === 'Escape') { draw(); bar.blur(); } }); bar.addEventListener('focus', () => setTimeout(() => bar.select()));
  win.set({ title: 'Start', left: [tools(b1, b2)], right: [h('label.field.web-bar.glass-s', glyph('find'), bar), tools(tool('plus', 'New tab', () => add(), { keys: '⌘T' }))], body: [strip, page] }); win.el.classList.add('is-web');
  Object.assign(win, { web: { add, shut: () => shut(at), step, bar, next: d => { at = (at + d + tabs.length) % tabs.length; draw(); } }, save: () => ({ tabs, at }), onarg: null });
  if (!tabs.length) add(arg.go ? aim(arg.go) : arg.file ? { kind: 'file', id: arg.file } : { kind: 'start' }); else draw();
}
defineApp({ id: 'web', name: 'Web', source: 'web.js', size: [860, 560], min: [360, 280], best: [1200, 2000], about: 'Tabs, an address field and your own pages.', words: 'browser internet safari chrome firefox site', open,
  menus: win => { const w = win?.web, off = !w; return { File: [{ t: 'New window', k: '⌘N', run: () => wm.open('web') }, { t: 'New tab', k: '⌘T', run: () => w ? w.add() : wm.open('web') }, { t: 'Close tab', k: '⇧⌘W', off, run: () => w.shut() }, { t: 'Go to address', k: '⌘L', off, run: () => w.bar.focus() }], Edit: EDIT, Go: [{ t: 'Back', k: '⌘[', off, run: () => w.step(-1) }, { t: 'Forward', k: '⌘]', off, run: () => w.step(1) }, { t: 'Next tab', k: '⌃⇥', off, run: () => w.next(1) }, { t: 'Tab before', k: '⇧⌃⇥', off, run: () => w.next(-1) }] }; } });
