// The desktop's list of files, made from the real disk. Every change is done on
// the disk first, and the list is read again.
import { emitter } from '/js/core/dom.js';
import { START_FILES } from '/js/core/start-files.js';
export { TAGS } from '/js/core/files.js?web';

const FIXED = { root: 1, home: 1, desktop: 1, documents: 1, downloads: 1, pictures: 1, shared: 1, trash: 1 };
const changed = emitter();
let nodes = {}, kids = new Map(), past = [], future = [];

const ask = (way, body, text) => {
  const x = new XMLHttpRequest();
  x.open(text != null ? 'POST' : 'GET', `any://disk/${way}?${encodeURIComponent(JSON.stringify(body || {}))}`, false);
  x.send(text != null ? text : null);
  return JSON.parse(x.responseText);
};
const src = path => 'any://file' + path.split('/').map(encodeURIComponent).join('/');
const readText = path => { const x = new XMLHttpRequest(); x.open('GET', src(path), false); try { x.send(); return x.responseText; } catch { return ''; } };
const tagsNow = () => { try { return JSON.parse(localStorage.getItem('ours:tags')) || {}; } catch { return {}; } };

class Node_ {
  constructor(n, tags) { Object.assign(this, n); this.tags = tags; }
  /** Text is read when someone looks at it; a picture is an address. */
  get data() {
    if (this.kind === 'image') return `${src(this.path)}?${this.changed}`;
    if (this.kind !== 'text') return '';
    return this._text ??= this.size > 3e6 ? '' : readText(this.path);
  }
}
function read() {
  const tags = tagsNow(), old = nodes; nodes = {}; kids = new Map();
  for (const n of ask('list')) {
    const was = old[n.id];
    const node = was && was.changed === n.changed && was.path === n.path && was.size === n.size && was.from === n.from ? was : new Node_(n, []);
    node.tags = tags[n.id] || []; node.parent = n.parent; nodes[n.id] = node;
    if (!kids.has(n.parent)) kids.set(n.parent, []); kids.get(n.parent).push(node);
  }
}
const again = () => { read(); changed.emit(); };
host.filesChanged.connect(again);
addEventListener('storage', e => { if (e.key === 'ours:tags') again(); });

const act = (what, body, text) => ask(what, body, text);
const splitName = name => { const m = /^(.+?)(\.[A-Za-z0-9]{1,5})?$/.exec(name) || [0, name, '']; return [m[1], m[2] || '']; };
function free(parent, name, self) {
  const used = new Set(files.in(parent).filter(n => n.id !== self).map(n => n.name.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  const [stem, ext] = splitName(name);
  for (let i = 2; ; i++) if (!used.has(`${stem} ${i}${ext}`.toLowerCase())) return `${stem} ${i}${ext}`;
}
function under(id, folder) { for (let n = nodes[id]; n; n = nodes[n.parent]) if (n.id === folder) return true; return false; }
const list = ids => [ids].flat().filter(id => nodes[id]);
/** Does a change, and keeps how to take it back. back() and again() give their own way back in turn. */
function done(label, back, redo) { past.push({ label, back, redo }); if (past.length > 60) past.shift(); future = []; again(); }

export const files = {
  onChange: changed.on,
  get: id => nodes[id],
  in: id => kids.get(id) || [],
  all: () => Object.values(nodes).filter(n => n.parent && !FIXED[n.id] && !under(n.id, 'trash')),
  isFixed: id => id in FIXED,
  isIn: under,
  chain(id) { const out = []; for (let n = nodes[id]; n; n = nodes[n.parent]) out.unshift(n); return out; },
  path(id) { return '/' + files.chain(id).slice(1).map(n => n.name).join('/'); },
  find(path, from = 'home') {
    let at = path.startsWith('/') ? 'root' : from;
    if (path[0] === '~') { at = 'home'; path = path.slice(1); }
    for (const part of path.split('/').filter(Boolean)) {
      if (part === '.') continue;
      if (part === '..') { at = nodes[at].parent || 'root'; continue; }
      const hit = files.in(at).find(n => n.name === part) || files.in(at).find(n => n.name.toLowerCase() === part.toLowerCase());
      if (!hit) return null;
      at = hit.id;
    }
    return nodes[at];
  },
  size(id) { const n = nodes[id]; return n.kind === 'folder' ? files.in(id).reduce((s, k) => s + files.size(k.id), 0) : n.size; },

  add(parent, { name, kind = 'text', data = '' }) {
    name = free(parent, name); let r = act('add', { parent, name, kind }, data);
    if (!r.ok) { files.full?.(); return null; }
    done(kind === 'folder' ? 'New folder' : 'New file', () => act('trash', { id: r.id }), () => { r = act('add', { parent, name, kind }, data); });
    return nodes[r.id];
  },
  write(id, data) { if (nodes[id] && nodes[id].data !== data) { if (act('write', { id }, data).ok) nodes[id]._text = data; } },
  rename(id, name) {
    name = name.trim().replaceAll('/', '-').slice(0, 120); const n = nodes[id];
    if (!name || files.isFixed(id) || name === n.name) return;
    const was = n.name; name = free(n.parent, name, id);
    if (act('rename', { id, name }).ok) done('Rename', () => act('rename', { id, name: was }), () => act('rename', { id, name }));
  },
  move(ids, parent, label = 'Move') {
    ids = list(ids).filter(id => !files.isFixed(id) && nodes[id].parent !== parent && !under(parent, id));
    if (!ids.length) return [];
    if (parent === 'trash') { files.trash(ids); return ids; }
    const was = ids.map(id => ({ id, parent: nodes[id].parent, name: nodes[id].name, to: free(parent, nodes[id].name) }));
    for (const w of was) act('move', { id: w.id, parent, name: w.to });
    done(label, () => was.forEach(w => act('move', { id: w.id, parent: w.parent, name: w.name })), () => was.forEach(w => act('move', { id: w.id, parent, name: w.to })));
    return ids;
  },
  copy(ids, parent, name) {
    ids = list(ids).filter(id => !under(parent, id)); if (!ids.length) return [];
    const plan = ids.map(id => ({ id, parent, name: free(parent, name || nodes[id].name) })); let made;
    const go = () => { made = plan.map(p => act('copy', p)).filter(r => r.ok).map(r => r.id); }; go();
    done(name ? 'Duplicate' : 'Copy', () => made.forEach(id => act('trash', { id })), go);
    return made;
  },
  duplicate(ids) { return list(ids).filter(id => !files.isFixed(id)).flatMap(id => { const [s, x] = splitName(nodes[id].name); return files.copy([id], nodes[id].parent, `${s} copy${x}`); }); },
  trash(ids) {
    ids = list(ids).filter(id => !files.isFixed(id) && !under(id, 'trash')); if (!ids.length) return;
    const was = ids.map(id => ({ id, parent: nodes[id].parent, name: nodes[id].name }));
    ids.forEach(id => act('trash', { id }));
    done('Move to trash', () => was.forEach(w => act('move', w)), () => ids.forEach(id => act('trash', { id })));
  },
  putBack(ids) {
    for (const id of list(ids).filter(id => nodes[id].parent === 'trash')) {
      const n = nodes[id], to = nodes[n.from] && !under(n.from, 'trash') ? n.from : 'documents', name = (n.was || n.name).split('/').at(-1);
      act('move', { id, parent: to, name: free(to, name) });
    }
    again();
  },
  emptyTrash() { act('erase'); past = []; future = []; again(); },
  tag(ids, tag) {
    const all = tagsNow(); ids = list(ids); const has = ids.every(id => (all[id] || []).includes(tag));
    for (const id of ids) { const t = (all[id] || []).filter(x => x !== tag); if (!has) t.push(tag); if (t.length) all[id] = t; else delete all[id]; }
    localStorage.setItem('ours:tags', JSON.stringify(all)); again();
  },
  get undoLabel() { return past.at(-1)?.label; },
  get redoLabel() { return future.at(-1)?.label; },
  undo() { const p = past.pop(); if (p) { p.back(); future.push(p); again(); } return p?.label; },
  redo() { const f = future.pop(); if (f) { f.redo(); past.push(f); again(); } return f?.label; },
  saveNow() {},
};
read();
// The first files, once, on the desk's page
if (window.PART === 'desk' && !localStorage.getItem('ours:begun')) {
  for (const f of START_FILES) if (f.kind === 'text' && !files.in(f.parent).some(n => n.name === f.name)) act('add', { parent: f.parent, name: f.name, kind: 'text' }, f.data);
  localStorage.setItem('ours:begun', '1'); past = []; read();
}
