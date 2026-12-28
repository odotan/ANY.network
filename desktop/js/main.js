// The page around the desktop. It keeps your things, draws one look or the other over them,
// and changes between the two without anything moving. The desktops (mac/, start/) are the ones
// of ANY OS; they ask this page for everything they load and give it everything they save.
import { Store, PLACES } from './store.js';
import { Sync } from './sync.js';
import { online, nearby } from './online.js';
import { makePhrase, fromWords, tidy, keysOf } from './phrase.js';
import { offer, accept, arrived } from './hand-over.js';
import { wrap, unwrap } from './carry.js';
import { STORAGE, LOOKS, VERSION, HERE } from './config.js';
import { door } from './door.js';

const $ = q => document.querySelector(q), stage = $('#stage'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// In the preview, two devices sit on one page and share the storage that page holds.
const page = (() => { try { return parent !== window && parent.anyStorage || null; } catch { return null; } })();
const place = page && /^any:(\w+)$/.exec(window.name)?.[1];
const own = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]storage=([^&]*)/.exec(location.search)?.[1];   // only for tests on this computer; empty means none
const storage = page ? nearby(page) : own ? online(decodeURIComponent(own)) : STORAGE && own !== '' ? online(STORAGE) : null;
let store, sync, live = null, shut = false;

const NAMES = [['f/', 'files'], ['n/', 'notes'], ['e/', 'events'], ['s/', 'settings'], ['l/', 'settings']];
/** What one look gets to talk with. When the other look takes over, the old one is no longer heard. */
function handle(look, frame) {
  const me = { look, frame, ears: new Set(), eyes: new Set(), save_: null, home: api,
    load: name => store.load(name, look),
    save: (name, v) => live !== me || me.dead ? true : store.save(name, v, look),
    on: fn => me.ears.add(fn), onState: fn => { me.eyes.add(fn); return () => me.eyes.delete(fn); },
    ready(save) { me.save_ = save; me.ready_ = true; me.done?.(); },
    src: hash => store.url(hash), has: hash => store.blobs.has(hash), keepFile: f => store.keepBlob(f), blob: hash => store.blobs.get(hash),
    used: () => store.used(), get keeps() { return store.keep; }, version: VERSION };
  return me;
}
/** Has the desktop hand over what it hasn't saved yet. */
function flush() { try { live?.save_?.(); } catch (e) { console.warn(e); } }
/** The windows as they are now, for the next device that opens this desktop. */
function windows() { const s = store?.recs.get('d/session')?.v; if (s && JSON.stringify(s) !== JSON.stringify(store.recs.get('w/last')?.v)) store.put('w/last', s); }

function open(look, from, first) {
  const old = live, frame = document.createElement('iframe'), me = handle(look, frame);
  flush(); store.setMeta('look', look); if (store.recs.get('x/look')?.v !== look && (old || first)) store.put('x/look', look);
  Object.assign(frame, { src: LOOKS[look].path, title: LANG(LOOKS[look].title), allow: 'fullscreen; clipboard-write; autoplay' }); frame.className = 'look coming';
  if (old) old.frame.inert = true;
  live = me; stage.append(frame);
  me.done = async () => {
    await new Promise(r => setTimeout(r, 120));
    if (old || from) {
      const [x, y] = from || [innerWidth / 2, innerHeight / 2], far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      stage.classList.add('rising'); frame.classList.remove('coming');
      if (!calm()) await frame.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far + 20}px at ${x}px ${y}px)` }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' }).finished.catch(() => {});
    } else { frame.classList.remove('coming'); if (!calm()) frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); }
    old?.frame.remove(); door.close('first'); stage.classList.remove('rising'); frame.contentWindow.focus(); api.changed();
  };
}
function listen() {
  store.listeners.add(keys => { const names = new Set(keys.map(k => NAMES.find(([p]) => k.startsWith(p))?.[1]).filter(Boolean)); if (store.extra) names.add('files'); for (const f of live?.ears || []) for (const n of names) f(n, store.load(n, live.look)); });
}
function begin(s) { store = s; sync = new Sync(store, storage, { flush, changed: () => api.changed() }); listen(); }

export const api = {
  LOOKS, VERSION, attach(win) { return live?.frame.contentWindow === win ? live : null; },
  changed() { for (const f of live?.eyes || []) f(); },
  get look() { return live?.look; }, get signedIn() { return !!store?.meta.keys; }, get storage() { return storage?.address || ''; }, get guest() { return !store.keep; },
  get state() { return { state: sync.state, why: sync.why, at: sync.at, size: sync.size, room: sync.room, now: sync.now, over: Object.keys(sync.over), shut: !!store.meta.shut }; },
  get here() { return HERE(); },
  switchTo(look, from) { if (look !== live?.look && LOOKS[look]) open(look, from); },
  /** True the first time only, on this device. */
  once(what) { if (store.meta[what]) return false; store.setMeta(what, true); return true; },
  show: (what, arg) => door.open(what, arg), syncNow: () => sync.settle(), flush,

  makePhrase,
  /** The words are written down: from here on they are this desktop's name and key. */
  async usePhrase(words) {
    const r = await fromWords(words); if (!r.ok) return r;
    const was = sync.keys; flush(); windows();
    sync.begin(await keysOf(r.secret)); for (const x of store.recs.values()) if (!x.k.startsWith('d/')) { x.dirty = true; x.seq = 0; store.write(x); }
    if (was && storage) storage.visit({ box: was.box, pass: was.pass, erase: true }).catch(() => {});   // the old phrase opens nothing any more
    if (storage) await sync.run(); api.changed(); return { ok: true, secret: r.secret };
  },
  /** Opens the desktop of a phrase here. file: one that was carried over. mine: false on somebody else's computer. */
  async signIn(text, more) { const r = await fromWords(tidy(text)); return r.ok ? api.enter(r.secret, more) : r; },
  async enter(secret, { file, mine = true } = {}) {
    try {
      const keys = await keysOf(secret), brought = file && await unwrap(file, secret);
      if (!file) {
        if (!storage) return { ok: false, needsFile: true, why: LANG('This phrase is right. Now give me the file you saved on the other device.') };
        const there = await storage.visit({ box: keys.box, pass: keys.pass, since: 1e15 });
        if (there.status === 404) return { ok: false, why: LANG('Nothing is kept under this phrase. Look at the words again, or open the first device so that it can send.') };
        if (there.status !== 200) throw new Error(LANG(there.body?.why || 'Online storage doesn’t answer.'));
      }
      // From here on this device changes over. Whatever somebody made here before comes along.
      flush(); if (live) live.dead = true; sync.pause();
      const aside = mine && !store.empty ? ownFiles() : [], { device, look } = store.meta, next = mine ? store : new Store('guest', false);
      if (mine) { await store.wipe(); store.listeners.clear(); store.dirtyFns.clear(); }
      await next.open(); if (device) next.setMeta('device', device); if (look && mine) next.setMeta('look', look);
      for (const [h, b] of brought?.blobs || []) await next.setBlob(h, b);
      for (const x of brought?.recs || []) next.put(x.k, x.v, { t: x.t, seq: 0, dirty: true });
      next.setMeta('keys', keys); next.setMeta('cursor', 0); next.setMeta('sent', []);
      begin(next); if (storage) await sync.run(); if (aside.length) await setAside(aside);
      if (store.empty) throw new Error(sync.why || LANG('The desktop didn’t arrive.'));
    } catch (e) { console.warn(e); return { ok: false, why: e.message }; }
    door.close(); open(store.recs.get('x/look')?.v || store.meta.look || 'mac'); return { ok: true };
  },
  /** The same desktop on a phone, without typing: a code to read with its camera, once. */
  offer: (secret, used) => storage && offer(storage, secret, used),
  accept: (key, more) => accept(storage, key).then(r => r.ok ? api.enter(r.secret, more) : r),
  /** The whole desktop as one scrambled file. */
  async carry() { flush(); windows(); return wrap(store, store.meta.keys); },
  /** Takes everything off this device. In the storage it stays, and the phrase brings it back. */
  async leave() { flush(); windows(); if (sync.on) { await sync.settle(); if (sync.state !== 'same') return { ok: false, why: LANG('The last changes couldn’t be sent, so nothing was taken away. Try again when you’re online.') }; } shut = true; sync.stop(); live = null; await store.wipe(); location.reload(); return { ok: true }; },
  async erase() { shut = true; if (sync.keys && storage) await storage.visit({ box: sync.keys.box, pass: sync.keys.pass, erase: true }).catch(() => {}); live = null; await store.wipe(); location.reload(); },
};
/** Files somebody made here before opening another desktop. They come along in a folder of their own. */
function ownFiles() {
  const n = store.load('files') || {}, own = x => !PLACES.has(x.id) && !(/^n\d{1,2}$/.test(x.id) && x.made === x.changed), trash = x => { for (; x; x = n[x.parent]) if (x.id === 'trash') return true; return false; };
  return Object.values(n).filter(x => own(x) && !trash(x)).map(x => ({ x, blob: /^kept:/.test(x.data || '') ? store.blobs.get(x.data.slice(5)) : null }));
}
async function setAside(list) {
  const ids = new Map(list.map(({ x }) => [x.id, 'n' + crypto.randomUUID().slice(0, 13).replace('-', '')])), t = Date.now(), box = 'n' + crypto.randomUUID().slice(0, 13).replace('-', '');
  store.put('f/' + box, { id: box, name: LANG('From this device'), kind: 'folder', parent: 'desktop', made: t, changed: t, tags: [] });
  for (const { x, blob } of list) { if (blob) await store.setBlob(x.data.slice(5), blob); const id = ids.get(x.id); store.put('f/' + id, { ...x, id, parent: ids.get(x.parent) || box }); }
  store.tell(['f/' + box]);
}

/** With the page kept on the device, the desktop opens without internet too. A newer one takes over when the page opens. */
async function offline() {
  if (page || !('serviceWorker' in navigator) || !isSecureContext) return;
  try {
    const reg = await Promise.race([navigator.serviceWorker.register('sw.js'), new Promise(r => setTimeout(r, 1500))]);
    if (reg?.waiting && navigator.serviceWorker.controller) { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); reg.waiting.postMessage('go'); await new Promise(r => setTimeout(r, 4000)); }
  } catch (e) { console.warn(e); }
}
addEventListener('pagehide', () => { if (shut) return; flush(); store?.leave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !shut && store) { flush(); windows(); store.leave(); if (sync.on) sync.run(); } });
await offline();
begin(await new Store('any-desktop' + (place ? ':' + place : '')).open());
store.onfull = () => live?.ears.forEach(f => f('full'));
door.start(api);
api.begin = (look, from) => { open(look, from, true); navigator.storage?.persist?.().catch?.(() => {}); };
// Only now can others ask for anything: the first screen is up before a press can come.
window.anyHome = api;
const key = arrived(); if (key && storage) door.open('arrive', key);
else if (store.empty && !store.meta.look) door.open('first'); else open(store.meta.look || 'mac');
export { open };
