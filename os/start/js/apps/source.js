// "See how it's made": opens an app's own code, read straight from the running system.
import { shell } from '../shell/shell.js';
import { wm } from '../shell/wm.js';
export async function seeSource(app) {
  try {
    const r = await fetch(new URL(`./${app.source}`, import.meta.url)); if (!r.ok) throw 0;
    wm.open('write', { text: await r.text(), name: app.source, locked: true, code: true });
  } catch { shell.note('That code can’t be opened here', 'It is in the project folder, under js/apps.', app.id); }
}
