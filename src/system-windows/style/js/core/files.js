// The shared files, with addresses written the way a PC writes them: C:\Users\Friend\Documents.
// On the real system C: is also the drive that Windows programs see.
export * from './files.base.js';
import { files } from './files.base.js';
import { settings } from './settings.js';

const me = () => settings.get('userName').replace(/[\\/:*?"<>|]/g, '') || 'Friend';
const find = files.find;
files.path = id => {
  if (id === 'root') return 'This PC'; if (id === 'trash') return 'Bin';
  const names = files.chain(id).slice(2).map(n => n.name);
  return files.isIn(id, 'trash') ? ['Bin', ...names].join('\\') : ['C:\\Users', me(), ...names].join('\\');
};
/** Takes C:\Users\Friend\Documents, Documents\Trips, .. and also /Home/Documents. */
files.find = (text, from) => {
  let p = text.trim().replace(/\\/g, '/');
  if (/^this pc$/i.test(p)) return files.get('root'); if (/^bin$/i.test(p) && from !== 'home') return files.get('trash');
  const drive = /^c:\/*/i.exec(p);
  if (drive) { p = p.slice(drive[0].length).replace(/^users(\/|$)/i, ''); if (p.toLowerCase().split('/')[0] === me().toLowerCase()) p = p.split('/').slice(1).join('/'); p = '~/' + p; }
  return find(p, from);
};
