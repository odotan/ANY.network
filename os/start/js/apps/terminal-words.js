// The Terminal with the words of a PC's command line (dir, type, copy, del…) and its
// addresses. The words of the shared Terminal (ls, cat, cp, rm…) keep working next to them.
import { style } from '../core/style.js';
import { files } from '../core/files.js';

const SAME = { chdir: 'cd', cls: 'clear', type: 'cat', more: 'cat', copy: 'cp', xcopy: 'cp', move: 'mv', ren: 'mv', rename: 'mv', del: 'rm', erase: 'rm', rd: 'rm', rmdir: 'rm', md: 'mkdir', start: 'open', ver: 'about', tasklist: 'ps', findstr: 'grep', where: 'find' };
const HELP = `dir        List a folder
type       Show a text file
copy       Copy
move, ren  Move or rename
del, rd    Delete, into the bin
md         Make a folder
start      Open a file, a folder or an app
cls        Clear the window
tasklist   Open apps
ver        About this system

These work as well:
`;
style.prompt = '>';
style.shell = sh => {
  const ask = line => { const r = sh.run(line); sh.past.pop(); return r; };
  const here = () => ask('pwd'), slashed = s => s.replace(/\\/g, '/');
  const dir = arg => {
    const at = files.find(arg || '.', files.find(here()).id); if (!at) return { bad: `${arg}: there is no such file or folder` };
    const list = (at.kind === 'folder' ? files.in(at.id) : [at]).sort((a, b) => (b.kind === 'folder') - (a.kind === 'folder') || a.name.localeCompare(b.name)), text = list.filter(n => n.kind !== 'folder');
    const day = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}  ${p(d.getHours())}:${p(d.getMinutes())}`; };
    return [`Folder: ${files.path(at.kind === 'folder' ? at.id : at.parent)}`, '', ...list.map(n => `${day(n.changed)}  ${n.kind === 'folder' ? '<folder>'.padEnd(12) : files.size(n.id).toLocaleString('en').padStart(12)}  ${n.name}`), '', `${String(text.length).padStart(6)} files, ${text.reduce((s, n) => s + files.size(n.id), 0).toLocaleString('en')} bytes`, `${String(list.length - text.length).padStart(6)} folders`].join('\n');
  };
  return {
    get where() { return here(); }, past: sh.past,
    run(line) {
      const m = /^\s*([\w.]+)([\s\S]*)$/.exec(line), word = m?.[1].toLowerCase(); let rest = m?.[2] || '';
      if (word === 'help') { const r = sh.run(line); return typeof r === 'string' ? HELP + r : r; }
      if (word === 'echo') return sh.run(line);
      if (word === 'dir') { sh.past.push(line); return dir(rest.replace(/\s\/\w+/g, '').trim().replace(/^"|"$/g, '')); }
      if (word === 'cd' || word === 'chdir') { rest = rest.replace(/\s\/d\b/i, '').trim(); if (!rest) { sh.past.push(line); return here(); } if (!/^"/.test(rest) && !/&&|\|/.test(rest)) rest = `"${rest}"`; }
      const plain = slashed(`${m?.[1] || ''} ${rest}`.replace(/\s\/[a-z]\b/gi, '')).replace(/(^|\||&&)(\s*)([\w.]+)/g, (all, sign, gap, w) => sign + gap + (SAME[w.toLowerCase()] || w));
      const r = ask(plain.trim() || line); sh.past.push(line); return r;
    },
    complete(line) { const r = sh.complete(slashed(line)); return typeof r === 'string' ? r.replace(/\\ /g, '\u0001').replace(/\//g, '\\').replace(/\u0001/g, ' ') : r?.map(x => x.replace(/\\ /g, ' ').replace(/\//g, '\\')); },
  };
};
