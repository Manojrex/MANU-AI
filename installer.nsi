Unicode true
Name "MANU AI"
OutFile "MANU-AI-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\MANU AI"
RequestExecutionLevel user
Icon "manu.ico"
SetCompressor zlib
AutoCloseWindow true
ShowInstDetails show
Section
 SetOutPath "$INSTDIR"
 File /r "stage\*"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$DESKTOP\MANU AI.lnk" "$INSTDIR\MANU AI.exe" "" "$INSTDIR\manu.ico"
 CreateShortcut "$SMPROGRAMS\MANU AI.lnk" "$INSTDIR\MANU AI.exe" "" "$INSTDIR\manu.ico"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ManuAI" "DisplayName" "MANU AI"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ManuAI" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 Exec '"$INSTDIR\MANU AI.exe"'
SectionEnd
Section "Uninstall"
 Delete "$DESKTOP\MANU AI.lnk"
 Delete "$SMPROGRAMS\MANU AI.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\ManuAI"
 !include "remove.nsh"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
