// Opening a Windows program from Files or the desktop. The first time, it asks: a program can do
// anything its owner can, and most of them come from the internet. Then it opens without asking,
// until the file itself changes.
import { ask } from '/js/ui/dialog.js';
import { system } from './system.js';
export const isProgram = n => n && n.kind !== 'folder' && /\.(exe|msi|bat|cmd|lnk)$/i.test(n.name);
const quote = s => `'${s.replaceAll("'", "'\\''")}'`;
export async function openProgram(n) {
  const known = system.load('trusted') || {}, sign = `${n.size} ${n.changed}`;
  if (known[n.path] !== sign) {
    if (!await ask({ icon: 'programs', title: `Open “${n.name}”?`, text: 'It’s a Windows program. It can read and change your files, so open it only if you trust where it came from.', yes: 'Open' })) return;
    system.save('trusted', { ...system.load('trusted'), [n.path]: sign });
  }
  host.run(`setsid -f open-windows-program ${quote(n.path)} >/dev/null 2>&1 </dev/null`, '');
}
