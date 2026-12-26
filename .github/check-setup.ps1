# SPDX-License-Identifier: GPL-3.0-or-later
#
# Installs and uninstalls the app in silence, without opening it. It changes the system,
# so it is only for GitHub Actions. Keep this file in ASCII, as tools\package-windows.ps1.

$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true') { throw 'only for GitHub Actions: it installs the app' }
Set-Location (Split-Path -Parent $PSScriptRoot)

function Invoke-Silent([string]$Program) {
  $run = Start-Process $Program '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -PassThru
  if (-not $run.WaitForExit(120000)) { $run.Kill(); throw "$Program did not end" }
  if ($run.ExitCode -ne 0) { throw "$Program failed: $($run.ExitCode)" }
}

$app = "$env:LOCALAPPDATA\Programs\Coloryard"
$shortcut = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Coloryard.lnk"
$setup = @(Get-Item 'dist\packages\coloryard-*-setup.exe')
if ($setup.Count -ne 1) { throw "there are $($setup.Count) installers" }

Invoke-Silent $setup[0].FullName
foreach ($file in "$app\coloryard.exe", "$app\launcher.exe", "$app\LICENSE.txt", "$app\LICENSES\THIRD-PARTY.txt", $shortcut) {
  if (-not (Test-Path $file)) { throw "the installer did not leave $file" }
}
if (Test-Path "$app\data") { throw 'the installed app has the folder of the portable one' }

# The uninstaller goes on from a copy of itself, so wait for the files to go.
Invoke-Silent "$app\unins000.exe"
for ($i = 0; $i -lt 30 -and ((Test-Path $app) -or (Test-Path $shortcut)); $i++) { Start-Sleep 1 }
foreach ($file in $app, $shortcut) { if (Test-Path $file) { throw "$file is still there" } }
'installed and uninstalled'
