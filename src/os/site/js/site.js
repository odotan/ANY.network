// The live window on top, and the table of speeds. The speeds come from the
// app's own catalog, so the page can't say anything else than the app does.
import { LOGO } from '../app/any-os/js/art/glyphs.js';

const $ = q => document.querySelector(q), el = (tag, text, ...kids) => { const e = document.createElement(tag); if (text) e.textContent = text; e.append(...kids); return e; };
$('#sign').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${LOGO}"/></svg>`;

const tabs = [...document.querySelectorAll('[role=tab]')], frame = $('.live iframe');
function show(tab, look) {
  for (const t of tabs) { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1; }
  $('#live').setAttribute('aria-labelledby', tab.id);
  frame.src = $('#whole').href = tab.dataset.src;
  if (look) tab.focus();
}
tabs.forEach((t, i) => {
  t.onclick = () => show(t);
  t.onkeydown = e => { const d = { ArrowRight: LANG.rtl ? -1 : 1, ArrowLeft: LANG.rtl ? 1 : -1 }[e.key]; if (d) show(tabs[(i + d + tabs.length) % tabs.length], true); };
});
show(tabs[0]);

const link = (text, href) => Object.assign(el('a', text), { href });
$('#foot').append(...LANG.nodes('ANY OS is part of {any}. It is built on {qemu} and Linux. macOS and Windows belong to Apple and Microsoft: you bring your own, from them.', { any: link('ANY network', '../'), qemu: link('QEMU', 'https://www.qemu.org') }));

const c = await (await fetch(new URL('../app/catalog.json', import.meta.url))).json();
const row = (name, speed) => el('div', '', el('dt', name), el('dd', speed));
$('#kinds').append(...Object.entries(c.computers).map(([kind, k]) => {
  const rows = [...c.systems.map(s => c.guests[c.offers[kind][s.id]]), c.other[kind]].map(g => row(LANG(g.name), LANG(c.levels.work[g.work])));
  const box = el('article', '', el('h3', LANG(k.name)), el('small', LANG(k.chip)), el('dl', '', ...rows)); box.className = 'kind'; return box;
}));
$('#why').textContent = LANG(c.guests['any-os-mac'].why) + ' ' + LANG('These are the speeds to expect; we measure each one as its system starts to run.');
