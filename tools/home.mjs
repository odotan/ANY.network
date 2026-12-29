// Puts the front page together: node tools/home.mjs ../aftp
// The front page is ANY OS's own page from aftpeople.net (https://github.com/ODOTAN/aftp), standing alone. That site is the one source for it:
// its words, its look and the way the OS stands in it. This copies them from there: the scripts and style sheets into shared/, the words into lang/, and the page into index.html.
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
const from = process.argv[2] || '../aftp', here = f => new URL('../' + f, import.meta.url), read = f => readFileSync(join(from, f), 'utf8'), put = (f, s) => writeFileSync(here(f), s);
const V = /^## (\S+)/m.exec(readFileSync(here('CHANGELOG.md'), 'utf8'))[1], OF = /class="version">([\d.]+)</.exec(read('index.html'))[1];
mkdirSync(here('shared'), { recursive: true });
for (const f of ['css/tabs.css', 'css/inside.css']) put('shared/' + f.slice(4), `/* From aftpeople.net ${OF}, by tools/home.mjs. Change it there. */\n` + read(f));
put('shared/app.js', `// From aftpeople.net ${OF}, by tools/home.mjs. Change it there.\n` + read('js/app.js'));

// ---- the shading, at the strength that the site starts with ----
const css = read('css/tabs.css'), value = (block, name) => new RegExp(name + ':\\s*([^;]+);').exec(block)[1].trim(), own = /\.project\.os \{([^}]*)\}/.exec(css)[1];
const color = name => { let v = value(own, name); const other = /^var\((--[\w-]+)\)$/.exec(v); if (other) v = value(css, other[1]); return [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16)); };
const shade = rtl => new Function('LANG', 'localStorage', 'getComputedStyle', 'document', read('js/shade.js') + '; return SHADE;')(Object.assign(t => t, { rtl }), { getItem: () => null }, () => ({ getPropertyValue: name => value(css, name) }), {});
const paint = rtl => ({ desk: shade(rtl).css(shade(rtl).on('desk', color('--desk'))), card: shade(rtl).css(shade(rtl).on('card', color('--sheet'))) }), ltr = paint(false), rtl = paint(true);
put('shared/shade.css', `/* From aftpeople.net ${OF}, by tools/home.mjs. */\n:root { --shade-desk: ${ltr.desk}; --shade-card: ${ltr.card}; }\n[dir=rtl] { --shade-desk: ${rtl.desk}; --shade-card: ${rtl.card}; }\n`);

// ---- the page ----
const page = read('index.html').replaceAll('http://localhost:8105', 'https://any.network');
let card = /<section class="sheet project os" id="any-os"[\s\S]*?<\/section>/.exec(page)[0];
const swap = (a, b) => { if (card.split(a).length !== 2) throw new Error('Not found once: ' + a); card = card.replace(a, b); };
swap('class="sheet project os"', 'class="sheet project os on"'); swap(/ data-mark="os"[^>]*>/.exec(card)[0], ' aria-label="ANY OS">');
swap('<div class="inside">', '<div class="inside"><div class="tongue" data-lang-menu="small"></div>');
const sign = readFileSync(here('os/js/door.js'), 'utf8').match(/<svg class="sign"[\s\S]*?<\/svg>/)[0].replace(' class="sign"', '');
card = card.replace(/<h2 class="big">([\s\S]*?)<\/h2>/, `<p class="name" translate="no">${sign}ANY OS</p>\n        <h1 class="big">$1</h1>`);
swap(' data-from="https://any.network"', '');
card = card.replace(/<\/div>\n(\s*)<\/div><\/div>\n(\s*)<\/section>$/, `</div>\n$1  <div class="note foot"><p><a href="/about/">About ANY network</a></p><p><a href="https://aftpeople.net" translate="no">Automatic for the People</a></p><p class="version" translate="no">${V}</p></div>\n$1</div></div>\n$2</section>`);
if (!card.includes('/about/')) throw new Error('The card ends in another way now.');
const lead = /<p class="lead">([^<]*)</.exec(card)[1], title = /<h1 class="big">([^<]*)</.exec(card)[1], [r, g, b] = color('--desk'), desk = '#' + [r, g, b].map(n => n.toString(16).padStart(2, '0')).join('');
put('index.html', `<!DOCTYPE html>
<!-- tools/home.mjs writes this page. It's ANY OS's page from aftpeople.net, standing alone. -->
<html lang="en">
<head>
<meta charset="utf-8">
<title>ANY OS</title>
<meta name="description" content="${lead}">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="${desk}">
<meta name="apple-mobile-web-app-title" content="ANY OS">
<link rel="canonical" href="https://any.network/">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${lead}">
<meta property="og:url" content="https://any.network/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ANY OS">
<meta property="og:image" content="https://any.network/link-preview.png?v=0.1.20">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<!-- put on a Home Screen from here, it opens the OS itself -->
<link rel="manifest" href="/os/manifest.webmanifest">
<link rel="icon" href="/os/pictures/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/os/pictures/icon-180.png">
<link rel="preload" href="/fonts/nunito.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/font.css?v=${V}">
<link rel="stylesheet" href="/lang/lang.css?v=${V}">
<link rel="stylesheet" href="/shared/tabs.css?v=${V}">
<link rel="stylesheet" href="/shared/inside.css?v=${V}">
<link rel="stylesheet" href="/shared/shade.css?v=${V}">
<link rel="stylesheet" href="/css/home.css?v=${V}">
<script src="/lang/lang.js?v=${V}"></script>
<script src="/os/js/opening.js?v=${V}"></script>
</head>
<body class="project os">
<main id="sheets">
  ${card}
</main>
<script>LANG.page(); OPENING.show(document.querySelector('.whole'), { top: true });</script>
<script src="/js/home.js?v=${V}"></script>
<script src="/shared/app.js?v=${V}"></script>
</body>
</html>
`);

// ---- its words, in every language ----
const plain = t => t.replace(/\s+/g, ' ').replace(/&amp;/g, '&').trim(), words = new Set([...card.replace(/<(svg|script)[\s\S]*?<\/\1>/g, '').matchAll(/>([^<]+)</g)].map(m => plain(m[1])).concat([...read('js/app.js').matchAll(/LANG\('([^']+)'\)/g)].map(m => m[1])));
const load = s => { let out; new Function('LANG', s)({ words: w => { out = w; } }); return out; };
for (const l of ['ar', 'de', 'es', 'fr', 'he', 'hi', 'ja', 'pt', 'ru', 'zh']) {
  const theirs = load(read(`lang/${l}.js`)), ours = load(readFileSync(here(`lang/${l}.js`), 'utf8')); let s = readFileSync(here(`lang/${l}.js`), 'utf8').trimEnd().replace(/\}\);$/, '');
  for (const w of words) { if (!theirs[w]) continue; const line = k => JSON.stringify(k) + ': ' + JSON.stringify(theirs[w]) + ',\n'; if (!(w in ours)) s += line(w); else if (ours[w] !== theirs[w]) console.log(`${l}: "${w}" is "${ours[w]}" here and "${theirs[w]}" there`); }
  put(`lang/${l}.js`, s + '});\n');
}
console.log(`The front page is the one of aftpeople.net ${OF}, as version ${V}`);
