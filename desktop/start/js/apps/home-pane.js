// The rest of "My desktop" in Settings: this desktop on other devices, and what it takes in.
import { h, fill } from '../core/dom.js';
import { home, middle } from '../core/home.js';
import { settings } from '../core/settings.js';
import { button } from '../ui/parts.js';
import { sizeText, when } from '../ui/fileview.js';
import { shell } from '../shell/shell.js';
import { pickFiles } from '../core/bring.js';

const row = (title, note, ...acts) => h('div.set-row', h('span', title, note && h('small', note)), h('span', { style: { display: 'flex', gap: '8px', 'flex-wrap': 'wrap', 'justify-content': 'flex-end' } }, acts));
const card = (...k) => h('div.set-card', k);
const SAYS = { moving: () => 'Sending and getting.', same: s => `The same on every device. Looked at ${when(s.at).split(', ')[1]}.`, waiting: () => 'About to look.', away: () => 'No internet. Everything is kept here and goes out later.', stuck: s => `It didn’t get through: ${s.why} It tries again by itself.`, off: () => '' };
export function homePane() {
  if (!home) return [];
  const api = home.home, box = h('div');
  const tongue = h('span'); LANG.menu(tongue);
  const draw = () => {
    const s = api.state, signed = api.signedIn, meet = !!api.mailbox;
    fill(box,
      card(!signed && row('On your other devices', 'Get a phrase of 13 words. Typed on another device, it opens this same desktop there.', button('Get my phrase', () => api.show('make'), 'main'), button('I have a phrase', () => api.show('enter'))),
        signed && meet && row('On your other devices', SAYS[s.state]?.(s), button('Look now', () => api.syncNow())),
        signed && !meet && row('On your other devices', 'Your phrase is set. Save the desktop as one scrambled file, and open it with your phrase on the other device.', button('Save it as a file', () => api.saveFile(), 'main')),
        signed && meet && row('A copy to keep', 'The whole desktop in one scrambled file. Only your phrase opens it.', button('Save it as a file', () => api.saveFile())),
        signed && row('Paper lost, or a device?', 'A new phrase takes the place of the old one, which then opens nothing.', button('New phrase', () => api.show('make')))),
      card(row('Bring files in', 'Pictures, films, documents, anything. On a computer you can also drop them on the desktop.', button('Choose files', () => pickFiles('desktop'))),
        row('Kept on this device', api.guest ? 'Nothing. It’s gone when this tab closes.' : `${sizeText(home.used())} in this browser.`, (signed || api.guest) && button('Take it off this device', () => api.show('leave')))),
      card(row('Language', 'Kept in this browser, for every page of ANY network.', tongue)));
  };
  draw(); const off = api.onChange(() => { if (box.isConnected || !box.seen) draw(); else off(); }); setTimeout(() => { box.seen = true; }, 1000);
  return [box];
}
/** The switch between looks grows from where it was pressed. */
let last; addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; }, true);
if (home) settings.on('desk', v => home.home.switchTo(v, last || middle()));
void shell;
