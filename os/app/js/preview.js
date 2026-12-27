// The preview: what you press is on the left, the computer is on the right.
import { h, fill, drag, clamp, px, $ } from '../any-os/js/core/dom.js';
import { seg, button } from '../any-os/js/ui/parts.js';
import { glyph } from '../any-os/js/art/glyphs.js';
import { art } from '../any-os/js/art/wallpapers.js';
import { catalog, VERSION, TINY } from './core.js';
import { demoHost } from './demo-host.js';
import { makeApp } from './app.js';
import { mini } from './mini.js';
import { tinyLinux, forget } from './tiny.js';
import { runTitle, runTools } from './screens/run.js';

const root = document.documentElement, stage = $('#stage'), side = $('#side'), host = demoHost();
const now = { kind: 'mac-intel', used: 'new', memory: 4, mode: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light' };
let top = 1, tiny = null; const wins = new Map();

/** A window on the pretend computer, with its buttons where that computer has them. */
function makeWindow({ title, body, bar, onclose, cls, at }) {
  const shut = h('button.w-x', { type: 'button', 'aria-label': 'Close', title: 'Close', onclick: onclose }, glyph('x'));
  const head = h('header.w-bar', h('div.w-btns', onclose ? shut : h('span.w-x'), h('span.w-m'), h('span.w-f')), title && h('b', title), bar);
  const el = h('div.w', { class: cls, onpointerdown: () => { el.style.zIndex = ++top; } }, head, h('div.w-in', body));
  el.style.zIndex = ++top;
  if (at) el.style.translate = `${px(at)} ${px(at)}`;
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || el.classList.contains('whole') || innerWidth < 760) return;
    const s = el.getBoundingClientRect(), b = stage.getBoundingClientRect(), m = (el.style.translate || '0 0').split(' ').map(parseFloat), [x, y] = [m[0], m[1] || 0];
    drag(e, { move: (_, dx, dy) => { el.style.translate = `${px(x + clamp(dx, b.left - s.right + 90, b.right - s.left - 90))} ${px(y + clamp(dy, b.top - s.top, b.bottom - s.top - 40))}`; } });
  });
  stage.append(el);
  return el;
}

host.become(now.kind, false);
const app = makeApp(host);
const main = makeWindow({ body: app.el, cls: 'main' });
app.front = () => { main.style.zIndex = ++top; };

/** Our two desktops can be used in the browser. On our own page they are tabs beside this one. */
function use(style) {
  let tab = null; try { tab = parent.document.getElementById(`t-${style}`); } catch { /* shown somewhere else */ }
  if (tab) tab.click(); else location.href = style === 'mac' ? 'any-os/index.html' : '../windows/index.html';
}

/** ANY OS Mac style is real here: the desktop itself. Other systems are drawn, and the window says so. */
function screen(system) {
  const m = host.get(system), any = m.version === 'any-os-mac';
  if (m.version === TINY) return (tiny = tinyLinux()).el;
  if (any) return h('iframe.any', { src: 'any-os/index.html', title: 'ANY OS Mac style' });
  const name = runTitle(host, system);
  return h('div.guest', mini(system), h('div.only', h('section',
    h('h3', 'This is only a picture'),
    h('p', `Nothing runs in this window, so there is nothing to press. In the app, ${name} ${m.installer ? 'starts with its own installer here' : 'runs here'}.`),
    h('p', 'These you can use right now:'),
    h('div', button('Mac style', () => use('mac'), 'main'), button('Windows style', () => use('windows'), 'main'), button('Tiny Linux', () => { host.off(system); if (host.get('linux')?.version !== TINY) host.setTiny(); host.start('linux'); }, 'main')))));
}
function open(system) {
  const old = wins.get(system); if (old) { old.classList.remove('asleep'); old.style.zIndex = ++top; return; }
  const body = screen(system), holder = h('div.holder', body, h('div.sleep', h('b', 'Paused'), button('Go on', () => host.start(system), 'main')));
  const el = makeWindow({ title: runTitle(host, system), body: holder, cls: `sys ${system}`, at: 26 + wins.size * 26, onclose: () => host.off(system),
    bar: runTools(app, system, { full: () => el.classList.toggle('whole') }) });
  wins.set(system, el);
}
host.onopen = open;
host.onfresh = () => tiny ? tiny.fresh() : forget();
host.onclose = system => { if (tiny && system === 'linux') { tiny.off(); tiny = null; } wins.get(system)?.remove(); wins.delete(system); };
host.changed.on(() => {
  for (const [id, el] of wins) el.classList.toggle('asleep', host.get(id)?.state === 'paused');
  if (tiny) { const asleep = host.get('linux')?.state === 'paused'; if (asleep !== tiny.asleep) { tiny.asleep = asleep; if (asleep) tiny.pause(); else tiny.goOn(); } }
});

function apply() {
  root.dataset.mode = now.mode; root.dataset.computer = now.kind;
  stage.style.backgroundImage = `url("${art('plain', now.mode === 'dark')}")`;
  host.become(now.kind, now.used === 'used', now.memory); size.hidden = now.kind !== 'pc-arm'; app.go('systems');
}
const block = (label, el) => h('div.s-block', h('h2', label), el);
const size = block('Its memory', seg([[4, '4 GB'], [8, '8 GB']], now.memory, v => { now.memory = v; apply(); }, 'Its memory'));
const kinds = h('div.pickers', { role: 'radiogroup', 'aria-label': 'Computer' });
const drawKinds = () => fill(kinds, Object.entries(catalog.computers).map(([id, c]) => h('button.picker', { type: 'button', role: 'radio', 'aria-checked': String(id === now.kind), onclick() { now.kind = id; drawKinds(); apply(); } }, glyph(id === 'pc' ? 'desk' : 'computer'), h('span', h('b', c.name), h('small', c.chip)))));
drawKinds();
fill(side, block('Computer', kinds), size,
  block('Shown', seg([['new', 'First time'], ['used', 'In use']], now.used, v => { now.used = v; apply(); }, 'Shown')),
  block('Look', seg([['light', 'Day'], ['dark', 'Night']], now.mode, v => { now.mode = v; apply(); }, 'Look')),
  h('p.s-note', `Preview ${VERSION}. Nothing is installed.`));
apply();
