// Activity: what is open, how smoothly the screen draws, and stopping an app.
import { h, fill, $$ } from '../core/dom.js';
import { files } from '../core/files.js';
import { system } from '../core/system.js';
import { button } from '../ui/parts.js';
import { sizeText } from '../ui/fileview.js';
import { ask } from '../ui/dialog.js';
import { appIcon } from '../art/app-icons.js';
import { defineApp, wm, getApp } from '../shell/wm.js';
export const machine = { fps: 0, past: [] };
let frames = 0, last = performance.now();
const beat = t => { frames++; if (t - last >= 1000) { machine.fps = Math.round(frames * 1000 / (t - last)); machine.past = [...machine.past, machine.fps].slice(-60); frames = 0; last = t; } requestAnimationFrame(beat); };
requestAnimationFrame(beat);
function open(win) {
  let picked = null; const rows = h('div.act-rows'), chart = h('div.act-chart'), nums = h('div.act-nums');
  const stop = async () => { if (!picked) return; const app = getApp(picked); const a = await ask({ icon: picked, title: `End ${app.name}?`, text: 'Force it to end closes it at once, and text that isn’t saved is lost.', yes: 'End', more: 'Force it to end' }); if (a === 'yes') wm.quit(picked); if (a === 'more') { for (const w of wm.of(picked)) await w.close(true); wm.quit(picked); } };
  const b = button('End app', stop);
  function draw() {
    const ids = wm.running; if (!ids.includes(picked)) picked = null; b.disabled = !picked || picked === 'files';
    fill(rows, h('div.act-row.head', h('span', 'App'), h('span', 'Windows'), h('span', 'Parts on screen')), ids.map(id => h('button.act-row', { type: 'button', class: id === picked ? 'sel' : '', onclick: () => { picked = id; draw(); } }, h('span', h('i.ic', appIcon(id)), getApp(id).name), h('span', String(wm.of(id).length)), h('span', String(wm.of(id).reduce((n, w) => n + $$('*', w.el).length, 0))))));
    const p = machine.past, top = Math.max(60, ...p); fill(chart, Array.from({ length: 60 }, (_, i) => h('i', { style: { height: `${(p[p.length - 60 + i] || 0) / top * 100}%` } })));
    fill(nums, [['Drawn a second', String(machine.fps || '–')], ['Windows', String(wm.wins.length)], ['Files', String(files.all().length)], ['Kept in this browser', sizeText(system.used())]].map(([a, c]) => h('div', h('b', c), h('small', a))));
  }
  win.set({ title: 'Activity', right: b, body: h('div.act', rows, h('div.act-foot', chart, nums)) });
  const t = setInterval(draw, 1000), off = wm.onChange(draw); win.onclose = () => { clearInterval(t); off(); }; draw();
}
defineApp({ id: 'activity', name: 'Activity', source: 'activity.js', size: [540, 430], min: [360, 320], single: true, about: 'What is open and how smoothly it runs.', words: 'monitor task manager force quit performance', open });
