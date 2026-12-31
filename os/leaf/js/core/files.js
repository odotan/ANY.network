// The files. Every change makes a new record in place of the old one, so undo is
// simply going back to the list as it was.
import { emitter, later } from './dom.js';
import { system, NAME } from './system.js';
import { remoteOn, newId } from './home.js';
import { START_FILES } from './start-files.js';

const FIXED = { root: 'This computer', home: 'Home', desktop: 'Desktop', documents: 'Documents', downloads: 'Downloads', pictures: 'Pictures', shared: 'Shared', trash: 'Trash' };
export const TAGS = { Red: '#e05a4e', Orange: '#e08a2e', Yellow: '#d9b61e', Green: '#4aa558', Blue: '#3f7fe0', Purple: '#8f5fd0', Gray: '#8a93a0' };

let nodes = renamed(system.load('files')) || fresh();
let past = [], future = [];
const changed = emitter();
const keep = later(() => { if (!system.save('files', nodes)) files.full?.(); }, 300);
if (!system.load('files')) keep();
remoteOn('files', v => { nodes = renamed(v) || nodes; past = []; future = []; changed.emit(); }); remoteOn('full', () => files.full?.());

function fresh() {
  const n = {}, t = Date.now(), dir = (id, parent) => { n[id] = { id, name: FIXED[id], kind: 'folder', parent, made: t, changed: t, tags: [] }; };
  dir('root', null); dir('home', 'root'); dir('trash', 'root');
  for (const id of ['desktop', 'documents', 'downloads', 'pictures', 'shared']) dir(id, 'home');
  START_FILES.forEach((f, i) => { const id = 'n' + (i + 1); n[id] = { id, tags: [], made: t - i * 36e5, changed: t - i * 36e5, ...f }; });
  return n;
}
/** A welcome file saved under an earlier name. Its title follows the name of today. */
function renamed(saved) {
  if (saved) for (const id in FIXED) if (saved[id]) saved[id] = { ...saved[id], name: FIXED[id] };   // each look has its own words for these
  for (const n of Object.values(saved || {})) if (n.kind === 'text' && n.data) n.data = n.data.replace(/^# Welcome to (Ours|usOS)\n/, `# Welcome to ${NAME}\n`);
  return saved;
}
function put(id, change) { nodes = { ...nodes, [id]: { ...nodes[id], ...change } }; }
function done(label, before) {
  if (before) { past.push({ label, nodes: before }); if (past.length > 60) past.shift(); future = []; }
  keep(); changed.emit();
}
const list = ids => [ids].flat().filter(id => nodes[id]);
const splitName = name => { const m = /^(.+?)(\.[A-Za-z0-9]{1,5})?$/.exec(name) || [0, name, '']; return [m[1], m[2] || '']; };

function free(parent, name, self) {
  const used = new Set(files.in(parent).filter(n => n.id !== self).map(n => n.name.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  const [stem, ext] = splitName(name);
  for (let i = 2; ; i++) if (!used.has(`${stem} ${i}${ext}`.toLowerCase())) return `${stem} ${i}${ext}`;
}
function under(id, folder) { for (let n = nodes[id]; n; n = nodes[n.parent]) if (n.id === folder) return true; return false; }
function copyInto(id, parent, name) {
  const from = nodes[id], nid = newId(), t = Date.now();
  const kids = files.in(id);
  nodes = { ...nodes, [nid]: { ...from, id: nid, parent, name: name || free(parent, from.name), made: t, changed: t } };
  for (const k of kids) copyInto(k.id, nid, k.name);
  return nid;
}

export const files = {
  onChange: changed.on,
  get: id => nodes[id],
  in: id => Object.values(nodes).filter(n => n.parent === id),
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
      const hit = files.in(at).find(n => n.name.toLowerCase() === part.toLowerCase());
      if (!hit) return null;
      at = hit.id;
    }
    return nodes[at];
  },
  size(id) { const n = nodes[id]; return n.kind === 'folder' ? files.in(id).reduce((s, k) => s + files.size(k.id), 0) : n.size ?? (n.data || '').length; },

  add(parent, { name, kind = 'text', data = '' }) {
    const before = nodes, id = newId(), t = Date.now();
    nodes = { ...nodes, [id]: { id, name: free(parent, name), kind, parent, data, tags: [], made: t, changed: t } };
    done(kind === 'folder' ? 'New folder' : 'New file', before);
    return nodes[id];
  },
  /** Like add, for something kept beside the list: a picture, a film. */
  put(parent, more) { const n = files.add(parent, more); nodes = { ...nodes, [n.id]: { ...nodes[n.id], size: more.size, type: more.type } }; done(); return nodes[n.id]; },
  write(id, data) { if (nodes[id] && nodes[id].data !== data) { put(id, { data, size: undefined, changed: Date.now() }); done(); } },
  rename(id, name) {
    name = name.trim().replaceAll('/', '-').slice(0, 120);
    if (!name || files.isFixed(id) || name === nodes[id].name) return;
    const before = nodes; put(id, { name: free(nodes[id].parent, name, id) }); done('Rename', before);
  },
  move(ids, parent) {
    ids = list(ids).filter(id => !files.isFixed(id) && nodes[id].parent !== parent && !under(parent, id));
    if (!ids.length) return [];
    if (parent === 'trash') { files.trash(ids); return ids; }
    const before = nodes;
    for (const id of ids) put(id, { parent, name: free(parent, nodes[id].name), from: undefined });
    done('Move', before); return ids;
  },
  copy(ids, parent) {
    ids = list(ids).filter(id => !under(parent, id));
    if (!ids.length) return [];
    const before = nodes, made = ids.map(id => copyInto(id, parent)); done('Copy', before); return made;
  },
  duplicate(ids) {
    const before = nodes;
    const made = list(ids).filter(id => !files.isFixed(id)).map(id => { const [s, x] = splitName(nodes[id].name); return copyInto(id, nodes[id].parent, free(nodes[id].parent, LANG('{name} copy', { name: s }).replace(/[\u2068\u2069]/g, '') + x)); });
    if (made.length) done('Duplicate', before);
    return made;
  },
  trash(ids) {
    ids = list(ids).filter(id => !files.isFixed(id) && !under(id, 'trash'));
    if (!ids.length) return;
    const before = nodes;
    for (const id of ids) put(id, { from: nodes[id].parent, parent: 'trash', name: free('trash', nodes[id].name) });
    done('Move to trash', before);
  },
  putBack(ids) {
    const before = nodes;
    for (const id of list(ids).filter(id => nodes[id].parent === 'trash')) {
      const to = nodes[nodes[id].from] && !under(nodes[id].from, 'trash') ? nodes[id].from : 'documents';
      put(id, { parent: to, name: free(to, nodes[id].name), from: undefined });
    }
    done('Put back', before);
  },
  emptyTrash() { nodes = Object.fromEntries(Object.entries(nodes).filter(([id]) => id === 'trash' || !under(id, 'trash'))); past = []; future = []; done(); },
  tag(ids, tag) {
    const before = nodes; ids = list(ids);
    const has = ids.every(id => nodes[id].tags.includes(tag));
    for (const id of ids) put(id, { tags: has ? nodes[id].tags.filter(t => t !== tag) : [...new Set([...nodes[id].tags, tag])] });
    done('Tag', before);
  },
  get undoLabel() { return past.at(-1)?.label; },
  get redoLabel() { return future.at(-1)?.label; },
  undo() { const p = past.pop(); if (p) { future.push({ label: p.label, nodes }); nodes = p.nodes; done(); } return p?.label; },
  redo() { const f = future.pop(); if (f) { past.push({ label: f.label, nodes }); nodes = f.nodes; done(); } return f?.label; },
  saveNow() { system.save('files', nodes); },
};
