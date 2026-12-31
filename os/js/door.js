// What stands over the desktop: the first screen, the phrase on its way to paper, and the
// place to type it. One box for each, the same on every device and in every look.
import { WORDS } from './words.js';
import { COUNT, starting, tidy, isWord } from './phrase.js';
import { AWAY } from './config.js';
import { qrPath } from './qr.js';

let api, over = null, busy = false, leaving = null;
/**
 * To the page around this one, when the OS is a part of it: { height } as tall as this, { screen: true } as tall as the view,
 * { to } this line at the top of the view, { top: true } back up to the start, if that is above the view.
 */
export const tell = what => parent.postMessage(what, '*');
const measure = () => { if (over?.firstChild && !api.look) tell({ height: Math.ceil(over.firstChild.offsetHeight + 40) }); };
const grown = new ResizeObserver(measure);
export function el(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name); e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  e.append(...kids.flat(5).filter(x => x != null && x !== false)); return e;
}
/** ANY OS's sign: one hexagon. */
export const sign = () => { const t = document.createElement('template'); t.innerHTML = '<svg class="sign" viewBox="11 9 42 46" aria-hidden="true"><path fill="currentColor" d="M50.19,37.88Q50.19,42.5 46.19,44.81L36,50.69Q32,53 28,50.69L17.81,44.81Q13.81,42.5 13.81,37.88L13.81,26.12Q13.81,21.5 17.81,19.19L28,13.31Q32,11 36,13.31L46.19,19.19Q50.19,21.5 50.19,26.12z"/></svg>'; return t.content.firstChild; };
const tongue = () => { const place = el('div.tongue'); LANG.menu(place); return place; };
const say = (e, text, bad) => { e.textContent = text || ''; e.classList.toggle('bad', !!bad); };
const press = (text, onclick, kind = '') => el('button.press' + (kind && '.' + kind), { type: 'button', onclick }, text);
/** A code for a phone's camera, in the two colors of the page. */
const code = text => { const { size, d } = qrPath(text), t = document.createElement('template'); t.innerHTML = `<svg class="code" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="${LANG('Code for your phone')}"><path fill="currentColor" d="${d}"/></svg>`; return t.content.firstChild; };
/** The field for 12 words, with the ones that begin like what is typed. told(n): how many there are. */
const wordField = (told, enter) => {
  const chips = el('div.chips', { translate: false, dir: 'ltr', lang: 'en' }), of = n => LANG('{n} of {all}', { n, all: COUNT }), count = el('span.count', {}, of(0));
  const field = el('textarea', { id: 'phrase', rows: 4, spellcheck: false, autocomplete: 'off', dir: 'ltr', lang: 'en', translate: false, placeholder: LANG('your 12 words, with spaces between'), 'aria-label': LANG('Your phrase'), 'autocapitalize': 'none', 'autocorrect': 'off', 'data-1p-ignore': '', oninput: draw, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); enter(); } if (e.key === 'Tab' && chips.firstChild) { e.preventDefault(); chips.firstChild.click(); } } });
  function draw() {
    const parts = field.value.toLowerCase().split(/[^a-z]+/), typing = parts.at(-1), n = parts.filter(Boolean).length;
    count.textContent = of(Math.min(n, 99)); told(n);
    chips.replaceChildren(...(typing && !(isWord(typing) && starting(typing).length === 1) ? starting(typing).map(w => el('button.chip', { type: 'button', onclick: () => { field.value = field.value.slice(0, field.value.length - typing.length) + w + ' '; field.focus(); draw(); } }, w)) : []));
  }
  setTimeout(() => field.focus());
  return { box: el('div.typed', {}, el('div.field', {}, field, count), chips), get value() { return field.value; }, clear() { field.value = ''; } };
};
const mineTick = () => { const box = el('input', { type: 'checkbox', id: 'notmine' }); return [box, el('label.tick', { htmlFor: 'notmine' }, box, el('span', {}, LANG('This isn’t my computer'), el('small', {}, LANG('Nothing is kept here. It’s gone when the tab closes.'))))]; };
/** One page of the way in: the sign, what it is about, and what to do. */
const sheet = (title, ...kids) => el('div.sheet', {}, sign(), title.nodeType ? title : el('h2', {}, title), ...kids);
/** The words in rows of three that line up, read like a line of text, and one press to copy them. */
const rows = words => {
  const all = () => words.join(' '), b = press(LANG('Copy'), async () => {
    try { await navigator.clipboard.writeText(all()); } catch { const t = el('textarea', { value: all() }); b.after(t); t.select(); document.execCommand('copy'); t.remove(); }
    b.textContent = LANG('Copied'); clearTimeout(b.wait); b.wait = setTimeout(() => { b.textContent = LANG('Copy'); }, 2500);
  }, 'quiet');
  b.setAttribute('aria-live', 'polite');
  return el('div.phrase', { dir: 'ltr' }, el('ol.words', { translate: false, lang: 'en' }, words.map(w => el('li', {}, w))), b);
};
const wallet = () => el('p.about', {}, LANG('These words are for your OS only. Never type a crypto wallet’s words here.'));
/** Back to where one came from: the desktop, the first screen, or the question of another tab. */
const back = () => { door.close(); if (api.lent) door.open('lend'); else if (!api.look) door.open('first'); };
const icon = d => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };
/** The two logins, one as good as the other: a passkey, or 12 words on paper. */
const twoWays = (byPasskey, byWords, onPaper) => el('div.ways', {}, [
  [LANG('Passkey'), LANG('Your face, your finger or this device’s own code'), 'M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20v-1a5 5 0 0 1 5-5h3.500M17 14.500a3 3 0 1 0-2.500 0V21l1.500-1.200L17.500 21l-.5-2.500 1-1-1-1z', byPasskey],
  [LANG('12 words'), onPaper, 'M6 3h8.500L19 7.500V21H6zM14 3v5h5M9 12.500h7M9 16.500h7', byWords],
].map(([name, line, d, go]) => el('button.way', { type: 'button', onclick: go }, icon(d), el('b', {}, name), el('span', {}, line))));
const noPasskeys = () => !api.canPasskey && api.storage && el('p.about', {}, LANG('Passkeys don’t open an OS in this browser yet. The 12 words do.'));
/**
 * Asks for a passkey and goes on with then(passkey). Some only give their secret the time after they were made,
 * and a browser wants a press for each time, so then there is one more page.
 */
async function withPasskey(what, only, note, then) {
  say(note, LANG('Your device asks you now.'));
  let p = await api.askPasskey(what, only); if (!p.ok) return say(note, p.why, !!p.why);
  if (p.bits) { say(note, LANG('One moment.')); const r = await then(p); if (r && !r.ok) say(note, r.why, true); return; }
  const say2 = el('p.note', { role: 'status' });
  over.firstChild.replaceWith(sheet(LANG('Show it once more'), el('p', {}, LANG('Your passkey is made. The second time, it hands over the key for your OS.')), say2,
    el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('Go on'), work(async () => { const q = await api.askPasskey('use', [p.id]); if (!q.ok) return say(say2, q.why, !!q.why); say(say2, LANG('One moment.')); const r = await then({ ...q, where: p.where }); if (r && !r.ok) say(say2, r.why, true); })))));
}
/** In a tab of another site: one's own OS comes in from its own address, with one press. */
const bringIt = note => press(LANG('Open it here'), work(async () => { say(note, LANG('A window asks you first. Say yes there.')); const r = await api.bring(); say(note, r.ok ? '' : r.why, true); }));
/** A press that takes a moment: it can't be pressed twice. */
const work = fn => async e => { if (busy) return; busy = true; const b = e.currentTarget; b.disabled = true; try { await fn(e); } finally { busy = false; b.disabled = false; } };

const OPEN = () => LANG('Something open here isn’t saved yet. It’s gone then.');
/** What would be gone for good, as soon as that is known. */
const warning = () => { const p = el('p', { hidden: true, role: 'status' }); api.onlyHere().then(({ open, files }) => {
  p.append(...[open && OPEN(), files.length && LANG('These files had no room online, so they’re only on this device and gone then: {files}', { files: files.join(', ') })].filter(Boolean).flatMap((t, i) => [i ? ' ' : '', el('b', {}, t)])); p.hidden = !p.firstChild; }); return p; };

/** The looks: the picked one big, at first the one that fits this device, and the others small beside it. A press on a small one makes it the big one. */
const TALL = matchMedia('(max-width: 640px)');
function choice() {
  const box = el('div.looks'), go = el('div.row', {}, press(LANG('Open it'), () => begin(), 'open-it')), looks = api.inOrder(); let at = looks[0][0];
  const begin = () => { const r = box.firstChild.getBoundingClientRect(); api.begin(at, [r.left + r.width / 2, r.top + r.height / 2]); };
  const card = ([id, l], big) => { const tall = TALL.matches && (big || l.home); return el('button.look-card' + (big ? '.big' : ''), { type: 'button', onclick: () => { if (big) return begin(); at = id; draw(); box.firstChild.focus({ preventScroll: true }); } },
    el('img', { src: `pictures/${id}${tall ? '-tall' : ''}.webp`, alt: '', width: tall ? 400 : 960, height: tall ? 620 : 600 }), el('b', {}, LANG(!TALL.matches && l.wide || l.like), big && id === api.LIKE && el('small', {}, LANG('Fits this device')))); };
  const draw = () => box.replaceChildren(card(looks.find(([id]) => id === at), true), el('div.others', {}, looks.filter(([id]) => id !== at).map(l => card(l))));
  draw(); TALL.onchange = () => box.isConnected && draw(); return [box, go];
}

const PAGES = {
  first: () => { const note = el('p.note', { role: 'status' }); return el('div.first', {}, !api.part && tongue(),
    el('header', {}, api.part ? el('p', {}, LANG('Pick how it should feel. You can change that any time, and everything stays in its place.')) : [sign(), el('h1', {}, LANG('Your own OS, on any device'))]),
    choice(),
    el('footer', {}, el('span', {}, LANG('Already have your OS?')), api.site ? el('div.row', {}, bringIt(note), press(LANG('Log in'), () => door.open('enter'), 'quiet')) : press(LANG('Log in'), () => door.open('enter'), 'quiet'),
      api.site ? [note, el('p.about', {}, LANG('Without a login, your browser may forget what you make here.'))] : api.way && el('a.about', { href: api.way.address }, LANG('Back to {site}', { site: api.way.site })))); },

  /** Somebody else's page has this one inside it. Nothing of anyone's is shown there. */
  outside: () => sheet('ANY OS', el('p', {}, LANG('Your own OS, on any device')), el('div.row', {}, el('a.press', { href: location.pathname, target: '_blank', rel: 'noopener' }, LANG('Open my OS')))),

  /** The window that a tab of another site opened, to have the same OS there. */
  lend: () => {
    const away = press(LANG('Cancel'), () => window.close(), 'quiet'), site = api.lent;
    if (api.signedIn) return sheet(LANG('Open this OS on {site} too?', { site }), el('p', {}, LANG('It’s the same OS in both places. What you change in one shows in the other.')), el('div.row', {}, away, press(LANG('Open it there'), () => api.lend())));
    if (!api.any) return sheet(LANG('There’s no OS in this browser yet'), el('p', {}, LANG('Log in, or go back and start one there.')), el('div.row', {}, away, press(LANG('Log in'), () => door.open('enter'))));
    return sheet(LANG('First, a login for your OS'), el('p', {}, LANG('With it, the same OS opens here, on {site} and on your phone.', { site })), el('div.row', {}, away, press(LANG('Get my login'), () => door.open('make'))));
  },

  /** The way in to logging in, from the sign on the desktop. */
  account: () => sheet(LANG('Save your OS online'), el('p', {}, api.site ? LANG('It’s only in this tab now, and some browsers forget it when they close. With a login it’s saved while you work, and you open it on your phone or on any computer.') : LANG('It’s only in this browser now. With a login it’s saved while you work, and you open it on your phone or on any computer.')), el('p', {}, LANG('Everything is scrambled before it leaves, so nobody else can read it.')),
    el('div.row', {}, press(LANG('Not now'), back, 'quiet'), press(LANG('Log in'), () => door.open('enter'), 'quiet'), press(LANG('Get my login'), () => door.open('make')))),

  /** Which login it will be. */
  make: () => {
    const note = el('p.note', { role: 'status' });
    return sheet(LANG('Pick your login'), el('p', {}, LANG('Both open the same OS on any device, and you can add the other one later.')),
      twoWays(work(() => withPasskey('make', [], note, async p => { const r = await api.startWithPasskey(p); if (r.ok) door.open('safe'); return r; })), () => door.open('paper'), LANG('You write them on paper')), note, el('div.row', {}, press(LANG('Cancel'), back, 'quiet')));
  },
  /** Logged in with a passkey, and nothing on paper yet. */
  safe: () => sheet(LANG('You’re logged in'), el('p', {}, LANG('Your OS is online now, and stays saved while you work.')), el('p', {}, LANG('If your passkey is ever lost, only 12 words can open this OS.'), ' ', el('b', {}, LANG('If you lose these 12 words too, nothing can be done, and your data can’t be recovered.'))), el('p', {}, LANG('You can write them down now or later, in Settings.')),
    el('div.row', {}, press(LANG('Later'), back, 'quiet'), press(LANG('Back up to 12 words'), () => door.open('backup')))),
  /** 12 words for paper, and two of them asked for. New ones are the login from then on; the ones of an OS with a passkey are its backup. */
  paper: secret => {
    const box = el('div.page'), words = [], page = (...kids) => box.replaceChildren(sheet(...kids));
    async function show() {
      words.splice(0, 99, ...await (secret ? api.wordsOf(secret) : api.makePhrase()));
      page(LANG('Write these 12 words on paper'), el('p', {}, secret ? LANG('They open this OS on any device, also without your passkey. Anyone who has them has your OS.') : LANG('They are your login on any device, and they’re shown only now. Anyone who has them has your OS.')),
        el('p', {}, el('b', {}, secret ? LANG('If you lose your passkey and these words, nothing can be done, and your data can’t be recovered.') : LANG('If you lose these words, nothing can be done, and your data can’t be recovered.'))), rows(words), wallet(), !secret && noPasskeys(),
        el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('They’re on paper'), check)));
    }
    function check() {
      // Two of the words, asked for with four to choose from each, so nothing has to be typed.
      const ask = [...words.keys()].sort(() => Math.random() - .5).slice(0, 2).sort((a, b) => a - b), got = {}, note = el('p.note', { role: 'status' });
      const go = press(secret ? LANG('Done') : LANG('Use this phrase'), work(async () => {
        if (secret) { api.onPaper(); words.fill(''); secret.fill(0); return door.open('backed'); }
        say(note, LANG('One moment.')); const r = await api.usePhrase(words); if (!r.ok) return say(note, r.why, true); words.fill(''); door.open('made', r.secret);
      })); go.disabled = true;
      page(LANG('Look at your paper'), ...ask.map(i => { const right = words[i], opts = [right, ...pickOther(right, 3)].sort(); return el('div.ask', {}, el('p', {}, LANG('Word {n}, in row {row}', { n: i + 1, row: Math.floor(i / 3) + 1 })), el('div.chips', { translate: false, dir: 'ltr', lang: 'en' }, opts.map(w => el('button.chip', { type: 'button', onclick: e => { for (const c of e.currentTarget.parentNode.children) c.classList.toggle('on', c === e.currentTarget); got[i] = w; const all = ask.every(j => got[j]), ok = ask.every(j => got[j] === words[j]); go.disabled = !ok; say(note, all && !ok ? LANG('One of these isn’t what your paper should say. Look again.') : '', true); } }, w)))); }), note,
        el('div.row', {}, press(LANG('Show the words again'), () => page(LANG('Your 12 words'), rows(words), el('div.row', {}, press(LANG('They’re on paper'), check))), 'quiet'), go));
    }
    show(); return box;
  },
  /** The words of an OS that was made with a passkey. The device asks first, because nothing here can read them. */
  backup: () => { const note = el('p.note', { role: 'status' }); return sheet(LANG('Back up to 12 words'), el('p', {}, LANG('Written on paper, they open this same OS on any device, also when your passkey is lost.')), el('p', {}, LANG('Have paper and a pen ready, and let nobody else see the screen.')), note,
    el('div.row', {}, press(LANG('Not now'), back, 'quiet'), press(LANG('Show my 12 words'), work(() => withPasskey('use', api.passkeys.map(k => k.id), note, async p => { const r = await api.behind(p, true); if (r.ok) door.open('paper', r.secret); return r; }))))); },
  backed: () => sheet(LANG('Your backup is ready'), el('p', {}, LANG('Keep the paper in a safe place. Your passkey and your 12 words open the same OS.')), el('div.row', {}, press(LANG('Done'), back))),

  /** One more passkey. The words, or a passkey that is there, say which OS it is for. */
  addkey: secret => {
    const note = el('p.note', { role: 'status' });
    if (secret) return sheet(LANG('Make a passkey'), el('p', {}, LANG('Your device asks for your face, your finger or its own code. From then on that opens this OS, and so do your 12 words.')), note,
      el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('Make it'), work(() => withPasskey('make', api.passkeys.map(k => k.id), note, async p => { const r = await api.addPasskey(p, secret); if (r.ok) { secret.fill(0); door.open('added'); } return r; })))));
    const go = press(LANG('Go on'), work(async () => { const r = await api.sameWords(typed.value); if (!r.ok) return say(note, r.why, true); typed.clear(); door.open('addkey', r.secret); })), typed = wordField(n => { go.disabled = n < 4; say(note); }, () => go.click()); go.disabled = true;
    return sheet(LANG('Add a passkey'), el('p', {}, LANG('Type or paste your 12 words once, so that the passkey can open the same OS.')), typed.box, note,
      el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), api.passkeys.length > 0 && press(LANG('Use a passkey I have'), work(() => withPasskey('use', api.passkeys.map(k => k.id), note, async p => { const r = await api.behind(p, true); if (r.ok) door.open('addkey', r.secret); return r; })), 'quiet'), go));
  },
  added: () => sheet(LANG('The passkey is ready'), el('p', {}, api.noPaper ? LANG('It opens this same OS.') : LANG('It opens this same OS, and so do your 12 words.')), el('div.row', {}, press(LANG('Done'), back))),
  dropkey: id => {
    const note = el('p.note', { role: 'status' });
    if (api.noPaper && api.passkeys.length < 2) return sheet(LANG('First, back up to 12 words'), el('p', {}, LANG('This passkey is the only way into your OS.')), el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('Back up to 12 words'), () => door.open('backup'))));
    return sheet(LANG('Take this passkey away?'), el('p', {}, api.noPaper ? LANG('It doesn’t open this OS any more then. Your other passkeys still do.') : LANG('It doesn’t open this OS any more then. Your 12 words still do.')), note,
      el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('Take it away'), work(async () => { say(note, LANG('One moment.')); const r = await api.dropPasskey(id); if (r.ok) back(); else say(note, r.why, true); }), 'risk')));
  },
  /** The small window that asks for a passkey on behalf of a tab of another site. */
  there: ({ what, site }) => {
    const note = el('p.note', { role: 'status' });
    return sheet(what === 'make' ? LANG('Make a passkey for {site}', { site }) : LANG('Use your passkey on {site}', { site }), el('p', {}, LANG('Your device asks for your face, your finger or its own code. Then this window closes.')), note,
      el('div.row', {}, press(LANG('Cancel'), () => window.close(), 'quiet'), press(LANG('Go on'), work(() => withPasskey(what, [], note, p => { api.answerThere(p); return { ok: true }; })))));
  },
  made: secret => {
    if (!api.storage) return sheet(LANG('This OS is yours everywhere'), el('p', {}, LANG('Save your OS as one file and take it to the other device. There, type your phrase and give it the file.')), el('div.row', {}, press(LANG('Save my OS as a file'), saveFile, 'quiet'), press(LANG('Done'), back)));
    const head = el('h2', {}, LANG('You’re logged in')), box = el('div.hand'), saved = api.state.state === 'stuck' || api.state.state === 'away' ? LANG('Your OS goes online as soon as there is a connection.') : LANG('Your OS is online now, and stays saved while you work.');
    const typed = () => el('p', {}, ...LANG.nodes('On another device, open {address} and log in.', { address: el('b.address', { translate: false, dir: 'ltr' }, api.here) }));
    const show = async () => {
      try {
        const o = await api.offer(secret, { used: () => { head.textContent = LANG('It’s open on your other device'); box.replaceChildren(el('p', {}, LANG('What you change on one shows on the other.'))); }, over: () => box.replaceChildren(typed()) });
        if (!box.isConnected) return o.stop(); leaving = o.stop;
        box.replaceChildren(code(o.url), el('div', {}, el('b', {}, LANG('Open it on your phone')), el('p', {}, LANG('Point its camera at this code. It works once, within ten minutes, so let nobody else see it.'))), typed());
      } catch { box.replaceChildren(typed()); }
    };
    const byCode = secret && !matchMedia('(pointer: coarse)').matches; box.append(typed()); if (byCode) setTimeout(show);
    return sheet(head, el('p', {}, saved), box, el('div.row', {}, api.canPasskey && press(LANG('Add a passkey'), () => door.open('addkey', secret), 'quiet'), press(LANG('Done'), back)));
  },

  /** Somebody read the code of another device with this one. */
  arrive: key => {
    const note = el('p.note', { role: 'status' }), [box, tick] = mineTick();
    return sheet(LANG('Open your OS here?'), el('p', {}, LANG('Go on only if you just read the code from your own screen. From somebody else, it would open their OS, not yours.')), tick, note,
      el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('Open my OS'), work(async () => { say(note, LANG('Getting your OS.')); const r = await api.accept(key, { mine: !box.checked }); if (!r.ok) say(note, r.why, true); }))));
  },

  /** Which login it was. */
  enter: () => {
    const note = el('p.note', { role: 'status' }), [box, tick] = mineTick();
    return sheet(LANG('Log in'), twoWays(work(() => withPasskey('use', [], note, p => api.enterWithPasskey(p, { mine: !box.checked }))), () => door.open('words', box.checked), LANG('The ones on your paper')), tick, note,
      el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), api.site && bringIt(note)));
  },
  words: notMine => {
    const note = el('p.note', { role: 'status' }), [box, tick] = mineTick(), file = el('input', { type: 'file', id: 'carried', hidden: true, onchange: () => { say(note, file.files[0] ? LANG('{file} is ready.', { file: file.files[0].name }) : ''); go.click(); } }), give = press(LANG('Give it the file'), () => file.click(), 'quiet'); give.hidden = true; box.checked = !!notMine;
    const go = press(LANG('Open my OS'), work(async () => {
      say(note, LANG('Getting your OS.')); const r = await api.signIn(typed.value, { file: file.files[0], mine: !box.checked });
      if (r.ok) return typed.clear(); say(note, r.why, !r.needsFile); give.hidden = !r.needsFile && !file.files[0];
    })), typed = wordField(n => { go.disabled = n < 4; say(note); }, () => go.click()); go.disabled = true;
    return sheet(LANG('Log in'), el('p', {}, LANG('Type or paste your 12 words. The first four letters of each are enough.')), wallet(), typed.box,
      tick, noPasskeys(), note, file, el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), api.site && bringIt(note), give, go));
  },
  /** Shut down. Nothing but the button opens it again: no key, no touch beside it. */
  off: () => sheet(LANG('Your OS is off'), el('p', {}, LANG('Everything is as you left it.')), el('div.row', {}, press(LANG('Start it again'), () => api.turnOn())), api.way && el('a.about', { href: api.way.address }, LANG('Back to {site}', { site: api.way.site }))),
  /** Only asked when shutting down would lose something. */
  close: () => { const note = el('p.note', { role: 'status' }), box = !api.guest; return sheet(LANG('Shut down?'),
    !box && el('p', {}, api.signedIn ? LANG('Nothing is kept in this browser, so next time you log in again.') : LANG('This browser keeps nothing. Everything made here is gone then: files, notes and settings.')), api.unsaved && (box || api.signedIn) && el('p', {}, el('b', {}, OPEN())), note,
    el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), !box && !api.signedIn && api.storage && press(LANG('Save it online first'), () => door.open('account'), 'quiet'), press(LANG('Shut down'), work(async () => { const r = await api.shutDown(true); if (!r.ok) say(note, r.why, true); }), 'risk'))); },
  /** Without a login, all of it is only here. */
  fresh: () => { const note = el('p.note', { role: 'status' }); return sheet(LANG('Start over?'), el('p', {}, LANG('Everything made here is gone then: files, notes and settings. It isn’t saved online, so nobody can bring it back.')), warning(), note,
    el('div.row', {}, press(LANG('Cancel'), () => door.close(), 'quiet'), api.storage ? press(LANG('Save it online first'), () => door.open('account'), 'quiet') : press(LANG('Save a file first'), saveFile, 'quiet'), press(LANG('Start over'), work(async () => { const r = await api.leave(); if (!r.ok) say(note, r.why, true); }), 'risk'))); },
  /** On an iPhone only the Home Screen opens a page without the browser's bars. */
  steps: () => {
    const address = 'https://' + api.here, copy = press(LANG('Copy the address'), async () => { try { await navigator.clipboard.writeText(address); copy.textContent = LANG('Copied'); } catch { copy.replaceWith(el('b.address', { translate: false, dir: 'ltr' }, address)); } }, api.signedIn ? '' : 'quiet');
    return sheet(LANG('Full screen on an iPhone'), el('p', {}, LANG('An iPhone shows a page without the browser’s bars only when it’s opened from the Home Screen.')),
      el('ol.steps', {}, el('li', {}, el('span', {}, ...LANG.nodes('Open {address} in Safari.', { address: el('b.address', { translate: false, dir: 'ltr' }, api.here) }))),
        el('li', {}, LANG('Tap Share. It may be behind the three dots.'), icon('M12 15V3.5M7.5 8 12 3.500 16.500 8M8 11H6.500A1.500 1.500 0 0 0 5 12.500V19a1.500 1.500 0 0 0 1.500 1.500h11A1.500 1.500 0 0 0 19 19v-6.500a1.500 1.500 0 0 0-1.500-1.500H16')),
        el('li', {}, LANG('Tap Add to Home Screen.'), icon('M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM12 8.500v7M8.500 12h7')),
        el('li', {}, LANG('Leave the switch for a web app on, and tap Add.'))),
      el('p', {}, api.signedIn ? LANG('What is opened there is kept apart from the browser, so you log in there once more. Then it’s the same OS in both.') : LANG('What is opened there is kept apart from the browser. With a login, it’s the same OS in both.')),
      el('div.row', {}, press(LANG('Back'), back, 'quiet'), copy, !api.signedIn && api.storage && press(LANG('Get my login'), () => door.open('make'))));
  },
  /** The storage erases an OS that nobody opens for so many days, if its owner wants that. 0 takes it back, and that needs no question. */
  away: days => {
    const note = el('p.note', { role: 'status' }), day = new Date((Math.ceil(Date.now() / 864e5) + days) * 864e5).toLocaleDateString(LANG.local, { dateStyle: 'long' });
    const go = press(days ? LANG('Turn it on') : LANG('Try again'), work(async () => { say(note, LANG('One moment.')); const r = await api.awayFor(days); if (r.ok) return back(); say(note, r.why, true); }), days ? 'risk' : '');
    if (!days) setTimeout(() => go.click());
    return sheet(days ? LANG('Delete your OS if you’re away for {time}?', { time: LANG(AWAY[days]) }) : LANG('Never delete it by itself'), !!days && [
      el('p', {}, LANG('If nobody opens it with your login for that long, the copy online is deleted, and your passkeys open nothing any more.'), ' ', el('b', {}, LANG('Then only a device that still has it can bring it back.'))),
      el('p', {}, LANG('Today, that day would be {day}. Each time you open it with internet, on any device, the time starts over. Using it without internet doesn’t count.', { day })),
      el('p', {}, LANG('A device that still has your OS puts it online again when you open it there.')),
      el('p.about', {}, LANG('For this, the storage keeps how long you picked and the day of the last visit, and nothing else about you.'))], note,
      el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), go));
  },
  leave: () => {
    if (api.noPaper && !api.passkeys.length) return sheet(LANG('First, back up to 12 words'), el('p', {}, LANG('Only this device opens your OS now. Write down 12 words.')), el('div.row', {}, press(LANG('Cancel'), back, 'quiet'), press(LANG('Get new words'), () => door.open('paper'))));
    const note = el('p.note', { role: 'status' }), all = el('input', { type: 'checkbox', id: 'everywhere' }); return sheet(api.storage ? LANG('Log out on this device?') : LANG('Take your OS off this device?'), el('p', {}, api.storage ? api.noPaper ? LANG('Your files, notes and settings leave this browser. Only your passkey brings them back, because the 12 words aren’t on paper yet.') : LANG('Your files, notes and settings leave this browser. Your login brings them back, here or anywhere.') : LANG('Your files, notes and settings leave this browser. Without online storage, only a file you saved can bring them back.')), warning(), api.storage && !api.guest && el('label.tick', { htmlFor: 'everywhere' }, all, el('span', {}, LANG('On my other devices and in other tabs too'), el('small', {}, LANG('Without this, they stay logged in.')))), note,
    el('div.row', {}, press(LANG('Cancel'), () => door.close(), 'quiet'), !api.storage && press(LANG('Save a file first'), saveFile, 'quiet'), press(api.storage ? LANG('Log out') : LANG('Take it off'), work(async () => { say(note, LANG('Sending the last changes.')); const r = await api.leave({ everywhere: all.checked }); if (!r.ok) say(note, r.why, true); }), 'risk'))); },
};
const pickOther = (w, n) => { const s = new Set(); while (s.size < n) { const x = WORDS[Math.floor(Math.random() * WORDS.length)]; if (x !== w) s.add(x); } return [...s]; };
export async function saveFile() {
  const b = await api.carry(), d = new Date(), a = el('a', { href: URL.createObjectURL(b), download: `ANY OS ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.anyos` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

const shut = () => { grown.disconnect(); leaving?.(); leaving = null; over?.remove(); over = null; };
export const door = {
  start(a) { api = a; api.saveFile = saveFile; addEventListener('keydown', e => { if (e.key === 'Escape' && over && !/^(first|lend|outside|there|off)$/.test(over.dataset.page)) { e.preventDefault(); if (!busy) back(); } }); },
  open(page, arg) { if (page === 'backup' && !api.passkeys.length) page = 'paper'; if (!api.canPasskey) page = { make: 'paper', enter: 'words' }[page] || page; shut(); OPENING.gone(); over = el('div.door', { role: 'dialog', 'aria-modal': 'true', 'data-page': page }, PAGES[page](arg)); document.body.append(over);
    // Around the OS stands the card of aftpeople.net, in dark blue. So the first screen and the login window are the same pair, turned around.
    over.classList.toggle('bare', api.part && !api.look); if (api.part && !api.look) { grown.observe(over.firstChild); measure();  /* out of view, a browser doesn't look by itself */ if (page !== 'first') tell({ top: true }); }
    if (page !== 'off') (over.querySelector('.open-it') || over.querySelector('.press:not(:disabled):not(.quiet):not(.risk)') || over.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true }); if (page !== 'first') over.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); },
  /** Something on it is only there: the words of a new login, or the ones being typed. */
  busy: () => !!over && (/^(paper|made|safe|backup|addkey|there)$/.test(over.dataset.page) || !!over.querySelector('textarea')?.value.trim()),
  close(only) { if (over && (!only || over.dataset.page === only)) { shut(); api.still(); } },
  get on() { return !!over; },
};
