#!/bin/bash
# When the test program doesn't open on ARM: tries the ways FEX and Wine can find each other, and shows which one works.
r=/usr/share/windows-programs/intel; w=$r/usr/bin; fex=$(command -v FEX); n=0
try() { n=$((n+1)); echo "== $1"; shift; export WINEPREFIX=/tmp/why$n; mkdir -p $WINEPREFIX; timeout 100 env "$@" >/tmp/why$n.log 2>&1; echo "   ended with $?, $(ls $WINEPREFIX/drive_c/windows/system32 2>/dev/null | wc -l) files in system32"; grep -v fixme /tmp/why$n.log | cut -c1-200 | tail -3; }
export FEX_ROOTFS=$r WINEDEBUG=-all,err+all
ls -l /usr/bin/wine /usr/lib/binfmt.d /proc/sys/fs/binfmt_misc 2>&1 | head -20; rpm -q fex-emu
try "in detail" WINEDEBUG=+process,+module,+server,+environ $fex $w/wine wineboot --init
grep -v '^0024' /tmp/why1.log | cut -c1-260 | head -60; echo ...; grep -i 'wineboot\|bootstrap\|exec\|DLLDIR\|DATADIR' /tmp/why1.log | cut -c1-300 | head -30
try "asked to begin from nothing" WINEBOOTSTRAPMODE=1 $fex $w/wine wineboot --init
try "the inner loader" $fex $r/usr/lib64/wine-wow64/wine/x86_64-unix/wine wineboot --init
try "told where the parts are" WINEDLLPATH=$r/usr/lib64/wine-wow64/wine WINESERVER=$w/wineserver $fex $w/wine wineboot --init
try "a plain x86 program that starts another" $fex $r/usr/bin/bash -c 'echo outer $(uname -m); /usr/bin/bash -c "echo inner \$(uname -m)"; ls -l /proc/self/exe'
mkdir -p /proc/sys/fs/binfmt_misc; mountpoint -q /proc/sys/fs/binfmt_misc || mount -t binfmt_misc none /proc/sys/fs/binfmt_misc
for c in /usr/lib/binfmt.d/*[Ff][Ee][Xx]*; do echo "register $c"; grep -v '^#' "$c" | while read -r l; do [ -z "$l" ] || printf '%s' "$l" > /proc/sys/fs/binfmt_misc/register; done; done; ls /proc/sys/fs/binfmt_misc
try "with the kernel's help" $fex $w/wine wineboot --init
try "with the kernel's help, straight" $w/wine wineboot --init
