#!/bin/bash
# Builds the tiny Linux that runs in the browser: the Linux kernel, musl and
# BusyBox, all for 32-bit Intel, in one file. On Ubuntu: gcc-multilib flex bison bc libelf-dev rsync
#   bash build.sh OUT   makes OUT/linux.bin; boot.mjs then starts it and keeps the moment it is ready.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=$(mkdir -p "${1:?Say where to put it}" && cd "$1" && pwd)
. "$here/../engine/versions.sh"
LINUX=https://github.com/gregkh/linux;     LINUX_COMMIT=013075f5de70b3c9e3d12bd3fd15e18faad91552   # v6.12.123, the makers' stable tree
BUSYBOX=https://github.com/mirror/busybox; BUSYBOX_COMMIT=1a64f6a20aaf6ea4dbba68bbfa8cc1ab7e5c57c4 # 1.36.1
MUSL=https://github.com/kraj/musl;         MUSL_COMMIT=9fa28ece75d8a2191de7c5bb53bed224c5947417    # 1.2.6
work=${WORK:-$PWD/tiny-linux-build}; mkdir -p "$work"; cd "$work"; work=$PWD
[ -e linux ] || take $LINUX $LINUX_COMMIT linux
[ -e busybox ] || take $BUSYBOX $BUSYBOX_COMMIT busybox
[ -e musl ] || take $MUSL $MUSL_COMMIT musl
export KBUILD_BUILD_USER=any KBUILD_BUILD_HOST=any.network KBUILD_BUILD_TIMESTAMP="@${SOURCE_DATE_EPOCH:-1798243200}" # the same build each time

mkdir -p linux-build
make -s -C linux ARCH=i386 O="$work/linux-build" INSTALL_HDR_PATH="$work/musl-i386" headers_install
(mkdir -p musl-build && cd musl-build && CC="gcc -m32" AR=ar RANLIB=ranlib ../musl/configure -q --prefix="$work/musl-i386" --target=i386 --disable-shared >/dev/null && make -s -j"$(nproc)" 2>/dev/null && make -s install)

mkdir -p busybox-build
make -s -C busybox O="$work/busybox-build" defconfig >/dev/null
want() { sed -i -E "s/^(# )?CONFIG_$1(=.*| is not set)$/CONFIG_$1=$2/" busybox-build/.config; }
want STATIC y; want TC n; want FEATURE_EDITING_SAVEHISTORY n; want FEATURE_EDITING_HISTORY 100; want FEATURE_INETD_RPC n
want EXTRA_CFLAGS '"-m32 -march=i686 -Os -fno-stack-protector"'
printf '#!/bin/sh\nexec gcc -m32 -Wl,-melf_i386 "$@" -specs "%s/lib/musl-gcc.specs"\n' "$work/musl-i386" > musl-gcc; chmod +x musl-gcc
(yes '' || true) | make -s -C busybox-build oldconfig >/dev/null
make -s -C busybox-build -j"$(nproc)" CC="$work/musl-gcc" LD="ld -m elf_i386" busybox
busybox-build/busybox --list > applets

# What is on its disk: our few files, and one program under all its names.
list=$work/files
{ echo "dir /dev 755 0 0"; echo "nod /dev/console 600 0 0 c 5 1"
  for d in bin etc home home/you proc sys tmp dev/pts; do echo "dir /$d 755 0 0"; done
  echo "file /bin/busybox $work/busybox-build/busybox 755 0 0"
  while read -r a; do [ "$a" = busybox ] || [ -e "$here/root/bin/$a" ] || echo "slink /bin/$a busybox 777 0 0"; done < applets
  (cd "$here/root" && find . -type f | sort | while read -r f; do case $f in ./bin/*|./init) m=755 ;; *) m=644 ;; esac; echo "file ${f#.} $here/root/${f#./} $m 0 0"; done)
} > "$list"

mkdir -p linux-build
make -s -C linux ARCH=i386 O="$work/linux-build" tinyconfig >/dev/null
cat "$here/linux.config" >> linux-build/.config; echo "CONFIG_INITRAMFS_SOURCE=\"$list\"" >> linux-build/.config
make -s -C linux-build ARCH=i386 olddefconfig >/dev/null
while IFS= read -r l; do case $l in CONFIG_*) grep -qxF "$l" linux-build/.config || { echo "The kernel didn't take $l" >&2; exit 1; } ;; esac; done < "$here/linux.config"
make -s -C linux-build ARCH=i386 -j"$(nproc)" bzImage
cp linux-build/arch/x86/boot/bzImage "$out/linux.bin"
{ echo "The tiny Linux holds these, each built from its makers' source by tiny-linux/build.sh:"; echo "Linux $LINUX_COMMIT, BusyBox $BUSYBOX_COMMIT, musl $MUSL_COMMIT."
  echo "Its saved moment also holds SeaBIOS and the VGA BIOS from v86 (LGPL 3, LGPL 2)."
  for f in linux/COPYING linux/LICENSES/preferred/GPL-2.0 linux/LICENSES/exceptions/Linux-syscall-note busybox/LICENSE musl/COPYRIGHT; do printf '\n\n==== %s\n\n' "$f"; cat "$f"; done
} > "$out/licenses.txt"
ls -l "$out" busybox-build/busybox
