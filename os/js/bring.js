// The same OS in a tab of another site, without typing 12 words. Browsers keep what such a tab saves apart
// from this address, so the tab opens a small window here, where the login is. It asks, and hands the keys
// over. They go from this address to this address only: the site around the tab never sees them.
const SIGN = '#bring=', PASS = '#passkey=';
const CLOSED = () => LANG('Your browser didn’t open the window. Log in with your 12 words.');
const openAt = hash => window.open(location.pathname + location.search + hash, 'any-os', 'popup,width=640,height=760');

/** In the tab. take(keys): what to do with them. Answers {ok} or {ok: false, why}. */
export const bring = (site, take) => new Promise(done => {
  const there = openAt(SIGN + site);
  if (!there) return done({ ok: false, why: CLOSED() });
  const over = r => { removeEventListener('message', heard); clearInterval(look); done(r); };
  const heard = async e => { if (e.origin !== location.origin || e.source !== there || !e.data?.anyKeys) return; clearInterval(look); over(await take(e.data.anyKeys)); };
  const look = setInterval(() => { if (there.closed) { clearInterval(look); setTimeout(() => over({ ok: false, why: '' }), 600); } }, 500);
  addEventListener('message', heard);
});

/** In the window: the name of the site that wants it, or nothing. */
export function lending() { if (!location.hash.startsWith(SIGN)) return ''; const site = location.hash.slice(SIGN.length); history.replaceState(null, '', location.pathname + location.search); return window.opener && /^[\w.-]+$/.test(site) ? site : ''; }
export function lend(keys) { window.opener?.postMessage({ anyKeys: keys }, location.origin); setTimeout(() => window.close(), 150); }

// A passkey belongs to this address too. Where the browser doesn't let a tab of another site ask for one, the same small window does.
/** In the tab. what: 'make' or 'use'. Answers what passkey.js answers. */
export const askThere = (what, site) => new Promise(done => {
  const there = openAt(PASS + what + ',' + site); if (!there) return done({ ok: false, why: CLOSED() });
  const over = r => { removeEventListener('message', heard); clearInterval(look); done(r); };
  const heard = e => { if (e.origin === location.origin && e.source === there && e.data?.anyPasskey) over(e.data.anyPasskey); };
  const look = setInterval(() => { if (there.closed) { clearInterval(look); setTimeout(() => over({ ok: false, why: '' }), 600); } }, 500);
  addEventListener('message', heard);
});
/** In the window: {what, site}, or nothing. */
export function askedThere() { if (!location.hash.startsWith(PASS)) return null; const [what, site] = location.hash.slice(PASS.length).split(','); history.replaceState(null, '', location.pathname + location.search); return window.opener && /^(make|use)$/.test(what) && /^[\w.-]+$/.test(site) ? { what, site } : null; }
export function answerThere(r) { window.opener?.postMessage({ anyPasskey: r }, location.origin); setTimeout(() => window.close(), 150); }
