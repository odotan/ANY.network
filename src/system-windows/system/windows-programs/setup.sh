#!/usr/bin/env bash
# All of this part, into a Fedora that is being made: packages, our own files, and on ARM the Intel parts.
set -eu
here="$(dirname "$(readlink -f "$0")")"; list=$(sed 's/#.*//' "$here/packages.txt"); arm=; [ "$(uname -m)" != aarch64 ] || arm=yes
[ -z "$arm" ] || list=$(echo "$list" | grep -vx 'wine *')
dnf -y install --setopt=install_weak_deps=False $list; dnf clean all
bash "$here/install.sh"
[ -z "$arm" ] || bash "$here/arm.sh"
bash "$here/parts.sh"
wine --version
