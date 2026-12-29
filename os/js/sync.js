// Keeps this device and the storage the same. Everything is scrambled here, before it leaves,
// and unscrambled here, after it came.
import { hide, seal, unseal, pack, unpack } from './phrase.js';

const PIECE = 1_000_000, HANDS = 3;                   // bigger things travel in pieces, a few at a time
const SPARE = 30;                                     // days that a passkey's box outlives the desktop, so that it never goes first
const LATER = 1200, LOOK = [10000, 45000, 900000];    // after a change; and every so often: more often while things change, rarely when the storage says so itself
const KEPT = /^kept:(\w+)/, hashOf = v => KEPT.exec(v?.data || '')?.[1];
/** Does all of the work, a few at a time. */
async function inHands(list, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(HANDS, list.length) }, async () => { while (i < list.length) await fn(list[i++]); })); }
const full = Object.assign(new Error('full'), { full: true });

export class Sync {
  /** storage: { visit(ask), one(ask), live?(keys, heard, up) }, the first two answer {status, body}. home: the page around the desktop. */
  constructor(store, storage, home) {
    Object.assign(this, { store, storage, home, state: 'off', keys: null, busy: null, names: new Map(), size: store.meta.size, room: store.meta.room });
    store.dirtyFns.add(() => this.soon(LATER));
    store.onblobgone = (hash, node) => { if (!this.keys) return; const n = Math.ceil((node.size || 1) / PIECE); store.setMeta('gone', [...(store.meta.gone || []), ...Array.from({ length: n }, (_, i) => `b/${hash}/${i}`)]); store.setMeta('sent', (store.meta.sent || []).filter(h => h !== hash)); if (this.over[hash]) this.setOver(hash, false); this.soon(LATER); };
    addEventListener('online', () => this.soon(0)); addEventListener('offline', () => this.on && this.say('away')); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.soon(0); });
    this.keys = store.meta.keys || null; if (this.on) { this.state = 'waiting'; this.listen(); this.soon(0); }
  }
  get on() { return !!this.keys && !!this.storage; }
  say(state, why) { this.state = state; this.why = why; if (state === 'same') this.at = Date.now(); this.home.changed(); }
  soon(ms) { if (!this.on) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.run(), ms); }

  /** The storage knocks when another device put something in. */
  listen() { this.hangUp?.(); this.heard = 0; this.hangUp = this.storage.live?.(this.keys, n => { this.heard = n; if (n > (this.store.meta.cursor || 0) && !this.busy) this.soon(50); }, up => { this.line = up; if (up) this.soon(0); }); }
  begin(keys) { this.keys = keys; this.names.clear(); for (const [k, v] of Object.entries({ keys, cursor: 0, sent: [], gone: undefined, shut: undefined, tended: undefined })) this.store.setMeta(k, v); if (this.on) this.listen(); }
  pause() { clearTimeout(this.timer); this.hangUp?.(); this.hangUp = null; this.line = false; this.keys = null; }
  stop() { this.pause(); for (const k of ['keys', 'cursor', 'sent', 'gone', 'size', 'room']) this.store.setMeta(k, undefined); this.say('off'); }
  async id(name) { if (!this.names.has(name)) this.names.set(name, await hide(this.keys, name)); return this.names.get(name); }

  async run() {
    if (this.busy) { this.again = true; return this.busy; }
    if (!this.on) return;
    if (navigator.onLine === false) { this.say('away'); return; }
    if (this.state !== 'same' || this.dirty.length) this.say('moving');
    this.busy = this.round().then(() => { if (!this.on) return; this.fails = 0; if (this.waiting().length) this.sendFiles(); else this.say('same'); this.soon(document.hidden && !this.line ? 300000 : LOOK[this.line ? 2 : Date.now() - (this.moved || 0) < 180000 ? 0 : 1]); }, e => this.stuck(e)).finally(() => { this.busy = null; if (this.again || this.heard > (this.store.meta.cursor || 0)) { this.again = false; this.heard = 0; this.soon(200); } });
    return this.busy;
  }
  stuck(e) { if (!this.on) return; console.warn(e); this.fails = (this.fails || 0) + 1; this.say('stuck', e.message); this.soon(Math.min(300000, 4000 * 2 ** this.fails)); }
  /** Until everything here is there, and the other way around, or it can't go on. */
  async settle() { for (let i = 0; i < 200 && this.on; i++) { await this.run(); await this.sending; await this.fetching; if (['stuck', 'away'].includes(this.state) || !this.dirty.length && !this.waiting().length) return; } }
  get dirty() { return [...this.store.recs.values()].filter(r => r.dirty); }
  async round() {
    const { store, keys } = this;
    for (let turn = 0; turn < 60; turn++) {
      this.home.flush();
      const held = new Set(this.waiting()), send = []; let bytes = 0;      // a file goes once what is in it is there
      for (const r of this.dirty) {
        if (send.length >= 150 || bytes > 2e6) break; if (held.has(r)) continue;
        await this.slim(r); if (store.recs.get(r.k) !== r) continue;
        const id = await this.id(r.k), data = await seal(keys, id, pack({ k: r.k, v: r.v, t: r.t })); bytes += data.length; send.push({ r, id, t: r.t, was: r.seq || 0, data });
      }
      const drop = await Promise.all((store.meta.gone || []).slice(0, 150).map(n => this.id(n)));
      const { status, body } = await this.storage.visit({ box: keys.box, pass: keys.pass, since: store.meta.cursor || 0, put: send.map(({ id, was, data }) => ({ id, was, data })), drop });
      if (this.keys !== keys) return;
      if (status === 410) { this.stop(); store.setMeta('shut', true); this.home.changed(); return; }
      // The storage lost this desktop or began again. This device still has all of it, and puts it back.
      if (status === 404 || (status === 200 && store.meta.cursor && (body.made || body.seq < store.meta.cursor))) { for (const r of store.recs.values()) if (!r.k.startsWith('d/')) { r.dirty = true; r.seq = 0; store.write(r); } store.setMeta('cursor', 0); store.setMeta('sent', []); store.setMeta('gone', []); if (status === 404 && !store.recs.size) return; continue; }
      if (status !== 200) throw new Error(body?.why ? LANG(body.why) : LANG('Online storage answered {status}.', { status }));
      if (send.length || body.items.length) this.moved = Date.now();
      if (drop.length) store.setMeta('gone', (store.meta.gone || []).slice(150));
      const got = []; for (const i of body.items) { if (!i.data) continue; try { got.push({ ...unpack(await unseal(keys, i.id, i.data)), seq: i.seq }); } catch { /* a piece of something bigger, or not ours */ } }
      // From here to the end nothing waits, so the desktop can't change in between.
      this.home.flush();
      for (const s of send) if (body.took[s.id]) { const r = store.recs.get(s.r.k); r.seq = body.took[s.id]; if (r.t === s.t) r.dirty = false; store.write(r); }
      store.extra = false; const changed = got.filter(g => store.take(g, g.seq)).map(g => g.k);
      store.setMeta('cursor', body.seq); this.measure(body);
      if (changed.length || store.extra) store.tell(changed);
      this.roomAgain(); this.getFiles();
      const wait = new Set(this.waiting()); if (!body.more && !this.dirty.some(r => !wait.has(r)) && !(store.meta.gone || []).length) return this.tend(body);
    }
  }
  /** After how many days without a visit the storage erases this desktop, as its owner picked. 0 is never. */
  get wish() { return this.store.recs.get('x/away')?.v || 0; }
  /** Tells the storage, and once a day also the boxes of the passkeys, which would be left alone otherwise. */
  async tend({ away }) {
    const { store, keys, wish } = this; if (away === undefined) return;      // a storage that can't do it
    if (away !== wish) { const { status, body } = await this.storage.visit({ box: keys.box, pass: keys.pass, since: 1e15, away: wish }); if (status !== 200) throw new Error(LANG(body?.why || 'Online storage doesn’t answer.')); this.measure(body); }
    const now = wish ? `${wish} ${new Date().toISOString().slice(0, 10)}` : 'never', was = store.meta.tended; if (was === now || !was && !wish) return;
    const lost = []; for (const r of store.under('p/').filter(r => r.v)) { const { status, body } = await this.storage.visit({ box: r.v.box, pass: r.v.pass, since: 1e15, away: wish && wish + SPARE }); if (status === 404 || status === 410) lost.push(r.k); else if (status !== 200) throw new Error(LANG(body?.why || 'Online storage doesn’t answer.')); }
    if (this.keys !== keys) return; store.setMeta('tended', now); if (lost.length) this.home.lost(lost);
  }

  /* ---- what is in bigger files ---- */
  /** A picture drawn here is kept as text at first. Before it travels it becomes a file like any other. */
  async slim(r) {
    const d = r.v?.data; if (!r.k.startsWith('f/') || typeof d !== 'string' || !d.startsWith('data:') || d.length < 200000) return;
    const blob = await (await fetch(d)).blob(), hash = await this.store.keepBlob(blob); if (this.store.recs.get(r.k) !== r) return;
    this.store.put(r.k, { ...r.v, data: 'kept:' + hash, size: blob.size, type: blob.type }); this.store.refs.delete(r.k); this.store.tell([r.k]);
  }
  measure({ size, room, away, ends }) { if (size === undefined) return; Object.assign(this, { away, ends }); this.size = size; this.room = room; this.store.setMeta('size', size); this.store.setMeta('room', room); }
  get sent() { const list = this.store.meta.sent || []; if (this.sentList !== list) { this.sentList = list; this.sentSet = new Set(list); } return this.sentSet; }
  /** Files too big for the room online. They stay on the device they came from, and every device knows it. */
  get over() { return this.store.recs.get('x/over')?.v || {}; }
  setOver(hash, on) { const { [hash]: was, ...rest } = this.over; if (!!was !== on) this.store.put('x/over', on ? { ...rest, [hash]: 1 } : rest); }
  fits(size) { return this.room === undefined || this.size + size * 1.001 + 2 * PIECE <= this.room; }
  /** Files whose inside is only here so far, small ones first. */
  waiting() { const { sent, over } = this; return this.store.under('f/').filter(r => { const h = hashOf(r.v); return h && !sent.has(h) && !over[h] && this.store.blobs.has(h); }).sort((a, b) => a.v.size - b.v.size); }
  roomAgain() { for (const h of Object.keys(this.over)) { const b = this.store.blobs.get(h); if (b && this.fits(b.size)) this.setOver(h, false); } }
  /** What is on its way right now, for whoever wants to show it. */
  part(way, node) { let at = 0; this.now = { way, name: node.name, done: 0 }; return n => { at += n; const done = Math.floor(at / node.size * 100); if (done === this.now?.done) return; this.now = { way, name: node.name, done: Math.min(99, done) }; this.home.changed(); }; }
  sendFiles() {
    return this.sending ||= (async () => {
      const { store, keys } = this;
      for (let r; this.keys === keys && (r = this.waiting()[0]);) {
        const hash = hashOf(r.v), blob = store.blobs.get(hash), pieces = Array.from({ length: Math.ceil(blob.size / PIECE) }, (_, i) => i);
        try {
          if (!this.fits(blob.size)) throw full; this.say('moving'); const went = this.part('out', r.v);
          await inHands(pieces, async i => {
            const id = await this.id(`b/${hash}/${i}`), data = await seal(keys, id, new Uint8Array(await blob.slice(i * PIECE, (i + 1) * PIECE).arrayBuffer()));
            const a = await this.storage.visit({ box: keys.box, pass: keys.pass, since: 1e15, put: [{ id, was: 0, data, big: true }] });      // refused only means that it is there already
            if (a.status === 507) throw full; if (a.status !== 200) throw new Error(LANG(a.body?.why || 'A file could not be sent.')); this.measure(a.body); went(data.length);
          });
          if (this.keys === keys) store.setMeta('sent', [...(store.meta.sent || []), hash]);
        } catch (e) { if (!e.full) throw e; this.setOver(hash, true); store.setMeta('gone', [...(store.meta.gone || []), ...pieces.map(i => `b/${hash}/${i}`)]); }
        this.now = null; await this.run();
      }
    })().catch(e => { this.now = null; this.stuck(e); }).finally(() => { this.sending = null; });
  }
  /** Gets the pictures and films that a file here speaks of and that are not here yet. */
  getFiles() {
    return this.fetching ||= (async () => {
      const { store, keys } = this, need = store.under('f/').map(r => r.v).filter(v => hashOf(v) && !store.blobs.has(hashOf(v)) && !this.over[hashOf(v)]).sort((a, b) => a.size - b.size);
      for (const n of need) {
        const hash = hashOf(n), parts = [], came = this.part('in', n); if (store.blobs.has(hash) || this.keys !== keys) continue; let missing = false;
        await inHands(Array.from({ length: Math.ceil(n.size / PIECE) }, (_, i) => i), async i => { if (missing) return; const id = await this.id(`b/${hash}/${i}`), r = await this.storage.one({ box: keys.box, pass: keys.pass, id }); if (r.status !== 200) { missing = true; return; } parts[i] = await unseal(keys, id, r.body); came(parts[i].length); });
        const blob = new Blob(parts, { type: n.type || '' }); if (missing || blob.size !== n.size || this.keys !== keys) continue;
        await store.setBlob(hash, blob); store.setMeta('sent', [...(store.meta.sent || []), hash]); for (const r of store.under('f/')) if (hashOf(r.v) === hash) { store.refs.delete(r.k); store.tell([r.k]); }
      }
    })().catch(e => console.warn(e)).finally(() => { this.fetching = null; this.now = null; this.home.changed(); });
  }
}
