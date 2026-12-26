// Terminal: here it is the person's real shell.
import { h, fill } from '/js/core/dom.js';
import { NAME, VERSION, machine } from './system.js';
import { defineApp, wm } from './wm.js';
import { EDIT } from '/js/shell/bar.js';
function open(win) {
  let dir = machine.home, i = 0; const past = [];
  const out = h('div.t-out.can-select'), input = h('input', { 'aria-label': 'Command', spellcheck: false, autocomplete: 'off' }), where = h('b'), box = h('div.term', out, h('label.t-in', where, h('span', '$'), input));
  const say = (t, cls) => t && out.append(h('pre', { class: cls }, t)), short = () => dir.replace(machine.home, '~');
  const ready = () => { where.textContent = short(); win.set({ title: short() }); box.scrollTop = 1e6; };
  const run = async line => {
    out.append(h('pre.t-line', h('b', short()), ' $ ', line)); if (!line.trim()) return ready(); past.push(line); i = past.length;
    if (line.trim() === 'clear') { fill(out); return ready(); } if (line.trim() === 'exit') return win.close();
    // The folder after the command comes back on the last line
    input.disabled = true; const r = await host.run(`${line}\nprintf '\\n\\001%s' "$PWD"`, dir); input.disabled = false; input.focus();
    const cut = r.lastIndexOf('\n\u0001'); if (cut >= 0) { dir = r.slice(cut + 2).trim(); say(r.slice(0, cut).replace(/\n$/, '').replace(/\u001b\[[\d;]*m/g, '')); } else say(r, 'bad'); ready();
  };
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { const l = input.value; input.value = ''; run(l); } else if (e.key === 'ArrowUp') { i = Math.max(0, i - 1); input.value = past[i] ?? input.value; e.preventDefault(); } else if (e.key === 'ArrowDown') { i = Math.min(past.length, i + 1); input.value = past[i] ?? ''; e.preventDefault(); } });
  box.addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
  win.set({ see: true, title: '~', right: [], body: box }); say(`${NAME} ${VERSION} on ${machine.base}, Linux ${machine.kernel.split('-')[0]}`, 'dim'); ready(); setTimeout(() => input.focus());
}
defineApp({ id: 'terminal', name: 'Terminal', size: [600, 380], min: [300, 200], about: 'Type commands to the computer.', words: 'shell command line console bash', open, menus: () => ({ File: [{ t: 'New window', k: '⌘N', run: () => wm.open('terminal') }], Edit: EDIT }) });
