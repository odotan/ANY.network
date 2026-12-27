#!/bin/bash
# Opens the two small Windows programs without a screen, as a person's first ones: programs.sh FOLDER
set -u; export HOME=/tmp/home; mkdir -p $HOME; log=$HOME/.local/state/windows-programs/last.log
fail() { echo "NO $1"; tail -40 "$log"; [ "$(uname -m)" != aarch64 ] || bash "$(dirname "$0")/arm-why.sh"; exit 1; }
export WINEPREFIX=/tmp/ask; mkdir -p $WINEPREFIX; WINEDEBUG=+appwizcpl,+mscoree,+mshtml timeout 300 wine wineboot --init >/tmp/ask.log 2>&1; grep -i 'mono\|gecko\|addon' /tmp/ask.log | cut -c1-220 | head -20; unset WINEPREFIX
time timeout 600 open-windows-program "$1/hello.exe" quiet || fail "Windows program"
time timeout 600 open-windows-program "$1/setup.exe" /S || fail "Windows installer"
find $HOME -name hello.exe | grep . || fail "installed program"
time timeout 600 open-windows-program "$(find $HOME -name hello.exe | head -1)" quiet || fail "installed program opened"
wine cmd /c set 2>/dev/null | tr -d '\r' | grep -a '^WINE'; ls -ld /usr/lib64/wine* /usr/share/wine /usr/lib64/share 2>&1
ls $HOME/.local/share/windows-programs/drive_c/windows/mono $HOME/.local/share/windows-programs/drive_c/windows/system32/gecko 2>&1 | head; echo "ok Windows programs"
