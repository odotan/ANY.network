// The one place that says which version this is and where the storage is.
export const VERSION = '0.11.0';
/** Empty: everything stays on its device, and a file carries them over. An address: they meet there. */
export const STORAGE = 'https://data.any.network';
/** What to type on another device to get here. */
export const HERE = () => (location.host + location.pathname).replace(/(index\.html|\/)$/, '').replace(/\/$/, '');
/** Opened from the Home Screen or as an app, with no browser around it. */
export const INSTALLED = !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
/** Where somebody gets from here when the OS has the whole window of the browser: the front page, which has it in a frame, in the same language. Not for one that was installed as an app. */
export const WAY = () => parent !== window || INSTALLED ? null : { site: location.host, address: `${location.origin}/?lang=${LANG.now}` };
/** The sites that may have the OS in a tab of theirs. */
const HOSTS = ['https://aftpeople.net'], LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
/**
 * Where this page stands: '' on its own or in a page of this site, the name of the other site around it, or null in a place that isn't one of ours.
 * What is kept in a tab of another site is apart from what is kept here, and Safari forgets it when it closes.
 */
export const around = () => {
  if (parent === window) return '';
  try { if (parent.location.origin === location.origin) return ''; } catch { /* a page of another site */ }
  const ok = o => HOSTS.includes(o) || LOCAL.test(o) && LOCAL.test(location.origin), KEY = 'any-os-around';
  let up = location.ancestorOrigins ? [...location.ancestorOrigins] : document.referrer ? [new URL(document.referrer).origin] : [];
  try { if (up[0] === location.origin) up = [sessionStorage.getItem(KEY)]; else if (up[0]) sessionStorage.setItem(KEY, up[0]); } catch { /* it asks again next time */ }
  return up.length && up.every(ok) ? new URL(up[0]).hostname : null;
};
/** wide: what it is like in a wide window, if that is something else. home: it has a home screen of its own. */
export const LOOKS = {
  mac: { name: 'Mac', like: 'Like a Mac', title: 'ANY OS, like a mac', path: 'mac/index.html' },
  start: { name: 'Windows', like: 'Like Windows', title: 'ANY OS, like windows', path: 'start/index.html' },
  dusk: { name: 'iPhone', like: 'Like an iPhone', wide: 'Like an iPad', home: true, title: 'ANY OS, like an iPhone', path: 'dusk/index.html' },
  leaf: { name: 'Android', like: 'Like Android', wide: 'Like an Android tablet', home: true, title: 'ANY OS, like Android', path: 'leaf/index.html' } };
const KIND = navigator.userAgentData?.platform || navigator.platform || '';
/** An iPad says that it is a Mac, and only its fingers give it away. */
const APPLE = /iphone|ipad|ipod/i.test(KIND) || /^mac/i.test(KIND) && navigator.maxTouchPoints > 1, DROID = /android/i.test(KIND + navigator.userAgent);
/** The look that comes nearest to this device. It stands first, and a device that never had one opens with it. LIKE: only where the device really works that way, which gets told so. */
export const FITS = APPLE ? 'dusk' : DROID ? 'leaf' : /^mac/i.test(KIND) ? 'mac' : 'start', LIKE = APPLE || DROID || /^(mac|win)/i.test(KIND) ? FITS : '';
/** How long an OS can be left alone before the storage erases it: days, and how it's said. */
export const AWAY = { 0: 'Never', 183: '6 months', 365: '1 year', 731: '2 years', 1827: '5 years', 3653: '10 years' };
