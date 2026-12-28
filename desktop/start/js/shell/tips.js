// What Welcome says first in a browser: how to keep the desktop, and on a phone what works with a finger.
import { home } from '../core/home.js';
import { pickFiles } from '../core/bring.js';
import { narrow, wm } from './wm.js';
import { shell } from './shell.js';

const login = () => home?.home.storage && !home.home.signedIn ? [['cloudup', 'Get your login', 'Your desktop is saved online then, and opens on your other devices.', () => home.home.show('account')]] : [];
const PHONE = [
  ['get', 'Bring in photos and files', 'They stay as they are, up to 500 MB each.', () => pickFiles('desktop')],
  ['list', 'Menu has the rest', 'At the bottom left: everything the open app can do.'],
  ['windows', 'Open shows your windows', 'At the bottom right. Tap one to go back to it.'],
  ['find', 'Search finds everything', 'Apps, files, settings, even a sum.', () => shell.find()],
  ['desk', 'Mac or Windows, any time', 'Files and windows stay where they are.', () => wm.open('settings', 'home')],
  ['share', 'Keep it on your home screen', 'In your browser’s share menu. It then opens like an app.'],
];
export const tips = (page, list) => !home || page !== 'try' ? list : [...login(), ...(narrow() ? PHONE : login().length ? list.slice(0, -1) : list)];      // as many as fit without scrolling
