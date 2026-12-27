#!/bin/bash
# Runs inside the started system, only when a test hands it in (see start.py). It looks whether the
# desktop is there, opens a Windows program and an installer as the person would, and says what it saw.
say() { echo "ANY-CHECK $*" | tee /dev/console /dev/ttyS0 /dev/ttyAMA0 2>/dev/null; }
# As the person, inside their running desktop: with everything the desktop itself was started with
as() { mapfile -d '' -t env <"/proc/$(pgrep -x any-shell | head -1)/environ"; runuser -u friend -- env -i "${env[@]}" "$@"; }
here=$(dirname "$0")
for i in $(seq 45); do pgrep -x any-shell >/dev/null && pgrep -x kwin_wayland >/dev/null && break; sleep 2; done
. /usr/lib/os-release; say "system $PRETTY_NAME, Linux $(uname -r) on $(uname -m)"
pgrep -x kwin_wayland >/dev/null && say "ok windows" || say "NO windows"
pgrep -x any-shell >/dev/null && say "ok desktop" || say "NO desktop"
sleep "${SETTLE:-25}"; say "picture desktop"; sleep 6
[ -n "$(pgrep -x any-shell)" ] || { say "NO desktop left to try programs in"; set -- none; }
say "failed units: $(systemctl --failed --plain --no-legend | awk '{print $1}' | paste -sd ' ')"
say "disk $(df -h --output=used,avail /sysroot | tail -1)"
if [ "${1:-}" != none ] && [ -e "$here/hello.exe" ] && command -v wine >/dev/null; then
  say "wine $(wine --version)"
  mkdir -p /var/home/friend/Downloads; cp "$here"/hello.exe "$here"/setup.exe /var/home/friend/Downloads/; chown -R friend: /var/home/friend/Downloads
  as open-windows-program /var/home/friend/Downloads/hello.exe quiet >/tmp/w.log 2>&1 && say "ok Windows program" || { say "NO Windows program"; tail -5 /tmp/w.log | while read -r l; do say "  $l"; done; }
  as open-windows-program /var/home/friend/Downloads/setup.exe /S >/tmp/w.log 2>&1; sleep 4
  ls /var/home/friend/.local/share/applications/wine/Programs/*/*.desktop >/dev/null 2>&1 && say "ok Windows installer" || say "NO Windows installer"
  (as open-windows-program /var/home/friend/Downloads/hello.exe >/dev/null 2>&1 &) ; sleep 12; say "picture program"; sleep 6
fi
if coredumpctl --no-pager -q list >/dev/null 2>&1; then
  say "stopped: $(coredumpctl --no-pager -q list | awk 'NR>1{print $(NF-1)}' | sort | uniq -c | paste -sd ' ')"
  for p in $(coredumpctl --no-pager -q list | awk 'NR>1{print $(NF-1)}' | sort -u | head -3); do coredumpctl --no-pager -q info "$p" 2>/dev/null | grep -A28 -m1 'Stack trace' | cut -c1-170 | while read -r l; do say "trace $l"; done; done
fi
journalctl -b --no-pager -o cat -t any-os | head -45 | cut -c1-240 | while read -r l; do say "session $l"; done
journalctl -b --no-pager -p err -o cat | grep -v '^ *#[0-9]\|Stack trace' | cut -c1-200 | sort | uniq -c | sort -rn | head -14 | while read -r l; do say "err $l"; done
say "end"; sleep 3; systemctl poweroff
