// Things that open over the desktop: apps, controls, notifications, app switcher,
// shortcut sheet, lock screen. Only one is open at a time.
import { h, $, fill, animate, drag, px, clamp, onContext } from '../core/dom.js';
import { settings, SCHEMA } from '../core/settings.js';
import { system } from '../core/system.js';
import { onKeys, label } from '../core/keys.js';
import { play } from '../core/sound.js';
import { glass } from '../ui/glass.js';
import { tool, slider, search, button } from '../ui/parts.js';
import { openMenu } from '../ui/menu.js';
import { appIcon } from '../art/app-icons.js';
import { glyph } from '../art/glyphs.js';
import { art } from '../art/wallpapers.js';
import { wm, allApps, getApp } from './wm.js';
import { commands, GLOBAL } from './bar.js';
import { closeFind } from './find.js';
import { shell } from './shell.js';
import { canWhole } from '../core/home.js';
import { homeTiles } from './home-tiles.js';
import { events } from '../apps/calendar.js';
import { machine } from '../apps/activity.js';

let open = null;
function show(name, el, keys, onclose) {
  const same = open?.name === name; closeFind(); shell.close(); if (same) return null;
  const off = onKeys(e => { if (keys?.(e)) return true; if (e.key === 'Escape') { shell.close(); return true; } return false; });
  open = { name, el, off, onclose }; $('#over').append(el);
  return el;
}
shell.close = () => { if (!open) return; const o = open; open = null; o.off(); o.onclose?.(); o.el.remove(); };
addEventListener('pointerdown', e => { if (!e.target.closest?.('#over > *, .menu, #bar-right, .dialog-back')) { shell.close(); closeFind(); } else if (open && e.target.closest('#bar-right') && !e.target.closest('.bar-item')) shell.close(); }, true);
const rise = el => animate(el, [{ opacity: 0, scale: .95 }, { opacity: 1, scale: 1 }], { duration: 160 });
const drop = el => animate(el, [{ opacity: 0, translate: '0 -8px' }, { opacity: 1, translate: '0 0' }], { duration: 160 });

/* ---- Apps ---- */
shell.apps = () => {
  let at = -1, list = [];
  const grid = h('div.launch-grid');
  const go = a => { shell.close(); wm.activate(a.id); };
  const draw = q => { list = allApps().filter(a => a.id !== 'apps' && (a.name + ' ' + LANG(a.name) + ' ' + (a.words || '')).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)); at = q ? 0 : -1; fill(grid, list.map((a, i) => { const b = h('button.launch-app', { type: 'button', class: i === at ? 'at' : '', onclick: () => go(a) }, h('span.ic', appIcon(a.id)), a.name); onContext(b, e => { const pins = settings.get('pins'), on = pins.includes(a.id); openMenu([{ t: 'Open', run: () => go(a) }, { t: 'Keep in dock', tick: on, run: () => settings.set('pins', on ? pins.filter(p => p !== a.id) : [...pins, a.id]) }], { x: e.clientX, y: e.clientY }); }); return b; })); };
  const box = search('Search apps', draw); draw('');
  const el = show('apps', glass(h('div.launch', { role: 'dialog', 'aria-label': 'Apps' }, box, grid)), e => {
    const cols = Math.max(1, Math.round(grid.offsetWidth / (grid.firstChild?.offsetWidth || 110)));
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (d) { at = clamp(at < 0 ? 0 : at + d, 0, list.length - 1);[...grid.children].forEach((c, i) => c.classList.toggle('at', i === at)); return true; }
    if (e.key === 'Enter' && list[Math.max(0, at)]) { go(list[Math.max(0, at)]); return true; }
    return false;
  });
  if (el) { rise(el); if (!matchMedia('(pointer: coarse)').matches) box.input.focus(); }
};

/* ---- Controls ---- */
shell.controls = () => {
  const body = glass(h('div.controls', { role: 'dialog', 'aria-label': 'Controls' }));
  const flip = (id, g, name, yes, no) => { const t = h('button.tile', { type: 'button', role: 'switch', onclick: () => settings.flip(id) }, h('span.rd', glyph(g)), h('span', h('b', name), h('small'))); const set = () => { const on = settings.get(id); t.classList.toggle('on', on); t.setAttribute('aria-checked', on); t.querySelector('small').textContent = on ? yes : no; }; set(); offs.push(settings.on(id, set)); return t; };
  const slide = (id, g) => { const s = SCHEMA.find(x => x.id === id), el = slider({ ...s, ends: [], value: settings.get(id), onslide: v => settings.set(id, v) }); offs.push(settings.on(id, el.set)); return h('div.tile.wide.col', h('b', s.label), h('div.slide', glyph(g), el)); };
  const offs = [];
  const mode = h('button.tile', { type: 'button', onclick: () => { settings.set('mode', isDark() ? 'light' : 'dark'); setMode(); } }, h('span.rd', glyph('look')), h('span', h('b', 'Appearance'), h('small')));
  const setMode = () => { mode.classList.toggle('on', isDark()); mode.querySelector('small').textContent = isDark() ? 'Dark' : 'Light'; }; setMode(); offs.push(settings.on('mode', () => setTimeout(setMode)));
  fill(body, flip('wifi', 'wifi', 'Wi-Fi', system.online ? system.network || 'Connected' : 'No network', 'Off'), flip('bluetooth', 'tooth', 'Bluetooth', 'On', 'Off'), flip('quiet', 'moon', 'Do not disturb', 'On', 'Off'), mode,
    slide('brightness', 'sun'), slide('volume', 'sound'), slide('glass', 'look'),
    canWhole() && h('button.tile', { type: 'button', onclick: async () => { shell.close(); await system.fullScreen(!document.fullscreenElement); } }, h('span.rd', glyph('full')), h('span', h('b', 'Whole screen'), h('small', 'Hide the browser'))),
    h('button.tile', { type: 'button', onclick: () => { shell.close(); shell.lock(); } }, h('span.rd', glyph('lock')), h('span', h('b', 'Lock'), h('small', 'Lock screen'))), homeTiles());
  const el = show('controls', body, null, () => offs.forEach(f => f())); if (el) drop(el);
};
export const isDark = () => document.documentElement.dataset.mode === 'dark';

/* ---- Notifications ---- */
const kept = [];
function card(n, gone) { return glass(h('div.notice', { role: 'status', onclick: e => { if (!e.target.closest('button')) { n.run?.(); gone(); } } }, h('span.ic', appIcon(n.app)), h('span.t', h('b', n.title), h('span', n.text), n.acts && h('span.acts', n.acts.map(([t, f]) => button(t, () => { f(); gone(); })))), tool('x', 'Clear', gone, { class: 'x' }))); }
shell.note = (title, text, app = 'welcome', more = {}) => {
  const n = { title, text, app, ...more }; if (!more.brief) { kept.unshift(n); if (kept.length > 30) kept.pop(); }
  if (settings.get('quiet')) return;
  let t; const gone = () => { clearTimeout(t); const i = kept.indexOf(n); if (i >= 0) kept.splice(i, 1); el.remove(); };
  const el = card(n, gone); $('#banners').append(el); play('bell');
  animate(el, [{ translate: '110% 0' }, { translate: '0 0' }], { duration: 320 });
  t = setTimeout(async () => { await animate(el, [{ translate: '0 0' }, { translate: '110% 0' }], { duration: 260 }); el.remove(); }, more.acts ? 12000 : 5500);
};
shell.notices = () => {
  const box = h('div.notices', { role: 'dialog', 'aria-label': 'Notifications and widgets' });
  const draw = () => fill(box, kept.map(n => card(n, () => { kept.splice(kept.indexOf(n), 1); draw(); })), kept.length > 1 && button('Clear all', () => { kept.length = 0; draw(); }), h('div.widgets', Object.keys(WIDGETS).map(widget)));
  draw(); $('#banners').replaceChildren();
  const el = show('notices', box); if (el) animate(el, [{ translate: '40px 0', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 220 });
};

/* ---- Widgets ---- */
export const WIDGETS = {
  clock: el => { const d = new Date(), a = (n, of) => n / of * 360, hand = (deg, len, w, c) => `<path d="M50 50V${50 - len}" transform="rotate(${deg.toFixed(1)} 50 50)" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`; const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 100 100" fill="none" role="img" aria-label="Clock">${Array.from({ length: 12 }, (_, i) => `<path d="M50 6v${i % 3 ? 4 : 8}" transform="rotate(${i * 30} 50 50)" stroke="var(--ink-2)" stroke-width="${i % 3 ? 1.6 : 2.8}" stroke-linecap="round"/>`).join('')}${hand(a(d.getHours() % 12 + d.getMinutes() / 60, 12), 23, 5, 'var(--ink)')}${hand(a(d.getMinutes(), 60), 35, 3.4, 'var(--ink)')}${hand(a(d.getSeconds(), 60), 38, 1.4, 'var(--red)')}<circle cx="50" cy="50" r="3" fill="var(--red)"/></svg>`; fill(el, t.content); },
  month: el => { const d = new Date(), first = new Date(d.getFullYear(), d.getMonth(), 1).getDay(), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); fill(el, h('b', d.toLocaleDateString('en', { month: 'long' })), h('div.days', 'SMTWTFS'.split('').map(c => h('i', c)), Array.from({ length: first }, () => h('span')), Array.from({ length: n }, (_, i) => h('span', { class: i + 1 === d.getDate() ? 'now' : '' }, String(i + 1))))); },
  next: el => { const d = new Date(), e = events.next(); fill(el, h('b', { style: { color: 'var(--red)' } }, d.toLocaleDateString('en', { weekday: 'long' })), h('span.w-day', String(d.getDate())), e ? h('span', e.title, h('br'), h('small', e.when)) : h('small', 'Nothing planned')); },
  machine: el => fill(el, h('span', 'Drawing speed'), h('span', h('b', String(machine.fps || '–')), ' a second'), h('small', `${wm.wins.length} windows open`)),
};
const OPENS = { clock: 'calendar', month: 'calendar', next: 'calendar', machine: 'activity' };
function widget(id) { const inner = h('div', { class: 'w-in', style: { display: 'contents' } }), el = glass(h('div.widget.w-' + id, { ondblclick: () => wm.open(OPENS[id]) })); const draw = () => WIDGETS[id](el); draw(); const t = setInterval(() => el.isConnected ? draw() : clearInterval(t), id === 'month' ? 60000 : 1000); return el; }
export function deskWidgets() {
  const box = $('#deskwidgets');
  const draw = () => { box.hidden = !settings.get('widgets') || innerWidth < 900; if (box.hidden) { fill(box); return; }
    fill(box, settings.get('widgetSpots').filter(w => WIDGETS[w[0]]).map(([id, n, x, y]) => { const el = widget(id); el.style.left = px(x ?? 22 + (n % 2) * 172); el.style.top = px(y ?? 50 + Math.floor(n / 2) * 172);
      el.addEventListener('pointerdown', e => { if (e.button) return; const l = el.offsetLeft, t = el.offsetTop; drag(e, { move: (ev, dx, dy) => { el.style.left = px(l + dx); el.style.top = px(Math.max(36, t + dy)); }, end: (ev, moved) => { if (moved) settings.set('widgetSpots', settings.get('widgetSpots').map(w => w[0] === id ? [id, w[1], Math.round(el.offsetLeft), Math.round(el.offsetTop)] : w)); } }); });
      onContext(el, e => openMenu([{ t: 'Remove widget', run: () => settings.set('widgetSpots', settings.get('widgetSpots').filter(w => w[0] !== id)) }], { x: e.clientX, y: e.clientY })); return el; })); };
  settings.on('widgets', draw); settings.on('widgetSpots', draw); addEventListener('resize', draw); draw();
}
export const widgetMenu = () => ({ t: 'Widgets', sub: [['clock', 'Clock'], ['month', 'Month'], ['next', 'Next event'], ['machine', 'Drawing speed']].map(([id, t]) => { const now = settings.get('widgetSpots'), on = now.some(w => w[0] === id); return { t, tick: on && settings.get('widgets'), run: () => { settings.set('widgets', true); settings.set('widgetSpots', on ? now.filter(w => w[0] !== id) : [...now, [id, [0, 1, 2, 3].find(i => !now.some(w => w[1] === i)) ?? 0]]); } }; }) });

/* ---- App switcher: stays while ⌘ (or ⌥) is held ---- */
const usage = [];
wm.onChange(() => { const f = wm.frontApp; if (usage[0] !== f) { const i = usage.indexOf(f); if (i >= 0) usage.splice(i, 1); usage.unshift(f); } });
shell.switcher = dir => {
  if (open?.name === 'switcher') { open.step(dir); return; }
  const list = [...usage.filter(id => wm.isRunning(id)), ...wm.running.filter(id => !usage.includes(id))]; if (!list.length) return;
  let at = 0; const el = glass(h('div.switcher', { role: 'dialog', 'aria-label': 'Switch apps' }));
  const draw = () => [...el.children].forEach((c, i) => c.classList.toggle('at', i === at));
  const go = () => { const id = list[at]; shell.close(); wm.activate(id); };
  fill(el, list.map((id, i) => h('button', { type: 'button', onpointermove: () => { at = i; draw(); }, onclick: go }, h('i.ic', appIcon(id)), h('span', getApp(id).name))));
  const up = e => { if (['Meta', 'Alt', 'Control'].includes(e.key)) go(); };
  if (!show('switcher', el, e => { if (e.code === 'ArrowRight') open.step(1); else if (e.code === 'ArrowLeft') open.step(-1); else if (e.code === 'KeyQ') { wm.quit(list[at]); shell.close(); } else if (e.key === 'Enter') go(); else return false; return true; }, () => removeEventListener('keyup', up, true))) return;
  open.step = d => { at = (at + d + list.length) % list.length; draw(); };
  addEventListener('keyup', up, true); open.step(dir);
};

/* ---- Shortcut sheet: hold ⌘ ---- */
shell.hints = stay => {
  const groups = new Map([['Everywhere', []]]), seen = new Set();
  for (const c of [...GLOBAL, ...commands()]) if (c.k && !seen.has(c.k)) { seen.add(c.k); const g = c.path ? c.path[0] : 'Everywhere'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(c); }
  const el = show('hints', glass(h('div.hints', { role: 'dialog', 'aria-label': 'Shortcuts' }, h('h2', `Shortcuts in ${getApp(wm.frontApp).name}`), h('div.cols', [...groups].filter(g => g[1].length).map(([g, list]) => h('section', h('h3', g), list.map(c => h('p', c.t, h('kbd', label(c.k))))))), h('p', { style: { color: 'var(--ink-2)' } }, 'When your browser takes a shortcut for itself, press ⌥ (Alt) in place of ⌘.'))));
  if (el) rise(el);
};
let holding;
addEventListener('keydown', e => { clearTimeout(holding); if (e.key === 'Meta' && !e.repeat && settings.get('keyHints')) holding = setTimeout(() => { if (!open && !$('.find, .dialog-back, #lock')) { shell.hints(); open && (open.held = true); } }, 1100); }, true);
addEventListener('keyup', e => { clearTimeout(holding); if (e.key === 'Meta' && open?.held) shell.close(); }, true);
addEventListener('pointerdown', () => clearTimeout(holding), true);

/* ---- Lock screen and sleep ---- */
shell.lock = () => {
  if ($('#lock')) return; closeFind(); shell.close();
  const day = h('div.day'), hour = h('div.hour'), tick = () => { const d = new Date(); day.textContent = d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }); hour.textContent = d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit', hourCycle: settings.get('clock24') ? 'h23' : 'h12' }).replace(/ [AP]M/, ''); };
  tick(); const t = setInterval(tick, 1000);
  const leave = async () => { off(); clearInterval(t); await animate(el, [{ opacity: 1, scale: 1 }, { opacity: 0, scale: 1.05 }], { duration: 320 }); el.remove(); };
  const el = h('div', { id: 'lock', role: 'dialog', 'aria-label': 'Lock screen', onclick: leave }, h('img', { src: art(settings.get('wallpaper'), isDark()), alt: '' }), h('div', day, hour), h('div.me', h('span.face', appIcon('welcome')), settings.get('userName'), h('small', 'Click or press any key')));
  const off = onKeys(e => { if (['Meta', 'Alt', 'Control', 'Shift'].includes(e.key)) return true; leave(); return true; });
  document.body.append(el); animate(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
};
shell.sleep = () => { const el = h('div', { id: 'asleep', onclick: wake }), off = onKeys(() => { wake(); return true; }); function wake() { off(); el.remove(); } shell.lock(); document.body.append(el); };
