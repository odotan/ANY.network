// Where windows stand on a phone or a tablet: one fills the screen, or, where there's room, two
// stand side by side. A window's zone says which side is its own, the same as in the computer looks.
import { h, drag, clamp, px, $ } from '../core/dom.js';
import { wm } from './wm.js';

const OTHER = { left: 'right', right: 'left' }, GAP = 10;
export const wide = () => innerWidth >= 700;
let share = .5, front = [];
const top = list => list.sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0];
/** The window beside this one, if there is one. */
export const mate = w => wide() && OTHER[w?.zone] && top(wm.wins.filter(v => v !== w && !v.min && v.space === w.space && v.zone === OTHER[w.zone])) || null;
/** The place of a window on the screen. */
export function spot(w) {
  const all = { x: 0, y: 0, w: innerWidth, h: innerHeight }; if (!mate(w)) return all;
  const at = Math.round((innerWidth - GAP) * share); return w.zone === 'left' ? { ...all, w: at } : { ...all, x: at + GAP, w: innerWidth - GAP - at };
}
/** What can be seen now: nothing on the home screen, one window, or two. */
export const seen = () => front;
/** The other window that can be seen, when one of two goes away. */
export const stays = () => front.find(w => wm.wins.includes(w) && !w.min);

/** Everything that is open, a pair as one, the newest first. */
export function groups() {
  const out = [], had = new Set();
  for (const w of [...wm.wins].sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)) { if (had.has(w)) continue; const m = mate(w), g = m && !had.has(m) ? [w, m].sort((a, b) => a.zone < b.zone ? -1 : 1) : [w]; g.forEach(v => had.add(v)); out.push(g); }
  return out;
}
/** Puts a window beside another one. */
export function pair(w, other) { for (const v of wm.wins) if (OTHER[v.zone]) v.zone = null; w.zone = 'left'; other.zone = 'right'; share = .5; w.focus(); arrange(); other.focus(); }
export function alone(w) { const m = mate(w); w.zone = null; if (m) m.zone = null; w.focus(); arrange(); }

const line = h('div', { id: 'split', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': 'Side by side', hidden: true }, h('i'));
line.addEventListener('pointerdown', e => {
  line.setPointerCapture(e.pointerId); const from = share, STOPS = [1 / 3, .5, 2 / 3];
  drag(e, { move(ev, dx) { share = clamp(from + dx / innerWidth, .12, .88); draw(); },
    end() { const [l, r] = front[0]?.zone === 'left' ? front : [front[1], front[0]]; if (share < .2) return alone(r); if (share > .8) return alone(l); share = STOPS.sort((a, b) => Math.abs(a - share) - Math.abs(b - share))[0]; draw(); } });
});
function draw() { for (const w of front) w.draw(); line.hidden = front.length < 2; if (!line.hidden) line.style.left = px((innerWidth - GAP) * share); }

let was = '';
/** After every change: shows the window in front and the one beside it, and hides the rest. */
export function arrange() {
  const a = wm.active, m = a && mate(a); front = a ? m ? [a, m] : [a] : [];
  for (const w of wm.wins) w.el.classList.toggle('front', front.includes(w));
  const key = front.map(w => w.id + (w.zone || '')).sort().join(); if (key !== was) { was = key; draw(); } line.hidden = front.length < 2;
  document.body.classList.toggle('at-home', !front.length);
}
export function startPlaces() { $('#spaces').append(line); wm.onChange(arrange); addEventListener('resize', () => { was = ''; arrange(); }); arrange(); }
