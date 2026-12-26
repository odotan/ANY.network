// Makes desktop/ from two things: the shared desktop of ANY OS (base/, never edited here)
// and this style (style/, only what is different).
//   node build.mjs            build, after checking that base/ is the version we pinned
//   node build.mjs --pin DIR  take a newer shared desktop from DIR and pin it
// A file in style/ takes the place of the shared one. When it wants to build on the shared
// one, it imports it as name.base.js, which is written only for files that ask for it.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { SEAMS } from './seams.mjs';
const here = path.dirname(new URL(import.meta.url).pathname), at = (...p) => path.join(here, ...p);
const walk = (dir, from = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(dir, f.name), from) : [path.relative(from, path.join(dir, f.name))]).sort();
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const pin = process.argv.indexOf('--pin');
if (pin > 0) { if (fs.existsSync(at('base'))) throw new Error('Move the old base/ away first.'); fs.cpSync(process.argv[pin + 1], at('base'), { recursive: true }); }
const files = walk(at('base')), sums = Object.fromEntries(files.map(f => [f, sha(at('base', f))]));
const version = /VERSION = '([^']+)'/.exec(fs.readFileSync(at('base/js/core/system.js'), 'utf8'))[1];
if (pin > 0 || !fs.existsSync(at('base.json'))) fs.writeFileSync(at('base.json'), JSON.stringify({ from: 'ANY OS (Mac style), desktop', version, sha256: sums }, null, 1) + '\n');
const want = JSON.parse(fs.readFileSync(at('base.json'), 'utf8'));
for (const f of new Set([...files, ...Object.keys(want.sha256)])) if (want.sha256[f] !== sums[f]) throw new Error(`base/${f} is not the pinned ${want.version}. Shared code is changed in ANY OS, not here.`);

const out = at('desktop'); fs.cpSync(at('base'), out, { recursive: true, force: true }); const wrote = new Set(files);
const own = JSON.parse(fs.readFileSync(at('package.json'), 'utf8')).version;
function seam(dir, seams) { for (const [file, list] of Object.entries(seams)) {
  let text = fs.readFileSync(at(dir, file), 'utf8');
  for (const [from, to, times = 1] of list) { const n = text.split(from).length - 1; if (n !== times) throw new Error(`seam in ${file}: found ${n} times, not ${times}: ${from.slice(0, 80)}`); text = text.replaceAll(from, () => to.replaceAll('%VERSION%', own)); }
  fs.writeFileSync(at(dir, file), text);
} }
seam('desktop', SEAMS);
for (const f of walk(at('style'))) {
  const to = at('desktop', f), asks = f.endsWith('.js') && fs.readFileSync(at('style', f), 'utf8').includes(`/${path.basename(f, '.js')}.base.js'`);
  if (asks) { fs.copyFileSync(to, to.replace(/\.js$/, '.base.js')); wrote.add(f.replace(/\.js$/, '.base.js')); }
  wrote.add(f);
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(at('style', f), to);
}
// The pages of the real system: ANY OS's own (base-shell/, pinned the same way) with this style's few differences.
const { REAL } = await import(new URL('system/style/seams.mjs', import.meta.url));
const shellFiles = walk(at('base-shell')), shellSums = Object.fromEntries(shellFiles.map(f => [f, sha(at('base-shell', f))]));
if (!fs.existsSync(at('base-shell.json'))) fs.writeFileSync(at('base-shell.json'), JSON.stringify({ from: 'ANY OS (Mac style), system/shell/web', sha256: shellSums }, null, 1) + '\n');
const wantShell = JSON.parse(fs.readFileSync(at('base-shell.json'), 'utf8')).sha256;
for (const f of new Set([...shellFiles, ...Object.keys(wantShell)])) if (wantShell[f] !== shellSums[f]) throw new Error(`base-shell/${f} is not the pinned one. It is changed in ANY OS, not here.`);
fs.cpSync(at('base-shell'), at('system/style/real'), { recursive: true, force: true });
seam('system/style/real', REAL);
fs.cpSync(at('system/style/web'), at('system/style/real'), { recursive: true, force: true });

// The list of Windows programs, for the real system too.
const { PROGRAMS, CHECKED, TRIED_WITH, CARRIES } = await import(new URL('style/js/core/windows-programs.js', import.meta.url));
fs.mkdirSync(at('system/windows-programs'), { recursive: true });
fs.writeFileSync(at('system/windows-programs/programs.json'), JSON.stringify({ checked: CHECKED, triedWithWine: TRIED_WITH, carriesWine: CARRIES, programs: PROGRAMS }, null, 1) + '\n');
const left = walk(out).filter(f => !wrote.has(f)); if (left.length) console.log('No longer made, delete by hand: ' + left.join(', '));
const lines = d => walk(at(d)).filter(f => /\.(js|css|html)$/.test(f)).reduce((n, f) => n + fs.statSync(at(d, f)).size, 0);
console.log(`desktop ${own}, on ANY OS ${want.version}: ${Math.round(lines('base') / 1000)} KB shared, ${Math.round(lines('style') / 1000)} KB own`);
