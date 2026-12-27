#!/bin/bash
say() { echo "ANY-CHECK $*" | tee /dev/console /dev/ttyS0 2>/dev/null; }
id p >/dev/null 2>&1 || useradd -m p; h=$(getent passwd p | cut -d: -f6); sed '1,/^__FILES__$/d' "$0" | base64 -d | tar xz -C "$h"; chown -R p: "$h"
say "Linux $(uname -r), $(getenforce)"; for c in MODIFY_LDT IA32_EMULATION X86_X32 X86_16BIT NTSYNC; do say "config $(grep "$c" /usr/lib/modules/$(uname -r)/config | paste -sd ' ')"; done; say "$(sysctl vm.mmap_min_addr kernel.yama.ptrace_scope 2>&1 | paste -sd ' '), ntsync $(ls -l /dev/ntsync 2>&1)"
Xvfb :9 -screen 0 1280x800x24 >/dev/null 2>&1 & sleep 3
# As a person who signed in, under the guards that hold for people. A service's own are stricter.
as() { runcon unconfined_u:unconfined_r:unconfined_t:s0-s0:c0.c1023 runuser -u p -- env HOME="$h" DISPLAY=:9 "$@"; }
try() { local n=$1; shift; as timeout 90 "$@" >/tmp/t.log 2>&1; local c=$?; say "$n: ended with $c"; [ $c = 0 ] || grep -v fixme /tmp/t.log | cut -c1-200 | tail -6 | while read -r l; do say "  $l"; done; return $c; }
say "as $(as id -Z)"
as env WINEPREFIX="$h/m" WINEDLLOVERRIDES=appwiz.cpl= WINEDEBUG=-all,+mscoree timeout 90 wine wineboot --init >/tmp/m.log 2>&1; say "Mono: $(grep -c 'installing support' /tmp/m.log) found, $(grep -c 'failed\|appwiz' /tmp/m.log) failed"
try 64-bit open-windows-program "$h/hello.exe" quiet && say "ok 64-bit" || say "NO 64-bit"
try 32-bit open-windows-program "$h/hello32.exe" quiet && say "ok 32-bit" || say "NO 32-bit"
try installer open-windows-program "$h/setup.exe" /S; [ -n "$(find "$h" -path '*Hello Test/hello.exe')" ] && say "ok installer" || say "NO installer"
sleep 5; say "in the list of apps: $(find "$h/.local/share/applications" -name '*.desktop' | grep -v wine-extension | head -4 | paste -sd '|')"
head -c 300 /dev/urandom >"$h/bad.exe"; chown p: "$h/bad.exe"; (as open-windows-program "$h/bad.exe" >/tmp/z.log 2>&1 &); sleep 6; say "message: $(pgrep -a zenity | cut -c1-80), $(tail -2 /tmp/z.log | paste -sd ' ')"; say "picture message"; sleep 4
journalctl -b --no-pager -o cat | grep -i 'denied.*execm\|segfault' | cut -c1-300 | sort -u | head -5 | while read -r l; do say "log $l"; done
say end; sleep 3; systemctl poweroff; exit
__FILES__
