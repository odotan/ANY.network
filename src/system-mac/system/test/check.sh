#!/bin/bash
# Runs inside the started system, only when a test hands it in (see start.py). It looks whether the desktop
# is there, uses it the way a person would, with the keyboard, and says what it saw.
say() { echo "ANY-CHECK $*" | tee /dev/console /dev/ttyS0 /dev/ttyAMA0 2>/dev/null; }
# As the person, inside their running desktop: with everything the desktop itself was started with
as() { mapfile -d '' -t env <"/proc/$(pgrep -x any-shell | head -1)/environ"; runuser -u any -- env -i "${env[@]}" "$@"; }
S=${SETTLE:-20}; home=/var/home/any
for i in $(seq 150); do pgrep -x any-shell >/dev/null && pgrep -x kwin_wayland >/dev/null && break; sleep 2; done
. /usr/lib/os-release; say "system $PRETTY_NAME, Linux $(uname -r) on $(uname -m)"
pgrep -x kwin_wayland >/dev/null && say "ok windows" || say "NO windows"
pgrep -x any-shell >/dev/null && say "ok desktop" || say "NO desktop"
sleep $((S * 2)); say "picture 1-desktop"; sleep 5
[ -d "$home/Documents" ] && say "ok folders" || say "NO folders"
say "press meta_l+w"; sleep 3
say "press meta_l+spc"; sleep $((S / 4)); say "write files"; sleep $((S / 4)); say "picture 2-find"; sleep 4; say "press ret"; sleep "$S"
say "press meta_l+spc"; sleep $((S / 4)); say "write calculator"; sleep $((S / 4)); say "press ret"; sleep "$S"; say "write 128"; sleep 3; say "picture 3-apps"; sleep 5
(as gnome-text-editor >/dev/null 2>&1 &); sleep "$S"; pgrep -f gnome-text-editor >/dev/null && say "ok Linux app" || say "NO Linux app"; say "picture 4-linux-app"; sleep 5
(as firefox about:blank >/dev/null 2>&1 &); sleep $((S * 2)); pgrep -f firefox >/dev/null && say "ok Firefox" || say "NO Firefox"; say "picture 5-firefox"; sleep 5
say "press f3"; sleep $((S / 2)); say "picture 6-overview"; sleep 5; say "press esc"; sleep 3
say "disk $(df -h --output=used,avail /sysroot | tail -1), memory $(free -h | awk 'NR==2{print $3 " of " $2}')"
as gdbus call --session -d org.freedesktop.portal.Desktop -o /org/freedesktop/portal/desktop -m org.freedesktop.portal.Settings.Read org.gnome.desktop.wm.preferences button-layout 2>&1 | grep -q "close,min" && say "ok lights at the left" || say "lights at the left: not read"
bootc status >/dev/null 2>&1 && say "ok updates that can be undone" || say "NO updates that can be undone"
say "failed units: $(systemctl --failed --plain --no-legend | awk '{print $1}' | paste -sd ' ')"
journalctl -b --no-pager -p err -o cat | sort | uniq -c | sort -rn | head -12 | while read -r l; do say "err $l"; done
journalctl -b --no-pager -o cat _COMM=kwin_wayland + _COMM=any-shell | tail -12 | while read -r l; do say "log $l"; done
say "end"; sleep 3; systemctl poweroff
