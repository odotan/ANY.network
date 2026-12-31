// What Welcome says on a phone or a tablet: how to get around with a finger.
import { home } from '../core/home.js';
import { pickFiles } from '../core/bring.js';
import { wm } from './wm.js';
import { shell } from './shell.js';

const TRY = [
  ['home', 'Swipe up from the bottom', 'You’re back at your apps. A press on the line does the same.'],
  ['windows', 'Hold on the way up', 'Every open app shows. Push one up to close it.', () => shell.overview()],
  ['controls', 'Pull down from the top', 'Controls on the right, notices on the left. A press works too.', () => shell.controls()],
  ['more', 'Three dots have the rest', 'At the top of every app: all that it can do, and side by side on a wide screen.'],
  ['find', 'Search finds everything', 'Apps, files, settings, even a sum.', () => shell.find()],
  ['get', 'Bring in photos and files', 'They stay as they are, up to 500 MB each.', () => pickFiles('desktop')],
  ['desk', 'Another look, any time', 'Files and windows stay where they are.', () => wm.open('settings', 'home')],
  ['share', 'Keep it on your home screen', 'In your browser’s share menu. It then opens like an app.'],
];
const login = () => home?.home.storage && !home.home.signedIn ? [['cloudup', 'Get your login', 'Your OS is saved online then, and opens on your other devices.', () => home.home.show('account')]] : [];
/** What is said about frames and a dock belongs to the computer looks. */
export const tips = (page, list) => page === 'try' ? [...login(), ...TRY] : list.filter(([g]) => !['windows', 'dock'].includes(g));
