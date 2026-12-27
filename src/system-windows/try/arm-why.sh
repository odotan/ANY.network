#!/bin/bash
# When the test program doesn't open on ARM: tries the ways FEX and Wine can find each other, and shows which one works.
r=/usr/share/windows-programs/intel; w=$r/usr/bin; fex=$(command -v FEX); n=0
try() { n=$((n+1)); echo "== $1"; shift; export WINEPREFIX=/tmp/why$n; mkdir -p $WINEPREFIX; timeout 120 env "$@" 2>&1 | grep -v fixme | cut -c1-220 | tail -"${LINES_:-4}"; ls $WINEPREFIX/drive_c/windows/system32 2>/dev/null | wc -l; }
getconf PAGESIZE; find $r -name kernel32.dll -o -name 'ntdll.so' -o -name 'wine64*' -o -name 'wineserver*' | xargs ls -ld; ls -l $r/usr/lib64/wine* $r/etc/alternatives 2>&1 | head -40
export FEX_ROOTFS=$r WINEDEBUG=-all,err+all
try "as it is" $fex $w/wine wineboot --init
try "told where the parts are" WINEDLLPATH=$r/usr/lib64/wine WINESERVER=$w/wineserver $fex $w/wine wineboot --init
try "by the inside path" $fex /usr/bin/wine wineboot --init
try "without a root" FEX_ROOTFS= $fex $r/usr/lib64/ld-linux-x86-64.so.2 --library-path $r/usr/lib64 $w/wine64 wineboot --init
LINES_=40 try "in detail" WINEDEBUG=+module,+file,+loaddll $fex $w/wine wineboot --init
