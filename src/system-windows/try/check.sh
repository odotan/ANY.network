#!/bin/bash
# Runs inside the started system, only when a test hands it in (see ../../system-mac/system/test/start.py, which
# types on the keyboard and takes the pictures that this asks for). It looks whether the desktop is there and
# uses it the way a person would: Start, Files, a Windows program, an installer, and what the installer put in Start.
say() { echo "ANY-CHECK $*" | tee /dev/console /dev/ttyS0 /dev/ttyAMA0 2>/dev/null; }
# As the person, inside their running desktop: with everything the desktop itself was started with, and under the
# guards (SELinux) that hold for it. A service's own are stricter, and 32-bit Windows programs don't open under those.
as() { local p; p=$(pgrep -x any-shell | head -1); mapfile -d '' -t env <"/proc/$p/environ"; runcon "$(tr -d '\0' <"/proc/$p/attr/current")" runuser -u any -- env -i "${env[@]}" "$@"; }
S=${SETTLE:-20}; home=/var/home/any; me=$0
for i in $(seq 60); do pgrep -x any-shell >/dev/null && pgrep -x kwin_wayland >/dev/null && break; sleep 2; done
. /usr/lib/os-release; say "system $PRETTY_NAME, Linux $(uname -r) on $(uname -m)"
pgrep -x kwin_wayland >/dev/null && say "ok windows" || say "NO windows"
pgrep -x any-shell >/dev/null && say "ok desktop" || say "NO desktop"
why() {
  for p in $(coredumpctl --no-pager -q list 2>/dev/null | awk 'NR>1{print $(NF-1)}' | sort -u | head -3); do coredumpctl --no-pager -q info -1 "$p" 2>/dev/null | grep -A24 -m1 'Stack trace' | cut -c1-170 | while read -r l; do say "why $l"; done; done
  journalctl -b --no-pager -o cat -t any-os | head -30 | cut -c1-220 | while read -r l; do say "session $l"; done
}
if ! pgrep -x any-shell >/dev/null; then why; say end; sleep 3; systemctl poweroff; exit; fi

[ "$(blockdev --getro /dev/nvme0n1)" = 1 ] && say "ok the computer's own disk is closed for writing" || say "NO the computer's own disk is open for writing"
sleep $((S * 2)); say "picture 1-desktop"; sleep 5
say "press alt+f4"; sleep 3; say "press meta_l"; sleep $((S / 4)); say "picture 2-start"; sleep 5
say "write files"; sleep $((S / 4)); say "press ret"; sleep "$S"; say "picture 3-files"; sleep 5; say "press alt+f4"; sleep 3

if [ "$(uname -m)" = x86_64 ]; then      # on ARM this is tried before the disk is made: here it would take an hour
  say "wine $(wine --version)"; get=$home/Downloads; mkdir -p "$get"; sed '1,/^__FILES__$/d' "$me" | base64 -d | tar xz -C "$get"; chown -R any: "$get"
  try() { local t=$SECONDS; as timeout 120 open-windows-program "$@" >/tmp/w.log 2>&1; local c=$?; echo "$((SECONDS - t)) seconds"; return $c; }
  t=$(try "$get/hello.exe" quiet) && say "ok Windows program, first time $t" || { say "NO Windows program, $t"; say "picture x-windows-program"; tail -6 /tmp/w.log | while read -r l; do say "  $l"; done; }
  t=$(try "$get/setup.exe" /S); drive=$home/.local/share/windows-programs/drive_c; [ -e "$drive/Program Files/Hello Test/hello.exe" ] && say "ok Windows installer, $t" || say "NO Windows installer, $t"
  for i in $(seq 15); do found=$(find "$home/.local/share/applications" -name 'Hello Test.desktop' 2>/dev/null | head -1); [ -n "$found" ] && break; sleep 2; done
  [ -n "$found" ] && say "ok it is in the list of apps after $((i * 2)) seconds" || say "NO it isn't in the list of apps"
  sleep 5; say "press meta_l"; sleep 4; say "write hello"; sleep 4; say "picture 4-start-finds-it"; sleep 4; say "press ret"; sleep 4; say "picture 4b-question"; sleep 4; say "press ret"; sleep 12      # Enter opens it, Enter again says yes to the question
  pgrep -f 'Hello Test.hello.exe' >/dev/null && say "ok opened from Start" || say "NO not opened from Start"; say "picture 5-windows-program"; sleep 5
fi
if [ "$(uname -m)" = x86_64 ]; then      # programs made with .NET need Mono, which Wine has to find in the system
  mkdir -p /var/home/any/.m; chown any: /var/home/any/.m
  as env WINEPREFIX=/var/home/any/.m WINEDLLOVERRIDES=appwiz.cpl= WINEDEBUG=-all,+mscoree,err+msi timeout 90 wine wineboot --init >/tmp/m.log 2>&1
  grep -q 'mono runtime is at' /tmp/m.log && ! grep -q 'not found\|failed' /tmp/m.log && say "ok Mono" || { say "Mono isn't found"; { ls -ldZ /usr/share/wine /usr/share/wine/mono /usr/share/wine/mono/*; rpm -q wine-mono; grep mscoree /tmp/m.log | cut -c1-200; } 2>&1 | head -24 | while read -r l; do say "mono $l"; done; }
fi
(as gnome-text-editor >/dev/null 2>&1 &); sleep "$S"; pgrep -f gnome-text-editor >/dev/null && say "ok Linux app" || say "NO Linux app"; say "picture 6-linux-app"; sleep 5
say "press meta_l+tab"; sleep $((S / 2)); say "picture 7-all-windows"; sleep 5
say "disk $(df -h --output=used,avail /sysroot | tail -1), memory $(free -h | awk 'NR==2{print $3 " of " $2}')"
say "failed units: $(systemctl --failed --plain --no-legend | awk '{print $1}' | paste -sd ' ')"
say "stopped by itself: $(coredumpctl --no-pager -q list 2>/dev/null | awk 'NR>1{print $(NF-1)}' | sort | uniq -c | paste -sd ' ')"
why
say "end"; sleep 3; systemctl poweroff; exit
__FILES__
