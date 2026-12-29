// The phrase: 12 words that are the name and the key of one OS at the same time. It is a BIP-39 mnemonic
// (github.com/bitcoin/bips): 128 random bits and a check of 4 bits. Everything else is made from the bits, on the device.
import { WORDS } from './words.js';

export const COUNT = 12;
const enc = new TextEncoder(), at = new Map(WORDS.map((w, i) => [w, i]));
const sha = async bytes => new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
export function join(...parts) { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; }
export const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const check = async secret => (await sha(secret))[0] >> 4;

export async function toWords(secret) {
  let n = 0n; for (const b of secret) n = n << 8n | BigInt(b);
  n = n << 4n | BigInt(await check(secret));
  return Array.from({ length: COUNT }, (_, i) => WORDS[Number(n >> BigInt(11 * (COUNT - 1 - i)) & 2047n)]);
}
export const makePhrase = () => toWords(crypto.getRandomValues(new Uint8Array(16)));

/** What was typed, as words. The first four letters of a word are enough. */
export const tidy = text => text.toLowerCase().normalize('NFKD').split(/[^a-z]+/).filter(Boolean).map(w => at.has(w) ? w : w.length >= 4 ? WORDS.find(x => x.startsWith(w)) || w : w);
export const isWord = w => at.has(w);
export const starting = w => w ? WORDS.filter(x => x.startsWith(w)).slice(0, 4) : [];

/** {ok, secret} or {ok: false, why}. The check lets one wrong phrase in sixteen through, so ok says nothing about whether anything is kept under it. */
export async function fromWords(list) {
  const odd = list.findIndex(w => !isWord(w));
  if (odd >= 0) return { ok: false, why: LANG('Word {n}, “{word}”, isn’t one of ours. Look at its spelling.', { n: odd + 1, word: list[odd] }) };
  if (list.length !== COUNT) return { ok: false, why: LANG(list.length === 1 ? 'A phrase has {all} words. Here is {n}.' : 'A phrase has {all} words. Here are {n}.', { all: COUNT, n: list.length }) };
  let n = 0n; for (const w of list) n = n << 11n | BigInt(at.get(w));
  const want = Number(n & 15n); n >>= 4n;
  const secret = new Uint8Array(16); for (let i = 15; i >= 0; i--) { secret[i] = Number(n & 255n); n >>= 8n; }
  return await check(secret) === want ? { ok: true, secret } : { ok: false, why: LANG('Every word is one of ours, but together they don’t fit. One is wrong, or two changed places.') };
}

/**
 * The keys of a phrase. `box` says where its things are kept online, and `pass` opens it; neither says
 * anything about the phrase. `lock` scrambles, and `name` hides what each thing is called.
 * The last two can't be read out again, not even by this page. A passkey's secret takes the same way, with a salt of its own.
 */
export async function keysOf(secret, salt = 'ANY OS desktop 1') {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const how = info => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(salt), info: enc.encode(info) });
  const bits = async (info, n) => hex(new Uint8Array(await crypto.subtle.deriveBits(how(info), base, n)));
  // These two names are part of the keys. Another name would be another key, so they stay as they were first written.
  return {
    box: await bits('mailbox address', 160), pass: await bits('mailbox pass', 256),
    lock: await crypto.subtle.deriveKey(how('lock'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
    name: await crypto.subtle.deriveKey(how('names'), base, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']),
  };
}

/** A key for one use, short enough for a code that a phone's camera reads. */
export const makeKey = () => crypto.getRandomValues(new Uint8Array(16));
export const keyText = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fromKeyText = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** The name a thing has in the storage. */
export const hide = async (keys, name) => hex(new Uint8Array(await crypto.subtle.sign('HMAC', keys.name, enc.encode(name))).slice(0, 20));

/** Scrambles bytes for one place in the storage. Moved to another place, they no longer open. */
export async function seal(keys, id, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return join(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(id) }, keys.lock, bytes)));
}
export const unseal = async (keys, id, bytes) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(id) }, keys.lock, bytes.slice(12)));

/** Something small as bytes, rounded up in size, so that its length says little. */
export function pack(value) { const b = enc.encode(JSON.stringify(value)), room = Math.ceil((b.length + 1) / 256) * 256, out = new Uint8Array(room).fill(32); out.set(b); return out; }
export const unpack = bytes => JSON.parse(new TextDecoder().decode(bytes));
