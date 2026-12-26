Unicode true
Name "Hello Test"
OutFile "setup.exe"
InstallDir "$PROGRAMFILES64\Hello Test"
RequestExecutionLevel admin
Page directory
Page instfiles
Section
SetOutPath $INSTDIR
File hello.exe
WriteUninstaller "$INSTDIR\uninstall.exe"
CreateDirectory "$SMPROGRAMS\Hello Test"
CreateShortcut "$SMPROGRAMS\Hello Test\Hello Test.lnk" "$INSTDIR\hello.exe"
CreateShortcut "$DESKTOP\Hello Test.lnk" "$INSTDIR\hello.exe"
WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\HelloTest" "DisplayName" "Hello Test"
WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\HelloTest" "UninstallString" '"$INSTDIR\uninstall.exe"'
SectionEnd
Section "Uninstall"
Delete "$INSTDIR\hello.exe"
Delete "$SMPROGRAMS\Hello Test\Hello Test.lnk"
Delete "$DESKTOP\Hello Test.lnk"
RMDir "$SMPROGRAMS\Hello Test"
DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\HelloTest"
SectionEnd
