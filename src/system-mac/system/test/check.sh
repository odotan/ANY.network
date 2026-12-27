#!/bin/bash
# Runs inside the started system, only when a test hands it in (see start.py). It looks whether the desktop
# is there, uses it the way a person would, with the keyboard, and says what it saw.
say() { echo "ANY-CHECK $*" | tee /dev/console /dev/ttyS0 /dev/ttyAMA0 2>/dev/null; true; }
# As the person, inside their running desktop: with everything the desktop itself was started with
as() { mapfile -d '' -t env <"/proc/$(pgrep -x any-shell | head -1)/environ"; runuser -u any -- env -i "${env[@]}" "$@"; }
S=${SETTLE:-20}; home=/var/home/any
for i in $(seq 60); do pgrep -x any-shell >/dev/null && pgrep -x kwin_wayland >/dev/null && break; sleep 2; done
. /usr/lib/os-release; say "system $PRETTY_NAME, Linux $(uname -r) on $(uname -m)"
pgrep -x kwin_wayland >/dev/null && say "ok windows" || say "NO windows"
pgrep -x any-shell >/dev/null && say "ok desktop" || say "NO desktop"
if ! pgrep -x any-shell >/dev/null; then      # say why, as far as the system knows
  say "why versions $(rpm -q kwin kwin-libs qt6-qtbase qt6-qtwebengine layer-shell-qt mesa-dri-drivers plasma-integration | tr '\n' ' ')"
  journalctl -b --no-pager -o short-monotonic _UID=1000 | grep -vE '#[0-9]+ |Stack trace|ELF object|Module |dbus|Listening|Reached|Created slice' | cut -c1-230 | head -60 | while read -r l; do say "why $l"; done
  coredumpctl --no-pager --no-legend list 2>/dev/null | head -5 | while read -r l; do say "why core $l"; done
  for x in kwin_wayland any-shell; do coredumpctl --no-pager info -1 "$x" 2>/dev/null | sed -n '/Stack trace of thread/,/^$/p' | head -34 | while read -r l; do say "why $x $l"; done; done
  ls -l /dev/dri /home/any /etc/skel/.config 2>&1 | head -20 | while read -r l; do say "why $l"; done
  say end; sleep 3; systemctl poweroff; exit
fi
[ "$(blockdev --getro /dev/nvme0n1)" = 1 ] && say "ok the computer's own disk is closed for writing" || say "NO the computer's own disk is open for writing"
dd if=/dev/zero of=/dev/nvme0n1 bs=4096 count=1 seek=9 conv=fsync 2>/dev/null && say "NO wrote to the computer's own disk"
[ -d /sys/firmware/efi/efivars ] && [ -n "$(ls /sys/firmware/efi/efivars 2>/dev/null)" ] && say "NO start-up memory is open" || say "ok start-up memory is closed"
say "started from $(lsblk -no PKNAME,TRAN "$(findmnt -no SOURCE /sysroot)" | head -1), $(tr ' ' '\n' </proc/cmdline | grep any.stick)"
sleep $((S * 2)); say "picture 1-desktop"; sleep 5
[ -d "$home/Documents" ] && say "ok folders" || say "NO folders"
say "press meta_l+w"; sleep 3
say "press meta_l+spc"; sleep $((S / 4)); say "write files"; sleep $((S / 4)); say "picture 2-find"; sleep 4; say "press ret"; sleep "$S"
say "press meta_l+spc"; sleep $((S / 4)); say "write calculator"; sleep $((S / 4)); say "press ret"; sleep "$S"; say "write 128"; sleep 3; say "picture 3-apps"; sleep 5
(as gnome-text-editor >/dev/null 2>&1 &); sleep "$S"; pgrep -f gnome-text-editor >/dev/null && say "ok Linux app" || say "NO Linux app"; say "picture 4-linux-app"; sleep 5
(as firefox about:blank >/dev/null 2>&1 &); sleep $((S * 2)); pgrep -f firefox >/dev/null && say "ok Firefox" || { say "NO Firefox"; coredumpctl --no-pager info -1 firefox 2>/dev/null | grep -E "Signal:|#[0-9] " | head -12 | while read -r l; do say "why $l"; done; }; say "picture 5-firefox"; sleep 5
say "press f3"; sleep $((S / 2)); say "picture 6-overview"; sleep 5; say "press esc"; sleep 3
say "disk $(df -h --output=used,avail /sysroot | tail -1), memory $(free -h | awk 'NR==2{print $3 " of " $2}')"
as gdbus call --session -d org.freedesktop.portal.Desktop -o /org/freedesktop/portal/desktop -m org.freedesktop.portal.Settings.Read org.gnome.desktop.wm.preferences button-layout 2>&1 | grep -q "close,min" && say "ok lights at the left" || say "lights at the left: not read"
bootc status >/dev/null 2>&1 && say "ok updates that can be undone" || say "NO updates that can be undone"
say "failed units: $(systemctl --failed --plain --no-legend | awk '{print $1}' | paste -sd ' ')"
journalctl -b --no-pager -p err -o cat | grep -vE '^ *#|^$' | sort | uniq -c | sort -rn | head -12 | while read -r l; do say "err $l"; done
journalctl -b --no-pager -o cat _COMM=kwin_wayland + _COMM=any-shell | tail -12 | while read -r l; do say "log $l"; done
say "end"; sleep 3; systemctl poweroff
