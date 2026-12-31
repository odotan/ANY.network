// The way from the desktop to the page around it, which keeps everything and can change the
// look. Opened alone, without that page, the desktop works as before and keeps its own things.
import { emitter } from './dom.js';

export const home = (() => { try { return parent !== window && parent.anyHome?.attach(window) || null; } catch { return null; } })();
const remote = emitter();
/** on(name, fn): what another device changed, as the whole new value. */
export const remoteOn = (name, fn) => remote.on((n, v) => n === name && fn(v));

/** Has the desktop load and save through the page around it. */
export function tie(system) {
  system.kept = data => /^kept:\w+$/.test(data || '') && home ? home.src(data.slice(5)) : '';
  if (!home) return;
  Object.assign(system, { load: home.load, save: home.save, used: home.used, eraseAll() { home.home.erase(); }, restart() { home.home.flush(); location.reload(); }, fullScreen: () => home.home.makeWhole() });
  home.onState(() => document.documentElement.classList.toggle('is-whole', home.home.isWhole));
  Object.defineProperty(system, 'keeps', { get: () => home.keeps });
  navigator.storage?.estimate?.().then(e => { if (e.quota) system.machine = { disk: e.quota, free: e.quota - e.usage }; }).catch(() => {});
  home.ears.clear(); home.on((name, value) => remote.emit(name, value));
}
export const newId = () => 'n' + [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');
export const middle = e => { const r = e?.currentTarget?.getBoundingClientRect?.() || e?.target?.getBoundingClientRect?.(); return r && r.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2]; };
/** The other looks: [[id, {name, like, …}], …] */
export const otherLooks = () => Object.entries(home.home.LOOKS).filter(([id]) => id !== home.look);
/** Whether this place can have the whole screen, or show the way to it. */
export const canWhole = () => !home || !!home.home.whole;
/** The whole screen, without the browser's bars: the line for it in the menus. */
export const screenItems = () => home?.home.whole ? [{ t: home.home.isWhole ? 'Leave full screen' : 'Use the whole screen', glyph: 'full', run: () => home.home.makeWhole() }] : [];
/** The way back to the site, when nothing else is around the OS. */
export const outItems = () => home?.home.way ? [{ t: LANG('Back to {site}', { site: home.home.way.site }), glyph: document.dir === 'rtl' ? 'fwd' : 'back', run: () => home.home.out() }] : [];
/** The login in the desktop's own menus. */
export const loginItems = () => {
  const api = home?.home, open = () => import('../shell/wm.js').then(({ wm }) => wm.open('settings', 'home')); if (!api) return [];
  const out = [...screenItems(), ...outItems()];
  if (!api.storage) return [{ t: 'My other devices…', glyph: 'share', run: open }, ...out];
  return api.signedIn ? [{ t: 'My login…', glyph: 'cloud', run: open }, ...out] : [{ t: 'Save online or log in…', glyph: 'cloudup', run: () => api.show('account') }, ...out];
};
/** The same for menus whose other lines carry no signs. */
export const loginLines = () => loginItems().map(({ glyph, ...i }) => i);
/** Closing the OS, for every look, in its own place beside Sleep and Restart. */
export const shutDown = () => home.home.shutDown();
/** The way to the first screen: out of a login, or without one, over from the start. The last line of the same menu in every look. */
export const endItems = () => { const api = home?.home; return !api ? [] : [api.signedIn ? { t: 'Log out…', glyph: 'leave', run: () => api.show('leave') } : { t: 'Start over…', glyph: 'reload', run: () => api.show('fresh') }]; };
export const endLines = () => endItems().map(({ glyph, ...i }) => i);
/** What the desktop's own menus get from here: the way to the other looks. One other look gets a line of its own, more of them a list. */
export const homeItems = () => {
  if (!home) return []; const list = otherLooks(), to = id => () => home.home.switchTo(id);
  return list.length > 1 ? [{ t: 'Change the look', sub: list.map(([id, l]) => ({ t: l.like, run: to(id) })) }] : list.map(([id, l]) => ({ t: `Change to ${l.name === 'A Mac' ? 'the Mac look' : 'the Windows look'}`, run: to(id) }));
};
/** The same lines, with each press going through run(). For a menu that has to close something first. */
export const through = (run, items) => items.map(i => i.sub ? { ...i, sub: through(run, i.sub) } : { ...i, run: run(i.run) });
