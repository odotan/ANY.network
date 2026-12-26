// Activity: what is open and how busy the computer is.
import { h, fill } from '/js/core/dom.js';
import { button } from '/js/ui/parts.js';
import { sizeText } from '/js/ui/fileview.js';
import { ask } from '/js/ui/dialog.js';
import { appIcon } from './app-icons.js';
import { defineApp, wm, getApp } from './wm.js';
import { system } from './system.js';
export const machine = { fps: 0, past: [] };
let last;
async function busy() { const t = (await host.run("awk '/^cpu /{print $2+$3+$4+$7+$8,$5+$6}' /proc/stat", '')).trim().split(' ').map(Number); const p = last; last = t; if (!p || t.length < 2) return 0; const a = t[0] - p[0], b = t[1] - p[1]; return a + b > 0 ? Math.round(a / (a + b) * 100) : 0; }
function open(win) {
  let picked = null; const past = [], rows = h('div.act-rows'), chart = h('div.act-chart'), nums = h('div.act-nums');
  const b = button('Quit app', async () => { if (picked && await ask({ icon: picked, title: `Quit ${getApp(picked).name}?`, text: 'Its windows close.', yes: 'Quit' })) wm.quit(picked); });
  async function draw() {
    past.push(await busy()); if (past.length > 60) past.shift(); const m = system.machine, ids = wm.running; if (!ids.includes(picked)) picked = null; b.disabled = !picked;
    fill(rows, h('div.act-row.head', h('span', 'App'), h('span', 'Windows'), h('span', '')), ids.map(id => h('button.act-row', { type: 'button', class: id === picked ? 'sel' : '', onclick: () => { picked = id; draw(); } }, h('span', h('i.ic', appIcon(id)), getApp(id).name), h('span', String(wm.of(id).length)), h('span', ''))));
    fill(chart, Array.from({ length: 60 }, (_, i) => h('i', { style: { height: `${Math.max(2, past[past.length - 60 + i] || 0)}%` } })));
    fill(nums, [['Busy', `${past.at(-1)}%`], ['Memory in use', sizeText(m.memory - m.memoryFree)], ['of', sizeText(m.memory)], ['Free on disk', sizeText(m.free)]].map(([a, c]) => h('div', h('b', c), h('small', a))));
  }
  win.set({ title: 'Activity', right: b, body: h('div.act', rows, h('div.act-foot', chart, nums)) });
  const t = setInterval(draw, 2000); win.onclose = () => clearInterval(t); draw();
}
defineApp({ id: 'activity', name: 'Activity', size: [540, 430], min: [360, 320], single: true, about: 'What is open and how busy the computer is.', words: 'monitor task manager force quit performance cpu memory', open });
