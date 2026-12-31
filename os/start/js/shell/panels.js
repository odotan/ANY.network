// Start, search, switching between windows, quick settings with the calendar's corner, and
// turning off. What is the same on every desktop (controls, notifications, widgets, the
// shortcut sheet, the lock screen) comes from the shared panels.
export * from './panels.base.js';
import { show, isDark } from './panels.base.js';
import { h, $, fill, animate, clamp, onContext } from '../core/dom.js';
import { settings } from '../core/settings.js';
import { system, NAME } from '../core/system.js';
import { files } from '../core/files.js';
import { onKeys } from '../core/keys.js';
import { openMenu } from '../ui/menu.js';
import { ask } from '../ui/dialog.js';
import { glass } from '../ui/glass.js';
import { search, tool, button } from '../ui/parts.js';
import { when } from '../ui/fileview.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { wm, allApps, getApp, thumb } from './wm.js';
import { results, openFind, fileIcon } from './find.js';
import { closeOffer } from './snap.js';
import { shell } from './shell.js';
import { homeItems, loginLines, outItems, endItems, endLines, shutDown, home } from '../core/home.js';

const up = el => animate(el, [{ opacity: 0, translate: '0 26px' }, { opacity: 1, translate: '0 0' }], { duration: 190 });
const pinTo = (id, key, words) => { const now = settings.get(key), on = now.includes(id); return { t: on ? words[1] : words[0], glyph: 'pin', run: () => settings.set(key, on ? now.filter(p => p !== id) : [...now, id]) }; };
const appMenu = (a, go) => [{ t: 'Open', run: go }, pinTo(a.id, 'startPins', ['Pin to Start', 'Unpin from Start']), pinTo(a.id, 'pins', ['Pin to the taskbar', 'Unpin from the taskbar']), '-', { t: `About ${a.name}`, run: () => ask({ icon: a.id, title: a.name, text: a.about, no: null }) }];

/* ---- Start ---- */
function start(words = '') {
  let page = 'home', rows = [], at = 0; const offs = [];
  const body = h('div.st-body'), box = search('Search for apps, settings and files', q => { at = 0; draw(q); });
  const run = fn => () => { shell.close(); fn(); };
  const go = a => run(() => wm.open(a.id));
  const appEl = (a, cls) => { const b = h('button.' + cls, { type: 'button', onclick: go(a) }, h('span.ic', appIcon(a.id)), h('span', a.name)); onContext(b, e => openMenu(appMenu(a, go(a)), { x: e.clientX, y: e.clientY })); return b; };
  const head = (t, link, fn) => h('div.st-head', h('b', t), link && h('button.btn', { type: 'button', onclick: fn }, link));
  const views = {
    home() {
      const pins = settings.get('startPins').map(getApp).filter(Boolean), recent = shell.recent().map(files.get).filter(n => n && !files.isIn(n.id, 'trash'));
      const show6 = [...new Set([...recent, ...files.all().filter(n => n.kind !== 'folder').sort((a, b) => b.changed - a.changed)])].slice(0, 6);
      fill(body, head('Pinned', ['All apps', glyph('fwd')], () => { page = 'all'; draw(); }), h('div.st-pins', pins.map(a => appEl(a, 'st-app'))),
        settings.get('startRecent') && show6.length > 0 && [head('Recent', ['More', glyph('fwd')], run(() => wm.open('files', 'recent'))), h('div.st-recent', show6.map(n => { const b = h('button.st-file', { type: 'button', onclick: run(() => shell.openFile(n.id)) }, h('span.ic', fileIcon(n)), h('span', h('b', n.name), h('small', when(n.changed)))); onContext(b, e => openMenu([{ t: 'Open', run: run(() => shell.openFile(n.id)) }, { t: 'Open its folder', run: run(() => wm.open('files', n.parent)) }], { x: e.clientX, y: e.clientY })); return b; }))]);
    },
    all() {
      let last = ''; const list = allApps().sort((a, b) => a.name.localeCompare(b.name));
      fill(body, head('All apps', [glyph('back'), 'Back'], () => { page = 'home'; draw(); }), h('div.st-all', list.map(a => { const c = a.name[0].toUpperCase(), sign = c !== last && h('div.st-letter', c); last = c; return [sign, appEl(a, 'st-row')]; })));
    },
  };
  /** Results at the left, the one that is picked in full at the right. */
  function found(q) {
    const groups = results(q); rows = groups.flatMap(g => g.rows.map(r => ({ ...r, group: g.group }))); at = clamp(at, 0, Math.max(0, rows.length - 1)); let i = 0;
    const big = h('div.st-big'), list = h('div.st-list', groups.map((g, k) => [h('div.st-group', k ? g.group : 'Best match'), g.rows.map(r => { const n = i++; return h('button.st-hit', { type: 'button', class: k ? '' : 'best', onpointermove: () => at !== n && mark(n), onclick: () => pick(n) }, h('span.ic', r.icon), h('span', h('b', r.t), h('small', [k ? '' : g.group, r.sub].filter(Boolean).join(' · ')))); })]));
    const mark = n => { at = n; [...list.querySelectorAll('.st-hit')].forEach((e, j) => { e.classList.toggle('at', j === n); if (j === n) e.scrollIntoView?.({ block: 'nearest' }); }); const r = rows[n]; if (!r) return; const icon = r.icon.cloneNode(true); fill(big, h('span.ic', icon), h('h2', r.t), h('small', r.group), button(r.sum ? 'Copy' : r.key.startsWith('set:') ? 'Change' : 'Open', () => pick(n), 'main')); };
    fill(body, h('div.st-found', list, big)); views.mark = mark; mark(at);
  }
  const pick = n => { const r = rows[n]; if (r) run(r.run)(); };
  function draw(q = box.input.value) { q = q.trim(); el?.classList.toggle('finding', !!q); q ? found(q) : views[page](); if (!q) rows = []; }
  const me = settings.get('userName');
  const foot = h('div.st-foot', h('button.st-me', { type: 'button', onclick: e => openMenu([{ t: 'Change my name…', run: run(() => wm.open('settings', 'about')) }, ...[...homeItems(), ...loginLines()].map(i => ({ ...i, run: run(i.run) })), { t: 'Lock', run: run(shell.lock) }, ...endLines().map(i => ({ ...i, run: run(i.run) }))], { anchor: e.currentTarget, up: true }) }, h('i', me[0]?.toUpperCase() || '?'), me),
    outItems().map(i => h('button.btn', { type: 'button', onclick: run(i.run) }, i.t)), tool('gear', 'Settings', run(() => wm.open('settings'))), tool('power', 'Power', e => openMenu(powerItems(), { anchor: e.currentTarget, up: true })));
  let el = glass(h('div.start', { role: 'dialog', 'aria-label': 'Start', data: { align: settings.get('barAlign') } }, box, body, foot));
  const opened = show('start', el, e => {
    if (e.key === 'Escape' && box.input.value) { box.input.value = ''; draw(); return true; }
    if (box.input.value.trim()) { if (e.key === 'ArrowDown') views.mark((at + 1) % rows.length); else if (e.key === 'ArrowUp') views.mark((at - 1 + rows.length) % rows.length); else if (e.key === 'Enter') pick(at); else return false; return true; }
    const f = [...body.querySelectorAll('.st-app, .st-row, .st-file')], i = f.indexOf(document.activeElement), cols = i >= 0 && f[i].matches('.st-app') ? 6 : 1;
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (d) { f[clamp(i < 0 ? 0 : i + d, 0, f.length - 1)]?.focus(); return true; }
    if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey && document.activeElement !== box.input) box.input.focus();   // just start typing
    return false;
  }, () => { offs.forEach(f => f()); $('.tb-start')?.classList.remove('at'); });
  if (!opened) return;
  closeOffer(); offs.push(settings.on('startPins', () => draw()), settings.on('pins', () => draw())); box.input.value = words; draw(); up(el); $('.tb-start')?.classList.add('at');
  if (words || !matchMedia('(pointer: coarse)').matches) box.input.focus({ preventScroll: true });
}
shell.apps = () => start();
/** Search is Start with the field ready. Kinds (files, copied things) keep the shared search window. */
shell.find = kind => { if (kind) openFind(kind); else { const was = $('.start'); start(); if (!was) $('.start input')?.focus(); } };

/* ---- Turning off, and the Start button's own menu ---- */
const powerItems = () => [{ t: 'Lock', glyph: 'lock', run: () => { shell.close(); shell.lock(); } }, { t: 'Sleep', glyph: 'moon', run: () => { shell.close(); shell.sleep(); } }, { t: 'Shut down', glyph: 'power', run: shell.off }, { t: 'Restart', glyph: 'reload', run: shell.restart }, ...endItems()];
const keep = () => { wm.saveNow(); files.saveNow(); };
shell.restart = () => { shell.close(); keep(); system.restart(); };
shell.off = () => {
  shell.close(); keep(); if (home) return shutDown();
  const el = h('div', { id: 'asleep', onclick: wake }, h('p', 'It’s off. You can close this tab.', h('small', 'Press any key to start again.'))), off = onKeys(() => { wake(); return true; });
  function wake() { off(); el.remove(); system.restart(); } document.body.append(el);
};
shell.power = (anchor = $('.tb-start')) => { shell.close(); const app = (id, t) => ({ t, run: () => wm.open(id) }); openMenu([app('files', 'Files'), app('terminal', 'Terminal'), app('activity', 'Activity'), app('settings', 'Settings'), '-', { t: 'Search', run: () => shell.find() }, { t: 'Shut down or sleep', sub: powerItems }, { t: 'Show the desktop', run: wm.toDesktop }], { anchor, up: true }); };

/* ---- Alt+Tab: pictures of the windows, latest first, for as long as Alt is held ---- */
const latest = [];
wm.onChange(() => { const w = wm.active; if (w && latest[0] !== w) { const i = latest.indexOf(w); if (i >= 0) latest.splice(i, 1); latest.unshift(w); } });
let step;
shell.switcher = dir => {
  if (step) { step(dir); return; }
  const list = [...latest.filter(w => wm.wins.includes(w)), ...wm.wins.filter(w => !latest.includes(w))]; if (!list.length) return;
  let at = wm.active ? 0 : dir > 0 ? -1 : 0;
  const go = () => { const w = list[at]; shell.close(); wm.backFromAway(); w?.focus(); };
  const el = glass(h('div.alt', { role: 'dialog', 'aria-label': 'Switch windows' }, list.slice(0, 18).map((w, i) => h('button.alt-win', { type: 'button', onclick: () => { at = i; go(); } }, h('span', h('i.ic', appIcon(w.app.id)), h('b', w.title || w.app.name)), thumb(w, 230, 150)))));
  const draw = () => [...el.children].forEach((c, i) => c.classList.toggle('at', i === at));
  const let_go = e => { if (['Alt', 'Meta', 'Control'].includes(e.key)) go(); };
  if (!show('alt', el, e => { if (/ArrowRight|ArrowDown/.test(e.key)) step(1); else if (/ArrowLeft|ArrowUp/.test(e.key)) step(-1); else if (e.key === 'Enter') go(); else if (e.key === 'Delete') { list[at]?.close(); shell.close(); } else return false; return true; }, () => { step = null; removeEventListener('keyup', let_go, true); })) return;
  step = d => { at = (at + d + el.children.length) % el.children.length; draw(); };
  addEventListener('keyup', let_go, true); step(dir);
};
