; Added to the installer by electron-builder. The last page opens the setup, which installs what is
; missing and opens the sign-ins. The same setup stays in the Start menu. That page also offers a desktop icon.

!define SETUP_ARGS '-NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\setup\setup.ps1"'
!define SETUP_LINK "$SMPROGRAMS\Tablemates Setup.lnk"

!macro customFinishPage
  Function StartApp
    ; An update, or an installation without screens, only opens the app.
    ${if} ${isUpdated}
    ${orIf} ${Silent}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" ""
    ${else}
      ; As the user and not as administrator, so that the sign-ins belong to the right account.
      ${StdUtils.ExecShellAsUser} $0 "${SETUP_LINK}" "open" ""
    ${endif}
  FunctionEnd

  Function AddDesktopIcon
    CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    ; The same id as the app, so that Windows groups the icon with the app's window on the taskbar.
    WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
  FunctionEnd

  !define MUI_FINISHPAGE_RUN
  !define MUI_FINISHPAGE_RUN_TEXT "Set up the AIs, then open Tablemates"
  !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  ; The page has one more tick box, made for opening a readme. Here it adds the desktop icon.
  !define MUI_FINISHPAGE_SHOWREADME
  !define MUI_FINISHPAGE_SHOWREADME_TEXT "Add a Tablemates icon to the desktop"
  !define MUI_FINISHPAGE_SHOWREADME_FUNCTION "AddDesktopIcon"
  !insertmacro MUI_PAGE_FINISH
!macroend

!macro customInstall
  CreateShortCut "${SETUP_LINK}" "powershell.exe" '${SETUP_ARGS}' "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
!macroend

!macro customUnInstall
  Delete "${SETUP_LINK}"
  Delete "$oldDesktopLink"
!macroend
