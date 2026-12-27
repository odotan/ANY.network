#!/bin/bash
# The first time a person opens a Windows program, on a screen: nothing may stand there waiting for an answer.
dnf -y -q install xorg-x11-server-Xvfb xwininfo procps-ng >/dev/null 2>&1; useradd -m p 2>/dev/null; Xvfb :9 -screen 0 1280x800x24 >/dev/null 2>&1 & sleep 2
d=/home/p/one; mkdir -p $d; chown p: $d
runuser -u p -- env HOME=$d DISPLAY=:9 WINEDEBUG=-all,+mscoree,+appwizcpl,+msi,+process timeout 100 open-windows-program /try/hello.exe quiet >$d/log 2>&1 &
for i in $(seq 50); do sleep 1; w=$(DISPLAY=:9 xwininfo -root -tree 2>/dev/null | grep -i 'mono\|gecko'); [ -n "$w" ] && break; kill -0 $! 2>/dev/null || break; done
if [ -z "$w" ]; then echo "ok no question, $i seconds"; exit; fi
echo "NO it asks after $i seconds: $w"; ps -eo pid,args | grep -v "ps -eo" | grep -i 'mono\|appwiz\|rundll\|exe' | cut -c1-200
l=$d/.local/state/windows-programs/last.log; wc -l $l; grep -n 'mscoree\|appwiz\|NtCreateUserProcess' $l | cut -c1-260 | head -60; echo ...; grep -n -B12 -A3 -i 'install_mono\|control.exe\|appwiz' $l | cut -c1-240 | head -60; grep -n 'warn\|err' $l | cut -c1-200 | tail -15
exit 1
