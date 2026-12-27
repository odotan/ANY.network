#!/bin/bash
# When the test program doesn't open on ARM: tries the ways FEX and Wine can find each other, and shows which one works.
r=/usr/share/windows-programs/intel; w=$r/usr/bin; fex=$(command -v FEX); n=0
try() { n=$((n+1)); echo "== $1"; shift; export WINEPREFIX=/tmp/why$n; mkdir -p $WINEPREFIX; timeout 120 env "$@" 2>&1 | grep -v fixme | cut -c1-220 | tail -"${LINES_:-4}"; ls $WINEPREFIX/drive_c/windows/system32 2>/dev/null | wc -l; }
getconf PAGESIZE; ls $r/usr/lib64/wine; ls $r/usr/lib64/wine/x86_64-windows | wc -l; ls -l $r/usr/lib64/wine/x86_64-windows/kernel32.dll; ls -ld /usr/lib64/wine /usr/lib/wine /usr/share/wine 2>&1
export FEX_ROOTFS=$r WINEDEBUG=-all,err+all
try "as it is" $fex $w/wine wineboot --init
try "told where the parts are" WINEDLLPATH=$r/usr/lib64/wine WINESERVER=$w/wineserver $fex $w/wine wineboot --init
try "by the inside path" $fex /usr/bin/wine wineboot --init
try "without a root" FEX_ROOTFS= $fex $r/usr/lib64/ld-linux-x86-64.so.2 --library-path $r/usr/lib64 $w/wine64 wineboot --init
LINES_=40 try "in detail" WINEDEBUG=+module,+file,+loaddll $fex $w/wine wineboot --init
