// Checks the languages: node tools/lang.mjs
// Every sentence that the site can show has to be in every file of lang/, with the same {places} in it. It reads the pages and scripts themselves, so a new sentence can't be forgotten.
//   node tools/lang.mjs --list      writes all the English ones, one to a line
import { readFileSync, readdirSync, existsSync } from 'fs';
const at = f => new URL('../' + f, import.meta.url), file = f => readFileSync(at(f), 'utf8'), dir = d => readdirSync(at(d));
// names, and what stays as it is in every language
const SAME = new Set(['Automatic for the People', 'Jonemo', 'ANY network', 'hiu.sh', 'ANY OS', 'QEMU', 'Linux', 'macOS', 'Windows 11', 'English']);
const all = new Set(), add = t => { t = t?.replace(/\s+/g, ' ').trim(); if (t && /\p{L}/u.test(t) && !SAME.has(t)) all.add(t); };
const plain = t => t.replace(/&amp;/g, '&').replace(/&nbsp;/g, '\u00A0'), text = /'((?:[^'\\\n]|\\.)*)'/g;

// ---- the pages ----
for (const f of ['index.html', 'about/index.html', '404.html', 'os/index.html']) {
  const page = file(f).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '').replace(/<(\w+)[^>]* translate="no"[^>]*>[\s\S]*?<\/\1>/g, '');
  for (const m of page.matchAll(/>([^<]+)</g)) add(plain(m[1]));
  for (const m of page.matchAll(/\s(placeholder|aria-label|title|alt)="([^"]*)"/g)) add(plain(m[2]));
  add(/<meta name="description" content="([^"]*)"/.exec(page)?.[1]);
}

// ---- in the scripts: LANG('…'), LANG(when ? '…' : '…'), LANG.many(n, '…', '…') and LANG.nodes('…') ----
const js = d => dir(d).filter(f => f.endsWith('.js')).map(f => `${d}/${f}`), LOOKS = [...[...file('os/js/config.js').matchAll(/path: '(\w+)\/index/g)].map(m => `os/${m[1]}/js`), 'os/preview/any-os/js'], inside = LOOKS.flatMap(d => ['apps', 'core', 'shell', 'ui'].flatMap(k => js(`${d}/${k}`)));
for (const f of ['js/404.js', 'shared/app.js', ...js('os/js'), 'lang/lang.js', 'lang/looks.js', ...inside]) {
  const s = file(f);
  for (const m of s.matchAll(/(?:LANG(?:\.many|\.nodes)?|\bsay)\(/g)) {
    let deep = 1, i = m.index + m[0].length, quote = ''; const from = i;
    for (; deep && i < s.length; i++) { const c = s[i]; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; } else if (c === "'") quote = c; else if ('([{'.includes(c)) deep++; else if (')]}'.includes(c)) deep--; }
    for (const w of s.slice(from, i).matchAll(text)) if (/^\p{Lu}(?!\d)|^\p{L}+ |^\{|^“|^other device$/u.test(w[1])) add(w[1]);
  }
}
// words that wait in a list until they are shown
const c = JSON.parse(file('os/preview/catalog.json'));
for (const [kind, k] of Object.entries(c.computers)) { add(k.name); add(k.chip); for (const g of [...Object.values(c.offers[kind]).map(id => c.guests[id]), c.other[kind]]) add(g.name); }
c.levels.work.forEach(add); add(c.guests['any-os-mac'].why);
const lists = [['os/js/config.js', /(?:like|title): '[^']*'/g], ['os/data/core.js', /no\(\d+, '[^']*'\)/g], ['os/mac/js/core/start-files.js', /(?:text|art)\('.*|^ {4}'.*|lines\(.*/gm]];
for (const [f, what] of lists) for (const m of file(f).matchAll(what)) for (const w of m[0].matchAll(text)) { const t = w[1].replace(/^(#+|-) /, '').replace(/ \d+$/, ''); if (/^\p{Lu}/u.test(t) && t !== 'Blue') add(t); }
for (const d of LOOKS) for (const m of file(d + '/apps/notes.js').match(/const START = .*/)[0].matchAll(/>([^<>']+)</g)) add(m[1]);
for (const m of file('os/mac/js/core/files.js').match(/TAGS = .*/)[0].matchAll(/(\w+): '#/g)) add(m[1]);
for (const m of file('os/mac/js/core/settings.js').match(/ACCENTS = .*/)[0].matchAll(/(\w)(\w+): '#/g)) add(m[1].toUpperCase() + m[2]);
for (const d of LOOKS) for (const f of js(d + '/art')) for (const m of file(f).matchAll(/WALLPAPERS(?: = |, )\{.*/g)) for (const n of m[0].matchAll(/\['(\w+)', \w+\]/g)) add(n[1]);

// ---- inside the two desktops: what their scripts write, and LANG.watch() finds in the page ----
// Whole files where the words are the desktop's own, and of the two apps that stay English (lang/looks.js names them) their name and their menus.
const WHOLE = /(core\/(settings|shape|files|files\.base|home|home-settings|bring)|shell\/\w+(\.base)?|ui\/(dialog|fileview(\.base)?|parts)|apps\/(settings-app|files-app|home-pane|viewer|welcome|calendar|notes|write|web|draw|activity|calculator|pictures|source))\.js$/;
// the preview of the app, which LANG.watch() looks through too
const APP = [...['app', 'demo-host', 'preview', 'tiny'].map(f => `os/preview/js/${f}.js`), ...js('os/preview/js/screens')], O = Object.values(c.guests);
// what only the app on a real computer says
const REAL = new Set(['Not set up', 'Full speed does not work on this computer', 'Windows went back to normal by itself. Everything still runs, slowly.', 'This app can’t reach the chip’s own way of running other systems.', 'That did not work']);
// written on keys, made for the scripts, or names
const NOT = /^(Arrow|Key[A-Z]?$|Digit|Bracket|Page(Up|Down)$|(Meta|Alt|Control|Ctrl|Shift|Escape|Enter|Tab|Backspace|Friend|Space|UTC|Time zone|IFRAME|INPUT|BUTTON|HR|H2|SMTWTFS|[TBLRIUP]|UL|OL|LI|DIV|BR|AC|Deg|Rad|Esc|BIG|END|T00:00|Sun|Mon|Tue|Wed|Thu|Fri|Sat|Drawing.jpg|Getting it from |JetBrains Mono|Wikipedia|OpenStreetMap|Internet Archive|Project Gutenberg)$|[MF]\d+|C:|Paste it to anyone who uses $)/;
for (const f of [...inside, ...APP]) {
  let s = file(f).replace(/const SAMPLES = \{[\s\S]*?\n\};/, '').replace(/system\.real \? \[.*?\] : /g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'\\])\/\/ .*$/gm, '$1');
  if (!WHOLE.test(f) && !APP.includes(f)) { const i = s.indexOf('defineApp({'); if (i < 0) continue; s = s.slice(i); }
  for (const w of s.replace(/words: '[^']*'/g, '').matchAll(text)) { const t = w[1].replace(/\\'/g, "'"); if (/^[“]?\p{Lu}/u.test(t) && !NOT.test(t) && !REAL.has(t) && !/[<>;=$]/.test(t)) add(t); }
}
// Sentences with something in them, as they come out. {tip} ({keys}) and {one}, {two} only have their words looked up one by one.
const MORE = [
  '12 words', 'Never', '6 months', '1 year', '2 years', '5 years', '10 years',
  'About {app}', 'Hide {app}', 'Quit {app}', '{about} Part of ANY OS {version}.', 'Shortcuts in {app}', 'Desktop {n}', 'App {n} on the taskbar', '{n} windows open', 'a second',
  'Erase the item in the trash?', 'Erase the {n} items in the trash?', 'Delete this item for good?', 'Delete these {n} items for good?',
  'New folder with {n} items', 'Paste {n} items', 'Peek at “{file}”', '{file} properties', 'Undo: {what}', 'Redo: {what}', 'Tag {color}', 'no ending',
  'new folder', 'new file', 'rename', 'move', 'copy', 'duplicate', 'move to trash', 'put back', 'tag',
  '“{file}” is in the trash', '“{file}” didn’t come in', '{n} files came in', '1 file came in', 'They are in {folder}.', 'In {folder}.',
  'Today, {time}', 'Yesterday, {time}', 'Tomorrow, {time}', '· Pinned',
  'Battery {n}%, charging', 'Battery {n}%', 'Volume {n}%', 'Search the web for “{words}”', 'Search {place}', '{words}, search in {place}', 'Tag: {tag}', 'Inside {folder}',
  'Version {n}', '{w} by {h}', '{n} files', '{n} settings read.', 'Paste it to anyone who uses ANY OS.', 'Your browser, ANY OS {version}', '{size} in this browser.',
  'Sending “{file}”, {n}%', 'Getting “{file}”, {n}%', 'Not saved online yet: {why} It tries again by itself.', '{size} of {all} used.', '{size}. No app here opens this kind yet.',
  'Quit {app}?', 'End {app}?', '{n} lines', '{n} words', '{n} found', '{n} replaced', '{n} more', 'In {folder}. Saved as you type.', 'All of {file}.',
  'This is ANY OS', 'ANY OS with a Start button', 'Press {keys} or {others}', 'Your browser keeps a few for itself. {alt} works in place of {key}.',
  'Your browser and computer keep a few. Alt stands in for the Start key.', 'Your browser and computer keep a few. Alt stands in for the Start key, and on a Mac ⌘ is the Start key.',
  '{n} of {all} picked, {size}', '{n} of {all} picked, {size} bytes', '{n} selected, {size} bytes', '{size} bytes, {n} items', '{n} selected, {size}', '{n} selected', '{n} items selected', '{size} free of {all}', '{size}, {n} items', '1 item', '{n} items', '{n} bytes', '{n} KB', '{n} MB',
  // menus and tools whose words aren't plain text in the scripts, and the taskbar's own name
  'Taskbar', 'Go', 'Format', '24-hour clock', 'delete', 'Go to today', 'Add to the picked day', 'Drawing', 'Pen', 'Eraser', 'Pen width', 'Save to Pictures', 'More keys',
  'Change to the Mac look', 'Change to the Windows look', '{tip} ({keys})', '{one} · {two}', '{one}: {two}', '{one}, {two}',
  // the preview of the app
  'ANY OS: run any system', 'Preview settings',
  'Nothing runs in this window, so there is nothing to press. In the app, {system} starts with its own installer here.', 'Nothing runs in this window, so there is nothing to press. In the app, {system} runs here.',
  'This system uses {n} GB, and {free} GB is free now. Turn another one off first, or give this one less.', 'Needs a computer with {n} GB of memory', 'Needs {n} GB', '{n} GB', '{chip}, {n} GB',
  'In the app this computer can also run {systems} or {last}.', 'Set up {system}', 'More about {system}', 'Delete {system}?', 'Delete {system}', 'Go back to “{moment}”?', '{file}, sample file',
  'Preview {version}. Nothing is installed.', 'Open ANY OS when the computer starts', '2. Give me the file', '3D games', 'Desktop PC',
];
MORE.forEach(add);
for (const g of O) { add(g.short); add(g.why); add(g.page ? `1. Get it from ${g.from}` : `From ${g.from}`); add(g.page ? `Open ${g.from}` : `Getting it from ${g.from}`); for (const [, v] of g.versions) { const [name, more] = v.split(', '); if (/^(ANY OS|Another|Windows 11 for)/.test(name)) add(name); add(more); } }
for (const o of Object.values(c.other)) add(o.why);
Object.values(c.levels).flat().forEach(add);
// LANG.watch() tries them in the order of the file, so the ones with most words of their own come first.
const own = t => t.replace(/\{\w+\}/g, '').length, list = [...all].sort((a, b) => own(b) * /\{\w+\}/.test(b) - own(a) * /\{\w+\}/.test(a));

if (process.argv[2] === '--list') { console.log(list.join('\n')); process.exit(); }
let bad = 0;
const places = t => (t.match(/\{\w+\}/g) || []).sort().join(), shape = k => new RegExp('^' + k.split(/\{\w+\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)') + '$');
for (const f of dir('lang').filter(f => /^[a-z]{2}\.js$/.test(f))) {
  let words; new Function('LANG', file('lang/' + f))({ words: w => { words = w; } });
  const keys = Object.keys(words), shapes = keys.filter(k => places(k)), gone = [...all].filter(t => !Object.hasOwn(words, t)), extra = keys.filter(t => !all.has(t)), odd = Object.entries(words).filter(([k, t]) => !t || [...new Set(places(k).split(','))].join() !== [...new Set(places(t).split(','))].join());
  const early = shapes.filter((k, i) => shapes.slice(i + 1).some(l => own(l) > own(k) && shape(k).test(l)));
  bad += gone.length + extra.length + odd.length + early.length;
  console.log(`${f} ${keys.length} of ${all.size}`); for (const [what, list] of [['missing', gone], ['not used any more', extra], ['its places differ', odd.map(o => o[0])], ['has to stand further down', early]]) for (const t of list) console.log(`  ${what}: ${t}`);
}
console.log(bad ? `${bad} BAD` : 'all good'); process.exit(bad ? 1 : 0);
