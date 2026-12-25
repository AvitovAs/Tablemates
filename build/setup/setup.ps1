<#
  Gets this PC ready for Tablemates: installs what is missing, then opens each sign-in that is needed.
  The installer runs it at the end, and "Tablemates Setup" in the Start menu runs it again. It is safe to repeat.

  Claude and ChatGPT (Codex) come inside the app. Git and Antigravity come from their makers through winget,
  Windows' own package manager. Keep this file plain ASCII: Windows PowerShell 5.1 misreads anything else.
#>
param(
  # Only says what is missing. Installs nothing and opens no sign-in.
  [switch]$CheckOnly
)

$SignInMinutes = 5
$CheckSeconds = 20

function Say([string]$Text, [string]$Color = 'Gray') { Write-Host $Text -ForegroundColor $Color }

# --- Finding programs ---

# A program that was just installed is on the saved Path, but not yet on this window's.
function Update-Path {
  $saved = 'Machine', 'User' | ForEach-Object { [Environment]::GetEnvironmentVariable('Path', $_) }
  $env:Path = (@($saved) + $env:Path | Where-Object { $_ }) -join ';'
}

function Find-Program([string]$Name) {
  Update-Path
  $found = Get-Command "$Name.exe" -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) { return $found.Source }
  $agyFolder = Join-Path $env:LOCALAPPDATA 'agy\bin\agy.exe'
  if ($Name -eq 'agy' -and (Test-Path $agyFolder)) { return $agyFolder }
}

# The programs inside the app: next to this script when installed, in node_modules when run from the source code.
function Find-Bundled([string]$Path) {
  $roots = (Join-Path $PSScriptRoot '..\app.asar.unpacked\node_modules'), (Join-Path $PSScriptRoot '..\..\node_modules')
  $roots | ForEach-Object { Join-Path $_ $Path } | Where-Object { Test-Path $_ } | Select-Object -First 1
}
function Find-Claude { Find-Bundled '@anthropic-ai\claude-agent-sdk-win32-x64\claude.exe' }
function Find-Codex { Find-Bundled '@openai\codex-win32-x64\vendor\x86_64-pc-windows-msvc\bin\codex.exe' }

# --- Asking whether each AI is signed in. None of these uses any of the plan. ---

function Read-Output([string]$Program, [string[]]$Arguments) {
  # Started directly and not through a shell, because the app's folder has a space in its name.
  $start = New-Object System.Diagnostics.ProcessStartInfo $Program, ($Arguments -join ' ')
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.RedirectStandardInput = $start.RedirectStandardOutput = $start.RedirectStandardError = $true
  $process = [System.Diagnostics.Process]::Start($start)
  $process.StandardInput.Close()
  $errors = $process.StandardError.ReadToEndAsync()
  $said = $process.StandardOutput.ReadToEndAsync()
  # Without internet a program may never answer.
  if (-not $process.WaitForExit($CheckSeconds * 1000)) { $process.Kill(); return [pscustomobject]@{ Code = -1; Text = '' } }
  [pscustomobject]@{ Code = $process.ExitCode; Text = $said.Result + $errors.Result }
}
function Test-ClaudeSignedIn([string]$Program) { (Read-Output $Program 'auth', 'status').Text -match '"loggedIn":\s*true' }
function Test-CodexSignedIn([string]$Program) {
  $status = Read-Output $Program 'login', 'status'
  $status.Code -eq 0 -and $status.Text -match 'logged in' -and $status.Text -notmatch 'not logged in'
}
function Test-AgySignedIn([string]$Program) {
  $models = Read-Output $Program 'models'
  $models.Code -eq 0 -and [bool]$models.Text.Trim()
}

# --- Installing and signing in ---

function Install-Package([string]$Id) {
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Say '  Windows Package Manager (winget) is missing. Install "App Installer" from the Microsoft Store, then run this again.' Yellow
    return
  }
  winget install --id $Id --exact --source winget | Out-Host
}

function Say-Browser { Say '  Sign in in your browser. Closed that page too early? Close this window and open "Tablemates Setup" in the Start menu.' }
function Open-ClaudeSignIn([string]$Program) { Say-Browser; & $Program auth login | Out-Host }
function Open-CodexSignIn([string]$Program) { Say-Browser; & $Program login | Out-Host }

# Antigravity has no sign-in command: it asks when it opens. So open it, and wait until it says it is signed in.
function Open-AgySignIn([string]$Program) {
  $folder = Join-Path $env:TEMP 'tablemates-sign-in'
  New-Item -ItemType Directory -Force $folder | Out-Null
  $window = Start-Process $Program -WorkingDirectory $folder -PassThru
  Say '  Antigravity opened in its own window. Sign in there. This window notices when you are done.'
  $end = (Get-Date).AddMinutes($SignInMinutes)
  while ((Get-Date) -lt $end -and -not (Test-AgySignedIn $Program)) {
    if ($window.HasExited) { break }
    Start-Sleep -Seconds 3
  }
  if (-not $window.HasExited) { Stop-Process -Id $window.Id -ErrorAction SilentlyContinue }
}

# --- The steps ---

# Returns the program's path, or nothing when it is still missing.
function Get-Tool([string]$Name, [string]$Command, [string]$Package, [string]$Why) {
  $program = Find-Program $Command
  if ($program) { Say "  [ok] $Name is installed" Green; return $program }
  Say "  [  ] $Name is not installed. $Why" Yellow
  if ($CheckOnly) { return }
  if ((Read-Host "       Install it now? It is free, and its maker's terms apply. Press Enter for yes, or type n for no") -match '^\s*n') { return }
  Install-Package $Package
  $program = Find-Program $Command
  if ($program) { Say "  [ok] $Name is installed" Green } else { Say "  [!!] $Name could not be installed" Red }
  return $program
}

# Returns true when the AI is signed in at the end.
function Confirm-SignIn([string]$Name, [string]$Program, [string]$Test, [string]$Open) {
  if (-not $Program) { Say "  [!!] $Name was not found" Red; return $false }
  if (& $Test $Program) { Say "  [ok] $Name is signed in" Green; return $true }
  Say "  [  ] $Name is not signed in" Yellow
  if ($CheckOnly) { return $false }
  if ((Read-Host '       Open its sign-in now? Press Enter for yes, or type n for no') -match '^\s*n') { return $false }
  & $Open $Program
  $ready = & $Test $Program
  if ($ready) { Say "  [ok] $Name is signed in" Green } else { Say "  [!!] $Name is still not signed in" Red }
  return $ready
}

function Start-Setup {
  Say "`nTablemates setup`n" Cyan
  Say '1. Programs'
  $git = Get-Tool 'Git' 'git' 'Git.Git' 'Without it there is no Undo, and Claude cannot run or test its work.'
  $agy = Get-Tool 'Antigravity' 'agy' 'Google.AntigravityCLI' 'It is one of the three AIs.'
  Say '  Claude and ChatGPT (Codex) come with the app.'

  Say "`n2. Sign-ins (your own accounts, no API keys)"
  $claude = Confirm-SignIn 'Claude' (Find-Claude) 'Test-ClaudeSignedIn' 'Open-ClaudeSignIn'
  $codex = Confirm-SignIn 'ChatGPT' (Find-Codex) 'Test-CodexSignedIn' 'Open-CodexSignIn'
  $google = $false
  if ($agy) { $google = Confirm-SignIn 'Antigravity' $agy 'Test-AgySignedIn' 'Open-AgySignIn' }

  Say ''
  if ($git -and $claude -and $codex -and $google) { Say 'Everything is ready.' Green; $code = 0 }
  elseif ($claude) { Say 'Tablemates is ready to start. Something above was skipped. To add it later, open Tablemates Setup in the Start menu.' Yellow; $code = 1 }
  else { Say 'Tablemates needs Claude to be signed in before it can work. Run this setup again.' Red; $code = 2 }
  if ($CheckOnly) { return $code }

  Say 'In the app: choose a project folder. ChatGPT and Antigravity then take a short safety test by themselves.'
  $app = Join-Path $PSScriptRoot '..\..\Tablemates.exe'
  if (Test-Path $app) {
    Read-Host 'Press Enter to open Tablemates' | Out-Null
    Start-Process $app
  } else {
    Say 'Start it with: npm start'
  }
  return $code
}

# Dot-sourcing the file, as the test does, only loads the functions.
if ($MyInvocation.InvocationName -ne '.') { exit (Start-Setup) }
