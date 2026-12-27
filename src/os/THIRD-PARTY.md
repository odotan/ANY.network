# What others made

| What | Where | Version | Made by | License |
|---|---|---|---|---|
| noVNC: shows a system's screen in the page | `web/vendor/novnc/`, unchanged | 1.7.0 | github.com/novnc/noVNC | MPL 2.0, in the folder |
| pako: unpacks the picture, part of noVNC | `web/vendor/novnc/vendor/pako/` | as in noVNC 1.7.0 | github.com/nodeca/pako | MIT, in the folder |
| v86: the computer inside the page, for the tiny Linux | `web/vendor/v86/`, unchanged | 0.5.524, commit 3b34a0f | github.com/copy/v86 | BSD 2-Clause, in the folder |
| xterm.js and its fit part: the screen of the tiny Linux | `web/vendor/xterm/`, unchanged | 6.0.0 and 0.11.0 | github.com/xtermjs/xterm.js | MIT, in the folder |
| golang.org/x/net: its WebDAV part serves the shared folder | in the program, checked by `go.sum` | 0.65.0 | github.com/golang/net | BSD 3-Clause |
| Linux, BusyBox, musl: the tiny Linux itself | `web/tiny/linux.state.zst`, built by `tiny-linux/build.sh` | 6.12.123, 1.36.1, 1.2.6 | github.com/gregkh/linux, github.com/mirror/busybox, github.com/kraj/musl | GPL 2, GPL 2, MIT; all in `web/tiny/licenses.txt` |
| Inter: the letters | `fonts/inter.woff2` of each desktop | | github.com/rsms/inter | OFL 1.1, beside the file |
| JetBrains Mono: letters of one width | `fonts/mono.woff2` of each desktop | | github.com/JetBrains/JetBrainsMono | OFL 1.1, beside the file |

Checksums are in `web/vendor/SOURCES.md`.

## In the download, as programs of their own

| What | Version | Made by | License |
|---|---|---|---|
| QEMU, with our changes in `engine/patches/qemu` | 11.2.0, commit 88504569 | github.com/qemu/qemu | GPL 2, `qemu/share/qemu-license.txt` |
| libtpms, the security chip, with our change in `engine/patches/libtpms` | 0.10.2, commit 03ff2481 | github.com/stefanberger/libtpms | BSD 3-Clause, `qemu/share/libtpms-license.txt` |
| EDK II, the start-up program | edk2-stable202608, commit 2970e569 | github.com/tianocore/edk2 | BSD 2-Clause Plus Patent, `qemu/share/any-firmware-license.txt` |
| OpenCore, which starts macOS. Only in the download for Intel Macs | 1.0.8, commit 6fe4d15c, built with audk commit dfd55167 | github.com/acidanthera/OpenCorePkg and audk | BSD 3-Clause, `qemu/share/any-opencore-license.txt` |
| The libraries that QEMU uses | `qemu/share/libraries.tsv` or `libraries.txt` lists each with its version | their own makers | listed there |

`engine/` builds all of it from those commits, so the exact source of every download is this project at the same version.

How the app asks Apple's server for macOS (`internal/get/apple.go`) follows `macrecovery` from OpenCorePkg, BSD 3-Clause.

Icons, signs, wallpapers and sounds are our own. macOS is Apple's, Windows is Microsoft's, and Ubuntu, Fedora, Debian and Alpine belong to their makers. Their names say which system runs, nothing more.
