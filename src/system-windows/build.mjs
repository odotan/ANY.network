// Makes desktop/ from two things: the desktop of ANY OS (../system-mac/desktop, shared, never changed here)
// and this style (style/, only what is different).   node build.mjs
// A file in style/ takes the place of the shared one. When it wants to build on the shared
// one, it imports it as name.base.js, which is written only for files that ask for it.
// Where a line inside a shared file has to differ, seams.mjs says from what to what. When ANY OS
// changes such a line, the build stops and names it, so that the two never drift apart unseen.
import fs from 'node:fs'; import path from 'node:path';
import { SEAMS } from './seams.mjs';
const here = path.dirname(new URL(import.meta.url).pathname), at = (...p) => path.join(here, ...p);
const walk = (dir, from = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(dir, f.name), from) : [path.relative(from, path.join(dir, f.name))]).sort();
const BASE = '../system-mac/desktop', SHELL = '../system-mac/system/shell/web', files = walk(at(BASE));
const version = /VERSION = '([^']+)'/.exec(fs.readFileSync(at(BASE, 'js/core/system.js'), 'utf8'))[1];

const out = at('desktop'); fs.cpSync(at(BASE), out, { recursive: true, force: true }); const wrote = new Set(files);
const own = JSON.parse(fs.readFileSync(at('package.json'), 'utf8')).version;
const moved = [];
function seam(dir, seams) { for (const [file, list] of Object.entries(seams)) {
  let text = fs.readFileSync(at(dir, file), 'utf8');
  for (const [from, to, times = 1] of list) { const n = from instanceof RegExp ? +from.test(text) : text.split(from).length - 1; if (n !== times) { moved.push(`${file}: found ${n} times, not ${times}: ${String(from).slice(0, 100)}`); continue; } text = text[from instanceof RegExp ? 'replace' : 'replaceAll'](from, () => to.replaceAll('%VERSION%', own)); }
  fs.writeFileSync(at(dir, file), text);
} }
seam('desktop', SEAMS);
for (const f of walk(at('style'))) {
  const to = at('desktop', f), asks = f.endsWith('.js') && fs.readFileSync(at('style', f), 'utf8').includes(`/${path.basename(f, '.js')}.base.js'`);
  if (asks) { fs.copyFileSync(to, to.replace(/\.js$/, '.base.js')); wrote.add(f.replace(/\.js$/, '.base.js')); }
  wrote.add(f);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(at('style', f), to);
}
// The pages of the real system: ANY OS's own with this style's few differences.
const { REAL } = await import(new URL('system/style/seams.mjs', import.meta.url));
fs.cpSync(at(SHELL), at('system/style/real'), { recursive: true, force: true });
seam('system/style/real', REAL);
fs.cpSync(at('system/style/web'), at('system/style/real'), { recursive: true, force: true });

// The list of Windows programs, for the real system too.
const { PROGRAMS, CHECKED, TRIED_WITH, CARRIES } = await import(new URL('style/js/core/windows-programs.js', import.meta.url));
fs.mkdirSync(at('system/windows-programs'), { recursive: true });
fs.writeFileSync(at('system/windows-programs/programs.json'), JSON.stringify({ checked: CHECKED, triedWithWine: TRIED_WITH, carriesWine: CARRIES, programs: PROGRAMS }, null, 1) + '\n');
if (moved.length) { console.error('ANY OS changed lines that this style changes too:\n' + moved.join('\n')); process.exit(1); }
const left = walk(out).filter(f => !wrote.has(f)); if (left.length) console.log('No longer made, delete by hand: ' + left.join(', '));
const lines = d => walk(at(d)).filter(f => /\.(js|css|html)$/.test(f)).reduce((n, f) => n + fs.statSync(at(d, f)).size, 0);
console.log(`desktop ${own}, on ANY OS ${version}: ${Math.round(lines(BASE) / 1000)} KB shared, ${Math.round(lines('style') / 1000)} KB own`);
