// Keeps this device and the mailbox the same. Everything is scrambled here, before it leaves,
// and unscrambled here, after it came.
import { hide, seal, unseal, pack, unpack, keysOf } from './phrase.js';

const PIECE = 1_000_000;                              // bigger things travel in pieces
const LATER = 1200, LOOK = [10000, 45000];            // after a change; and every so often, more often while things change
export class Sync {
  /** mailbox: { visit(ask), one(ask) }, each answers {status, body}. home: the page around the desktop. */
  constructor(store, mailbox, home) {
    Object.assign(this, { store, mailbox, home, state: 'off', keys: null, busy: null, names: new Map() });
    store.dirtyFns.add(() => this.soon(LATER));
    store.onblobgone = (hash, node) => { if (!this.keys) return; const n = Math.ceil((node.size || 1) / PIECE); store.setMeta('gone', [...(store.meta.gone || []), ...Array.from({ length: n }, (_, i) => `b/${hash}/${i}`)]); store.setMeta('sent', (store.meta.sent || []).filter(h => h !== hash)); this.soon(LATER); };
    addEventListener('online', () => this.soon(0)); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.soon(0); });
    this.keys = store.meta.keys || null; if (this.on) { this.state = 'waiting'; this.soon(0); }
  }
  get on() { return !!this.keys && !!this.mailbox; }
  say(state, why) { this.state = state; this.why = why; if (state === 'same') this.at = Date.now(); this.home.changed(); }
  soon(ms) { if (!this.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), ms); }

  async start(secret) { this.keys = await keysOf(secret); this.names.clear(); this.store.setMeta('keys', this.keys); this.store.setMeta('cursor', 0); this.store.setMeta('sent', []); }
  stop() { clearTimeout(this.timer); this.keys = null; for (const k of ['keys', 'cursor', 'sent', 'gone']) this.store.setMeta(k, undefined); this.say('off'); }
  async id(name) { if (!this.names.has(name)) this.names.set(name, await hide(this.keys, name)); return this.names.get(name); }

  /** Is there a desktop under this phrase? */
  async exists() { const r = await this.mailbox.visit({ box: this.keys.box, pass: this.keys.pass, since: 1e15 }); if (r.status === 404) return false; if (r.status !== 200) throw new Error(LANG(r.body?.why || 'The mailbox doesn’t answer.')); return true; }

  async run() {
    if (this.busy) { this.again = true; return this.busy; }
    if (!this.on) return;
    if (navigator.onLine === false) { this.say('away'); return; }
    this.say('moving');
    this.busy = this.round().then(() => { this.fails = 0; this.say('same'); this.soon(document.hidden ? 300000 : LOOK[Date.now() - (this.moved || 0) < 180000 ? 0 : 1]); }, e => { console.warn(e); this.fails = (this.fails || 0) + 1; this.say('stuck', e.message); this.soon(Math.min(300000, 4000 * 2 ** this.fails)); }).finally(() => { this.busy = null; if (this.again) { this.again = false; this.soon(200); } });
    return this.busy;
  }
  async round() {
    const { store, keys } = this;
    for (let turn = 0; turn < 60; turn++) {
      this.home.flush();
      const dirty = [...store.recs.values()].filter(r => r.dirty), send = []; let bytes = 0;
      for (const r of dirty) {
        if (send.length >= 150 || bytes > 2e6) break;
        await this.slim(r); if (store.recs.get(r.k) !== r) continue;
        await this.sendBlob(r.v);
        const id = await this.id(r.k), data = await seal(keys, id, pack({ k: r.k, v: r.v, t: r.t })); bytes += data.length; send.push({ r, id, t: r.t, was: r.seq || 0, data });
      }
      const drop = await Promise.all((store.meta.gone || []).slice(0, 150).map(n => this.id(n)));
      const { status, body } = await this.mailbox.visit({ box: keys.box, pass: keys.pass, since: store.meta.cursor || 0, put: send.map(({ id, was, data }) => ({ id, was, data })), drop });
      if (this.keys !== keys) return;
      // The mailbox lost this desktop or began again. This device still has all of it, and puts it back.
      if (status === 404 || (status === 200 && store.meta.cursor && (body.made || body.seq < store.meta.cursor))) { for (const r of store.recs.values()) if (!r.k.startsWith('d/')) { r.dirty = true; r.seq = 0; store.write(r); } store.setMeta('cursor', 0); store.setMeta('sent', []); store.setMeta('gone', []); if (status === 404 && !store.recs.size) return; continue; }
      if (status !== 200) throw new Error(body?.why ? LANG(body.why) : LANG('The mailbox said {status}.', { status }));
      if (send.length || body.items.length) this.moved = Date.now();
      if (drop.length) store.setMeta('gone', (store.meta.gone || []).slice(150));
      const got = []; for (const i of body.items) { if (!i.data) continue; try { got.push({ ...unpack(await unseal(keys, i.id, i.data)), seq: i.seq }); } catch { /* a piece of something bigger, or not ours */ } }
      // From here to the end nothing waits, so the desktop can't change in between.
      this.home.flush();
      for (const s of send) if (body.took[s.id]) { const r = store.recs.get(s.r.k); r.seq = body.took[s.id]; if (r.t === s.t) r.dirty = false; store.write(r); }
      store.extra = false; const changed = got.filter(g => store.take(g, g.seq)).map(g => g.k);
      store.setMeta('cursor', body.seq); this.size = body.size; this.room = body.room;
      if (changed.length || store.extra) store.tell(changed);
      this.fetchBlobs();
      if (!body.more && ![...store.recs.values()].some(r => r.dirty) && !(store.meta.gone || []).length) return;
    }
  }

  /* ---- what is in bigger files ---- */
  /** A picture drawn here is kept as text at first. Before it travels it becomes a file like any other. */
  async slim(r) {
    const d = r.v?.data; if (!r.k.startsWith('f/') || typeof d !== 'string' || !d.startsWith('data:') || d.length < 200000) return;
    const blob = await (await fetch(d)).blob(), hash = await this.store.keepBlob(blob); if (this.store.recs.get(r.k) !== r) return;
    this.store.put(r.k, { ...r.v, data: 'kept:' + hash, size: blob.size, type: blob.type }); this.store.refs.delete(r.k); this.store.tell([r.k]);
  }
  async sendBlob(node) {
    const m = /^kept:(\w+)/.exec(node?.data || ''); if (!m || (this.store.meta.sent || []).includes(m[1])) return;
    const blob = this.store.blobs.get(m[1]); if (!blob) return;
    for (let i = 0; i * PIECE < blob.size; i++) {
      const id = await this.id(`b/${m[1]}/${i}`), data = await seal(this.keys, id, new Uint8Array(await blob.slice(i * PIECE, (i + 1) * PIECE).arrayBuffer()));
      const r = await this.mailbox.visit({ box: this.keys.box, pass: this.keys.pass, since: 1e15, put: [{ id, was: 0, data, big: true }] });
      if (r.status !== 200) throw new Error(LANG(r.body?.why || 'A file could not be sent.'));   // refused only means that it is there already
    }
    this.store.setMeta('sent', [...(this.store.meta.sent || []), m[1]]);
  }
  /** Gets the pictures and films that a file here speaks of and that are not here yet. */
  async fetchBlobs() {
    if (this.fetching) return; this.fetching = true; const { store, keys } = this;
    try {
      const need = store.under('f/').map(r => r.v).filter(v => /^kept:/.test(v?.data || '') && !store.blobs.has(v.data.slice(5))).sort((a, b) => a.size - b.size);
      for (const n of need) {
        const hash = n.data.slice(5), parts = []; if (store.blobs.has(hash)) continue;
        for (let i = 0; i * PIECE < n.size; i++) { const id = await this.id(`b/${hash}/${i}`), r = await this.mailbox.one({ box: keys.box, pass: keys.pass, id }); if (r.status !== 200) break; parts.push(await unseal(keys, id, r.body)); }
        const blob = new Blob(parts, { type: n.type || '' }); if (blob.size !== n.size || this.keys !== keys) continue;
        await store.setBlob(hash, blob); store.setMeta('sent', [...(store.meta.sent || []), hash]); store.refs.delete('f/' + n.id); store.tell(['f/' + n.id]);
      }
    } catch (e) { console.warn(e); } finally { this.fetching = false; }
  }
}
