# ANY OS with a Start button

A whole system for a computer, made for people who know Windows: taskbar, Start, windows and keys work the way they are used to, and many Windows programs open with a double-click. It is Linux underneath, and all of it is open source. It is the twin of ANY OS (Mac style), and both share most of their code.

It is being built. What a build can do is in [CHANGELOG.md](CHANGELOG.md).

Try the desktop alone in a browser: `node build.mjs`, then serve the folder `desktop/`.

## Which one for which computer
| Build | For |
|---|---|
| `pc` | PCs, Intel Macs from before 2018, and virtual machines on them |
| `t2` | Intel Macs from 2018 to 2020, which have Apple's T2 chip |
| `arm` | Any Mac with an M chip, in a virtual machine (UTM), and ARM computers |

A Mac with an M chip can't start the `arm` build by itself. That needs the Asahi project's kernel (M1 and M2) and is a build of its own, not made yet.

## How it is put together
GitHub builds it: `.github/workflows/any-os-start.yml` tests the desktop, makes the system and its disk, starts it, opens a small Windows program and installs another, takes pictures, and keeps the disk only when all of that worked.

- `style/`: everything of the desktop that differs from ANY OS. `seams.mjs` holds the few lines changed inside shared files.
- `base/`, `base-shell/`, `shared/shell/`: ANY OS (Mac style), copied unchanged. **Never edit them here.** `base.json` and `base-shell.json` hold a checksum of each file, and the build stops when one differs.
- `system/style/`: what makes it the desktop of a real computer. The session, our frame around other programs' windows, and the parts of the page that talk to the computer.
- `system/windows-programs/`: opens Windows programs. It stands on its own, so any other style can use it.
- `image/`: the recipe of the system.
- `try/`: starts a finished disk in QEMU, looks whether it works, takes the pictures.
- `tools/check.mjs`: the tests of the desktop.

`style/js/core/windows-programs.js` is the one list of which Windows programs work.

What others made, and its licenses: [THIRD-PARTY.md](THIRD-PARTY.md).
