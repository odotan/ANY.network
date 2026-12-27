#!/bin/bash
# Opens the two small Windows programs without a screen, as a person's first ones: programs.sh FOLDER
set -u; export HOME=/tmp/home; mkdir -p $HOME; log=$HOME/.local/state/windows-programs/last.log
fail() { echo "NO $1"; tail -40 "$log"; [ "$(uname -m)" != aarch64 ] || bash "$(dirname "$0")/arm-why.sh"; exit 1; }
time timeout 600 open-windows-program "$1/hello.exe" quiet || fail "Windows program"
time timeout 600 open-windows-program "$1/setup.exe" /S || fail "Windows installer"
find $HOME -name hello.exe | grep . || fail "installed program"
time timeout 600 open-windows-program "$(find $HOME -name hello.exe | head -1)" quiet || fail "installed program opened"
ls $HOME/.local/share/windows-programs/drive_c/windows/mono $HOME/.local/share/windows-programs/drive_c/windows/system32/gecko 2>&1 | head; echo "ok Windows programs"
