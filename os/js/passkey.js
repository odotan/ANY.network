// A passkey as the login: a face, a finger or the device's own code in place of 12 words.
// The words stay the one key of an OS. A passkey gives a secret of its own (WebAuthn's "prf"), only here and
// only after its owner said yes on the device. Out of that secret come a place in the storage and a key, in the
// same way as from the words, and in that place lies a copy of the words, locked with that key. So several passkeys
// open one OS, each can be taken away, and the storage can't tell what any of this is.
import { keysOf, hide, seal, unseal, hex } from './phrase.js';

const NAME = 'ANY OS passkey 1', extensions = { prf: { eval: { first: new TextEncoder().encode(NAME) } } };
const some = n => crypto.getRandomValues(new Uint8Array(n)), bytes = id => Uint8Array.from(id.match(/../g), x => parseInt(x, 16)), text = b => hex(new Uint8Array(b));
const found = c => { const r = c.getClientExtensionResults().prf?.results?.first; return { id: text(c.rawId), bits: r ? new Uint8Array(r) : null, where: PLACES[text((c.response.getAuthenticatorData?.() || new ArrayBuffer(0)).slice(37, 53))] || '' }; };
/** Who keeps a passkey, by the number that each of them puts into it. Only for its line in Settings. */
const PLACES = { fbfc3007154e4ecc8c0b6e020557d7bd: 'Apple', ea9b8d664d011d213ce4b6b48cb575d4: 'Google', '08987058cadc4b81b6e130de50dcbe96': 'Windows Hello', bada5566a7aa401fbd9645619a55120d: '1Password' };

/** Whether this browser can do it. Many can't say, and then the passkey itself shows it. */
export async function can() {
  if (!window.PublicKeyCredential || !isSecureContext) return false;
  try { return (await PublicKeyCredential.getClientCapabilities?.())?.['extension:prf'] !== false; } catch { return true; }
}
/** In a tab of another site, a browser only lets a passkey be made or used there when the site allows it and it can say so. */
export const here = make => window.top === window || (() => { try { return top.location.origin === location.origin; } catch { return !!document.featurePolicy?.allowsFeature(`publickey-credentials-${make ? 'create' : 'get'}`); } })();

/** What went wrong, for a person. Stopping it is no mistake. */
const why = e => e.name === 'InvalidStateError' ? LANG('This device already has a passkey for this OS.') : e.name === 'NotAllowedError' || e.name === 'AbortError' ? LANG('Nothing was picked. Try again.') : LANG('That didn’t work in this browser. The 12 words always do.');
const NOT = () => ({ ok: false, never: true, why: LANG('This passkey can’t open an OS. Take the 12 words, or keep a passkey somewhere else.') });

/** A new passkey: {ok, id, bits, where}. bits is null when it only shows its secret the next time. known: the ones this OS has. */
export async function make(known = []) {
  const name = `ANY OS, ${new Date().toLocaleDateString(LANG.local, { dateStyle: 'medium' })}`;
  try {
    return { ok: true, ...found(await navigator.credentials.create({ publicKey: {
      rp: { id: location.hostname, name: 'ANY OS' }, user: { id: some(16), name, displayName: name }, challenge: some(32), attestation: 'none', extensions,
      pubKeyCredParams: [-8, -7, -257].map(alg => ({ type: 'public-key', alg })), excludeCredentials: known.map(id => ({ type: 'public-key', id: bytes(id) })),
      authenticatorSelection: { residentKey: 'required', requireResidentKey: true, userVerification: 'required' } } })) };
  } catch (e) { console.warn(e); return { ok: false, why: why(e) }; }
}
/** One that is there already: {ok, id, bits}. only: these. */
export async function use(only = []) {
  try {
    const r = found(await navigator.credentials.get({ publicKey: { rpId: location.hostname, challenge: some(32), userVerification: 'required', extensions, allowCredentials: only.map(id => ({ type: 'public-key', id: bytes(id) })) } }));
    return r.bits ? { ok: true, ...r } : { ...NOT(), id: r.id };
  } catch (e) { console.warn(e); return { ok: false, why: why(e) }; }
}
/** Tells the one who keeps it that a passkey opens nothing any more. Some then take it off their list. */
export const forget = id => PublicKeyCredential.signalUnknownCredential?.({ rpId: location.hostname, credentialId: btoa(String.fromCharCode(...bytes(id))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }).catch(() => {});

/** Puts a locked copy of the words' secret into the passkey's own place. Answers what it takes to erase it again. */
export async function lock(storage, bits, secret) {
  const keys = await keysOf(bits, NAME), id = await hide(keys, 'words'), r = await storage.visit({ box: keys.box, pass: keys.pass, since: 0, put: [{ id, was: 0, data: await seal(keys, id, secret) }] });
  if (r.status !== 200 || !r.body.took?.[id]) throw new Error(LANG(r.body?.why || 'Online storage doesn’t answer.'));
  return { box: keys.box, pass: keys.pass };
}
/** The words' secret out of the passkey's place: {ok, secret}. */
export async function open(storage, bits) {
  const keys = await keysOf(bits, NAME), id = await hide(keys, 'words'), r = await storage.visit({ box: keys.box, pass: keys.pass, since: 0 });
  if (r.status === 410) return { ok: false, why: LANG('This passkey was taken away from its OS. Log in with your 12 words.') };
  if (r.status === 404) return { ok: false, why: LANG('No OS is kept under this passkey. Try another one, or your 12 words.') };
  const item = r.status === 200 && r.body.items.find(x => x.id === id); if (!item) throw new Error(LANG(r.body?.why || 'Online storage doesn’t answer.'));
  return { ok: true, secret: await unseal(keys, id, item.data) };
}
