#!/bin/bash
# pack.sh FOLDER: the start-up test of ANY OS with this style's own list of things to try, and the two Windows programs in it.
set -eu
here="$(dirname "$(readlink -f "$0")")"; mkdir -p "$1"
cp "$here/../../system-mac/system/test/start.py" "$1/start.py"
{ cat "$here/check.sh"; tar cz -C "$here" hello.exe setup.exe | base64; } >"$1/check.sh"
