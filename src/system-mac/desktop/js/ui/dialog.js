// Questions and messages in the middle of the screen.
import { h, animate } from '../core/dom.js';
import { onKeys } from '../core/keys.js';
import { button } from './parts.js';
import { glass } from './glass.js';
import { appIcon } from '../art/app-icons.js';
import { play } from '../core/sound.js';

/** ask({icon, title, text, yes:'Delete', no:'Cancel', more:'Don’t save', field:'name', risk}) gives
    'yes', 'more' or null; with a field, the typed text or null (secret hides it). */
export function ask({ icon = 'welcome', title, text, yes = 'OK', no = 'Cancel', more, field, secret, body, risk, sound = true }) {
  return new Promise(resolve => {
    const last = document.activeElement;
    const input = field != null && h('input', { type: secret ? 'password' : 'text', value: field, 'aria-label': title, spellcheck: false });
    const end = answer => { off(); back.remove(); last?.focus?.({ preventScroll: true }); resolve(answer); };
    const ok = () => end(input ? (secret ? input.value : input.value.trim()) || null : 'yes');
    const box = glass(h('div.dialog', { role: 'alertdialog', 'aria-modal': true, 'aria-label': title },
      h('div.ic', appIcon(icon)), h('h2', title), text && h('p', text), body, input && h('div.field', input),
      h('div.row', no && button(no, () => end(null)), more && button(more, () => end('more')), button(yes, ok, risk ? 'main risk-main' : 'main'))));
    const back = h('div.dialog-back', box);
    const off = onKeys(e => {
      if (e.key === 'Escape') end(null); else if (e.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') ok();
      else if (e.key === 'Tab') { const f = [...box.querySelectorAll('button,input,textarea')], i = f.indexOf(document.activeElement); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); }
      else return !(e.target.closest?.('.dialog'));
      return true;
    });
    document.body.append(back);
    animate(box, [{ opacity: 0, scale: .92 }, { opacity: 1, scale: 1 }], { duration: 170 });
    if (input) { input.focus(); const dot = field.lastIndexOf('.'); input.setSelectionRange(0, dot > 0 ? dot : field.length); } else box.querySelector('.btn.main').focus();
    if (sound) play('pop');
  });
}
export const tell = (title, text, icon) => ask({ title, text, icon, no: null });
