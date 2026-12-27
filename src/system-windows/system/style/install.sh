#!/usr/bin/env bash
# Puts this style into a system image that already has ANY OS's any-shell: install.sh [ROOT].
# The frame is built apart: cmake -S frame -B BUILD && cmake --build BUILD && cmake --install BUILD
set -eu
here="$(dirname "$(readlink -f "$0")")"; root="${1:-}"; to="$root/usr/share/any-os/start"
mkdir -p "$to"
cp -r "$here/../../desktop" "$here/real" "$here/session" "$to/"
install -Dm755 "$here/session/any-start-session" "$root/usr/bin/any-start-session"
install -Dm644 "$here/session/any-os-start.desktop" "$root/usr/share/wayland-sessions/any-os-start.desktop"
chmod 755 "$to/session/any-start-inside"
