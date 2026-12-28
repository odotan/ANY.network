// The live window: three things to try, one at a time.
const $ = q => document.querySelector(q);

const tabs = [...document.querySelectorAll('[role=tab]')], frame = $('.screen iframe');
function show(tab, look) {
  for (const t of tabs) { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1; }
  $('#live').setAttribute('aria-labelledby', tab.id);
  frame.src = $('#whole').href = tab.dataset.src;
  if (look) tab.focus();
}
tabs.forEach((t, i) => {
  t.onclick = () => show(t);
  t.onkeydown = e => { const d = { ArrowRight: LANG.rtl ? -1 : 1, ArrowLeft: LANG.rtl ? 1 : -1 }[e.key]; if (d) show(tabs[(i + d + tabs.length) % tabs.length], true); };
});
show(tabs[0]);

const link = (text, href) => Object.assign(document.createElement('a'), { textContent: text, href });
$('#foot').append(...LANG.nodes('ANY OS is part of {any}. It is built on {qemu} and Linux. macOS and Windows belong to Apple and Microsoft: you bring your own, from them.', { any: link('ANY network', '../'), qemu: link('QEMU', 'https://www.qemu.org') }));
