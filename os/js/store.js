// Everything on the desktop, kept on this device. One thing, one record: a file, a note, a
// setting. A record knows when it last changed and on which device, so that two devices can
// be put together without a server deciding anything.
//
//   f/ID    a file or folder          n/ID  a note          e/ID  something in the calendar
//   s/ID    a setting for all looks  l/LOOK/ID  a setting of one look
//   x/NAME  anything else             d/NAME  only for this device, never sent
//   w/last  the open windows, for the next device
const LISTS = { notes: 'n/', events: 'e/' };                      // saved by the desktop as a list, kept one by one
/** Settings that are about the person, not about the way one look is built. */
const BOTH = new Set(['mode', 'accent', 'text', 'borders', 'wallpaper', 'looks', 'pins', 'deskIcons', 'clock24', 'reopen', 'keyHints', 'volume', 'sounds', 'quiet', 'userName', 'cornerTL', 'cornerTR', 'cornerBL', 'cornerBR']);
/** A phone's picture and color are its own: picking one there leaves the computer as it is, and the other way round. */
const OWN = { dusk: new Set(['wallpaper', 'accent']), leaf: new Set(['wallpaper', 'accent']) };
const HERE = new Set(['brightness', 'wifi', 'bluetooth', 'desk']);  // about this machine
const LOCAL = new Set(['session']);
export const PLACES = new Set(['root', 'home', 'desktop', 'documents', 'downloads', 'pictures', 'shared', 'trash']);   // each look has its own names for them
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const wait = req => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });

export class Store {
  /** keep: false holds everything in memory only, and it is gone with the tab. */
  constructor(name, keep = true) {
    this.name = name; this.keep = keep; this.recs = new Map(); this.meta = {}; this.blobs = new Map(); this.urls = new Map();
    this.refs = new Map(); this.writing = new Set(); this.listeners = new Set(); this.dirtyFns = new Set(); this.count = 0; this.last = 0;
  }
  async open() {
    if (this.keep) {
      try {
        const r = indexedDB.open(this.name, 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('recs', { keyPath: 'k' }); r.result.createObjectStore('blobs'); r.result.createObjectStore('meta'); };
        this.db = await wait(r); this.db.onversionchange = () => this.db.close();
        const t = this.db.transaction(['recs', 'blobs', 'meta']), [recs, hashes, blobs, names, metas] = await Promise.all([wait(t.objectStore('recs').getAll()), wait(t.objectStore('blobs').getAllKeys()), wait(t.objectStore('blobs').getAll()), wait(t.objectStore('meta').getAllKeys()), wait(t.objectStore('meta').getAll())]);
        for (const x of recs) this.recs.set(x.k, x);
        hashes.forEach((k, i) => this.blobs.set(k, blobs[i])); names.forEach((k, i) => { this.meta[k] = metas[i]; });
      } catch (e) { console.warn('Nothing can be kept in this browser', e); this.db = null; this.keep = false; }
      this.journal();
    }
    if (!this.meta.device) this.setMeta('device', [...crypto.getRandomValues(new Uint8Array(4))].map(b => b.toString(16).padStart(2, '0')).join(''));
    for (const r of this.recs.values()) this.last = Math.max(this.last, parseInt(r.t, 36) || 0);
    return this;
  }
  setMeta(k, v) { this.meta[k] = v; if (this.db) try { const s = this.db.transaction('meta', 'readwrite').objectStore('meta'); v === undefined ? s.delete(k) : s.put(v, k); } catch (e) { console.warn(e); } }

  /* ---- time: always later than anything seen, also when a clock is wrong ---- */
  now() { const ms = Math.max(Date.now(), Math.floor(this.last / 1000)); let v = ms * 1000; if (v <= this.last) v = this.last + 1; this.last = v; return v.toString(36).padStart(11, '0') + '-' + this.meta.device; }

  /* ---- writing ---- */
  put(k, v, { t = this.now(), seq, dirty = !k.startsWith('d/') } = {}) {
    const r = { k, v, t, dirty, seq: seq ?? this.recs.get(k)?.seq ?? 0 };
    this.recs.set(k, r); this.write(r); this.last = Math.max(this.last, parseInt(t, 36) || 0);
    if (dirty) for (const f of this.dirtyFns) f();
    return r;
  }
  write(r) {
    if (!this.db) return;
    this.writing.add(r);
    try { const t = this.db.transaction('recs', 'readwrite'); t.objectStore('recs').put(r); t.oncomplete = () => this.writing.delete(r); t.onabort = () => { this.onfull?.(t.error); }; } catch (e) { console.warn(e); }
  }
  /** A tab can be closed before the browser has written. What isn't yet on the disk goes the quick way. */
  leave() { if (!this.db || !this.writing.size) return; try { localStorage.setItem(this.name + ':late', JSON.stringify([...this.writing])); } catch { /* too much for it */ } }
  journal() { try { const late = JSON.parse(localStorage.getItem(this.name + ':late') || '[]'); localStorage.removeItem(this.name + ':late'); for (const r of late) if (!(this.recs.get(r.k)?.t >= r.t)) { this.recs.set(r.k, r); this.write(r); } } catch { /* nothing late */ } }

  under(prefix) { return [...this.recs.values()].filter(r => r.k.startsWith(prefix)); }
  get empty() { return !this.under('f/').length; }

  /* ---- the desktop's own words: load and save ---- */
  load(name, look) {
    if (name === 'files') { const out = {}; for (const r of this.under('f/')) if (r.v) out[r.v.id] = r.v; for (const id in out) this.refs.set('f/' + id, out[id]); return Object.keys(out).length ? sound(out) : null; }
    if (LISTS[name]) { const l = this.under(LISTS[name]); return l.length ? structuredClone(l.filter(r => r.v).map(r => r.v)) : null; }
    if (name === 'settings') { const out = {}; for (const p of ['s/', `l/${look}/`, 'd/set/']) for (const r of this.under(p)) { const id = r.k.slice(p.length); if (r.v !== null && !(p === 's/' && OWN[look]?.has(id))) out[id] = r.v; } return out; }
    if (LOCAL.has(name)) return this.recs.get('d/' + name)?.v ?? this.recs.get('w/last')?.v ?? null;
    return structuredClone(this.recs.get('x/' + name)?.v ?? null);
  }
  save(name, value, look) {
    if (name === 'files') {
      for (const id in value) { const k = 'f/' + id, w = value[id], v = PLACES.has(id) && w.name !== id ? { ...w, name: id } : w; if (this.refs.get(k) === w) continue; if (!same(this.recs.get(k)?.v, v)) this.put(k, structuredClone(v)); this.refs.set(k, w); }
      for (const r of this.under('f/')) if (r.v && !(r.v.id in value)) { this.put(r.k, null); this.refs.delete(r.k); this.dropBlob(r.v, value); }
    } else if (LISTS[name]) this.diff(LISTS[name], Object.fromEntries(value.map(v => [v.id, v])));
    else if (name === 'settings') {
      const where = id => HERE.has(id) ? 'd/set/' : BOTH.has(id) && !OWN[look]?.has(id) ? 's/' : `l/${look}/`;
      for (const p of ['s/', `l/${look}/`, 'd/set/']) this.diff(p, Object.fromEntries(Object.entries(value).filter(([id]) => where(id) === p && id !== 'desk')), p === 's/' && OWN[look]);
    } else { const k = (LOCAL.has(name) ? 'd/' : 'x/') + name; if (!same(this.recs.get(k)?.v, value)) this.put(k, structuredClone(value)); }
    return this.keep || true;
  }
  /** leave: ids that somebody else looks after. */
  diff(prefix, now, leave) {
    for (const id in now) if (!same(this.recs.get(prefix + id)?.v, now[id])) this.put(prefix + id, structuredClone(now[id]));
    for (const r of this.under(prefix)) if (r.v !== null && !(r.k.slice(prefix.length) in now) && !(leave && leave.has(r.k.slice(prefix.length)))) this.put(r.k, null);
  }
  used() { let n = 0; for (const r of this.recs.values()) n += (r.v?.data?.length || 0) + 120; for (const b of this.blobs.values()) n += b.size || b.byteLength || 0; return n; }

  /* ---- bigger things: pictures, films, anything. Named after what is in them ---- */
  async keepBlob(blob) {
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
    await this.setBlob(hash, blob); return hash;
  }
  async setBlob(hash, blob) {
    this.blobs.set(hash, blob); if (!this.db) return;
    await new Promise((ok, no) => { const t = this.db.transaction('blobs', 'readwrite'); t.objectStore('blobs').put(blob, hash); t.oncomplete = ok; t.onabort = () => { this.blobs.delete(hash); no(t.error); }; });
  }
  url(hash) { if (!this.urls.has(hash)) { const b = this.blobs.get(hash); if (!b) return ''; this.urls.set(hash, URL.createObjectURL(b)); } return this.urls.get(hash); }
  /** Erases what is in a file once no other file holds the same. */
  dropBlob(node, left) {
    const m = /^kept:(\w+)/.exec(node.data || ''); if (!m || Object.values(left).some(n => n.data === node.data)) return;
    if (this.urls.has(m[1])) { URL.revokeObjectURL(this.urls.get(m[1])); this.urls.delete(m[1]); }
    this.blobs.delete(m[1]); if (this.db) this.db.transaction('blobs', 'readwrite').objectStore('blobs').delete(m[1]);
    this.onblobgone?.(m[1], node);
  }

  /* ---- taking in what another device did ---- */
  /** One record from elsewhere. True when it changed something here. */
  take({ k, v, t }, seq) {
    const mine = this.recs.get(k);
    if (mine && mine.t === t) { mine.seq = seq; if (mine.dirty) { mine.dirty = false; } this.write(mine); return false; }
    if (mine && mine.t > t) { mine.seq = seq; mine.dirty = true; this.write(mine); this.bothChanged(mine, v); return false; }
    if (mine?.dirty) this.bothChanged({ k, v, t }, mine.v);
    this.put(k, v, { t, seq, dirty: false }); this.refs.delete(k);
    return true;
  }
  /** Text changed on two devices at once: the later one stays, the other becomes a file beside it. */
  bothChanged(winner, lost) {
    const a = winner.v; if (!winner.k.startsWith('f/') || !a || !lost || a.kind !== 'text' || lost.kind !== 'text' || a.data === lost.data || !lost.data?.trim()) return;
    const id = 'n' + this.meta.device + Date.now().toString(36), [, stem, ext = ''] = /^(.+?)(\.\w{1,5})?$/.exec(lost.name);
    this.put('f/' + id, { ...lost, id, parent: a.parent, name: `${stem} (${LANG('other device')})${ext}`.slice(0, 120) }); this.extra = true;
  }
  tell(keys) { for (const f of this.listeners) f(keys); }

  async wipe() {
    this.recs.clear(); this.blobs.clear(); this.refs.clear(); this.meta = {};
    try { localStorage.removeItem(this.name + ':late'); } catch { /* nothing there */ }
    if (!this.db) return; this.db.close(); this.db = null;
    await new Promise(ok => { const r = indexedDB.deleteDatabase(this.name); r.onsuccess = r.onerror = r.onblocked = ok; });
  }
}

/** Two devices can move folders into each other, or one can erase a folder the other just filled.
 *  Whatever has lost its place comes back in Documents. */
function sound(nodes) {
  for (const id in nodes) {
    let n = nodes[id]; const seen = new Set();
    while (n && n.parent && !seen.has(n.id)) { seen.add(n.id); n = nodes[n.parent]; }
    if ((!n || n.parent) && nodes.documents) nodes[id] = { ...nodes[id], parent: 'documents' };
  }
  return nodes;
}
