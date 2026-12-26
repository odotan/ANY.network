// Pictures of the Windows programs app: node programs.mjs [l|d] [folder]
import { start } from './env.mjs';
const mode = process.argv[2] || 'l', dir = process.argv[3] || '/tmp', T = await start({ w: 1440, h: 900, dark: mode === 'd' }), { wm, shell, $, $$ } = T;
const shot = async n => { await T.layout(); await T.shot(`${dir}/${n}-${mode}.png`); };
await wm.wins[0].close();
const p = wm.open('programs'); p.place({ x: 250, y: 50, w: 760, h: 730 }); await shot('programs');
p.ask('Photoshop_Setup.exe'); await shot('programs-ask');
p.close(true); shell.apps(); await shot('programs-start'); process.exit();
