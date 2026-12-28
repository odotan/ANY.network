// The same OS in a tab of another site, without typing 13 words. Browsers keep what such a tab saves apart
// from this address, so the tab opens a small window here, where the login is. It asks, and hands the keys
// over. They go from this address to this address only: the site around the tab never sees them.
const SIGN = '#bring=';

/** In the tab. take(keys): what to do with them. Answers {ok} or {ok: false, why}. */
export const bring = (site, take) => new Promise(done => {
  const there = window.open(location.pathname + location.search + SIGN + site, 'any-os', 'popup,width=640,height=760');
  if (!there) return done({ ok: false, why: LANG('Your browser didn’t open the window. Log in with your 13 words.') });
  const over = r => { removeEventListener('message', heard); clearInterval(look); done(r); };
  const heard = async e => { if (e.origin !== location.origin || e.source !== there || !e.data?.anyKeys) return; clearInterval(look); over(await take(e.data.anyKeys)); };
  const look = setInterval(() => { if (there.closed) { clearInterval(look); setTimeout(() => over({ ok: false, why: '' }), 600); } }, 500);
  addEventListener('message', heard);
});

/** In the window: the name of the site that wants it, or nothing. */
export function lending() { if (!location.hash.startsWith(SIGN)) return ''; const site = location.hash.slice(SIGN.length); history.replaceState(null, '', location.pathname + location.search); return window.opener && /^[\w.-]+$/.test(site) ? site : ''; }
export function lend(keys) { window.opener?.postMessage({ anyKeys: keys }, location.origin); setTimeout(() => window.close(), 150); }
