// Terminal: a small shell over the same files the rest of the desktop uses.
import { h, fill } from '../core/dom.js';
import { files } from '../core/files.js';
import { settings } from '../core/settings.js';
import { NAME, VERSION } from '../core/system.js';
import { answer } from '../core/math.js';
import { defineApp, wm, allApps, getApp } from '../shell/wm.js';
import { EDIT } from '../shell/bar.js';
import { shell } from '../shell/shell.js';
import { style } from '../core/style.js';

/** Splits a line into words, keeping "quoted parts" together. */
export const words = s => [...s.matchAll(/"([^"]*)"|'([^']*)'|(\\.|[^\s\\])+/g)].map(m => m[1] ?? m[2] ?? m[0].replace(/\\(.)/g, '$1'));
export function makeShell({ clear, exit }) {
  let cwd = 'home'; const past = [];
  const need = (path, kind) => { const n = files.find(path, cwd); if (!n) throw `${path}: there is no such file or folder`; if (kind === 'folder' && n.kind !== 'folder') throw `${path}: this is a file, not a folder`; if (kind === 'text' && n.kind !== 'text') throw `${path}: this is not a text file`; return n; };
  const spot = path => { const i = path.replace(/\/$/, '').lastIndexOf('/'), dir = i < 0 ? files.get(cwd) : need(path.slice(0, i) || '/', 'folder'); return [dir.id, path.replace(/\/$/, '').slice(i + 1)]; };
  const put = (path, data, more) => { const n = files.find(path, cwd); if (n?.kind === 'folder') throw `${path}: this is a folder`; if (n) files.write(n.id, more ? n.data + data : data); else { const [d, name] = spot(path); files.add(d, { name, data }); } };
  const C = {
    help: ['What you can type here', () => Object.entries(C).map(([k, v]) => k.padEnd(10) + v[0]).join('\n')],
    ls: ['List a folder. -l shows more', a => { const long = a.includes('-l') || a.includes('-la'), n = need(a.find(x => x[0] !== '-') || '.'); const l = (n.kind === 'folder' ? files.in(n.id) : [n]).sort((x, y) => x.name.localeCompare(y.name)); return l.map(f => long ? `${String(files.size(f.id)).padStart(8)}  ${new Date(f.changed).toISOString().slice(0, 16).replace('T', ' ')}  ${f.name}${f.kind === 'folder' ? '/' : ''}` : f.name + (f.kind === 'folder' ? '/' : '')).join(long ? '\n' : '   '); }],
    cd: ['Go to a folder', a => { cwd = need(a[0] || '~', 'folder').id; }], pwd: ['Where you are', () => files.path(cwd) || '/'],
    cat: ['Show a text file', (a, inp) => a.length ? a.map(p => need(p, 'text').data).join('\n') : inp], echo: ['Say it back. echo hi > file saves it', a => a.join(' ')],
    mkdir: ['Make a folder', a => { if (!a.length) throw 'mkdir needs a name'; for (const p of a.filter(x => x !== '-p')) { if (files.find(p, cwd)) throw `${p}: this is already there`; const [d, name] = spot(p); files.add(d, { name, kind: 'folder' }); } }],
    touch: ['Make an empty file', a => { for (const p of a) if (!files.find(p, cwd)) { const [d, name] = spot(p); files.add(d, { name }); } }],
    rm: ['Move to the trash, where you can get it back', a => { const l = a.filter(x => x[0] !== '-'); if (!l.length) throw 'rm needs a name'; for (const p of l) { const n = need(p); if (files.isFixed(n.id)) throw `${p}: this folder stays`; if (files.isIn(cwd, n.id)) throw `${p}: you are inside it`; files.trash([n.id]); } }],
    mv: ['Move or rename', a => { if (a.length < 2) throw 'mv needs a file and a place'; const to = files.find(a.at(-1), cwd); for (const p of a.slice(0, -1)) { const n = need(p); if (files.isFixed(n.id)) throw `${p}: this folder stays`; if (to?.kind === 'folder') files.move([n.id], to.id); else { const [d, name] = spot(a.at(-1)); files.move([n.id], d); files.rename(n.id, name); } } }],
    cp: ['Copy', a => { a = a.filter(x => x !== '-r'); if (a.length < 2) throw 'cp needs a file and a place'; const to = files.find(a.at(-1), cwd); for (const p of a.slice(0, -1)) { const n = need(p); if (to?.kind === 'folder') files.copy([n.id], to.id); else { const [d, name] = spot(a.at(-1)); const [id] = files.copy([n.id], d); files.rename(id, name); } } }],
    find: ['Find files by name: find lemon', a => files.all().filter(n => files.isIn(n.id, cwd) && n.name.toLowerCase().includes((a.at(-1) || '').toLowerCase())).map(n => files.path(n.id)).join('\n')],
    grep: ['Find lines: grep word file', (a, inp) => { const q = (a[0] || '').toLowerCase(), t = a[1] ? a.slice(1).flatMap(p => need(p, 'text').data.split('\n')) : (inp || '').split('\n'); return t.filter(l => l.toLowerCase().includes(q)).join('\n'); }],
    head: ['The first lines', (a, inp) => (a[0] && !/^-/.test(a.at(-1)) ? need(a.at(-1), 'text').data : inp || '').split('\n').slice(0, +(a.find(x => /^-\d+$/.test(x)) || '-10').slice(1)).join('\n')],
    wc: ['Count lines, words and letters', (a, inp) => { const t = a[0] ? need(a[0], 'text').data : inp || ''; return `${t.split('\n').length} lines, ${t.trim() ? t.trim().split(/\s+/).length : 0} words, ${t.length} letters`; }],
    sort: ['Sort lines', (a, inp) => (a[0] ? need(a[0], 'text').data : inp || '').split('\n').sort((x, y) => x.localeCompare(y)).join('\n')],
    open: ['Open a file, a folder or an app', a => { const t = a.filter(x => x !== '-a').join(' '), app = allApps().find(x => x.name.toLowerCase() === t.toLowerCase()); if (app) wm.activate(app.id); else shell.openFile(need(t || '.').id); }],
    set: ['Change a setting: set mode dark', a => { if (!a[0]) return settings.toText(); const v = a[1]; if (settings.get(a[0]) === undefined) throw `${a[0]}: there is no such setting`; if (v === undefined) return JSON.stringify(settings.get(a[0])); let val; try { val = JSON.parse(v); } catch { val = v; } if (!settings.fromText(JSON.stringify({ [a[0]]: val }))) throw `${v} doesn’t fit ${a[0]}`; }],
    calc: ['Work out a sum', a => answer(a.join(' ')) ?? (() => { throw 'I can’t read that'; })()], date: ['Date and time', () => new Date().toString().replace(/ \(.*/, '')], whoami: ['Your name', () => settings.get('userName')],
    ps: ['Open apps', () => wm.running.map(id => `${getApp(id).name.padEnd(14)}${wm.of(id).length} windows`).join('\n')], undo: ['Undo the last change to files', () => files.undo() ? 'Undone' : 'Nothing to undo'],
    about: ['About this system', () => `      __          ${NAME} ${VERSION}\n   __/  \\__       Apps     ${allApps().length}\n  /  \\__/  \\      Windows  ${wm.wins.length}\n  \\__/  \\__/      Screen   ${innerWidth} by ${innerHeight}\n  /  \\__/  \\      Files    ${files.all().length}\n  \\__/  \\__/\n     \\__/`],
    history: ['What you typed before', () => past.join('\n')], clear: ['Clear the window', () => { clear(); }], exit: ['Close the window', () => { exit(); }],
  };
  return {
    get where() { return cwd === 'home' ? '~' : files.isIn(cwd, 'home') ? files.path(cwd).replace(/^\/Home/, '~') : files.path(cwd) || '/'; }, past,
    run(line) {
      if (!line.trim()) return ''; past.push(line); let out = '';
      for (const cmd of line.split('&&')) {
        const m = /^(.*?)(?:\s*(>>?)\s*("[^"]+"|\S+))?\s*$/.exec(cmd), parts = m[1].split('|'); let inp = '';
        try { for (const p of parts) { const [name, ...a] = words(p); if (!name) continue; if (!C[name]) { const sum = answer(p); if (sum) { inp = sum; continue; } throw `${name}: I don’t know this one. Type help to see all of them.`; } inp = C[name][1](a, inp) ?? ''; }
          if (m[2]) { put(words(m[3])[0], inp + '\n', m[2] === '>>'); inp = ''; } out += (out && inp ? '\n' : '') + inp; } catch (e) { return { bad: out + (out ? '\n' : '') + (typeof e === 'string' ? e : e.message) }; }
      }
      return out;
    },
    complete(line) { const w = line.split(/\s+/).at(-1), first = !line.trim().includes(' '); const cut = w.lastIndexOf('/') + 1, dir = files.find(w.slice(0, cut) || '.', cwd), names = first ? Object.keys(C) : dir ? files.in(dir.id).map(n => (n.name + (n.kind === 'folder' ? '/' : '')).replace(/ /g, '\\ ')) : []; const hit = names.filter(n => n.toLowerCase().startsWith(w.slice(cut).toLowerCase())); if (hit.length === 1) return line.slice(0, line.length - w.length + cut) + hit[0] + (hit[0].endsWith('/') ? '' : ' '); return hit.length ? hit : null; },
  };
}
function open(win) {
  let size = 13, i = 0; const out = h('div.t-out.can-select'), input = h('input', { 'aria-label': 'Command', spellcheck: false, autocomplete: 'off', autocapitalize: 'off' }), where = h('b'), box = h('div.term', out, h('label.t-in', where, h('span', style.prompt ?? '$'), input));
  const say = (t, cls) => t && out.append(h('pre', { class: cls }, t)), sh = (style.shell || (s => s))(makeShell({ clear: () => fill(out), exit: () => win.close() }));
  const ready = () => { where.textContent = sh.where; win.set({ title: sh.where }); box.scrollTop = 1e6; };
  const run = line => { out.append(h('pre.t-line', h('b', sh.where), (style.prompt ?? ' $') + ' ', line)); const r = sh.run(line); r?.bad ? say(r.bad, 'bad') : say(r); i = sh.past.length; ready(); };
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { run(input.value); input.value = ''; } else if (e.key === 'ArrowUp') { i = Math.max(0, i - 1); input.value = sh.past[i] ?? input.value; e.preventDefault(); } else if (e.key === 'ArrowDown') { i = Math.min(sh.past.length, i + 1); input.value = sh.past[i] ?? ''; e.preventDefault(); }
    else if (e.key === 'Tab') { e.preventDefault(); const c = sh.complete(input.value); if (typeof c === 'string') input.value = c; else if (c) { say(c.join('   ')); box.scrollTop = 1e6; } } else if (e.ctrlKey && e.key === 'c') { out.append(h('pre.t-line', h('b', sh.where), (style.prompt ?? ' $') + ' ', input.value, '^C')); input.value = ''; } else if (e.ctrlKey && e.key === 'l') { fill(out); e.preventDefault(); }
  });
  box.addEventListener('click', () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
  win.set({ see: true, title: sh.where, right: [], body: box }); say(`${NAME} ${VERSION}. Type help to see what you can do.`, 'dim'); ready();
  Object.assign(win, { onfocus: () => input.focus({ preventScroll: true }), term: { clear: () => fill(out), zoom: d => { size = Math.max(9, Math.min(28, d ? size + d : 13)); box.style.fontSize = size + 'px'; } } });
}
defineApp({ id: 'terminal', name: 'Terminal', source: 'terminal.js', size: [620, 400], min: [320, 200], about: 'Type what you want done.', words: 'shell console command line bash', open,
  menus: win => { const t = win?.term, off = !t; return { File: [{ t: 'New window', k: '⌘N', run: () => wm.open('terminal') }], Edit: [...EDIT, '-', { t: 'Clear', k: '⌘K', off, run: () => t.clear() }], View: [{ t: 'Larger', k: '⌘+', off, run: () => t.zoom(1) }, { t: 'Smaller', k: '⌘-', off, run: () => t.zoom(-1) }, { t: 'Normal size', k: '⌘0', off, run: () => t.zoom(0) }] }; } });
