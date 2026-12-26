# SPDX-License-Identifier: GPL-3.0-or-later
#
# Builds the app and makes the two downloads for Windows, in dist\packages\:
#   coloryard-<version>-windows-x64.zip         a folder that works from anywhere, with its data inside
#   coloryard-<version>-windows-x64-setup.exe   the installer
#
#   powershell -ExecutionPolicy Bypass -File tools\package-windows.ps1
#
# Needs tinyjs and Inno Setup 6.3 or newer: winget install JRSoftware.InnoSetup
# As every `tinyjs build`, it empties dist\ first: close the app if it runs from there.
# Keep this file in ASCII: Windows PowerShell 5.1 misreads anything else.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# Programs do not stop the script when they fail, so look at their exit code.
function Invoke-Program([string]$Program, [string[]]$Arguments) {
  & $Program @Arguments
  if ($LASTEXITCODE -ne 0) { throw "$Program failed: $LASTEXITCODE" }
}

$version = (Get-Content -Raw -Encoding UTF8 tinyjs.json | ConvertFrom-Json).version
if (-not $version) { throw 'no version in tinyjs.json' }

$tinyjs = (Get-Command tinyjs.cmd).Source
$license = Join-Path (Split-Path -Parent $tinyjs) 'LICENSE'
if (-not (Test-Path $license)) { throw "the license of tinyjs is not in $license" }

# What tinyjs carries changes with its version, and so do the licenses to give with it.
$made = (Get-Content -Raw (Join-Path (Split-Path -Parent $tinyjs) 'VERSION')).Trim() -replace '^v'
if ((Get-Content 'LICENSES\THIRD-PARTY.txt') -cnotcontains "Made for tinyjs $made") {
  throw "LICENSES\THIRD-PARTY.txt is not for tinyjs ${made}: see DEVELOPMENT.md"
}

$places = "${env:ProgramFiles(x86)}", $env:ProgramFiles, "$env:LOCALAPPDATA\Programs"
$inno = $places | ForEach-Object { Get-Item "$_\Inno Setup *\ISCC.exe" -ErrorAction SilentlyContinue } | Select-Object -First 1
if (-not $inno) { throw 'Inno Setup is not installed: winget install JRSoftware.InnoSetup' }

Invoke-Program $tinyjs @('build')

# The folder, outside dist so that nothing else gets in.
$stage = Join-Path $root '.build\package'
$folder = Join-Path $stage 'coloryard'
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
New-Item -ItemType Directory -Force "$folder\LICENSES", 'dist\packages' | Out-Null
Copy-Item 'dist\coloryard.exe', 'dist\launcher.exe' $folder
Copy-Item 'LICENSE' "$folder\LICENSE.txt"
Copy-Item 'LICENSES\Apache-2.0.txt', 'LICENSES\THIRD-PARTY.txt' "$folder\LICENSES"
Copy-Item $license "$folder\LICENSES\tinyjs-MIT.txt"

# The installer first, as the README and the data folder are only for the .zip. With that
# folder beside it, the app keeps its data there and leaves the Start menu alone: see
# "portable" in tinyjs.json. The note inside is for programs that skip empty folders.
Invoke-Program $inno.FullName @('/Qp', "/DVersion=$version", "/DSource=$folder", 'packaging\windows\coloryard.iss')

Copy-Item 'packaging\windows\README.txt' $folder
New-Item -ItemType Directory "$folder\data" | Out-Null
Copy-Item 'packaging\windows\data.txt' "$folder\data\README.txt"
$zip = "dist\packages\coloryard-$version-windows-x64.zip"
Invoke-Program "$env:SystemRoot\System32\tar.exe" @('-a', '-cf', $zip, '-C', $stage, 'coloryard')

Get-ChildItem 'dist\packages' | Select-Object Name, Length
