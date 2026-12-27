@echo off
rem Open this in Windows, once. It copies the files that this Galaxy Book Go's graphics and Wi-Fi need from your Windows to
rem this stick, so that ANY OS can use them. It changes nothing in Windows and sends nothing anywhere.
title Files for ANY OS
echo Copying this computer's own files to the stick. This can take a minute...
powershell -NoProfile -Command "$to = Join-Path '%~dp0' 'from-windows'; New-Item -ItemType Directory -Force $to | Out-Null; $n = 0; foreach ($f in 'qcdxkmsuc7180.mbn','qcvss7180.mbn','qcmpss7180_nm.mbn','wlanmdsp.mbn','qcadsp7180.mbn') { $x = Get-ChildItem ($env:SystemRoot + '\System32\DriverStore\FileRepository') -Recurse -Filter $f -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1; if ($x) { Copy-Item $x.FullName $to -Force; $n++; Write-Host ('  ' + $f) } else { Write-Host ('  not found: ' + $f) } }; if ($n -eq 5) { Write-Host ''; Write-Host 'Done. Eject the stick, and start the computer from it.' } elseif ($n -eq 0) { Write-Host ''; Write-Host 'None were found. This may be the 5G Galaxy Book Go, which ANY OS cannot start yet.' }"
echo.
pause
