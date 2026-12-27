#!/bin/bash
# Opens the two small Windows programs without a screen, as a person's first ones: programs.sh FOLDER
set -u; export HOME=/tmp/home; mkdir -p $HOME; log=$HOME/.local/state/windows-programs/last.log
fail() { echo "NO $1"; tail -40 "$log"; [ "$(uname -m)" != aarch64 ] || bash "$(dirname "$0")/arm-why.sh"; exit 1; }
time timeout 600 open-windows-program "$1/hello.exe" quiet || fail "Windows program"
if [ "$(uname -m)" = aarch64 ]; then      # there 32-bit programs, and so most installers, don't open yet: say it when that changes
  ANY_TRY=1 timeout 120 open-windows-program "$1/hello32.exe" quiet && echo "32-bit programs open now: take the message out" || echo "32-bit programs still don't open"
else
  timeout 120 open-windows-program "$1/hello32.exe" quiet || fail "32-bit Windows program"
  time timeout 600 open-windows-program "$1/setup.exe" /S || fail "Windows installer"
  installed=$(find $HOME -name hello.exe | head -1); [ -n "$installed" ] && timeout 600 open-windows-program "$installed" quiet || fail "installed program"
fi
ls $HOME/.local/share/windows-programs/drive_c/windows/mono $HOME/.local/share/windows-programs/drive_c/windows/system32/gecko 2>&1 | head; echo "ok Windows programs"
