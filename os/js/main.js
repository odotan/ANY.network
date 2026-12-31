// The page around the desktop. It keeps your things, draws one look or the other over them,
// and changes between the two without anything moving. The desktops (mac/, start/) are the ones
// of ANY OS; they ask this page for everything they load and give it everything they save.
import { Store, PLACES } from './store.js';
import { Sync } from './sync.js';
import { online, nearby } from './online.js';
import { makePhrase, fromWords, toWords, tidy, keysOf } from './phrase.js';
import * as passkey from './passkey.js';
import { offer, accept, arrived } from './hand-over.js';
import { wrap, unwrap } from './carry.js';
import { WAY, INSTALLED, STORAGE, LOOKS, FITS, LIKE, VERSION, AWAY, HERE, around } from './config.js';
import { bring, lending, lend, askThere, askedThere, answerThere } from './bring.js';
import { door, tell } from './door.js';

const within = (what, ms, otherwise) => Promise.race([what, new Promise(r => setTimeout(r, ms, otherwise))]);      // some browsers never answer
const $ = q => document.querySelector(q), stage = $('#stage'), calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// In the preview, two devices sit on one page and share the storage that page holds.
const page = (() => { try { return parent !== window && parent.anyStorage || null; } catch { return null; } })();
const place = page && /^any:(\w+)$/.exec(window.name)?.[1];
const own = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]storage=([^&]*)/.exec(location.search)?.[1];   // only for tests on this computer; empty means none
const storage = page ? nearby(page) : own ? online(decodeURIComponent(own)) : STORAGE && own !== '' ? online(STORAGE) : null;
const site = page ? '' : around();                      // the site this page is a tab of, or ''
const framed = !page && parent !== window;                 // another page is around it, of this site or of another one
const part = framed && document.documentElement.classList.contains('part');   // a piece of the page around it, below its words
const OFF = 'any-os-off' + (place ? ':' + place : ''), LOOK = 'any-os-look' + (place ? ':' + place : '');
/** Shut down: this tab stays off, also after a reload, until somebody presses the button. Every tab has a switch of its own. */
const off = { get is() { try { if (sessionStorage.getItem(OFF)) return true; } catch { /* the history has it then */ } return !!history.state?.off; },
  set(on) { try { on ? sessionStorage.setItem(OFF, '1') : sessionStorage.removeItem(OFF); } catch { /* the history has it then */ } history.replaceState(on ? { off: true } : null, ''); } };
/** The look this device had last. It's no secret and belongs to the device, so it stays when somebody logs out. */
const lastLook = look => { try { if (look) localStorage.setItem(LOOK, look); else look = localStorage.getItem(LOOK); } catch { /* it's only a wish */ } return LOOKS[look] ? look : FITS; };
const lent = lending(), asked = askedThere(), key = arrived();                // what this page was opened for
let store, sync, live = null, shut = false, made = false, told = '', away = false, touched = -9999;

const NAMES = [['f/', 'files'], ['n/', 'notes'], ['e/', 'events'], ['s/', 'settings'], ['l/', 'settings']];
/** Inside another page, nothing takes the keyboard before somebody has touched the OS: the page around it may be in use. */
const untouched = () => framed && navigator.userActivation?.hasBeenActive === false;
function waits(win) {
  for (const it of [win, win.HTMLElement.prototype]) { const focus = it.focus; it.focus = function (how) { if (!untouched()) focus.call(it === win ? win : this, how); }; }
}
/** What a phone keeps free at its bottom edge. Its three buttons are taller by that much. */
const feet = win => { const go = () => win.document.documentElement.style.setProperty('--foot', getComputedStyle(document.documentElement).getPropertyValue('--b') || '0px'); go(); win.addEventListener('resize', go); };
const touches = win => { for (const it of ['pointerdown', 'pointerup', 'keydown', 'input']) win.addEventListener(it, () => { touched = performance.now(); }, true); };
/** An Escape that nothing here had a use for goes on to the page around, which makes the OS smaller again if it fills the view. */
const escapes = win => win.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !e.isComposing && !document.fullscreenElement && !(e.target.value && e.target.matches('input'))) tell({ smaller: true }); });
document.addEventListener('fullscreenchange', () => api.changed());
/** Made here, and this browser keeps nothing: only a login would save it. */
const loose = () => made && !store.keep && !api.signedIn;
/** Whether a refresh of the page around the tab would lose something: words of a login on the screen, or a change that isn't saved yet. */
const holds = () => away || door.busy() || performance.now() - touched < 2000 || !!live && (loose() || api.guest || !!live.open_?.() || store.writing.size > 0 || sync.on && sync.state === 'moving');
/** The page around hears yes or no, and never what it is. */
function watch() { let was = null; const look = () => { const now = holds(); if (now !== was) tell({ holds: was = now }); }; look(); setInterval(look, 500); }
/** What one look gets to talk with. When the other look takes over, the old one is no longer heard. */
function handle(look, frame) {
  const me = { look, frame, ears: new Set(), eyes: new Set(), save_: null, born: Date.now(), home: api,
    load: name => store.load(name, look),
    save(name, v) { if (live !== me || me.dead) return true; const was = store.last, r = store.save(name, v, look); if (store.last !== was && ['files', 'notes', 'events'].includes(name) && Date.now() - me.born > 4000) made = true; return r; },
    on: fn => me.ears.add(fn), onState: fn => { me.eyes.add(fn); return () => me.eyes.delete(fn); },
    ready(save, open) { me.save_ = save; me.open_ = open; me.ready_ = true; me.done?.(); },
    src: hash => store.url(hash), has: hash => store.blobs.has(hash), keepFile: f => store.keepBlob(f), blob: hash => store.blobs.get(hash),
    used: () => store.used(), get keeps() { return store.keep; }, version: VERSION };
  return me;
}
/** Has the desktop hand over what it hasn't saved yet. */
function flush() { try { live?.save_?.(); } catch (e) { console.warn(e); } }
/** The windows as they are now, for the next device that opens this desktop. */
function windows() { const s = store?.recs.get('d/session')?.v; if (s && JSON.stringify(s) !== JSON.stringify(store.recs.get('w/last')?.v)) store.put('w/last', s); }

const NOT_SENT = () => LANG('The last changes couldn’t be sent, so nothing was taken away. Try again when you’re online.');
/** Hands over everything, and sends it if that takes no longer than a moment. */
async function wind() { flush(); windows(); if (sync.on) await within(sync.settle(), 2500); }
/** This page is off from here on: it begins again and shows only the button. A page around it that made the OS bigger has its place back. */
function turnOff() { store.leave(); shut = true; off.set(true); if (framed) { tell({ smaller: true }); tell({ holds: false }); } location.reload(); }
/** Everything leaves this browser, in all of its tabs. */
async function gone() { shut = true; sync.stop(); live = null; await store.wipe(); if (store.keep) others?.postMessage({ left: true }); location.reload(); }

function open(look, from) {
  const old = live, frame = document.createElement('iframe'), me = handle(look, frame);
  if (part && !old) { tell({ screen: true }); if (from) tell({ to: 0 }); }
  flush(); store.setMeta('look', look); if (store.keep) lastLook(look);
  Object.assign(frame, { src: LOOKS[look].path, title: LANG(LOOKS[look].title), allow: 'fullscreen; clipboard-write; autoplay' }); frame.className = 'look coming';
  if (old) old.frame.inert = true;
  live = me; told = ''; stage.append(frame);
  // Whoever just pressed on a look sees it grow from there, unless it takes longer than a moment.
  const moment = setTimeout(() => door.close('first'), 700); if (!door.on) api.still();
  frame.onload = () => setTimeout(() => { if (!me.ready_ && live === me) OPENING.late(); }, 1500);      // all of it came, and yet it doesn't run
  me.done = async () => {
    clearTimeout(moment); await new Promise(r => setTimeout(r, 120)); if (live !== me) return;      // another one was opened meanwhile
    if (old || from) {
      const [x, y] = from || [innerWidth / 2, innerHeight / 2], far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      stage.classList.add('rising'); frame.classList.remove('coming');
      if (!calm()) await frame.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${far + 20}px at ${x}px ${y}px)` }], { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)' }).finished.catch(() => {});
    } else { frame.classList.remove('coming'); if (!calm()) await frame.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }).finished.catch(() => {}); }
    for (const it of stage.querySelectorAll('.look')) if (it !== frame) it.remove(); OPENING.gone(); door.close('first'); stage.classList.remove('rising'); frame.contentWindow.focus(); api.changed();
  };
}
function listen() {
  store.listeners.add(keys => { const names = new Set(keys.map(k => NAMES.find(([p]) => k.startsWith(p))?.[1]).filter(Boolean)); if (store.extra) names.add('files'); for (const f of live?.ears || []) for (const n of names) f(n, store.load(n, live.look)); });
}
/** Passkeys whose boxes are gone open nothing. Without any other way in, the OS says so until its new words are on paper. */
function lost(keys) { for (const k of keys) store.put(k, null); if (!api.passkeys.length && !store.recs.get('x/paper')?.v) store.put('x/paper', false); api.changed(); }
function begin(s) { store = s; sync = new Sync(store, storage, { flush, changed: () => { called(); api.changed(); }, lost }); listen(); neighbors(); }

/* ---- the other tabs of this browser, and the other devices, when somebody logs in or out ---- */
/** Something is open that only this page has so far. */
const unsaved = () => !!live?.open_?.() || door.busy();
const others = 'BroadcastChannel' in window ? new BroadcastChannel('any-os' + (place ? ':' + place : '')) : null;
/** Asks every other tab with the same OS to send what it has. The answers: { same, open }. A tab that sleeps doesn't answer, and has sent its things before. */
async function askOthers() {
  if (!others || !store.keep) return []; const id = crypto.randomUUID(), there = new Set(), said = new Map(); let heard = () => {};
  const on = ({ data }) => { if (data?.to !== id) return; there.add(data.me); if (data.done) said.set(data.me, data.done); heard(); };
  others.addEventListener('message', on); others.postMessage({ ask: id }); await new Promise(r => setTimeout(r, 300));
  if (said.size < there.size) await within(new Promise(r => { heard = () => said.size === there.size && r(); }), 6000);
  others.removeEventListener('message', on); return [...there].map(me => said.get(me) || { same: false });
}
const ME = crypto.randomUUID();
function neighbors() {
  if (!others) return;
  others.onmessage = async ({ data }) => {
    if (!data || !store.keep || shut) return;
    if (data.ask) { others.postMessage({ to: data.ask, me: ME }); flush(); windows(); if (sync.on) await sync.settle(); others.postMessage({ to: data.ask, me: ME, done: { same: !sync.on || sync.state === 'same', open: unsaved() } }); }
    // What this browser kept is gone or somebody else's now, so this tab begins again with what is there.
    if (data.left || data.came && !unsaved()) { shut = true; sync.pause(); live = null; location.reload(); }
  };
}
/** Logged out everywhere: a synced record gets a new name, and whoever logged in before that takes its copy away. */
let going = false;
function called() {
  if (shut || going || !store.keep || !store.meta.keys || sync.state !== 'same') return; const now = store.recs.get('x/out')?.v ?? null;
  if (store.meta.joining) { store.setMeta('out', now); store.setMeta('joining', undefined); return; }
  if (now !== (store.meta.out ?? null) && !unsaved()) api.leave().catch(e => console.warn(e)).finally(() => { going = false; });
}

export const api = {
  LOOKS, FITS, LIKE, VERSION, AWAY, site, part, attach(win) { if (live?.frame.contentWindow !== win) return null; feet(win); if (framed) { waits(win); touches(win); escapes(win); win.document.documentElement.classList.add('tabbed'); } return live; },
  /** Every look there is, the one that fits this device first: [[id, {name, like, …}], …] */
  inOrder: () => Object.entries(LOOKS).sort(([a], [b]) => (b === FITS) - (a === FITS)),
  /** Drawings that nobody saved yet, for the next look. They're gone when the page is. */
  sheets: new Map(),
  /** Only what is new is told: redrawing a bar under somebody's finger would lose the press. */
  changed() { const { at, ...now } = api.state, news = JSON.stringify([now, api.signedIn, api.look, api.isWhole, api.noPaper, api.passkeys.length]); if (news === told) return; told = news; for (const f of live?.eyes || []) f(); },
  get look() { return live?.look; }, get signedIn() { return !!store?.meta.keys; }, get storage() { return storage?.address || ''; }, get guest() { return !store.keep; },
  get state() { return { state: sync.state, why: sync.why, at: sync.at, size: sync.size, room: sync.room, away: sync.away, ends: sync.ends, now: sync.now, over: Object.keys(sync.over), shut: !!store.meta.shut }; },
  get here() { return HERE(); },
  /** The whole screen, without the browser's bars. 'can': this browser gives it to a page. 'steps': it doesn't, as on an iPhone, but the Home Screen does. '' when there's nothing to gain. */
  get whole() { return page || INSTALLED ? '' : document.fullscreenEnabled ? 'can' : 'standalone' in navigator ? 'steps' : ''; }, get isWhole() { return !!document.fullscreenElement; },
  async makeWhole(on = !api.isWhole) {
    if (api.whole === 'steps') { door.open('steps'); return false; }
    try { if (on) { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(); } else await document.exitFullscreen(); } catch (e) { console.warn(e); }
    return api.isWhole;
  },
  /** The way out: {site, address}, or null inside another page. */
  get way() { return page || lent || asked ? null : WAY(); },
  async out() { await wind(); location.href = api.way.address; },
  /** Closes the OS in this tab. Everything stays, also the login, and one button opens it again. sure: somebody read what would be lost. */
  async shutDown(sure) {
    if (!sure && (!store.keep || live?.open_?.())) { door.open('close'); return { ok: true }; }
    await wind(); if (!store.keep && api.signedIn && sync.state !== 'same') return { ok: false, why: NOT_SENT() };
    turnOff(); return { ok: true };
  },
  turnOn: null, get unsaved() { return !!live?.open_?.(); },
  /** What logging out or starting over would take away for good: something open that isn't saved, here or in another tab, and files that had no room online. */
  async onlyHere() { const rest = await askOthers(); return { open: !!live?.open_?.() || rest.some(r => r.open), files: api.signedIn ? store.under('f/').filter(r => sync.over[/^kept:(\w+)/.exec(r.v?.data || '')?.[1]] && store.blobs.has(r.v.data.slice(5))).map(r => r.v.name) : [] }; },
  /** Says that the OS is on its way, as long as nothing else can be seen. Whoever has no login here can log in meanwhile. */
  still() { if (live && !live.ready_ && !stage.querySelector('.look:not(.coming)')) OPENING.show(stage, { top: part, ways: () => storage && !api.signedIn ? [[LANG('Log in'), () => door.open('enter')]] : [] }); },
  switchTo(look, from) { if (look !== live?.look && LOOKS[look]) open(look, from); },
  /** True the first time only, on this device. */
  once(what) { if (store.meta[what]) return false; store.setMeta(what, true); return true; },
  show: (what, arg) => door.open(what, arg), syncNow: () => sync.settle(), flush,

  makePhrase,
  /** The words are written down: from here on they are this desktop's name and key. */
  async usePhrase(words) {
    const r = await fromWords(words); if (!r.ok) return r;
    await api.settle(r.secret); store.put('x/paper', true); return { ok: true, secret: r.secret };
  },
  /** This desktop gets the name and the key that a secret gives, in place of the ones it had. */
  async settle(secret) {
    const was = sync.keys; flush(); windows(); if (was) for (const k of api.passkeys) await api.dropPasskey(k.id);   // they hold the old words
    sync.begin(await keysOf(secret)); for (const x of store.recs.values()) if (!x.k.startsWith('d/')) { x.dirty = true; x.seq = 0; store.write(x); }
    if (was && storage) storage.visit({ box: was.box, pass: was.pass, erase: true }).catch(() => {});   // the old phrase opens nothing any more
    if (storage) await sync.run(); if (store.keep) others?.postMessage({ came: true }); api.changed();
  },

  /* ---- passkeys: passkey.js says how they work ---- */
  canPasskey: false,
  get passkeys() { return store.under('p/').filter(r => r.v).map(r => ({ id: r.k.slice(2), ...r.v })).sort((a, b) => a.made - b.made); },
  /** Whether there are no words on paper: only a passkey opens this OS, or not even that. */
  get noPaper() { const paper = store.recs.get('x/paper')?.v; return api.signedIn && !paper && (api.passkeys.length > 0 || paper === false); },
  /** Has the storage erase this OS when nobody opens it for so many days. 0: never. */
  async awayFor(days) {
    const was = sync.wish; store.put('x/away', days); await sync.settle(); if (sync.away === days && sync.state === 'same') return { ok: true };
    store.put('x/away', was); return { ok: false, why: sync.state === 'away' ? LANG('There is no connection right now.') : sync.why || LANG('Online storage doesn’t answer.') };
  },
  /** Asks the device for a new passkey, or for one that is there. In a tab of another site that may take a small window. */
  async askPasskey(what, only) { away = true; try { return passkey.here(what === 'make') ? await passkey[what](only) : await askThere(what, site); } finally { away = false; } },
  /** A new OS login with a passkey: the words are made and locked away in one go, and wait there for the paper. */
  async startWithPasskey(p) { const { secret } = await fromWords(await makePhrase()); return await api.addPasskey(p, secret, () => api.settle(secret)); },
  /** One more passkey for this OS. secret: what its words stand for. */
  async addPasskey(p, secret, first) {
    try { const at = await passkey.lock(storage, p.bits, secret); await first?.(); store.put('p/' + p.id, { ...at, made: Date.now(), where: p.where }); store.setMeta('tended', undefined); sync.soon(0); api.changed(); return { ok: true }; }
    catch (e) { console.warn(e); passkey.forget(p.id); return { ok: false, why: e.message }; }
  },
  async dropPasskey(id) {
    const k = api.passkeys.find(x => x.id === id); if (!k) return { ok: true };
    try { const r = await storage.visit({ box: k.box, pass: k.pass, erase: true }); if (![200, 404, 410].includes(r.status)) throw new Error(LANG(r.body?.why || 'Online storage doesn’t answer.')); } catch (e) { return { ok: false, why: e.message }; }
    store.put('p/' + id, null); passkey.forget(id); api.changed(); return { ok: true };
  },
  /** What a passkey opens: {ok, secret}. mine: it has to be this very OS. */
  async behind(p, mine) {
    try { const r = await passkey.open(storage, p.bits); return !r.ok || !mine || (await keysOf(r.secret)).box === store.meta.keys.box ? r : { ok: false, why: LANG('That passkey opens another OS.') }; } catch (e) { return { ok: false, why: e.message }; }
  },
  async enterWithPasskey(p, more) { const r = await api.behind(p); return r.ok ? api.enter(r.secret, more) : r; },
  /** The words typed once more, for this very OS. */
  async sameWords(text) { const r = await fromWords(tidy(text)); return !r.ok || (await keysOf(r.secret)).box === store.meta.keys.box ? r : { ok: false, why: LANG('These words open another OS.') }; },
  wordsOf: toWords, onPaper() { store.put('x/paper', true); api.changed(); }, answerThere,
  /** Opens the desktop of a phrase here. file: one that was carried over. mine: false on somebody else's computer. */
  async signIn(text, more) { const r = await fromWords(tidy(text)); return r.ok ? api.enter(r.secret, more) : r; },
  async enter(secret, { file, mine = true, keys } = {}) {
    try {
      keys ||= await keysOf(secret); const brought = file && await unwrap(file, secret);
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
      next.setMeta('keys', keys); next.setMeta('joining', true); next.setMeta('cursor', 0); next.setMeta('sent', []);
      begin(next); if (storage) await sync.run(); if (aside.length) await setAside(aside);
      if (store.empty) throw new Error(sync.why || LANG('Your OS didn’t arrive.'));
    } catch (e) { console.warn(e); return { ok: false, why: e.message }; }
    if (mine) others?.postMessage({ came: true }); door.close(); open(store.meta.look || lastLook()); if (lent) door.open('lend'); return { ok: true };
  },
  /** The same desktop on a phone, without typing: a code to read with its camera, once. */
  offer: (secret, used) => storage && offer(storage, secret, used),
  accept: (key, more) => accept(storage, key).then(r => r.ok ? api.enter(r.secret, more) : r),
  /** In a tab of another site: the login comes over from this page's own address, in a window that asks first. */
  bring: () => { away = true; return bring(site, keys => api.enter(null, { keys })).finally(() => { away = false; }); }, lend: () => lend(store.meta.keys), get lent() { return lent; }, get any() { return !store.empty || !!store.meta.look; },
  /** The whole desktop as one scrambled file. */
  async carry() { flush(); windows(); return wrap(store, store.meta.keys); },
  /** Takes everything off this device. In the storage it stays, and the phrase brings it back. */
  async leave({ everywhere } = {}) {
    going = true; flush(); windows(); const rest = await askOthers(), was = store.recs.get('x/out')?.v ?? null; if (everywhere) store.put('x/out', store.meta.device + Date.now().toString(36));
    if (sync.on) { await sync.settle(); if (sync.state !== 'same' || rest.some(r => !r.same)) { if (everywhere) store.put('x/out', was); going = false; return { ok: false, why: NOT_SENT() }; } }
    await gone(); return { ok: true };
  },
  async erase() { shut = true; if (sync.keys && storage) await storage.visit({ box: sync.keys.box, pass: sync.keys.pass, erase: true }).catch(() => {}); await gone(); },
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

/** With the page kept on the device, the desktop opens without internet too. A newer one that waits there takes over before anything shows. */
const kept = !page && 'serviceWorker' in navigator && isSecureContext ? navigator.serviceWorker : null, special = lent || asked || key;      // opened for something, and that comes first
const take = worker => { kept.addEventListener('controllerchange', () => location.reload(), { once: true }); worker.postMessage('go'); };
async function newest() {
  if (!kept?.controller || special) return;
  try { const reg = await within(kept.getRegistration(), 500); if (reg?.waiting) { take(reg.waiting); await new Promise(r => setTimeout(r, 2500)); } } catch (e) { console.warn(e); }
}
/** Keeping it, and looking for a newer one, takes many files. So it starts only once there's something to see. */
async function offline() {
  if (!kept) return;
  try {
    const had = kept.controller, reg = await kept.register('sw.js'); if (!had || special) return;
    // One that comes while nobody has touched anything yet takes over at once.
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.userActivation && !navigator.userActivation.hasBeenActive) take(w); }); });
    reg.update().catch(() => {});
  } catch (e) { console.warn(e); }
}
addEventListener('beforeunload', e => { if (loose() && !shut) e.preventDefault(); });
addEventListener('pagehide', () => { if (shut) return; flush(); store?.leave(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !shut && store) { flush(); windows(); store.leave(); if (sync.on) sync.run(); } });
if (framed) { waits(window); touches(window); escapes(window); }
if (site === null) { door.start(api); door.open('outside'); await new Promise(() => {}); }
if (off.is && !lent && !asked && !key) {
  door.start(api); if (framed) tell({ holds: false }); door.open('off'); await new Promise(r => { api.turnOn = r; });
  off.set(false); OPENING.show(stage, { top: part }); door.close();
}
await newest();
begin(await new Store('any-desktop' + (place ? ':' + place : '')).open());
if (storage && !page) api.canPasskey = await within(passkey.can(), 1500, true);
store.onfull = () => live?.ears.forEach(f => f('full'));
door.start(api); if (framed) watch();
api.begin = (look, from) => { open(look, from); navigator.storage?.persist?.().catch?.(() => {}); };
// Only now can others ask for anything: the first screen is up before a press can come.
window.anyHome = api;
if (asked) door.open('there', asked); else if (key && storage) door.open('arrive', key); else if (lent) door.open('lend');
else if (store.empty && !store.meta.look) door.open('first'); else open(store.meta.look || lastLook());
(async () => { for (let i = 0; i < 40 && live && !live.ready_; i++) await new Promise(r => setTimeout(r, 250)); setTimeout(offline, 500); })();
export { open };
