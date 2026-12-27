#!/bin/bash
# Builds the engine for the computer it runs on (Windows in MSYS2, UCRT64 or on ARM CLANGARM64, a Mac, or
# Linux): QEMU with our changes in patches/, and libtpms inside it.
#   bash qemu.sh OUT : OUT becomes the folder qemu/ that goes beside the program.
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
here=$(cd "$(dirname "$0")" && pwd); . "$here/versions.sh"
out=$(mkdir -p "${1:?Say where to put it}" && cd "$1" && pwd)
work=${WORK:-$PWD/engine-build}; mkdir -p "$work"; cd "$work"; work=$PWD
add=; flags=
jobs=$(getconf _NPROCESSORS_ONLN 2>/dev/null || nproc)

case $(uname -s) in
  Darwin) host=mac; own="--enable-hvf --enable-pvg --enable-coreaudio --enable-bzip2"; export MACOSX_DEPLOYMENT_TARGET=${MACOSX_DEPLOYMENT_TARGET:-13.0}
          ssl=$(brew --prefix openssl@3); flags="CPPFLAGS=-I$ssl/include LDFLAGS=-L$ssl/lib"
          export PKG_CONFIG_PATH="$ssl/lib/pkgconfig:${PKG_CONFIG_PATH:-}" ;;
  Linux)  host=linux; own="--enable-kvm --enable-pa" ;;
  *)      host=windows; own="--enable-whpx --enable-dsound"; cp "$here/windows.h" .; add="-include $work/windows.h" ;;
esac

[ -e libtpms ] || { take $LIBTPMS $LIBTPMS_COMMIT libtpms; git -C libtpms apply "$here"/patches/libtpms/*.patch; }
if [ ! -e deps/lib/libtpms.a ]; then (cd libtpms
  ./autogen.sh --prefix="$work/deps" --with-openssl --without-tpm1 --disable-shared --enable-static CFLAGS="-O2 -Wno-error $add" $flags >/dev/null
  make -s -C src -j"$jobs" && make -s install); fi

[ -e qemu ] || { take $QEMU $QEMU_COMMIT qemu; git -C qemu apply "$here"/patches/qemu/*.patch; }
mkdir -p build && cd build
export PKG_CONFIG_PATH="$work/deps/lib/pkgconfig:${PKG_CONFIG_PATH:-}"
../qemu/configure --prefix=/qemu --target-list=x86_64-softmmu,aarch64-softmmu --without-default-features --disable-docs --disable-install-blobs \
  --enable-system --enable-tools --enable-tcg --enable-fdt=internal --enable-pixman --enable-slirp --enable-tpm --enable-vnc --enable-vnc-jpeg --enable-png \
  --enable-spice-protocol --enable-zstd --enable-dmg --disable-werror $own
x=; [ $host != windows ] || x=.exe
ninja qemu-system-x86_64$x qemu-system-aarch64$x qemu-img$x

mkdir -p "$out/share"
cp qemu-system-x86_64$x qemu-system-aarch64$x qemu-img$x "$out/"
cp ../qemu/COPYING "$out/share/qemu-license.txt"; cp ../libtpms/LICENSE "$out/share/libtpms-license.txt"
for f in vgabios-stdvga.bin vgabios-ramfb.bin vgabios-virtio.bin kvmvapic.bin efi-virtio.rom efi-e1000e.rom; do cp ../qemu/pc-bios/$f "$out/share/"; done
mkdir -p "$out/share/keymaps"; cp ../qemu/pc-bios/keymaps/en-us "$out/share/keymaps/"
bash "$here/carry-$host.sh" "$out"
"$out/qemu-system-x86_64$x" --version
