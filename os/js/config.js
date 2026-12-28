// The one place that says which version this is and where the storage is.
export const VERSION = '0.3.1';
/** Empty: everything stays on its device, and a file carries them over. An address: they meet there. */
export const STORAGE = 'https://data.any.network';
/** What to type on another device to get here. */
export const HERE = () => (location.host + location.pathname).replace(/(index\.html|\/)$/, '').replace(/\/$/, '');
export const LOOKS = { mac: { name: 'A Mac', like: 'Like a Mac', title: 'ANY OS, like a mac', path: 'mac/index.html' }, start: { name: 'Windows', like: 'Like Windows', title: 'ANY OS, like windows', path: 'start/index.html' } };
