// While the OS is on its way, this says so: from the first moment, and in the same way on the front page, in a tab and in a window of its own.
// When it takes too long, or something of it can't be had, it says that too, with a button to try again. A page is never empty.
// The front page shows it until its frame speaks up; from then on the page in the frame shows it, in the same place.
const OPENING = (() => {
  const LONG = 10000;
  const FONT = new URL('../mac/fonts/inter.woff2', document.currentScript.src).href;      // the one of the page in the frame, so that nothing jumps when that takes over
  const LOOK = `@font-face { font-family: Inter; src: url(${FONT}) format('woff2'); font-weight: 100 900; font-display: swap; }
.opening { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 14px; padding: 20px; text-align: center; color: inherit; font: 17px/1.5 Inter, system-ui, sans-serif; animation: opening-in .25s; }
.opening.top { align-content: start; padding-top: 96px; }
.opening svg { width: 52px; height: 56px; animation: opening-beat 1.6s ease-in-out infinite; } .opening.late svg { animation: none; }
.opening p { margin: 0; max-width: 24em; text-wrap: balance; } .opening b { font-size: 20px; }
.opening div { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 6px; }
.opening button { min-height: 44px; padding: 0 20px; border: 0; border-radius: 22px; background: var(--bright, var(--ink)); color: var(--sheet, var(--bg)); font: inherit; font-weight: 600; cursor: pointer; }
@keyframes opening-in { from { opacity: 0; } } @keyframes opening-beat { 50% { transform: scale(.8); opacity: .55; } }
@media (prefers-reduced-motion: reduce) { .opening, .opening svg { animation: none; } }`;
  const SIGN = '<svg viewBox="11 9 42 46" aria-hidden="true"><path fill="currentColor" d="M50.19,37.88Q50.19,42.5 46.19,44.81L36,50.69Q32,53 28,50.69L17.81,44.81Q13.81,42.5 13.81,37.88L13.81,26.12Q13.81,21.5 17.81,19.19L28,13.31Q32,11 36,13.31L46.19,19.19Q50.19,21.5 50.19,26.12z"/></svg>';
  const el = (tag, text, more) => Object.assign(document.createElement(tag), { textContent: text }, more);
  let at = null, timer = 0, more = () => [];

  /** Shows it in this place, below whatever is coming there. ways: what else can be pressed when it takes too long, as [words, what it does]. */
  function show(place, { top = false, ways } = {}) {
    if (ways) more = ways; if (at?.parentNode === place) return; if (at) { at.style.animation = 'none'; place.prepend(at); return; }
    if (!document.getElementById('opening-look')) document.head.append(el('style', LOOK, { id: 'opening-look' }));
    at = el('div', '', { className: 'opening' + (top ? ' top' : '') }); at.setAttribute('role', 'status'); at.innerHTML = SIGN; at.append(el('p', LANG('Your OS is opening.')));
    place.prepend(at); timer = setTimeout(late, LONG);
  }
  /** It didn't come, or not yet. If it still comes, it opens all the same. */
  function late() {
    if (!at || at.matches('.late')) return; clearTimeout(timer); at.classList.add('late');
    const row = el('div', ''), again_ = el('button', LANG('Try again'), { type: 'button' }); again_.onclick = () => { again_.disabled = true; again(); };
    row.append(again_, ...more().map(([text, onclick]) => el('button', text, { type: 'button', onclick })));
    const first = at.querySelector('p'), big = el('p', ''); big.append(el('b', LANG('Your OS hasn’t opened yet.'))); first.replaceWith(big, el('p', LANG('Check the connection and try again.')), row);
  }
  function gone() { clearTimeout(timer); at?.remove(); at = null; }
  /** Asks for every file of this page anew, past what the browser kept of it, and starts over. */
  async function again() {
    const files = [...document.querySelectorAll('link[rel=modulepreload], link[rel=stylesheet], script[src]')].map(x => x.href || x.src).filter(x => x.startsWith(location.origin));
    await Promise.race([Promise.allSettled(files.map(f => fetch(f, { cache: 'reload' }))), new Promise(r => setTimeout(r, 6000))]); location.reload();
  }
  return { show, late, gone, get on() { return !!at; } };
})();
