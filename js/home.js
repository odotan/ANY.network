// What ANY OS's page needs from the site it comes from (shared/), when it stands alone here: which page is open, and where the OS is.
const TABS = { now: 'any-os' };
for (const app of document.querySelectorAll('.whole')) app.dataset.from = location.origin;
// The page itself says from its beginning that the OS is on its way. That moves into the frame's place here, until the page in the frame speaks up and says it itself.
for (const app of document.querySelectorAll('.whole')) app.addEventListener('frame', ({ detail: frame }) => {
  const box = app.querySelector('.real'), other = box.firstElementChild; if (other) return OPENING.gone();      // another page of it, which fills the card
  OPENING.show(box, { top: true });
  addEventListener('message', e => { if (e.source === frame.contentWindow && e.data?.opening) OPENING.gone(); });
});
// the browser's own back button takes an OS that fills the page back into its frame
addEventListener('popstate', () => { if (!history.state?.whole) document.querySelector('.whole .back').click(); });
