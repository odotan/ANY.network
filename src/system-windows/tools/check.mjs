// Uses the desktop the way a person does and says what doesn't hold: node check.mjs
import { start } from './env.mjs';
let fails = 0, n = 0; process.on('unhandledRejection', e => { console.log('REJ', e); fails++; });
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const T = await start(), { wm, shell, settings, files, $, $$ } = T, L = T.layout, W = T.wait, mid = el => { const r = T.rects.get(typeof el === 'string' ? $(el) : el); return [r.left + r.width / 2, r.top + r.height / 2]; };
const enter = (el, v) => { if (v != null) el.value = v; el.dispatchEvent(new T.W.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };
const up = key => T.doc.body.dispatchEvent(new T.W.KeyboardEvent('keyup', { key, bubbles: true }));
const words = () => $$('.menu .mi .t').map(t => t.textContent);
const right = async el => { const [x, y] = mid(el); (typeof el === 'string' ? $(el) : el).dispatchEvent(new T.W.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y })); await L(); };

// the windows' buttons
const w = wm.wins[0]; ok(w.app.id === 'welcome', 'welcome opens first'); ok(!w.zone, 'opens at its own size');
T.on('.light.max'); await W(5); await L(); ok(w.zone === 'fill' && w.w === 1280 && w.h === 752 && w.y === 0, 'maximize ' + [w.zone, w.w, w.h, w.y]);
T.on('.light.max'); await W(5); await L(); ok(!w.zone && w.w === 560, 'restore ' + w.w);
T.dbl('.win-cap'); await W(5); await L(); ok(w.zone === 'fill', 'double-click maximizes');
{ const r = w.rect(); await T.dragTo(400, 14, 500, 260); ok(!w.zone && w.w === 560, 'drag down restores ' + [w.zone, w.w, r.w]); }
T.on('.light.mini'); await W(5); await L(); ok(w.min, 'minimize'); T.on('.tb-app[data-app=welcome]'); await W(5); await L(); ok(!w.min && wm.active === w, 'taskbar brings it back'); T.on('.tb-app[data-app=welcome]'); await W(5); await L(); ok(w.min, 'taskbar minimizes the front one');
T.on('.tb-app[data-app=welcome]'); await W(5); await L(); T.on('.light.shut'); await W(5); await L(); ok(!wm.wins.length, 'close'); ok(!$('.tb-app[data-app=welcome]'), 'gone from the taskbar when closed');

// snapping
const f = wm.open('files', 'documents'); await L(); let r = f.rect(); await T.dragTo(r.x + 300, r.y + 12, 1, 400); ok(f.zone === 'left' && f.x === 0 && f.w === 640, 'drag to the left edge ' + [f.zone, f.x, f.w]); ok(!$('.offer'), 'nothing to offer alone');
f.untile(); await L(); const g = wm.open('notes'); await L(); r = g.rect(); await T.dragTo(r.x + 300, r.y + 12, 1, 400); await L(); ok($$('.offer-win').length === 1, 'offers the other window'); T.on('.offer-win'); await W(5); await L(); ok(f.zone === 'right' && f.x === 640 && !$('.offer'), 'and puts it at the right ' + f.zone);
{ const a = g.w, b = f.w; await T.dragTo(639, 300, 739, 300); ok(g.w === a + 100 && f.w === b - 100, 'neighbors resize together ' + [g.w - a, f.w - b]); }
g.focus(); g.untile(); T.key('⌃⌥ArrowRight'); T.key('Escape'); ok(g.zone === 'right', 'Ctrl+Alt+Right'); T.key('⌃⌥ArrowUp'); T.key('Escape'); ok(g.zone === 'tr', 'then up: corner ' + g.zone); T.key('⌃⌥ArrowDown'); ok(g.zone === 'right', 'then down: half ' + g.zone); T.key('⌃⌥ArrowLeft'); ok(!g.zone, 'other way: free'); T.key('⌃⌥ArrowUp'); ok(g.zone === 'fill', 'up: maximize'); T.key('⌃⌥ArrowDown'); ok(!g.zone, 'down: restore'); T.key('⌃⌥ArrowDown'); await W(5); ok(g.min, 'down again: minimize'); g.restore(); await W(5);
g.tileMenu(); await L(); ok($$('.layout').length === 6, 'six layouts'); $$('.layout')[2].children[1].click(); await W(5); await L(); ok(g.zone === 'mid' && Math.abs(g.w - 1280 / 3) < 2, 'middle third ' + [g.zone, g.w]); T.key('Escape'); g.untile();
f.untile(); f.place({ x: 60, y: 40, w: 900, h: 540 }); f.focus(); await L();

// menus in the window
wm.open('write'); await L(); ok($$('.app-write .win-menus .bar-title:not(.more)').map(b => b.textContent).join() === 'File,Edit,View,Help', 'menu names'); T.ev('pointerdown', ...mid($$('.app-write .win-menus .bar-title')[0])); await L(); ok(words().includes('Save') && words().includes('Close'), 'File menu ' + words()); T.key('ArrowRight'); await L(); ok(words().includes('Undo'), 'arrow to Edit'); T.key('Escape'); ok(!$('.menu'), 'closes');
$('.app-write textarea').value = 'Hello'; $('.app-write textarea').dispatchEvent(new T.W.Event('input', { bubbles: true })); ok($('.app-write .win-cap').classList.contains('dirty'), 'not saved mark'); ok(T.key('⌘s', {}), 'save on a Mac keyboard'); await W(5); enter($('.dialog input'), 'hello.txt'); T.key('Enter'); await W(5); ok(files.in('documents').some(x => x.name === 'hello.txt'), 'saved'); ok(!$('.app-write .win-cap').classList.contains('dirty'), 'mark gone');
ok(T.key('⌥F4'), 'Alt+F4'); await W(5); ok(!wm.of('write').length, 'closes the window'); ok(T.key('⇧⌃t'), 'Ctrl+Shift+T'); await W(5); ok(wm.of('write').length === 1, 'opens it again'); wm.of('write')[0].close(true); await L();

// files
f.focus(); await L(); const v = f.view; ok(v.mode === 'list' && $$('.app-files .frow').length === v.items.length, 'details'); const row = i => $$('.app-files .frow')[i];
v.pick([v.items[0].id]); T.key('F2'); ok($('.frename'), 'F2 renames'); enter($('.frename'), 'Food.txt'); ok(files.in('documents').some(x => x.name === 'Food.txt'), 'renamed'); ok(T.key('⌃z'), 'Ctrl+Z'); ok(files.in('documents').some(x => x.name === 'Groceries.txt'), 'undone'); ok(T.key('⌃y'), 'Ctrl+Y'); ok(files.in('documents').some(x => x.name === 'Food.txt'), 'redone');
v.pick([v.items[0].id]); const del = v.items[0].id; T.key('Delete'); ok(files.isIn(del, 'trash'), 'Delete'); await L(); ok(/Bin/.test(files.path(del)), 'path in the bin'); T.key('⌃z'); ok(files.get(del).parent === 'documents', 'undo delete');
v.pick([del]); T.key('⌃x'); f.go('shared'); T.key('⌃v'); ok(files.in('shared').some(x => x.id === del), 'cut and paste'); f.nav.back(); ok(files.get(f.save()).id === 'documents', 'back'); T.key('⌥ArrowRight'); ok(f.save() === 'shared', 'Alt+Right'); T.key('⌥ArrowUp'); ok(f.save() === 'home', 'Alt+Up'); T.key('Backspace'); ok(f.save() === 'root', 'Backspace goes up'); await L(); ok($$('.pc-tile').length === 6, 'This PC'); T.key('⌥ArrowLeft');
f.go('documents'); await L(); f.typeAddress(); ok($('.fa-address input').value === 'C:\\Users\\Friend\\Documents', 'address ' + $('.fa-address input').value); enter($('.fa-address input'), 'C:\\Users\\Friend\\Pictures'); ok(f.save() === 'pictures', 'typed address'); f.typeAddress(); enter($('.fa-address input'), '..\\Nowhere'); ok(f.save() === 'pictures' && $('.notice'), 'a wrong one says so'); $('#banners').replaceChildren();
f.go('documents'); await L(); await right(row(0)); ok($$('.quick .tool').length === 5 && words().includes('Properties') && words().includes('Copy as path'), 'right-click ' + words()); T.key('Escape'); T.key('⌥Enter'); await L(); ok(/properties/.test($('.dialog h2')?.textContent) && /C:\\Users/.test($('.dialog .info')?.textContent), 'Alt+Enter'); T.key('Escape'); await W(5);
v.pick([v.items[0].id]); T.key('Enter'); await W(5); ok(wm.active.app.id === 'write', 'Enter opens'); await wm.active.close(true); f.focus(); await L();
v.pick([]); T.key('⇧⌃n'); enter($('.frename'), 'Box'); const box = files.in('documents').find(x => x.name === 'Box'); v.pick([]); await L(); { const a = $(`.app-files [data-file="${v.items[1].id}"]`), b = $(`.app-files [data-file="${box.id}"]`), id = v.items[1].id; await T.dragTo(...mid(a), ...mid(b), { ctrlKey: true }); ok(files.in(box.id).length === 1 && files.get(id).parent === 'documents', 'Ctrl-drag copies'); await L(); await T.dragTo(...mid($(`.app-files [data-file="${id}"]`)), ...mid($(`.app-files [data-file="${box.id}"]`))); ok(files.in(box.id).length === 2, 'drag moves ' + files.in(box.id).length); }

// the desktop
wm.toDesktop(); await L(); ok(wm.isAway, 'show the desktop'); wm.toDesktop(); await f.minimize(); await g.minimize(); await L(); ok($$('.desk [data-file]')[0].dataset.file === 'root' && $$('.desk [data-file]')[1].dataset.file === 'trash', 'This PC and Bin come first'); T.dbl('.desk [data-file=root]'); await W(5); await L(); ok(wm.active?.app.id === 'files' && wm.active.save() === 'root', 'This PC opens'); await wm.active.close(); await L(); await right('.desk [data-file=trash]'); ok(words().join() === 'Open,Empty the bin…', 'bin menu ' + words()); T.key('Escape');

// start
T.on('.tb-start'); await L(); ok($('.start') && $$('.st-app').length === 12 && $$('.st-file').length === 6, 'Start opens ' + [$$('.st-app').length, $$('.st-file').length]); T.on('.tb-start'); await L(); ok(!$('.start'), 'and closes'); T.doc.body.dispatchEvent(new T.W.KeyboardEvent('keydown', { key: 'Meta', bubbles: true })); up('Meta'); await L(); ok($('.start'), 'the Start key alone');
T.type('.start input', '12*3+4'); ok($('.st-hit b').textContent === '40', 'sum'); T.type('.start input', 'notepad'); ok($('.st-hit b').textContent === 'Write', 'knows notepad'); T.type('.start input', 'task man'); ok($('.st-hit b').textContent === 'Activity', 'knows task manager'); T.type('.start input', 'food'); ok($$('.st-hit b').some(b => b.textContent === 'Food.txt'), 'finds a file'); T.type('.start input', 'calcu'); T.key('Enter'); await W(5); ok(wm.active?.app.id === 'calculator' && !$('.start'), 'Enter opens it'); await wm.active.close();
shell.apps(); await L(); $$('.st-head .btn')[0].click(); await L(); ok($$('.st-row').length === 13, 'All apps ' + $$('.st-row').length); await right($$('.st-row')[0]); ok(words().includes('Unpin from Start') && words().includes('Unpin from the taskbar') || words().includes('Pin to the taskbar'), 'pin menu ' + words()); T.key('Escape'); T.key('Escape'); shell.close();
T.on('.tb-start'); await L(); T.on(`.st-foot .tool[title=Power]`); await L(); ok(words().join() === 'Lock,Sleep,Shut down,Restart', 'power ' + words()); T.key('Escape'); shell.close();
await right('.tb-start'); ok(words().includes('Terminal') && words().includes('Shut down or sleep'), 'Start’s own menu'); T.key('Escape'); await right('.tb-app[data-app=files]'); ok(words().includes('Documents') && words().includes('Close all windows') || words().includes('Close window'), 'jump list ' + words()); T.key('Escape');
settings.set('barAlign', 'left'); await L(); ok(T.rects.get($('.tb-start')).left < 20, 'icons at the left'); settings.set('barAlign', 'middle'); settings.set('dockHide', true); ok(wm.wins.length && (wm.wins[0].restore(), wm.wins[0].tile('fill'), wm.wins[0].h === 800), 'hidden taskbar leaves the whole screen'); settings.set('dockHide', false); ok(wm.wins[0].h === 752, 'and takes its room back'); wm.wins[0].untile();

// many windows of one app, switching
wm.open('write'); wm.open('write'); await L(); T.on('.tb-app[data-app=write]'); await L(); ok($$('.tb-win').length === 2, 'two pictures'); $('.tb-win').click(); ok(!$('.tb-peek'), 'picks one');
const was = wm.active; ok(T.key('⌥Tab', { code: 'Tab', key: 'Tab' }), 'Alt+Tab'); await L(); ok($$('.alt-win').length === wm.wins.length, 'shows every window'); up('Alt'); await W(5); ok(!$('.alt') && wm.active !== was, 'goes to the one before'); for (const x of wm.of('write')) await x.close(true);
ok(T.key('⌥d'), 'Alt+D'); ok(wm.isAway, 'shows the desktop'); T.key('⌥d'); T.key('⌥e'); await W(5); ok(wm.active.app.id === 'files' && wm.of('files').length === 2, 'Alt+E'); await wm.active.close();
shell.overview(); await L(); ok($$('.ov-win').length === wm.shown().length, 'all windows'); T.on('.ov-add'); await L(); ok(wm.spaces.length === 2, 'another desktop'); T.key('Escape'); wm.go(1); T.key('⌃⌥ArrowLeft'); wm.go(0); wm.removeSpace(1); ok(wm.spaces.length === 1, 'one desktop again');

// terminal
wm.open('terminal'); const run = s => { enter($('.t-in input'), s); return $('.t-out').lastElementChild.textContent; };
ok(/Documents/.test(run('dir')), 'dir'); run('cd Documents'); ok($('.t-in b').textContent === 'C:\\Users\\Friend\\Documents', 'cd'); ok(/Bread/.test(run('type Food.txt')) || /Bread/.test(run('type ..\\Shared\\Food.txt')), 'type'); run('md "New one"'); ok(/New one/.test(run('dir')), 'md'); run('copy "Trip costs.txt" "New one"'); run('cd New one'); ok(/Trip costs/.test(run('dir')), 'copy, and cd with a space'); run('del "Trip costs.txt"'); ok(/ 0 files/.test(run('dir')), 'del'); run('cd ..'); ok(/ls /.test(run('help')) && /dir/.test($('.t-out').lastElementChild.textContent), 'help'); ok(/no such/.test(run('type zzz')), 'error'); ok(run('cat "The idea.md" | findstr promise').includes('promise'), 'pipe'); ok(/12/.test(run('calc 3*4')), 'calc'); { const i = $('.t-in input'); i.value = 'cd New'; i.dispatchEvent(new T.W.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })); ok(i.value === 'cd New one\\', 'Tab completes ' + i.value); }
await wm.active.close(true);

// panels and settings
shell.controls(); await L(); ok($$('.controls .tile').length === 9, 'quick settings'); T.on($$('.controls .tile')[2]); ok(settings.get('quiet'), 'quiet'); settings.set('quiet', false); shell.close(); shell.notices(); await L(); ok($$('.widget').length === 4, 'calendar corner'); shell.close(); shell.lock(); ok($('#lock'), 'lock'); T.key('a'); await W(5); ok(!$('#lock'), 'unlock');
for (const id of ['look', 'wallpaper', 'dock', 'windows', 'corners', 'keyboard', 'sound', 'share', 'about']) { wm.open('settings', id); await L(); const t = $('.app-settings').textContent; ok(t.length > 60, 'pane ' + id); ok(!/⌘|⌥|⇧|\bdock\b|menu bar|trash/i.test(t.replace(/"dock\w*"/g, '').replace('with ⌘ on it', '')), 'no Mac words in ' + id + ': ' + (/.{30}(⌘|⌥|⇧|\bdock\b|menu bar|trash).{20}/i.exec(t) || [''])[0]); }
ok(settings.fromText(settings.toText()) > 15, 'setup text');
for (const id of ['web', 'calendar', 'pictures', 'draw', 'activity', 'calculator', 'welcome', 'notes']) { const x = wm.open(id); await L(); ok(x.el.textContent.length > 3, 'open ' + id); ok(!/⌘|⌥|⇧/.test(x.el.outerHTML), 'no Mac keys in ' + id); if (!x.app.single || id !== 'notes') ok(await x.close(true), 'close ' + id); }
shell.hints(true); ok($('.hints') && !/⌘|⌥/.test($('.hints').textContent), 'shortcut sheet'); shell.close();
wm.saveNow(); ok(JSON.parse(T.W.localStorage.getItem('any-start:session')).wins.length === wm.wins.length, 'windows are kept');
// Windows programs
{ const p = wm.open('programs'); await L(); ok($$('.pg-row').length > 60 && $$('.pg-list h3').length === 4, 'the list ' + $$('.pg-row').length); T.type('.pg .field input', 'office'); ok($$('.pg-row').length >= 4 && /Office/.test($('.pg-row b').textContent), 'finds office');
  $$('.pg .seg button')[3].click(); ok($$('.pg-row').length && $$('.pg-row').every(r => r.dataset.kind === 'no'), 'only what doesn’t run'); $$('.pg .seg button')[0].click();
  p.ask('photoshop_setup.exe'); await L(); ok(!$('.pg-say').hidden && /Photoshop/.test($('.pg-row b').textContent), 'a program that was opened'); p.ask('Whatever99.msi'); ok($('.pg .empty') && /isn’t on our list/.test($('.pg-say').textContent), 'one we don’t know');
  const id = files.add('documents', { name: 'notepad++.exe', kind: 'text', data: '' }); shell.openFile(id?.id || id); await L(); ok(wm.active.app.id === 'programs' && /Notepad/.test($('.pg-row b').textContent), 'a double-click on an .exe'); await p.close(true); }
console.log(`${n} checks, ${fails} failed`); process.exit(fails ? 1 : 0);
