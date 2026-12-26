// Day or night, as the computer has it.
const dark = matchMedia('(prefers-color-scheme: dark)');
export function followLook(changed) {
  const set = () => { document.documentElement.dataset.mode = dark.matches ? 'dark' : 'light'; changed?.(); };
  dark.addEventListener('change', set); set();
}
