# What others made

## In this folder
| What | Where | Made by | License |
|---|---|---|---|
| Inter: the letters | `desktop/fonts/inter.woff2` | github.com/rsms/inter | OFL 1.1, beside the file |
| JetBrains Mono: letters of one width | `desktop/fonts/mono.woff2` | github.com/JetBrains/JetBrainsMono | OFL 1.1, beside the file |

Everything else in this folder is our own, icons, pictures and sounds included. Nothing of Apple's or Microsoft's is in here or in the system. Mac is a trademark of Apple. We use the name only to say which computers it runs on and what working it feels like.

## In the system the recipe makes
Nothing below is changed by us. Every package comes signed from the project that makes it. The full list, with each package's exact version, license, home and source package, is written into the system at `/usr/share/any-os/parts.tsv` and kept with every build.

| What | What it does | Home | License |
|---|---|---|---|
| Fedora 44, bootc image | the base: packages, updates, starting up | fedoraproject.org, github.com/bootc-dev/bootc | each package its own; bootc MIT or Apache 2.0 |
| Linux | the kernel | kernel.org | GPL 2 |
| linux-firmware | the makers' own files that chips need to work | gitlab.com/kernel-firmware/linux-firmware | each maker's own; may be passed on unchanged, **not open source** |
| KWin, KDecoration, KWayland, LayerShellQt, KDE Frameworks | windows, screens, frames | invent.kde.org | GPL 2 or later, LGPL 2.1 or later |
| Qt 6 with Qt WebEngine (Chromium) | draws our desktop | code.qt.io | LGPL 3, GPL; Chromium BSD and others |
| Mesa | graphics | gitlab.freedesktop.org/mesa/mesa | MIT |
| PipeWire, WirePlumber | sound | gitlab.freedesktop.org/pipewire | MIT |
| NetworkManager, BlueZ, UPower | Wi-Fi, Bluetooth, battery | freedesktop.org, bluez.org | GPL 2 or later, LGPL |
| greetd | goes to the desktop when the computer starts | git.sr.ht/~kennylevinsen/greetd | GPL 3 |
| Firefox | the web | github.com/mozilla-firefox/firefox | MPL 2.0 |
| Flatpak | more apps | github.com/flatpak/flatpak | LGPL 2.1 or later |
| Konsole | a terminal | invent.kde.org | GPL 2 or later |
| Loupe, Papers, Showtime, Text Editor | pictures, PDFs, videos, text | gitlab.gnome.org | GPL 3 or later; Papers GPL 2 or later |
| Breeze, Adwaita | icons and looks inside Linux apps | invent.kde.org, gitlab.gnome.org | LGPL |
| Noto Sans, Noto Emoji | Hebrew, Arabic and other letters, emoji | github.com/notofonts, github.com/googlefonts/noto-emoji | OFL 1.1 |

The build for Intel Macs with the T2 chip takes its kernel and helpers from the t2linux project (t2linux.org, GPL 2; its firmware script, MIT, renames the files that a person copies from their own macOS). No file of Apple's is in it.

The build for the 12-inch MacBook has the sound driver of github.com/leifliddy/macbook12-audio-driver (GPL 2 or later) at commit `e204ce5649c9a48b2e73109a0d102139b75b66bb`, built with the kernel's own sound code from kernel.org.

The build for the Galaxy Book Go has `system/image/bookgo/sc7180-samsung-galaxy-book-go.dts`, the draft of github.com/hexdump0815/linux-mainline-qcom-kernel (BSD 3-Clause) at commit `d26d45153cede2f08df9dd95b8dc8fe7b92e7140`, with corrections of ours. The facts behind those were measured by the owners who write at github.com/xbill9/kernel_vibe_coding; none of its files is in here. It is built with the descriptions in Linux 7.3 (GPL 2 or BSD). No file of Samsung's or Qualcomm's own Windows is in it.

The build itself uses bootc-image-builder (github.com/osbuild/bootc-image-builder, Apache 2.0), QEMU (GPL 2), neither of which is in the system.
