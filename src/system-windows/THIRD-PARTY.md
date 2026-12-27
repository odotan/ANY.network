# What others made

## In this folder
Nothing. Everything in this folder is our own, icons, pictures and sounds included. The letters (Inter and JetBrains Mono) and the desktop itself come from ANY OS (Mac style), whose list is [there](../system-mac/THIRD-PARTY.md). Nothing of Microsoft's or Apple's is in here or in the system. Windows is a trademark of Microsoft. We use the name only to say which programs open.

## In the system the recipe makes
What ANY OS (Mac style) brings is in its own list. This one adds Wine, fonts, and on ARM FEX (github.com/FEX-Emu/FEX, MIT), and has the most important parts of both:

Nothing below is changed by us. Every package comes signed from the project that makes it. The full list, with each package's exact version, license, home and source package, is written into the system at `/usr/share/any-os/parts.tsv` and kept with every build.

| What | What it does | Home | License |
|---|---|---|---|
| Fedora 44, bootc image | the base: packages, updates, starting up | fedoraproject.org, github.com/bootc-dev/bootc | each package its own; bootc MIT or Apache 2.0 |
| Linux | the kernel | kernel.org | GPL 2 |
| linux-firmware | the makers' own files that chips need to work | gitlab.com/kernel-firmware/linux-firmware | each maker's own; may be passed on unchanged, **not open source** |
| KWin, KDecoration, KWayland, LayerShellQt, KDE Frameworks | windows, screens, frames | invent.kde.org | GPL 2 or later, LGPL 2.1 or later |
| Qt 6 with Qt WebEngine (Chromium) | draws our desktop | code.qt.io | LGPL 3, GPL; Chromium BSD and others |
| Wine | opens Windows programs | gitlab.winehq.org/wine/wine | LGPL 2.1 or later |
| Mesa | graphics | gitlab.freedesktop.org/mesa/mesa | MIT |
| PipeWire, WirePlumber | sound | gitlab.freedesktop.org/pipewire | MIT |
| NetworkManager, BlueZ, UPower | Wi-Fi, Bluetooth, battery | freedesktop.org, bluez.org | GPL 2 or later, LGPL |
| greetd | goes to the desktop when the computer starts | git.sr.ht/~kennylevinsen/greetd | GPL 3 |
| Firefox | the web | github.com/mozilla-firefox/firefox | MPL 2.0 |
| Flatpak | more apps | github.com/flatpak/flatpak | LGPL 2.1 or later |
| Konsole | a terminal | invent.kde.org | GPL 2 or later |
| Liberation, Carlito, Caladea | free letters as wide as Arial, Times, Courier, Calibri and Cambria | github.com/liberationfonts, github.com/googlefonts/carlito, github.com/huertatipografica/Caladea | OFL 1.1; Caladea Apache 2.0 or OFL |
| Noto Sans Hebrew, Noto Emoji | Hebrew letters, emoji | github.com/notofonts, github.com/googlefonts/noto-emoji | OFL 1.1 |

The build for Intel Macs with the T2 chip takes its kernel and helpers from the t2linux project (t2linux.org, GPL 2).

The build itself uses bootc-image-builder (github.com/osbuild/bootc-image-builder, Apache 2.0), QEMU (GPL 2), and MinGW and NSIS for the two small Windows programs of the test, which are our own (`try/hello.cpp`, `try/setup.nsi`). None of them is in the system.
