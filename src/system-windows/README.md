# ANY OS with a Start button

A whole system for a computer, made for people who know Windows: taskbar, Start, windows and keys work the way they are used to, and many Windows programs open with a double-click. It is Linux underneath, and all of it is open source. It is the twin of ANY OS (Mac style), and both share most of their code.

It is being built. What a build can do is in [CHANGELOG.md](CHANGELOG.md).

Try the desktop alone in a browser: `node build.mjs`, then serve the folder `desktop/`.

## Which one for which computer
| File | For |
|---|---|
| `PC` | PCs, Intel Macs from before 2018, and virtual machines on them |
| `MacBook-Pro-2018` | Intel Macs from 2018 to 2020, which have Apple's T2 chip |
| `MacBook-12-inch-2017` | the 12-inch MacBook of 2016 and 2017 |
| `ARM` | any Mac with an M chip, in a virtual machine (UTM), and ARM computers |

It starts from a USB stick and leaves the computer's own disk alone. A Mac with an M chip can't start the `ARM` file by itself. That needs the Asahi project's kernel (M1 and M2) and is a build of its own, not made yet.

## How it is put together
It stands on ANY OS (Mac style), in the folder beside this one, and is that system with another style and the part that opens Windows programs. So what is mended there is mended here: drivers, Wi-Fi, the stick, windows, files, menus, settings, apps. Nothing of it is copied.

GitHub builds it: `.github/workflows/any-os-start.yml` tests the desktop, makes the system and its disk, starts it from a stick, uses it with the keyboard, opens a small Windows program, installs another and opens that from Start, takes pictures, and keeps the disk only when all of that worked.

- `style/`: everything of the desktop that differs from ANY OS. `seams.mjs` holds the few lines changed inside shared files. When ANY OS changes one of those lines, `build.mjs` stops and names it.
- `system/style/`: what makes it the desktop of a real computer. The session, our frame around other programs' windows, and the parts of the page that talk to the computer.
- `system/windows-programs/`: opens Windows programs. It stands on its own, so any other style can use it.
- `image/`: the recipe. It starts from the finished ANY OS and adds.
- `try/`: what the start-up test does here.
- `tools/check.mjs`: the tests of the desktop.

`style/js/core/windows-programs.js` is the one list of which Windows programs work.

What others made, and its licenses: [THIRD-PARTY.md](THIRD-PARTY.md).
