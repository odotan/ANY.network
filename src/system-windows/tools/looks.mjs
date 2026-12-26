// Pictures of the main screens: node looks.mjs [l|d] [folder]
import { start } from './env.mjs';
process.on('unhandledRejection', e => console.log('REJ', e));
const mode = process.argv[2] || 'l', dir = process.argv[3] || '/tmp', T = await start({ w: 1440, h: 900, dark: mode === 'd' }), { wm, shell, $, $$ } = T;
const shot = async n => { await T.layout(); await T.shot(`${dir}/${n}-${mode}.png`); };
await wm.wins[0].close();
const f = wm.open('files', 'documents'); f.place({ x: 130, y: 60, w: 940, h: 560 }); await T.layout(); f.view.pick([f.view.items[0].id]);
const w = wm.open('write', { file: 'n4' }); w.place({ x: 760, y: 330, w: 600, h: 440 }); await shot('desk');
shell.apps(); await shot('start'); T.type('.start input', 'set'); await shot('search'); shell.close();
w.tileMenu(); await shot('layouts'); T.key('Escape'); wm.open('calculator'); wm.open('notes');
T.key('⌃⌥ArrowLeft'); await shot('snap'); T.key('Escape'); f.focus(); f.tile('right');
f.go('root'); await shot('pc'); f.untile(); f.go('documents'); f.view.pick([f.view.items[1].id]); await T.layout(); console.log(T.miss, $$('.app-files .frow').length);
{ const el = $$('.app-files .frow')[1], r = T.rects.get(el); el.dispatchEvent(new T.W.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 90, clientY: r.top + 12 })); }
await shot('context'); T.key('Escape');
shell.controls(); await shot('quick'); shell.close(); shell.note('Copied', 'All of Groceries.txt.', 'write'); shell.notices(); await shot('notices'); shell.close();
shell.switcher(1); await shot('alttab'); shell.close(); shell.overview(); await shot('views'); T.key('Escape');
wm.open('settings', 'dock'); await shot('settings'); shell.info('n4'); await shot('props'); T.key('Escape');
wm.open('terminal');
for (const s of ['cd Documents', 'dir', 'type Groceries.txt']) { const i = $('.t-in input'); i.value = s; i.dispatchEvent(new T.W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
await shot('terminal');
process.exit();
