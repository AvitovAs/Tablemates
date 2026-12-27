<#
  Gets this PC ready for Tablemates: installs what is missing, then opens each sign-in that is needed.
  The installer runs it at the end, and "Tablemates Setup" in the Start menu runs it again. It is safe to repeat.

  The app brings no AI of its own. Each AI's command-line program comes from its maker, and so does Git, through
  winget, Windows' own package manager. Keep this file plain ASCII: Windows PowerShell 5.1 misreads anything else.
#>
param(
  # Only says what is missing. Installs nothing and opens no sign-in.
  [switch]$CheckOnly
)

$SignInMinutes = 5
$CheckSeconds = 20
# The same number as OLDEST in src/main/connectors/claude/health.ts.
$OldestClaude = '2.1.339'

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
  # Where the makers' own installers and winget put them, when that folder is not on the Path.
  $winget = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet'
  $places = @{
    claude = "$env:USERPROFILE\.local\bin\claude.exe", "$winget\Links\claude.exe", "$winget\Packages\Anthropic.ClaudeCode_*\claude.exe"
    # Without the right to make links, winget leaves Codex under its long name.
    codex  = "$winget\Links\codex.exe", "$winget\Packages\OpenAI.Codex_*\codex-*-pc-windows-msvc.exe"
    agy    = "$env:LOCALAPPDATA\agy\bin\agy.exe", "$winget\Links\agy.exe", "$winget\Packages\Google.AntigravityCLI_*\agy.exe"
  }
  foreach ($place in $places[$Name]) {
    $file = Get-Item $place -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($file) { return $file.FullName }
  }
}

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
  if (-not $process.WaitForExit($CheckSeconds * 1000)) {
    $process.Kill()
    Say '  A program did not answer in time. Is the internet connection working?' Yellow
    return [pscustomobject]@{ Code = -1; Text = '' }
  }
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

# The app refuses an old Claude Code, so it is updated here.
function Update-OldClaude([string]$Program) {
  if (-not $Program -or (Read-Output $Program '--version').Text -notmatch '(\d+\.\d+\.\d+)') { return }
  if ([version]$Matches[1] -ge [version]$OldestClaude) { return }
  Say "  [  ] Claude Code $($Matches[1]) is too old for Tablemates" Yellow
  if ($CheckOnly) { return }
  if ((Read-Host '       Update it now? Press Enter for yes, or type n for no') -match '^\s*n') { return }
  if ($Program -like '*\WinGet\*') { winget upgrade --id Anthropic.ClaudeCode --exact --source winget | Out-Host }
  else { & $Program update | Out-Host }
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
  if (-not $Program) { return $false }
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
  $claudeCode = Get-Tool 'Claude Code' 'claude' 'Anthropic.ClaudeCode' 'Tablemates needs it: Claude does all the work on this PC.'
  Update-OldClaude $claudeCode
  $codexCli = Get-Tool 'Codex, for ChatGPT' 'codex' 'OpenAI.Codex' 'Optional. It brings ChatGPT to the table.'
  $agy = Get-Tool 'Antigravity CLI' 'agy' 'Google.AntigravityCLI' 'Optional. It brings Gemini to the table.'

  Say "`n2. Sign-ins (your own accounts, no API keys)"
  $claude = Confirm-SignIn 'Claude' $claudeCode 'Test-ClaudeSignedIn' 'Open-ClaudeSignIn'
  $codex = Confirm-SignIn 'ChatGPT' $codexCli 'Test-CodexSignedIn' 'Open-CodexSignIn'
  $google = Confirm-SignIn 'Antigravity' $agy 'Test-AgySignedIn' 'Open-AgySignIn'

  Say ''
  if ($git -and $claude -and $codex -and $google) { Say 'Everything is ready.' Green; $code = 0 }
  elseif ($claude) { Say 'Tablemates is ready to start. Something above was skipped. To add it later, open Tablemates Setup in the Start menu.' Yellow; $code = 1 }
  else { Say 'Tablemates needs Claude Code, signed in, before it can work. Run this setup again.' Red; $code = 2 }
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
