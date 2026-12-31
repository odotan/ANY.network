// The language inside the two desktops of ANY OS (the Mac look and the Windows look), wherever they are shown, and inside the preview of its app.
// Their own scripts stay as they are: they write English, and LANG.watch() puts the words of the language in its place.
// This file says what is never touched: whatever somebody wrote or named. It comes right after lang.js, and looks.css after lang.css.
{
  const page = document.documentElement, on = LANG.now !== 'en';
  // Windows, dock and menu bar stay where they are in every language; looks.css turns the words around.
  page.dir = 'ltr'; if (LANG.rtl) page.dataset.words = 'rtl';
  // Picked inside a desktop, the language is for the page around it too.
  const own = LANG.change; LANG.change = code => { try { (parent !== window && parent.LANG || { change: own }).change(code); } catch { own(code); } };

  if (on) {
    page.style.visibility = 'hidden'; document.title = LANG(document.title);
    for (const k of ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString']) { const was = Date.prototype[k]; Date.prototype[k] = function (at, how) { return was.call(this, at === 'en' || !at ? LANG.local : at, how); }; }
    const day = (i, weekday) => new Date(Date.UTC(2023, 0, 1 + i)).toLocaleDateString('en', { weekday, timeZone: 'UTC' });      // a week that starts on a Sunday, like the calendar here

    /** Always somebody's own, or what stands on a key. */
    const LEAVE = '.note, .nt-title, .nt-line, .note-row b, .note-row span, .cal-ev, .page, .peek-in pre, .peek-top b, .pv, .term, .setup, .view-plain b, .st-file b, .mi .k, kbd, .c-small, .c-big, .c-keys, .c-tape span, .c-tape b, .pic-grid button, .web-out h2, .web-out small, .web-good i, .web-page iframe, .t-screen, .t-keys button';
    /** Apps whose inside has no words in the other languages yet. It stays in English as a whole; their names, menus and buttons don't. */
    const LATER = ['programs', 'terminal'];
    /** Folders that everyone has get their name in the language, other files and folders never. */
    const FIXED = new Set(['root', 'home', 'desktop', 'documents', 'downloads', 'pictures', 'shared', 'trash']);
    /** Here both can stand: words of the desktop, and names somebody gave. In the preview of the app the only name is that of the system Windows. */
    let both = '.mi .t, .st-me, #lock .me, .dock-tip, .win-title, .win-cap b, .peek-win, .tb-head, .alt-win b, .offer-win b, .ov-win, .ov-space, .find-row, .st-hit, .st-big, .notice, .dialog, .web-tab, .crumbs, .part, .side-row, .tree-row, .pc-tile, .fa-pane, .walls, .web-start, .pg-say, .empty';
    /** What a question offers as a name, until somebody types their own. */
    const OFFERS = { 'Save this drawing': ['Drawing', '.jpg'], 'Save this text': ['Untitled', '.txt'], 'Name this moment': ['Before the update', ''] };
    /** Saved moments that the preview names by itself. */
    const MOMENTS = { 'Fresh install': LANG('Fresh install'), 'Saved from the window': LANG('Saved from the window') };

    let names = new Set(), words = [], fresh = false, get = () => [];
    const known = t => { const had = LANG.missing.has(t), is = LANG(t) !== t; if (!had) LANG.missing.delete(t); return is; };
    /** The names somebody gave, and which of them are also words of the desktop: a folder “Notes”, a note that begins with “Open”. */
    const look = () => { if (fresh) return; fresh = true; names = new Set(get().filter(Boolean)); words = [...names].filter(known).map(n => new RegExp(`(?<!\\p{L})${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?!\\p{L})`, 'gu')); };
    const hold = t => `\u2068${t}\u2069`;      // held apart like this, no word list knows it
    const apart = t => { look(); const s = t.trim(); return names.has(s) ? hold(s) : known(s) ? t : words.reduce((t, n) => t.replace(n, hold), t); };
    const keep = t => {
      const e = t.parentElement; if (!e || t.data.includes('\u2068') || !e.closest(both) || e.closest('.btn')) return;
      const to = apart(t.data); if (to !== t.data) t.data = to; else if (to === 'Start' && e.closest('.web-tab, .win-title, .win-cap, .tb-head, .peek-win, .alt-win, .offer-win, .ov-name')) t.data = LANG('Start page');      // the one window with this name is Web's
    };
    const mark = e => {
      if (e.matches('.note, .write, .c-keys [aria-label]')) e.setAttribute('aria-label', e.dataset.k === 'AC' ? LANG('Clear the sum') : LANG(e.getAttribute('aria-label')));      // watch() doesn't look into these
      if (e.matches('.note-row b') && e.textContent === 'New note') { look(); if (!names.has('New note')) e.textContent = LANG('New note'); }
      if (e.matches('.slide') && e.firstChild.data === 'Clear') e.firstChild.data = LANG('See-through');      // the end of the glass slider, not the command
      if (e.matches('.wel-foot .main')) e.textContent = LANG('Start now');
      if (e.matches('.dialog')) {
        const title = e.querySelector('h2').textContent, field = e.querySelector('input'), offer = OFFERS[title], back = /^Go back to “(.*)”\?$/.exec(title);
        if (offer && field.value === offer.join('')) { field.value = LANG(offer[0]) + offer[1]; field.setSelectionRange(0, field.value.length - offer[1].length); }
        if (back) { const to = `Go back to “${MOMENTS[back[1]] || hold(back[1])}”?`; e.querySelector('h2').textContent = to; e.setAttribute('aria-label', to); }
      }
      if (e.matches('.line') && e.querySelector('.ctl .btn')?.textContent === 'Go back') { const b = e.querySelector('b'); b.textContent = MOMENTS[b.textContent] || b.textContent; b.translate = false; }
      if (e.matches(LEAVE) || e.matches('.win-side, .win-body') && LATER.includes(e.closest('.win')?.dataset.app)) e.translate = false;
      if (e.matches('.fn, .crow > span:not(.fic)') && !FIXED.has(e.closest('[data-file]')?.dataset.file)) e.translate = false;
      if (e.closest(both) && !e.closest('[translate=no], .btn')) for (const k of ['title', 'aria-label', 'alt']) { const v = e.getAttribute(k); if (v && !v.includes('\u2068')) { const to = apart(v); if (to !== v) e.setAttribute(k, to); } }
      if (e.matches('.tb-quick')) e.title = e.title.split('\n').map(t => t.replace(/^(\w+)( (\d+)%)?$/, (all, w, more, n) => more ? LANG(`${w} {n}%`, { n: +n }) : LANG(w))).join('\n');
      if (e.matches('.w-month .days i, .cal-wd')) { const i = [...e.parentElement.children].indexOf(e); if (i < 7) { e.translate = false; e.textContent = day(i, e.matches('i') ? 'narrow' : 'short'); } }
    };
    const see = n => { if (n.nodeType === 3) keep(n); if (n.nodeType !== 1) return; for (const e of [n, ...n.querySelectorAll('*')]) { mark(e); for (const t of e.childNodes) if (t.nodeType === 3) keep(t); } };

    // From right to left the circle of a checklist stands on the right of its line, and Notes only looks for a press on the left.
    if (LANG.rtl) addEventListener('click', e => { const li = e.target.closest?.('.note .todo > li'); if (li && e.clientX > li.getBoundingClientRect().right - 4) { li.classList.toggle('did'); li.closest('.note').dispatchEvent(new Event('input')); } }, true);

    // Only when the desktop has started: asking for its parts any sooner would change their order.
    addEventListener('DOMContentLoaded', async () => {
      try {
        if (document.querySelector('#stage')) { both = '.c-text h2, .mem b, .sh-top h2, .c-act .tool'; get = () => ['Windows', 'Windows 11']; return; }
        const from = f => import(new URL('js/core/' + f, document.baseURI)), [{ files }, { system }, { settings }, { wm }] = await Promise.all(['files.js', 'system.js', 'settings.js', '../shell/wm.js'].map(from));
        const first = html => { const d = new DOMParser().parseFromString(html.replace(/<\/(h2|li|div|p)>|<br>/g, '$&\n'), 'text/html'); return d.body.textContent.split('\n').map(s => s.trim()).find(Boolean); };
        get = () => [...files.all(), ...files.in('trash')].map(n => n.name).concat((system.load('notes') || []).map(n => first(n.html)), (system.load('events') || []).map(e => e.title), settings.get('userName'),
          [...document.querySelectorAll('.note')].map(n => first(n.innerHTML)), wm.of('web').flatMap(w => w.save().tabs.flatMap(t => t.past.map(p => p.words))));      // a note that isn't saved yet, and words that somebody searched the web for
      } finally {
        new MutationObserver(list => { fresh = false; for (const m of list) if (!(m.target.closest ? m.target : m.target.parentElement)?.closest('.t-screen, .term')) if (m.type === 'childList') m.addedNodes.forEach(see); else keep(m.target); }).observe(document.body, { childList: true, subtree: true, characterData: true });      // made before the one in LANG.watch, so it's asked first
        see(document.body); LANG.watch(); page.style.visibility = '';
      }
    });
  }
}
