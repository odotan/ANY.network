// Calendar: a month at a time. Double-click a day to add something.
import { h, fill } from '../core/dom.js';
import { system } from '../core/system.js';
import { settings } from '../core/settings.js';
import { tool, tools, button } from '../ui/parts.js';
import { ask } from '../ui/dialog.js';
import { defineApp } from '../shell/wm.js';
import { appIcon } from '../art/app-icons.js';
import { remoteOn } from '../core/home.js';
const COLORS = ['#2f6fe4', '#df5a49', '#3f8f4a', '#8653c9', '#c98612'];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
let list = system.load('events') || (() => { const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return iso(x); }; return [{ id: 1, day: d(1), time: '10:00', title: LANG('Walk by the lake'), color: 2 }, { id: 2, day: d(4), time: '19:30', title: LANG('Dinner'), color: 1 }]; })();
const keep = () => system.save('events', list);
const redraws = new Set(); remoteOn('events', v => { list = v || list; redraws.forEach(f => f()); });
export const events = { next() { const now = new Date(), t = iso(now), hm = now.toTimeString().slice(0, 5), e = list.filter(e => e.day > t || (e.day === t && e.time >= hm)).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time))[0]; if (!e) return null; const d = Math.round((new Date(e.day + 'T00:00') - new Date(t + 'T00:00')) / 864e5); return { title: e.title, when: `${d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : new Date(e.day + 'T00:00').toLocaleDateString('en', { weekday: 'long' })}, ${e.time}` }; } };

/** Understands '9:30 coffee', '3pm call Dana' or just 'coffee'. */
export function read(text) {
  const m = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i.exec(text), out = { title: text.trim(), time: '09:00' };
  if (m && (m[2] || m[3]) && +m[1] < 25) { let hr = +m[1] % (m[3] ? 12 : 24); if (/pm/i.test(m[3] || '')) hr += 12; out.time = `${String(hr).padStart(2, '0')}:${m[2] || '00'}`; out.title = text.replace(m[0], '').replace(/\bat\s*$|^\s*at\b/i, '').replace(/\s+/g, ' ').trim() || LANG('Something'); }
  return out;
}
function open(win) {
  let at = new Date(); at.setDate(1); let picked = iso(new Date());
  const grid = h('div.cal'), side = h('div');
  async function add(day) { const t = await ask({ icon: 'calendar', title: new Date(day + 'T00:00').toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' }), text: 'Type a time with it if you like: 15:30 coffee with Dana', yes: 'Add', field: '' }); if (t) { list = [...list, { id: Date.now(), day, color: list.length % 5, ...read(t) }]; keep(); draw(); } }
  async function change(e) { const a = await ask({ icon: 'calendar', title: 'Change this', yes: 'Save', more: 'Delete', field: `${e.time} ${e.title}` }); if (a === 'more') list = list.filter(x => x !== e); else if (a) Object.assign(e, read(a)); keep(); draw(); }
  const move = n => { n ? at.setMonth(at.getMonth() + n) : (at = new Date(), at.setDate(1), picked = iso(new Date())); draw(); };
  const line = e => h('button.cal-ev', { type: 'button', style: { '--c': COLORS[e.color] }, title: `${e.time} ${e.title}`, onclick: x => { x.stopPropagation(); change(e); } }, h('span', e.title), h('small', e.time));
  function draw() {
    const first = new Date(at), from = new Date(first); from.setDate(1 - first.getDay()); const today = iso(new Date()), byDay = d => list.filter(e => e.day === d).sort((a, b) => a.time.localeCompare(b.time));
    const days = Array.from({ length: 42 }, (_, i) => { const d = new Date(from); d.setDate(from.getDate() + i); return d; });
    fill(grid, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => h('span.cal-wd', d)), days.map(d => { const k = iso(d), ev = byDay(k); return h('div.cal-day', { class: [d.getMonth() !== at.getMonth() && 'other', k === today && 'today', k === picked && 'at'].filter(Boolean).join(' '), tabIndex: 0, onclick: () => { picked = k; draw(); }, ondblclick: () => add(k), onkeydown: e => e.key === 'Enter' && add(k) }, h('b', String(d.getDate())), ev.slice(0, 3).map(line), ev.length > 3 && h('small', `${ev.length - 3} more`)); }));
    const ev = byDay(picked), pd = new Date(picked + 'T00:00');
    fill(side, h('div.cal-big', String(pd.getDate())), h('div.side-head', pd.toLocaleDateString('en', { weekday: 'long' })), ev.length ? ev.map(line) : h('p', { style: { color: 'var(--ink-2)', padding: '0 8px' } }, 'Nothing planned.'), button('Add', () => add(picked)));
    win.set({ title: at.toLocaleDateString('en', { month: 'long', year: 'numeric' }) });
  }
  win.set({ side, right: [h('span.hide-slim', tools(tool('', 'Go to today', () => move(0), { text: 'Today' }))), tools(tool('back', 'Month before', () => move(-1), { keys: '⌘←' }), tool('fwd', 'Month after', () => move(1), { keys: '⌘→' })), tools(tool('plus', 'Add to the picked day', () => add(picked), { keys: '⌘N' }))], body: grid });
  redraws.add(draw); win.onclose = () => redraws.delete(draw); win.cal = { move, add: () => add(picked) }; draw();
}
defineApp({ id: 'calendar', name: 'Calendar', source: 'calendar.js', size: [820, 540], min: [400, 340], single: true, about: 'Months, days and what you plan.', words: 'date month event schedule', open,
  menus: win => { const c = win?.cal, off = !c; return { File: [{ t: 'New event…', k: '⌘N', off, run: () => c.add() }], View: [{ t: 'Today', k: '⌘T', off, run: () => c.move(0) }, { t: 'Month before', k: '⌘←', off, run: () => c.move(-1) }, { t: 'Month after', k: '⌘→', off, run: () => c.move(1) }] }; } });
