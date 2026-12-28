// The meeting point of the desktop's parts. Each part adds what others may ask of it,
// so that no part has to know how another one works.
export const shell = {
  find() {}, apps() {}, overview() {}, controls() {}, notices() {}, hints() {}, switcher() {}, lock() {}, sleep() {}, peek() {},
  openFile() {}, recent: () => [], note() {}, clip: { list: [], add() {} },
};
