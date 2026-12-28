// The tiny Linux: a real one that runs in this page, on v86, with xterm.js as its
// screen. Everything is fetched only when it is opened. See tiny-linux/ for how it is made.
import { h, fill } from '../any-os/js/core/dom.js';
import { button } from '../any-os/js/ui/parts.js';
import { MACHINE } from './tiny-machine.js';
import { keep, kept, drop } from './keep.js';

const at = path => new URL(`../${path}`, import.meta.url).href, FILES = 'tiny-linux', PIECE = 3000;
const COLORS = { background: '#101828', foreground: '#dfe7f5', cursor: '#c8d3ea', cursorAccent: '#101828', selectionBackground: '#c8d3ea55',
  black: '#1c2840', red: '#ff8a80', green: '#7ddfa8', yellow: '#ffd57a', blue: '#8fb0ff', magenta: '#d9a5ff', cyan: '#7fdcf0', white: '#c8d3ea',
  brightBlack: '#6f7f9f', brightRed: '#ffa69e', brightGreen: '#9fecc0', brightYellow: '#ffe3a3', brightBlue: '#b0c7ff', brightMagenta: '#e6c4ff', brightCyan: '#a8e9f7', brightWhite: '#ffffff' };
// What a phone's keyboard doesn't have.
const KEYS = [['Esc', '\x1b'], ['Tab', '\t'], ['Ctrl', null], ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['←', '\x1b[D'], ['→', '\x1b[C'], ['/', '/'], ['-', '-'], ['|', '|']];

/** Fetches files and says how far it is, from 0 to 1. */
async function fetchAll(paths, progress) {
  const all = await Promise.all(paths.map(async p => { const r = await fetch(at(p)); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r; }));
  // A packed answer says its packed size, so its own size is written here by the build.
  const sizes = await (await fetch(at('tiny/sizes.json'))).json(), total = paths.reduce((n, p) => n + sizes[p], 0); let got = 0;
  return Promise.all(all.map(async (r, i) => {
    const whole = new Uint8Array(sizes[paths[i]]), read = r.body.getReader(); let n = 0;
    for (let x; !(x = await read.read()).done;) { if (n + x.value.length > whole.length) throw new Error(`${paths[i]} has another size`); whole.set(x.value, n); n += x.value.length; got += x.value.length; progress(got / total); }
    if (n !== whole.length) throw new Error(`${paths[i]} came only in part`);
    return whole.buffer;
  }));
}

/** Deletes the files that this browser keeps for it. */
export const forget = () => drop(FILES).catch(() => {});

/** makes { el, pause(), goOn(), off(), fresh() }. */
export function tinyLinux() {
  const place = h('div.t-screen'), bar = h('i'), wait = h('div.t-wait', h('b', 'Getting a tiny Linux'), h('div.bar', bar), h('span', 'About 4 MB, once.'));
  const note = h('p.t-note', { role: 'status' }), keys = h('div.t-keys', { role: 'toolbar', 'aria-label': 'More keys' });
  const el = h('div.tiny', place, keys, note, wait);
  let pc, term, fit, ctrl = false, over = false, asleep = false, watch;
  const text = new TextEncoder(), send = (line, data) => pc.bus.send(`virtio-console${line}-input-bytes`, typeof data === 'string' ? text.encode(data) : data);

  // Typing goes in small pieces, because its line has room for one screenful at a time.
  let queue = [], busy = false;
  async function type(data) {
    const b = text.encode(data); for (let i = 0; i < b.length; i += 256) queue.push(b.slice(i, i + 256));
    if (busy) return; busy = true;
    while (queue.length && !over) { send(0, queue.shift()); if (queue.length) await new Promise(r => setTimeout(r, 25)); }
    busy = false;
  }
  function press(data) {
    if (ctrl && data.length === 1) { const c = data.toUpperCase().charCodeAt(0); if (c >= 64 && c < 96) data = String.fromCharCode(c - 64); hold(false); }
    type(data);
  }
  const hold = on => { ctrl = on; keys.querySelector('[data-k=Ctrl]').setAttribute('aria-pressed', String(on)); };
  fill(keys, KEYS.map(([name, code]) => h('button', { type: 'button', data: { k: name }, 'aria-pressed': code ? null : 'false',
    onpointerdown: e => e.preventDefault(), // keeps the phone's keyboard up
    onclick() { if (code) press(code); else hold(!ctrl); term?.focus(); } }, name)));

  // A phone's keyboard lies over the page. This lifts the bottom of the window above it.
  let outer = window; try { if (parent.visualViewport) outer = parent; } catch { /* another page holds this one */ }
  function lift() {
    const v = outer.visualViewport, from = outer === window ? 0 : window.frameElement.getBoundingClientRect().top;
    const over = v && v.height < outer.innerHeight * .8 ? from + el.getBoundingClientRect().bottom - v.offsetTop - v.height : 0;
    el.style.paddingBottom = `${Math.round(Math.max(0, Math.min(over, el.clientHeight * .7)))}px`;
  }
  for (const e of ['resize', 'scroll']) outer.visualViewport?.addEventListener(e, lift);

  function size() {
    if (!term || !place.clientWidth) return;
    fit.fit(); pc?.bus.send('virtio-console0-resize', [term.cols, term.rows]);
  }

  async function start() {
    over = false; let files, box = '', pack = [];
    try {
      const [{ Terminal }, { FitAddon }, { V86 }, [wasm, state], old] = await Promise.all([import('../vendor/xterm/xterm.mjs'), import('../vendor/xterm/addon-fit.mjs'), import('../vendor/v86/libv86.mjs'),
        fetchAll(['vendor/v86/v86.wasm', 'tiny/linux.state.zst'], n => { bar.style.width = `${Math.round(n * 100)}%`; }), kept(FILES).catch(() => null)]);
      if (over) return;
      files = old || ''; wait.hidden = true;
      if (!term) {
        term = new Terminal({ theme: COLORS, fontFamily: "'JetBrains Mono', Menlo, Consolas, monospace", fontSize: innerWidth < 760 ? 13 : 14, lineHeight: 1.2, cursorBlink: true, scrollback: 2000, allowProposedApi: false });
        fit = new FitAddon(); term.loadAddon(fit); await document.fonts.load('14px "JetBrains Mono"').catch(() => {}); term.open(place); term.onData(press);
        watch = new ResizeObserver(size); watch.observe(place);
      } else term.reset();
      const url = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
      pc = new V86({ ...MACHINE, wasm_path: url, initial_state: { buffer: state }, autostart: true });
      pc.add_listener('virtio-console0-output-bytes', b => term.write(b));
      const tell = new TextDecoder(); let sent = 0;
      pc.add_listener('virtio-console1-output-bytes', b => {
        box += tell.decode(b, { stream: true });
        for (let n; (n = box.indexOf('\n')) >= 0;) {
          const line = box.slice(0, n); box = box.slice(n + 1);
          if (line === '.') { send(1, files.slice(sent, sent + PIECE)); sent += PIECE; } else if (line === 'BIG') say('The files here got too big to keep, over 4 MB.');
          else if (line === 'END') {
            const all = pack.join(''); pack = [];
            keep(FILES, all.padEnd(Math.ceil(all.length / PIECE) * PIECE, '\n')).then(() => say(''), () => say('This browser doesn’t let the page keep files.'));
          } else pack.push(line);
        }
      });
      pc.add_listener('emulator-started', function first() {
        pc.remove_listener('emulator-started', first); URL.revokeObjectURL(url); size();
        type(`${Math.floor(Date.now() / 1000)} ${zone()} ${files.length / PIECE}\n`); if (asleep) pc.stop(); term.focus();
      });
    } catch (e) { console.error(e); if (!over) fill(wait, h('b', 'It didn’t come through'), h('span', 'Check the connection and try again.'), button('Try again', () => { fill(wait, h('b', 'Getting a tiny Linux'), h('div.bar', bar)); start(); }, 'main')); wait.hidden = false; }
  }
  const say = t => { note.textContent = t; };
  const stop = () => { over = true; queue = []; const p = pc; pc = null; p?.destroy(); };
  start();
  return { el, asleep: false, pause() { asleep = true; pc?.stop(); }, goOn() { asleep = false; pc?.run(); term?.focus(); },
    off() { stop(); watch?.disconnect(); term?.dispose(); for (const e of ['resize', 'scroll']) outer.visualViewport?.removeEventListener(e, lift); }, async fresh() { stop(); await forget(); start(); } };
}

/** The time here, the way a small system writes it: a name, and how far behind Greenwich it is. */
function zone() {
  const m = new Date().getTimezoneOffset(), a = Math.abs(m), h = Math.floor(a / 60), rest = a % 60 ? `:${String(a % 60).padStart(2, '0')}` : '';
  return `<GMT${m > 0 ? '-' : '+'}${h}${rest.replace(':', '')}>${m < 0 ? '-' : ''}${h}${rest}`;
}
