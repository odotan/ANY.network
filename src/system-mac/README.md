# ANY OS

A whole system for a computer that works the way a Mac does: menu bar, dock, search with one key, windows with three lights at the left. All of it is glass, and all of it is open source. It is Linux underneath, and Linux apps run in it. Its twin with a Start button is in [`../system-windows`](../system-windows).

It is being built. What works is in [CHANGELOG.md](CHANGELOG.md).

## Which one for which computer
| Build | For |
|---|---|
| `MacBook-Pro-2018` | Intel Macs from 2018 to 2020, which have Apple's T2 chip |
| `MacBook-12-inch-2017` | the 12-inch MacBook of 2016 and 2017 |
| `PC` | PCs, other Intel Macs from before 2018, and virtual machines on them |
| `Samsung-Galaxy-Book-Go-7c` | Samsung's Galaxy Book Go of 2021 with the Snapdragon 7c Gen 2, not the 5G model |
| `ARM` | Any Mac with an M chip, in a virtual machine (UTM), and ARM computers |

A Mac with an M chip can't start the `ARM` build by itself. That needs the Asahi project's kernel (M1 and M2) and is a build of its own, not made yet.

## How it is put together
- `desktop/`: the desktop, in plain HTML, CSS and JavaScript. It runs in any browser too: serve this folder and open `desktop/`.
- `system/shell/`: `any-shell`, the program that shows that desktop as the real one, and connects it to windows, files and the machine. C++ and Qt.
  - `src/`: the program. `web/`: the few parts of the desktop that are swapped for real ones.
  - `frame/`: the frame around other programs' windows. `place/`: where new windows open. `session/`: how it starts.
- `system/image/`: the recipe of the system.
- `system/image/stick.sh`, `stick/`: what turns a disk into a stick that leaves the computer alone.
- `system/image/bookgo/`: the Galaxy Book Go: its description for Linux, with the source, and the step in Windows.
- `system/test/`: starts a finished disk in QEMU, uses it with the keyboard, takes pictures.

GitHub builds it: `.github/workflows/any-os-mac.yml` makes the system and its disk, starts it, opens our apps and Linux ones, and keeps the disk only when that worked.

What others made, and its licenses: [THIRD-PARTY.md](THIRD-PARTY.md).
