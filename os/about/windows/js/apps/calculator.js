// Calculator: keys or keyboard, with a tape of earlier sums.
import { h, fill } from '../core/dom.js';
import { calc, show } from '../core/math.js';
import { system } from '../core/system.js';
import { tool, tools } from '../ui/parts.js';
import { defineApp, wm } from '../shell/wm.js';
const BASIC = ['AC', '±', '%', '÷', '7', '8', '9', '×', '4', '5', '6', '−', '1', '2', '3', '+', '0', '.', '⌫', '='];
const MORE = ['(', ')', 'sin', 'cos', 'tan', 'π', 'x²', 'xʸ', '√', 'ln', 'log', 'e', 'n!', '1/x', 'Deg'];
function open(win, arg = {}) {
  let text = arg.text || '', done = false, more = !!arg.more, deg = true, tape = arg.tape || [];
  const small = h('div.c-small'), big = h('div.c-big.can-select', { role: 'status' }), keys = h('div.c-keys'), roll = h('div.c-tape');
  const result = () => { try { return show(calc(text, { degrees: deg })); } catch { return null; } };
  function draw() { big.textContent = text || '0'; big.style.fontSize = text.length > 22 ? '19px' : text.length > 13 ? '26px' : ''; const r = !done && /[^\d.,−-]/.test(text) && result(); small.textContent = done ? tape.at(-1)?.[0] || '' : r ? `= ${r}` : ' '; fill(roll, tape.slice(-3).map(([a, b]) => h('button', { type: 'button', title: 'Use this answer', onclick: () => put(b.replace(/,/g, '')) }, h('span', a), h('b', b)))); }
  const put = s => { if (done && /^[\d.(πe√a-z]/i.test(s)) text = ''; done = false; text += s; draw(); };
  function press(k) {
    if (k === 'AC') { text = ''; done = false; } else if (k === '⌫') { text = done ? '' : text.replace(/([a-z]+\(|.)$/i, ''); done = false; }
    else if (k === '=') { const r = result(); if (r != null && text) { tape = [...tape, [text, r]].slice(-20); text = r.replace(/,/g, ''); done = true; } else if (text) { big.animate?.([{ translate: '-5px' }, { translate: '5px' }, { translate: '0' }], 180); return; } }
    else if (k === '±') text = text.startsWith('−(') ? text.slice(2, -1) : /^−/.test(text) ? text.slice(1) : /^[\d.]+$/.test(text) ? '−' + text : text ? `−(${text})` : '';
    else if (k === 'x²') return put('²'); else if (k === 'xʸ') return put('^'); else if (k === 'n!') return put('!'); else if (k === '1/x') text = `1÷(${text || 0})`; else if (k === '√') return put('√('); else if (k === 'Deg') { deg = !deg; build(); }
    else if (/^(sin|cos|tan|ln|log)$/.test(k)) return put(k + '('); else if (/[÷×−+]/.test(k)) { done = false; text = text.replace(/[÷×−+]$/, '') + (text || k === '−' ? k : ''); }
    else return put(k);
    draw();
  }
  const key = k => h('button', { type: 'button', data: { k }, 'aria-label': { AC: 'Clear', '⌫': 'Delete', '±': 'Plus or minus' }[k], class: /^[÷×−+=]$/.test(k) ? 'op' : /^[\d.]$/.test(k) ? '' : 'fn', onclick: () => press(k) }, k === 'Deg' ? (deg ? 'Deg' : 'Rad') : k);
  function build() { keys.classList.toggle('more', more); fill(keys, more ? Array.from({ length: 5 }, (_, r) => [MORE.slice(r * 3, r * 3 + 3).map(key), BASIC.slice(r * 4, r * 4 + 4).map(key)]) : BASIC.map(key)); }
  const flip = () => { more = !more; build(); win.place({ w: more ? 440 : 264 }); };
  win.set({ see: true, flat: true, title: '', right: tools(tool('more', 'More keys', flip, { keys: '⌘2' })), body: h('div.calc', roll, small, big, keys) });
  Object.assign(win, { calcflip: flip, copyIt: () => system.copyText(text || '0'), save: () => ({ text, more, tape }), keys(e) {
    if (e.metaKey || e.altKey || e.ctrlKey) return false; const k = { Enter: '=', '=': '=', Backspace: '⌫', Escape: 'AC', Delete: 'AC', '*': '×', x: '×', '/': '÷', '-': '−', ',': '.', p: 'π', r: '√' }[e.key] || (/^[\d.+%()^!e]$/.test(e.key) ? e.key : null); if (!k) return false;
    k === '^' ? put('^') : k === '!' ? put('!') : press(k); const b = keys.querySelector(`[data-k="${CSS.escape(k)}"]`); b?.classList.add('hit'); setTimeout(() => b?.classList.remove('hit'), 110); return true; } });
  build(); draw();
}
defineApp({ id: 'calculator', name: 'Calculator', source: 'calculator.js', size: [264, 440], min: [240, 400], best: [440, 460], about: 'Sums, with a tape of what you did.', words: 'math sum number', open,
  menus: win => ({ File: [{ t: 'New', k: '⌘N', run: () => wm.open('calculator') }], Edit: [{ t: 'Copy the answer', k: '⌘C', native: true, off: !win, run: () => win.copyIt() }], View: [{ t: 'Fewer or more keys', k: '⌘2', off: !win, run: () => win.calcflip() }] }) });
