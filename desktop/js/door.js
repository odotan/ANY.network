// What stands over the desktop: the first screen, the phrase on its way to paper, and the
// place to type it. One box for each, the same on every device and in both looks.
import { WORDS } from './words.js';
import { COUNT, starting, tidy, isWord } from './phrase.js';
import { LOOKS } from './config.js';

let api, over = null, busy = false;
export function el(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name); e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  e.append(...kids.flat(5).filter(x => x != null && x !== false)); return e;
}
/** ANY OS's sign: one hexagon. */
export const sign = () => { const t = document.createElement('template'); t.innerHTML = '<svg class="sign" viewBox="11 9 42 46" aria-hidden="true"><path fill="currentColor" d="M50.19,37.88Q50.19,42.5 46.19,44.81L36,50.69Q32,53 28,50.69L17.81,44.81Q13.81,42.5 13.81,37.88L13.81,26.12Q13.81,21.5 17.81,19.19L28,13.31Q32,11 36,13.31L46.19,19.19Q50.19,21.5 50.19,26.12z"/></svg>'; return t.content.firstChild; };
const say = (e, text, bad) => { e.textContent = text || ''; e.classList.toggle('bad', !!bad); };
const press = (text, onclick, kind = '') => el('button.press' + (kind && '.' + kind), { type: 'button', onclick }, text);
/** A press that takes a moment: it can't be pressed twice. */
const work = fn => async e => { if (busy) return; busy = true; const b = e.currentTarget; b.disabled = true; try { await fn(e); } finally { busy = false; b.disabled = false; } };

const PAGES = {
  first: () => el('div.first', {},
    el('header', {}, sign(), el('h1', {}, 'Your computer, in any browser'), el('p', {}, 'Pick how it should feel. You can change that any time, and everything stays in its place.')),
    el('div.looks', {}, Object.entries(LOOKS).map(([id, l]) => el('button.look-card', { type: 'button', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); api.begin(id, [r.left + r.width / 2, r.top + r.height / 2]); } }, el('img', { src: `pictures/${id}.webp`, alt: '', width: 960, height: 600 }), el('b', {}, l.like)))),
    el('footer', {}, el('span', {}, 'Already have a desktop?'), press('Type my phrase', () => door.open('enter')))),

  make: () => {
    const box = el('div.sheet', {}), words = [];
    const list = () => el('ol.words', { translate: false }, words.map(w => el('li', {}, w)));
    async function show() {
      words.splice(0, 99, ...await api.makePhrase());
      box.replaceChildren(el('h2', {}, 'Write these 13 words on paper'), el('p', {}, 'They open your desktop on any device. They are shown only now. Anyone who has them has your desktop, and without them nobody can bring it back, not even us.'), list(),
        el('div.row', {}, press('Cancel', () => door.close(), 'quiet'), press('They’re on paper', check)));
    }
    function check() {
      // Two of the words, asked for with four to choose from each, so nothing has to be typed.
      const ask = [...words.keys()].sort(() => Math.random() - .5).slice(0, 2).sort((a, b) => a - b), got = {}, note = el('p.note', { role: 'status' });
      const go = press('Use this phrase', work(async () => { say(note, 'One moment.'); const r = await api.usePhrase(words); if (!r.ok) return say(note, r.why, true); words.fill(''); door.open('made'); })); go.disabled = true;
      box.replaceChildren(el('h2', {}, 'Look at your paper'), ...ask.map(i => { const right = words[i], opts = [right, ...pickOther(right, 3)].sort(); return el('div.ask', {}, el('p', {}, `Word ${i + 1} is`), el('div.chips', {}, opts.map(w => el('button.chip', { type: 'button', onclick: e => { for (const c of e.currentTarget.parentNode.children) c.classList.toggle('on', c === e.currentTarget); got[i] = w; const all = ask.every(j => got[j]), ok = ask.every(j => got[j] === words[j]); go.disabled = !ok; say(note, all && !ok ? 'One of these isn’t what your paper should say. Look again.' : '', true); } }, w)))); }), note,
        el('div.row', {}, press('Show the words again', () => { box.replaceChildren(el('h2', {}, 'Your 13 words'), list(), el('div.row', {}, press('They’re on paper', check))); }, 'quiet'), go));
    }
    show(); return box;
  },
  made: () => el('div.sheet', {}, el('h2', {}, 'This desktop is yours everywhere'), api.mailbox ? el('p', {}, 'Open this page on another device and type your phrase. What you change on one shows on the other.') : el('p', {}, 'Save your desktop as one file and take it to the other device. There, type your phrase and give it the file.'),
    el('div.row', {}, !api.mailbox && press('Save my desktop as a file', saveFile, 'quiet'), press('Done', () => door.close()))),

  enter: () => {
    const note = el('p.note', { role: 'status' }), chips = el('div.chips', {}), count = el('span.count', {}, `0 of ${COUNT}`);
    const field = el('textarea', { id: 'phrase', rows: 4, spellcheck: false, autocomplete: 'off', placeholder: 'your 13 words, with spaces between', 'aria-label': 'Your phrase', 'autocapitalize': 'none', 'autocorrect': 'off', 'data-1p-ignore': '', oninput: draw, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); go.click(); } if (e.key === 'Tab' && chips.firstChild) { e.preventDefault(); chips.firstChild.click(); } } });
    const mine = el('input', { type: 'checkbox', id: 'notmine' }), file = el('input', { type: 'file', id: 'carried', hidden: true, onchange: () => { say(note, file.files[0] ? `${file.files[0].name} is ready.` : ''); go.click(); } }), give = press('Give it the file', () => file.click(), 'quiet'); give.hidden = true;
    function draw() {
      const parts = field.value.toLowerCase().split(/[^a-z]+/), typing = parts.at(-1), n = parts.filter(Boolean).length; say(note);
      count.textContent = `${Math.min(n, 99)} of ${COUNT}`; go.disabled = n < 4;
      chips.replaceChildren(...(typing && !(isWord(typing) && starting(typing).length === 1) ? starting(typing).map(w => el('button.chip', { type: 'button', onclick: () => { field.value = field.value.slice(0, field.value.length - typing.length) + w + ' '; field.focus(); draw(); } }, w)) : []));
    }
    const go = press('Open my desktop', work(async () => {
      say(note, 'Getting your desktop.'); const r = await api.signIn(field.value, { file: file.files[0], mine: !mine.checked });
      if (r.ok) { field.value = ''; return; } if (/wallet/.test(r.why)) field.value = ''; say(note, r.why, !r.needsFile); give.hidden = !r.needsFile && !file.files[0]; count.textContent = `${tidy(field.value).length} of ${COUNT}`;
    })); go.disabled = true;
    setTimeout(() => field.focus());
    return el('div.sheet', {}, el('h2', {}, 'Type your phrase'), el('p', {}, 'The 13 words you wrote down for this desktop. The first four letters of each are enough.'), el('div.field', {}, field, count), chips,
      el('label.tick', { htmlFor: 'notmine' }, mine, el('span', {}, 'This isn’t my computer', el('small', {}, 'Nothing is kept here. It’s gone when the tab closes.'))), note, file, el('div.row', {}, press('Cancel', () => door.close() || (api.look || door.open('first')), 'quiet'), give, go));
  },
  leave: () => { const note = el('p.note', { role: 'status' }); return el('div.sheet', {}, el('h2', {}, 'Take your desktop off this device?'), el('p', {}, api.mailbox ? 'Your files, notes and settings leave this browser. Your phrase brings them back, here or anywhere.' : 'Your files, notes and settings leave this browser. Without a mailbox, only a file you saved can bring them back.'), note,
    el('div.row', {}, press('Cancel', () => door.close(), 'quiet'), !api.mailbox && press('Save a file first', saveFile, 'quiet'), press('Take it off', work(async () => { say(note, 'Sending the last changes.'); const r = await api.leave(); if (!r.ok) say(note, r.why, true); }), 'risk'))); },
};
const pickOther = (w, n) => { const s = new Set(); while (s.size < n) { const x = WORDS[Math.floor(Math.random() * WORDS.length)]; if (x !== w) s.add(x); } return [...s]; };
export async function saveFile() {
  const b = await api.carry(), d = new Date(), a = el('a', { href: URL.createObjectURL(b), download: `ANY OS desktop ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.anyos` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

export const door = {
  start(a) { api = a; api.saveFile = saveFile; addEventListener('keydown', e => { if (e.key === 'Escape' && over && over.dataset.page !== 'first' && !busy) { door.close(); if (!api.look) door.open('first'); } }); },
  open(page) { over?.remove(); over = el('div.door', { role: 'dialog', 'aria-modal': 'true', 'data-page': page }, PAGES[page]()); document.body.append(over); over.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); if (page !== 'first') over.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); },
  close(only) { if (!over || (only && over.dataset.page !== only)) return; over.remove(); over = null; },
};
