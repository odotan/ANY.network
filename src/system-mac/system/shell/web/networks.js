// Wi-Fi: the list under its sign in the menu bar, and joining a network.
import { settings } from '/js/core/settings.js';
import { ask, tell } from '/js/ui/dialog.js';
import { shell } from '/js/shell/shell.js';
import { openMenu } from './menu.js';
import { system } from './system.js';

/** Why Wi-Fi can't work yet on some computers, and the one step that changes it. */
const STEPS = {
  mac: ['Wi-Fi needs one step in macOS', 'This Mac’s Wi-Fi chip runs on a file that only macOS has. Start macOS, open the stick called ANY OS and open “Wi-Fi for ANY OS”. It copies the file from your Mac to the stick, and nothing else. Then start from the stick again.'],
  windows: ['Wi-Fi needs one step in Windows', 'This computer’s Wi-Fi and graphics run on files that only its Windows has. Start Windows, open the stick called ANY OS and open “Files for ANY OS”. It copies the files to the stick, and nothing else. Then start from the stick again.'],
};
const step = () => STEPS[system.machine.wifiStep];
let tried = null;
async function join(n, again) {
  let password = '';
  if (n.locked && (again || !n.known)) { password = await ask({ icon: 'settings', title: n.name, text: again || 'What is the password of this Wi-Fi network?', field: '', secret: true, yes: 'Join' }); if (password == null) return; }
  tried = n; host.join(n.name, password);
}
host.joined.connect((name, wrong) => {
  const n = tried; tried = null;
  if (!wrong) return shell.note('Wi-Fi', `Joined ${name}.`, 'settings', { brief: true });
  if (n?.locked && /secrets|password|802-11-wireless-security|psk/i.test(wrong)) return join(n, 'That password didn’t work. Try it again.');
  tell(`Couldn’t join ${name}`, wrong.replace(/^Error: /, ''), 'settings');
});
async function other() { const name = await ask({ icon: 'settings', title: 'Join another network', text: 'Type its name, exactly as it is written.', field: '', yes: 'Next' }); if (name) join({ name, locked: true }); }

shell.networks = anchor => {
  const on = settings.get('wifi'), list = system.machine.networks || [], now = system.machine.network;
  if (on) host.set('scan', true);
  openMenu([{ t: 'Wi-Fi', tick: on, run: () => settings.flip('wifi') }, '-',
    ...(step() ? [{ t: step()[0] + '…', glyph: 'info', run: () => tell(step()[0], step()[1], 'settings') }]
      : !on ? [] : [{ head: list.length ? 'Networks' : 'Looking for networks' }, ...list.slice(0, 14).map(n => ({ t: n.name, tick: n.name === now, glyph: n.locked ? 'lock' : 'wifi', run: () => n.name === now || join(n) })), '-', { t: 'Other network…', run: other }]),
  ], { anchor });
};
if (step()) setTimeout(() => shell.note(step()[0], 'Everything else works without it.', 'settings', { acts: [['Show me', () => tell(step()[0], step()[1], 'settings')]] }), 4000);
