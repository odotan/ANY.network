// The rest of "My OS" in Settings: the login, this desktop on other devices, and what it takes in.
import { h, fill } from '../core/dom.js';
import { home, middle } from '../core/home.js';
import { settings } from '../core/settings.js';
import { button, pick } from '../ui/parts.js';
import { sizeText } from '../ui/fileview.js';
import { pickFiles } from '../core/bring.js';
import { onItsWay } from '../shell/sign.js';

const row = (title, note, ...acts) => h('div.set-row', h('span', title, note && h('small', note)), h('span.acts', acts));
const card = (...k) => h('div.set-card', k);
const SAYS = { moving: s => s.now ? onItsWay(s.now) : 'Saving', same: () => 'Everything is saved online.', waiting: () => 'Saving', away: () => 'No internet. Everything is kept here and goes online later.', stuck: s => `Not saved online yet: ${s.why} It tries again by itself.`, off: () => '' };
/** Without a login: back to the first window, with nothing in it. */
const fresh = api => row('Start over', 'Takes away everything made here and shows the first window again.', button('Start over', () => api.show('fresh')));
/** The cards while a file carries the desktop over, without storage. */
const byFile = (api, signed) => card(
  !signed && row('On your other devices', 'Get a phrase of 12 words. Typed on another device, it opens this same OS there.', button('Get my phrase', () => api.show('make'), 'main'), button('I have a phrase', () => api.show('enter'))), !signed && fresh(api),
  signed && row('On your other devices', 'Your phrase is set. Save your OS as one scrambled file, and open it with your phrase on the other device.', button('Save it as a file', () => api.saveFile(), 'main')),
  signed && row('Paper lost, or a device?', 'A new phrase takes the place of the old one, which then opens nothing.', button('New phrase', () => api.show('make'))));
const byLogin = (api, signed, s) => !signed ? card(
  row(s.shut ? 'You were logged out' : 'Save it online', s.shut ? 'Your phrase was changed or erased on another device. What is here stays here.' : 'It’s only on this device now. With a login it’s saved while you work, and opens on your phone or any computer.', button('Log in', () => api.show('enter')), button('Get my login', () => api.show('make'), 'main')), fresh(api)) : card(
  row('You’re logged in', SAYS[s.state]?.(s), s.state === 'stuck' && button('Try now', () => api.syncNow()), button('Log out', () => api.show('leave'))),
  s.room > 0 && row('Room online', `${sizeText(s.size)} of ${sizeText(s.room)} used.`),
  s.over.length > 0 && row('Only on the device they came from', 'Some files are too big for the room online. They go there when there is room again.'),
  row('On your other devices', h('span', LANG.nodes('On another device, open {address} and log in.', { address: h('b', { translate: 'no' }, api.here) }))),
  !api.noPaper && row('Paper lost, or a device?', api.passkeys.length ? 'New words take the place of the old ones, which then open nothing. Your passkeys have to be added again.' : 'New words take the place of the old ones, which then open nothing.', button('Get new words', () => api.show('paper'))),
  s.away !== undefined && row('Delete my OS if I’m away for', s.away ? LANG('It would be deleted online on {day}. Each time you open it with internet, the time starts over.', { day: new Date(s.ends).toLocaleDateString(LANG.local, { dateStyle: 'medium' }) }) : 'It’s deleted online when nobody opens it for that long. Without a pick, that never happens.', awayFor(api, s.away)),
  row('A copy to keep', 'Your whole OS in one scrambled file. Only your 12 words open it.', button('Save it as a file', () => api.saveFile())));
/** Picking a time asks first, so the button goes on showing what is so. */
const awayFor = (api, now) => { const el = pick(Object.entries(api.AWAY).map(([days, t]) => [+days, t]), now, v => { el.set(now); if (v !== now) api.show('away', v); }, 'Delete my OS if I’m away for'); return el; };
/** The passkeys of this OS, and the way to the words of one that has none on paper. */
const PASSKEYS = 'Log in with your face, your finger or your device’s own code.';
const byPasskey = api => {
  const list = api.passkeys, none = api.noPaper && !list.length; if (!none && !api.canPasskey && !list.length) return card(row('Passkeys', 'Passkeys don’t open an OS in this browser yet. The 12 words do.'));
  return card(none && row('Back up to 12 words', 'Only this device opens your OS now. Write down 12 words.', button('Get new words', () => api.show('paper'), 'main')),
    api.noPaper && !none && row('Back up to 12 words', h('span', h('span', 'If your passkey is ever lost, only these words open your OS.'), ' ', h('b', 'If you lose both, your data can’t be recovered.')), button('Back up', () => api.show('backup'), 'main')),
    api.noPaper && !none && row('Passkey lost?', 'As long as you’re logged in here, new words can still open your OS. Passkeys then have to be added again.', button('Get new words', () => api.show('paper'))),
    row('Passkeys', PASSKEYS, api.canPasskey && button('Add a passkey', () => api.show('addkey'))),
    ...list.map(k => row(k.where ? h('span', { translate: 'no' }, k.where) : 'Passkey', LANG('Made on {day}', { day: new Date(k.made).toLocaleDateString(LANG.local, { dateStyle: 'medium' }) }), button('Take away', () => api.show('dropkey', k.id)))));
};
export function homePane() {
  if (!home) return [];
  const api = home.home, box = h('div'), tongue = h('span'); LANG.menu(tongue);
  const draw = () => {
    const signed = api.signedIn;
    fill(box, (api.storage ? byLogin : byFile)(api, signed, api.state), signed && api.storage && byPasskey(api),
      card(row('Bring files in', 'Pictures, films, documents, anything. On a computer you can also drop them on the desktop.', button('Choose files', () => pickFiles('desktop'))),
        row('Kept on this device', api.guest ? 'Nothing. It’s gone when this tab closes.' : `${sizeText(home.used())} in this browser.`, !api.storage && (signed || api.guest) && button('Take it off this device', () => api.show('leave')))),
      card(row('Language', 'Kept in this browser, for every page of ANY network.', tongue)));
  };
  draw(); const off = home.onState(() => { if (box.isConnected || !box.seen) draw(); else off(); }); setTimeout(() => { box.seen = true; }, 1000);
  return [box];
}
/** The switch between looks grows from where it was pressed. */
let last; addEventListener('pointerdown', e => { last = [e.clientX, e.clientY]; }, true);
if (home) settings.on('desk', v => home.home.switchTo(v, last || middle()));
