#!/usr/bin/env bash
# Wine asks for Mono (programs made with .NET) and Gecko (pages inside programs) by an exact version, and
# opens a question to download them when the ones it came with are a step older. Those work as well, so they
# get the name that it looks for. Run while the image is made.
set -eu
for root in "" /usr/share/windows-programs/intel; do
  dll=$(ls -d "$root"/usr/lib64/{wine-wow64/wine,wine}/x86_64-windows 2>/dev/null | head -1); [ -n "$dll" ] || continue
  for part in mono gecko; do
    dir="$root/usr/share/wine/$part"; have=$(ls -d "$dir"/wine-"$part"-* 2>/dev/null | head -1)
    want=$(cat "$dll"/{appwiz.cpl,mscoree.dll,mshtml.dll} 2>/dev/null | tr -d '\0' | grep -aoE "wine-$part-[0-9]+(\.[0-9]+)+" | sort | uniq -c | sort -rn | awk 'NR==1{print $2}')
    echo "$part: Wine asks for ${want:-nothing}, here: $(ls "$dir" 2>/dev/null | paste -sd ' ')"
    [ -n "$want" ] && [ -n "$have" ] || continue
    for old in "$dir"/wine-"$part"-*; do
      name=$(basename "$old"); new=$(echo "$name" | sed -E "s/^wine-$part-[0-9]+(\.[0-9]+)+/$want/"); [ -e "$dir/$new" ] || ln -s "$name" "$dir/$new"
    done
    ls "$dir" | paste -sd ' '
  done
done
