// What ANY OS's page needs from the site it comes from (shared/), when it stands alone here: which page is open, and where the OS is.
const TABS = { now: 'any-os' };
for (const app of document.querySelectorAll('.whole')) app.dataset.from = location.origin;
// the browser's own back button takes an OS that fills the page back into its frame
addEventListener('popstate', () => { if (!history.state?.whole) document.querySelector('.whole .back').click(); });
