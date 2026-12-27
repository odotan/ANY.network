#!/bin/bash
# Builds OpenCore, which starts macOS for Intel in our engine, from its makers' source.
# Only the app for Intel Macs carries it. On Ubuntu: what firmware.sh needs, and mtools.
#   bash opencore.sh OUT
set -euo pipefail; trap 'echo "$0 stopped at line $LINENO"' ERR
here=$(cd "$(dirname "$0")" && pwd); . "$here/versions.sh"
out=$(mkdir -p "${1:?Say where to put it}" && cd "$1" && pwd)
work=${WORK:-$PWD/opencore-build}; mkdir -p "$work"; cd "$work"
[ -e audk ] || take $AUDK $AUDK_COMMIT audk
[ -e OpenCorePkg ] || take $OPENCORE $OPENCORE_COMMIT OpenCorePkg
cd audk; [ -L OpenCorePkg ] || { rm -rf OpenCorePkg; ln -s ../OpenCorePkg OpenCorePkg; }
git submodule update -q --init --depth 1 --jobs 4 $(git config -f .gitmodules --get-regexp 'path$' | awk '$2 != "OpenCorePkg" { print $2 }')
export WORKSPACE=$PWD PACKAGES_PATH=$PWD PYTHON_COMMAND=python3
say() { "$@" > ../log.txt 2>&1 || { tail -40 ../log.txt; return 1; }; }
say make -C BaseTools -j"$(nproc)"
set +u; . ./edksetup.sh BaseTools > /dev/null; set -u
sed -i '/-std=gnu17/! s/^\(DEFINE GCC_ALL_CC_FLAGS *= *\)\(.*\)-Werror/\1-std=gnu17 \2-Wno-error/' Conf/tools_def.txt # it isn't ready for the C of 2023, which new compilers start with
grep -q '^DEFINE GCC_ALL_CC_FLAGS *= *-std=gnu17' Conf/tools_def.txt
export PATH=$PATH:$PWD/BaseTools/ImageTool:$PWD/BaseTools/MicroTool
say build -a X64 -b RELEASE -t GCC -p OpenCorePkg/OpenCorePkg.dsc -n "$(nproc)"
say env UDK_PATH="$PWD" CC='gcc -std=gnu17' make -C OpenCorePkg/Utilities/ocvalidate
made=$PWD/Build/OpenCorePkg/RELEASE_GCC/X64; check=$PWD/OpenCorePkg/Utilities/ocvalidate/ocvalidate
say iasl -p "$work/any-ec" "$here/any-ec.dsl"

export MTOOLS_SKIP_CHECK=1
disk() { # FILE MAC-MODEL: a small disk with OpenCore on it
  python3 "$here/opencore-settings.py" OpenCorePkg/Docs/Sample.plist "$work/config.plist" "$2"
  "$check" "$work/config.plist"
  rm -f "$out/$1"; truncate -s 16M "$out/$1"
  mformat -i "$out/$1" -v ANYOS -N 0a0f0505 ::
  mmd -i "$out/$1" ::EFI ::EFI/BOOT ::EFI/OC ::EFI/OC/ACPI ::EFI/OC/Drivers
  mcopy -i "$out/$1" "$made/Bootstrap.efi" ::EFI/BOOT/BOOTX64.EFI
  mcopy -i "$out/$1" "$made/OpenCore.efi" "$work/config.plist" ::EFI/OC/
  mcopy -i "$out/$1" "$made/OpenRuntime.efi" "$made/OpenHfsPlus.efi" ::EFI/OC/Drivers/
  mcopy -i "$out/$1" "$work/any-ec.aml" ::EFI/OC/ACPI/
  # or it lists itself as a system to start
  printf Disabled > "$work/.contentVisibility"; for d in BOOT OC; do mcopy -i "$out/$1" "$work/.contentVisibility" ::EFI/$d/; done
}
disk any-opencore.img iMac20,1       # Catalina 10.15.6 to Tahoe 26
disk any-opencore-old.img iMac19,1   # Mojave 10.14
cp OpenCorePkg/LICENSE.txt "$out/any-opencore-license.txt"
ls -l "$out"
