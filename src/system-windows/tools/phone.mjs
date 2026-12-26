// The same desktop at the size of a phone: node phone.mjs [folder]
import { start } from './env.mjs';
process.on('unhandledRejection', e => console.log('REJ', e));
const dir = process.argv[2] || '/tmp', T = await start({ w: 390, h: 780, coarse: true }), { wm, shell } = T;
const shot = async n => { await T.layout(); await T.shot(`${dir}/phone-${n}.png`); };
await shot('1'); await wm.wins[0].close(); wm.open('files', 'documents'); await shot('2'); shell.apps(); await shot('3'); shell.close(); wm.open('write', { file: 'n4' }); await shot('4');
process.exit();
