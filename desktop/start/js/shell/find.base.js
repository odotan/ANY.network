// Find (⌘ Space): apps, files, every menu command, settings, sums and units, and what you copied.
import { h, $, fill, animate } from '../core/dom.js';
import { files } from '../core/files.js';
import { settings, SCHEMA, PANES } from '../core/settings.js';
import { system } from '../core/system.js';
import { answer } from '../core/math.js';
import { onKeys, label, matches } from '../core/keys.js';
import { glass } from '../ui/glass.js';
import { tool } from '../ui/parts.js';
import { appIcon, thingIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { pictureSrc } from '../art/wallpapers.js';
import { wm, allApps } from './wm.js';
import { commands } from './bar.js';
import { shell } from './shell.js';

const KINDS = [['apps', 'icons', 'Apps', '⌘1'], ['files', 'folder', 'Files', '⌘2'], ['actions', 'bolt', 'Actions', '⌘3'], ['clip', 'copy', 'Copied things', '⌘4']];
const picks = system.load('picks') || {};

/** How well words match: the start of a word counts most, then letters in order. */
export const score = (text, q) => Math.max(plain(text, q), LANG.now === 'en' ? 0 : plain(LANG(text), q));
function plain(text, q) {
  text = text.toLowerCase(); q = q.toLowerCase().trim(); if (!q) return 1;
  if (text === q) return 100; if (text.startsWith(q)) return 80 - text.length / 40;
  const at = text.search(new RegExp('(^|[^\\p{L}\\p{N}])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u')); if (at >= 0) return 62 - at / 40;
  const words = q.split(/\s+/); if (words.length > 1 && words.every(w => text.includes(w))) return 46;
  if (text.includes(q)) return 40;
  const heads = text.split(/[^\p{L}\p{N}]+/u).map(w => w[0]).join(''); if (q.length > 1 && heads.startsWith(q)) return 38;
  return 0;
}
export const fileIcon = n => { const src = n.kind === 'image' && pictureSrc(n.data); return src ? h('img', { src, alt: '' }) : thingIcon(n); };

export function results(q, kind) {
  const out = [], push = (group, rows, max) => { rows = rows.filter(r => r.s > 0).map(r => ({ ...r, s: r.s + (q && picks[r.key] ? Math.min(12, picks[r.key] * 3) : 0) })).sort((a, b) => b.s - a.s).slice(0, max); if (rows.length) out.push({ group, rows }); };
  const all = !kind;
  if (q && all) { const a = answer(q); if (a) out.push({ group: 'Answer', rows: [{ key: 'sum', sum: true, s: 200, icon: appIcon('calculator'), t: a, sub: 'Enter copies it', run: () => { system.copyText(a.replace(/,/g, '')); shell.clip.add(a); } }] }); }
  if (all || kind === 'apps') push('Apps', allApps().map(a => ({ key: 'app:' + a.id, s: q || kind ? Math.max(score(a.name, q), score(a.words || '', q) * .7) : 0, icon: appIcon(a.id), t: a.name, sub: wm.isRunning(a.id) ? 'Open' : '', run: () => wm.activate(a.id) })), kind ? 40 : 5);
  if (all || kind === 'files') push('Files', files.all().map(n => ({ key: 'file:' + n.id, s: q ? Math.max(score(n.name, q), n.kind === 'text' && q.length > 2 && n.data.toLowerCase().includes(q.toLowerCase()) ? 20 : 0) : kind ? n.changed / 1e13 : 0, icon: fileIcon(n), t: n.name, sub: files.get(n.parent).name, run: () => shell.openFile(n.id) })), kind ? 60 : 6);
  if (all || kind === 'actions') {
    push('Actions', commands().filter(c => !c.native || kind).map(c => ({ key: 'do:' + c.t, s: c.off && (typeof c.off !== 'function' || c.off()) ? 0 : q || kind ? score(c.t, q) - 2 : 0, icon: glyph('bolt'), t: c.t, sub: c.k ? label(c.k) : c.path.join(', '), run: c.run })), kind ? 80 : 6);
    push('Settings', [...PANES.map(p => ({ key: 'pane:' + p.id, s: q ? score(p.name, q) : 0, icon: glyph(p.glyph), t: p.name, sub: 'Settings', run: () => wm.open('settings', p.id) })), ...SCHEMA.filter(s => s.pane).map(s => ({ key: 'set:' + s.id, s: q ? Math.max(score(s.label, q), score(s.words || '', q)) - 3 : 0, icon: glyph(PANES.find(p => p.id === s.pane).glyph), t: s.label, sub: s.type === 'switch' ? (settings.get(s.id) ? 'On. Enter turns it off' : 'Off. Enter turns it on') : PANES.find(p => p.id === s.pane).name, run: () => s.type === 'switch' ? settings.flip(s.id) : wm.open('settings', s.pane) }))], 6);
  }
  if (kind === 'clip') push('Copied', shell.clip.list.map((t, i) => ({ key: 'clip', s: q ? score(t, q) : 100 - i, icon: glyph('copy'), t: t.replace(/\s+/g, ' ').slice(0, 90), sub: 'Enter copies it again', run: () => system.copyText(t) })), 30);
  if (q && all) out.push({ group: 'Web', rows: [{ key: 'web', s: 1, icon: appIcon('web'), t: `Search the web for “${q}”`, run: () => wm.open('web', { go: q }) }] });
  // The best match overall comes first
  return out.sort((a, b) => (b.group === 'Web' ? -1 : b.rows[0].s) - (a.group === 'Web' ? -1 : a.rows[0].s));
}

let box, off;
export function closeFind() { if (!box) return; off(); box.remove(); box = null; }
export function openFind(kind = null) {
  if (box) { const same = box.kind === kind || !kind; closeFind(); if (same) return; }
  shell.close?.();
  let rows = [], at = 0;
  const input = h('input', { type: 'text', 'aria-label': 'Find', placeholder: 'Find', spellcheck: false, autocomplete: 'off', oninput: () => { at = 0; draw(); } });
  const list = h('div.find-list', { role: 'listbox' }), kinds = h('div.find-kinds');
  const last = document.activeElement;
  const setKind = k => { box.kind = kind = kind === k ? null : k; at = 0; draw(); input.focus(); };
  function draw() {
    const groups = results(input.value.trim(), kind); rows = groups.flatMap(g => g.rows);
    input.placeholder = kind ? KINDS.find(k => k[0] === kind)[2] : 'Find';
    fill(kinds, KINDS.map(([id, g, name, k]) => tool(g, name, () => setKind(id), { keys: k, class: kind === id ? 'on' : '' })));
    let i = 0;
    fill(list, groups.map(g => [h('div.find-head', g.group), g.rows.map(r => { const n = i++; return h('button.find-row', { type: 'button', role: 'option', class: r.sum ? 'sum' : '', data: { n }, onpointermove: () => { if (at !== n) mark(n); }, onclick: () => go(n) }, h('span.ic', r.icon), h('span.t', r.t), r.sub && h('small', r.sub)); })]),
      kind && !rows.length && h('div.find-head', kind === 'clip' ? 'Text you copy here shows up in this list.' : 'Nothing found.'));
    mark(Math.min(at, rows.length - 1));
  }
  const mark = n => { at = Math.max(0, n); list.querySelectorAll('.find-row').forEach((r, i) => { r.classList.toggle('at', i === at); if (i === at) r.scrollIntoView?.({ block: 'nearest' }); }); };
  const go = n => { const r = rows[n]; if (!r) return; picks[r.key] = (picks[r.key] || 0) + 1; system.save('picks', picks); closeFind(); last?.focus?.({ preventScroll: true }); r.run?.(); };
  box = glass(h('div.find', { role: 'dialog', 'aria-label': 'Find' }, h('div.find-top', glyph('find'), input, kinds), list));
  box.kind = kind;
  $('#over').append(box); draw(); input.focus();
  animate(box, [{ opacity: 0, scale: .96 }, { opacity: 1, scale: 1 }], { duration: 150 });
  off = onKeys(e => {
    for (const [id, , , k] of KINDS) if (matches(e, k)) { setKind(id); return true; }
    if (e.key === 'ArrowDown') mark((at + 1) % rows.length); else if (e.key === 'ArrowUp') mark((at - 1 + rows.length) % rows.length);
    else if (e.key === 'Enter') go(at); else if (e.key === 'Escape') { if (input.value) { input.value = ''; draw(); } else closeFind(); }
    else if (e.key === 'Tab') setKind(KINDS[(KINDS.findIndex(k => k[0] === kind) + 1) % KINDS.length][0]);
    else return false;
    return true;
  });
}
shell.find = openFind;
addEventListener('copy', () => { const t = String(getSelection() || '') || (a => a?.value?.slice?.(a.selectionStart, a.selectionEnd))(document.activeElement); if (t) shell.clip.add(t); });
shell.clip.add = t => { shell.clip.list = [t, ...shell.clip.list.filter(x => x !== t)].slice(0, 30); };
