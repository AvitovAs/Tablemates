; Added to the installer by electron-builder. The last page opens the setup, which installs what is
; missing and opens the sign-ins. The same setup stays in the Start menu. That page also offers a desktop icon.

!define SETUP_ARGS '-NoProfile -ExecutionPolicy Bypass -File "$INSTDIR\resources\setup\setup.ps1"'
!define SETUP_LINK "$SMPROGRAMS\Tablemates Setup.lnk"

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Before you install Tablemates"
  !define MUI_WELCOMEPAGE_TEXT "Tablemates works with the command-line programs (CLIs) of the AIs. Install them first:$\r$\n$\r$\n1.  Claude Code: needed, with a paid Claude plan$\r$\n2.  Git: needed, for Undo and testing$\r$\n3.  Codex CLI, for ChatGPT: optional$\r$\n4.  Antigravity CLI, for Gemini: optional$\r$\n$\r$\nYou do not need their desktop apps. The commands to install them are on github.com/AvitovAs/Tablemates.$\r$\n$\r$\nIs one missing? The setup at the end checks, and offers to install it from its maker."
  !insertmacro MUI_PAGE_WELCOME
!macroend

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
