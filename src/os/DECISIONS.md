# What runs where, and what we build on (checked Dec 26 and 27, 2026)

## Full speed or slow
A system made for the computer's own kind of chip runs on the chip directly. The other kind has to be translated.

| | Windows PC (Intel, AMD) | Intel Mac | Apple Mac (M chips) |
|---|---|---|---|
| Mac | ANY OS Mac style, full speed. Real macOS is not allowed here | macOS up to Tahoe 26, full speed | macOS 27 and older, full speed, two at a time |
| Windows | Windows 11, full speed | Windows 11, full speed | Windows 11 for Arm, full speed; Intel programs run inside it, slower |
| Linux | full speed | full speed | Linux for Arm, full speed |
| The other chip's systems | slow | slow | good, with Hybrid Hypervisor (an M4 is like a 2020 13-inch MacBook Pro, its makers' own measurement) |

3D games are the weak spot everywhere except macOS on a Mac, which gets Apple's own graphics part. UTM 5's DirectX for Windows is experimental.

## macOS on an Intel Mac (Dec 27, 2026)
- **Only on Apple computers.** Apple's license allows it there and nowhere else, so OpenCore, which starts it, is only in the download for Intel Macs. The key that macOS asks for is read from the Mac's own chip (`engine/patches/qemu/0002`), never typed or shipped.
- **It comes from Apple.** The app asks the server that Macs use in Internet Recovery, and takes a file only when every piece fits a list with Apple's signature on it.
- **macOS itself is not changed.** No patches, no added parts, and its own protection stays on. Each system gets a number and serial of its own that Apple doesn't know, so iMessage and FaceTime may not sign in.
- **Pictures** go through Apple's own graphics for virtual Macs (`apple-gfx-pci`), and for Mojave through a plain screen. A moment can only be saved while macOS is off.

## macOS on an Apple Mac (Dec 27, 2026)
- **Apple's own part does it** (the Virtualization framework): `engine/apple/any-mac.swift` opens it and answers the same few words as QEMU, so the app treats both alike. It has a window of its own, because Apple draws it there at full speed.
- **The newest macOS that the Mac can run** comes from Apple, and Apple's installer checks its signature. An older one comes from a file (.ipsw).
- **Saved moments** are copies that take no room until something changes, and are made while macOS is off. The shared folder is among its disks in Finder.
- **GitHub's Apple Macs can build it but not run it:** they are systems inside a Mac themselves.

## PCs with an ARM chip (checked Dec 27, 2026)
The sample is Samsung's Galaxy Book Go of 2021: a Snapdragon 7c Gen 2 with 4 or 8 GB of memory and Windows 11 Home or Pro (Samsung's data sheet of the NP340XLA).

| | On an ARM PC |
|---|---|
| Mac | ANY OS Mac style for ARM. Needs 6 GB in the computer |
| Windows | Windows 11 for ARM. Needs 8 GB in the computer |
| Linux | made for ARM. Debian with a light desktop and Alpine fit in a computer with 4 GB |
| Systems made for Intel | translated, slow |

- **What full speed needs:** Windows 11 24H2 with the updates of April 2025 or newer, and the Windows Hypervisor Platform turned on (qemu.org/docs/master/system/whpx.html). QEMU says no more about which chips; Windows itself lists the 7c Gen 2 as supported (learn.microsoft.com, "Windows 11 supported Qualcomm processors"). The app asks Windows whether it is all there, and otherwise translates.
- **The risk:** the owner of a Galaxy Book Go wrote in 2022, on Windows 10, that it no longer started after turning on Windows's own Linux and the Virtual Machine Platform (github.com/microsoft/WSL/issues/8810). A member of that project uses the same generation of chip without trouble (discussion 12995 there). So the app turns it on for one start only: `bcdedit /copy`, `hypervisorlaunchtype auto` in the copy and `off` in Windows's own entry, then `/bootsequence`, which counts for the next start alone (`internal/speed`). BitLocker does not mind that setting: it is on its list of ignored ones (learn.microsoft.com, "Boot Configuration Data settings and BitLocker").
- **What QEMU can't do there:** save a system while it is on (`hw/intc/arm_gicv3_whpx.c` blocks it). A moment is saved while it is off.
- **Memory:** Debian asks for 512 MB, and with a desktop 1 GB at least and 2 GB better (debian.org, installation guide for arm64, 3.4). The app leaves the computer itself 4 GB, or on one with less than 6 GB all but 1.

## Sources
- Apple's license: up to two more copies of macOS, on an Apple computer that already runs macOS, for development, testing or personal use (text of the macOS 27 license as quoted at developer.apple.com/forums/thread/845455).
- macOS inside an Apple Mac: Apple's Virtualization framework, developer.apple.com/documentation/virtualization/virtualize-macos-on-a-mac. Apple chips only.
- Intel programs in Arm Linux on a Mac: built into macOS 27, developer.apple.com, "Running Intel binaries in Linux VMs".
- Tahoe 26 on Intel: support.apple.com/en-mz/122867. The 2018 MacBook Pro is not on that list, so Sequoia 15 is the newest macOS it runs itself. Whether Tahoe runs well inside it has to be tried.
- Windows 11 for Arm in a virtual machine on a Mac: learn.microsoft.com/en-us/windows/arm/iso. Microsoft names Parallels as its authorized way and asks for a Pro license for each copy (support.microsoft.com, "Options for using Windows 11 with Mac computers").
- Windows 11 in a virtual machine needs Secure Boot and TPM 2.0: learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements.
- QEMU on Windows uses the Windows Hypervisor Platform, Intel/AMD and Arm: qemu.org/docs/master/system/whpx.html.

## Pick
**QEMU 11.2.0** (GPL 2; tag v11.2.0, commit 88504569ca0b866453260fbc01f7990bbbf40b47, github.com/qemu/qemu), used as a separate program, on all three kinds of computer. It is the only open one that runs on all of them, and UTM and the projects below use it too.

Next to it:
- **Apple's Virtualization framework** for macOS on Apple Macs. It is the only way: QEMU's own `vmapple` machine stops at macOS 12. Part of macOS, not open source.
- **Virtual Intel Mac** (MIT, github.com/nfzerox/VirtualIntelMacOnAppleSilicon, seen at 25e336022d565c20c42aba18724ac9bb5e10f621): Intel macOS with Apple's graphics, on Intel and Apple Macs (host macOS 15 or newer), and the fast Intel engine for M chips, Hybrid Hypervisor.
- **OpenCore** (BSD) to start Intel macOS in QEMU.
- **UTM** (Apache 2.0, github.com/utmapp/UTM): its QEMU changes, Windows guest tools and its swtpm for Mac. UTM itself is Mac only, so it can't be the whole app.

Not chosen: VirtualBox (Mac on Apple chips can't run macOS, own drivers), Hyper-V (Windows only, not in Home), a UTM fork (Mac only).

## Found on the way
- QEMU has no TPM on a Windows computer: its build file says "TPM emulation only available on POSIX systems" (meson.build in 11.2.0). Our own engine, which is being built now, puts libtpms inside QEMU instead.
- QEMU asks for a key that Apple keeps in every Mac (`isa-applesmc,osk=`). We never ship it. On an Intel Mac the app has to read it from that Mac itself.
