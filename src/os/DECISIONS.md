# What runs where, and what we build on (checked Dec 26, 2026)

## Full speed or slow
A system made for the computer's own kind of chip runs on the chip directly. The other kind has to be translated.

| | Windows PC (Intel, AMD) | Intel Mac | Apple Mac (M chips) |
|---|---|---|---|
| Mac | ANY OS Mac style, full speed. Real macOS is not allowed here | macOS up to Tahoe 26, full speed | macOS 27 and older, full speed, two at a time |
| Windows | Windows 11, full speed | Windows 11, full speed | Windows 11 for Arm, full speed; Intel programs run inside it, slower |
| Linux | full speed | full speed | Linux for Arm, full speed |
| The other chip's systems | slow | slow | good, with Hybrid Hypervisor (an M4 is like a 2020 13-inch MacBook Pro, its makers' own measurement) |

3D games are the weak spot everywhere except macOS on a Mac, which gets Apple's own graphics part. UTM 5's DirectX for Windows is experimental.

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
- QEMU has no TPM on a Windows computer: its build file says "TPM emulation only available on POSIX systems" (meson.build in 11.2.0). So Windows 11 inside Windows needs a change to QEMU by us, or Hyper-V on Windows Pro. macOS and Linux hosts are fine with swtpm.
- QEMU asks for a key that Apple keeps in every Mac (`isa-applesmc,osk=`). We never ship it. On an Intel Mac the app has to read it from that Mac itself.
