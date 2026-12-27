#!/bin/bash
say() { echo "ANY-CHECK $*" | tee /dev/console /dev/ttyS0 2>/dev/null; }
id p >/dev/null 2>&1 || useradd -m p; h=$(getent passwd p | cut -d: -f6); sed '1,/^__FILES__$/d' "$0" | base64 -d | tar xz -C "$h"; chown -R p: "$h"
say "Linux $(uname -r), $(getenforce)"; for c in MODIFY_LDT IA32_EMULATION X86_X32 X86_16BIT NTSYNC; do say "config $(grep "$c" /usr/lib/modules/$(uname -r)/config | paste -sd ' ')"; done; say "$(sysctl vm.mmap_min_addr kernel.yama.ptrace_scope 2>&1 | paste -sd ' '), ntsync $(ls -l /dev/ntsync 2>&1)"
Xvfb :9 -screen 0 1280x800x24 >/dev/null 2>&1 & sleep 3
as() { runuser -u p -- env HOME="$h" DISPLAY=:9 "$@"; }
go() { local n=$1; shift; as WINEPREFIX="$h/$n" "$@" timeout 90 open-windows-program "$h/hello32.exe" quiet >"/tmp/$n.log" 2>&1; say "$n: ended with $?"; grep -v fixme "/tmp/$n.log" | cut -c1-200 | tail -5 | while read -r l; do say "  $l"; done; }
as open-windows-program "$h/hello.exe" quiet >/tmp/64.log 2>&1; say "64-bit: ended with $?"
go first ANY_DRIVE="$h/first"
say "guards: $(ausearch -m avc,seccomp -ts boot 2>/dev/null | grep -o 'denied.*' | sort | uniq -c | head -8 | cut -c1-230 | paste -sd '|')"; journalctl -b --no-pager -o cat | grep -i 'avc:\|segfault\|trap ' | cut -c1-240 | sort -u | head -12 | while read -r l; do say "log $l"; done
as ANY_DRIVE="$h/first" WINEDEBUG=+module,+process,+seh timeout 60 open-windows-program "$h/hello32.exe" quiet >/tmp/d.log 2>&1; grep -i 'err:\|warn:\|exception\|status\|wow64' /tmp/d.log | cut -c1-220 | head -40 | while read -r l; do say "d $l"; done
setenforce 0; go guards-off ANY_DRIVE="$h/off"
rm -f /dev/ntsync; go no-ntsync ANY_DRIVE="$h/nosync"
as ANY_DRIVE="$h/off" timeout 90 open-windows-program "$h/setup.exe" /S; say "installer: ended with $?, $(find "$h" -path '*Hello Test/hello.exe' | wc -l) installed"
say end; sleep 3; systemctl poweroff; exit
__FILES__
