#!/bin/bash
# Does Wine find Mono, which it carries, the first time a person opens a Windows program? Each line is one way in
# which a finished system differs from a plain Fedora: another person than root, files dated 1970, a closed /usr.
useradd -m p 2>/dev/null
way() { local d=/home/p/$1; shift; mkdir -p "$d"; chown p: "$d"
  "$@" env HOME="$d" WINEPREFIX="$d/w" WINEDEBUG=-all,+mscoree,+appwizcpl,err+all timeout 90 wine wineboot --init >"$d/log" 2>&1
  echo "$d: $(grep -c 'install_addon\|sha_check\|download' "$d/log") questions, $(grep -ci 'installing support msi' "$d/log") installs"; grep 'msi\|mono\|addon\|appwiz\|err:' "$d/log" | cut -c1-230 | tail -"${T:-4}"; }
way root
way person runuser -u p --
find /usr/share/wine /usr/lib64/wine* -exec touch -h -d @0 {} +
T=12 way dated-1970 runuser -u p --
chmod a-w -R /usr/share/wine; way closed runuser -u p --
