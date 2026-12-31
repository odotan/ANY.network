// The line at the bottom: a press goes home. A push upwards does too, held a moment on the way it
// shows the open apps, and a push sideways goes to the app that was open before.
import { h, $, drag, clamp, animate, calm } from '../core/dom.js';
import { wm } from './wm.js';
import { groups, seen } from './places.js';
import { shell } from './shell.js';

let ring = null, at = 0, late;
/** Through the open apps, the newest first; the order holds as long as somebody keeps going. */
function step(d) {
  ring ||= groups(); const next = at + d; clearTimeout(late); late = setTimeout(() => { ring = null; at = 0; }, 3000);
  const g = ring[next]; if (!g?.every(w => wm.wins.includes(w))) return false; at = next; g[0].focus(); g.at(-1).focus(); return true;
}
/** goHome({ from }): from says how far the windows have been pushed already. */
export function startHomeBar(goHome) {
  const el = h('button', { id: 'homebar', type: 'button', title: 'Home', 'aria-label': 'Home' }, h('i')), all = $('#spaces'); document.body.append(el);
  let skip = false; el.addEventListener('click', () => { if (!skip) goHome(); skip = false; });
  el.addEventListener('pointerdown', e => {
    if (e.button) return; el.setPointerCapture(e.pointerId); let side = null, last = [{ t: e.timeStamp, y: e.clientY }]; const back = () => { const from = all.style.transform; all.style.transform = ''; document.body.classList.remove('pushing'); if (from) animate(all, [{ transform: from }, { transform: 'none' }], { duration: 240 }); };
    drag(e, {
      move(ev, dx, dy, first) {
        if (first) { side = Math.abs(dx) > Math.abs(dy); skip = true; } last = [...last.filter((p, i) => i === last.length - 1 || ev.timeStamp - p.t < 90), { t: ev.timeStamp, y: ev.clientY }]; if (!seen().length) return;
        document.body.classList.add('pushing'); const k = clamp(-dy / innerHeight, 0, .8);
        all.style.transform = side ? `translateX(${dx}px)` : `translate(${dx * .5}px, ${-k * innerHeight * .42}px) scale(${1 - k * .72})`;
      },
      end(ev, moved, stopped) {
        if (!moved) return; setTimeout(() => { skip = false; }, 60); const dx = ev.clientX - e.clientX, up = e.clientY - ev.clientY, p = last[0], fast = p && ev.timeStamp - p.t > 0 && last.length > 1 ? (p.y - ev.clientY) / Math.max(16, ev.timeStamp - p.t) : 0;
        if (stopped) return back(); if (side) { if (Math.abs(dx) > 60) { const ok = step(dx > 0 ? 1 : -1); all.style.transform = ''; document.body.classList.remove('pushing'); if (ok && !calm()) animate(all, [{ translate: `${dx > 0 ? -innerWidth : innerWidth}px 0` }, { translate: '0 0' }], { duration: 260 }); return; } return back(); }
        if (up < 36) return back(); if (fast < .12 && up > innerHeight * .1) { all.style.transform = ''; document.body.classList.remove('pushing'); return shell.overview(); }
        if (seen().length) goHome({ from: all.style.transform }); all.style.transform = '';
      },
    });
  });
}
