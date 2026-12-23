# SPDX-License-Identifier: GPL-3.0-or-later
#
# Uses the real app on Windows and takes screenshots, as tools/offscreen.sh does on
# Linux. It uses the visible screen, so do not touch the mouse or the keyboard while it
# runs. The app keeps its usual data: try it in a virtual machine, not with your own
# palettes.
#
#   powershell -ExecutionPolicy Bypass -File tools\windows.ps1 [scenario.ps1]
#
# The scenario is a PowerShell script that can use the functions below. Without one, it
# opens the app and its first proposal. Screenshots go to dist\windows\.
#
# Coordinates are pixels of the page, as in the screenshots of offscreen.sh at 96 DPI:
# they are multiplied by the scale of the window, so a scenario works at any scale. The
# screenshots have the real pixels of the screen.
#
#   Open-App                  opens the app with tinyjs dev and waits for its window
#   Click X Y                 clicks a point of the page
#   Drag X1 Y1 X2 Y2          drags with the left button, such as a slider
#   Scroll Steps              turns the wheel over the page: positive goes down
#   Send-Keys '^v'            keys, in the syntax of SendKeys: ^ Ctrl, + Shift, % Alt,
#                             {ENTER}, {ESC}, {TAB}, {END}, {PGDN}
#   Write-Text 'abc'          types text as it is
#   Copy-Image 'file.png'     puts an image on the clipboard, to paste it with ^v
#   Shot 'name' [-Screen]     saves the window, or the whole screen, as name.png
#   Set-Size 1180 720         sizes the page, in pixels of the page
#   Close-App                 closes the app and what tinyjs started
#
# Needs only Windows PowerShell 5.1, which comes with Windows 11, and tinyjs.

param([string]$Scenario)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Win {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr window);
  [DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr window, out RECT rect);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out RECT rect);
  [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr window, ref POINT point);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr window);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr window, int command);
  [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr window, int x, int y, int width, int height, bool repaint);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr window, uint message, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint flags, int x, int y, int data, IntPtr extra);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, IntPtr extra);
}
'@
# Real pixels everywhere, also above 100 %.
[void][Win]::SetProcessDPIAware()

$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $root 'dist\windows'
New-Item -ItemType Directory -Force -Path $out | Out-Null
Get-ChildItem $out -Filter '*.png' | Remove-Item
$script:app = $null
$script:window = [IntPtr]::Zero

function Find-Window {
  $process = Get-Process | Where-Object { $_.MainWindowTitle -eq 'Coloryard' } | Select-Object -First 1
  if ($process) { return $process.MainWindowHandle }
  return [IntPtr]::Zero
}

function Focus-Window {
  [void][Win]::ShowWindow($script:window, 9) # restore, if it was minimized
  # Windows lets a program bring a window forward only after a key press of its own.
  [Win]::keybd_event(0x12, 0, 0, [IntPtr]::Zero)
  [Win]::keybd_event(0x12, 0, 2, [IntPtr]::Zero)
  [void][Win]::SetForegroundWindow($script:window)
  Start-Sleep -Milliseconds 300
}

function Get-Scale { return [Win]::GetDpiForWindow($script:window) / 96.0 }

# Top left corner and size of the page on the screen, in real pixels.
function Get-Page {
  $point = New-Object Win+POINT
  [void][Win]::ClientToScreen($script:window, [ref]$point)
  $rect = New-Object Win+RECT
  [void][Win]::GetClientRect($script:window, [ref]$rect)
  return @{ X = $point.X; Y = $point.Y; Width = $rect.Right; Height = $rect.Bottom }
}

function Open-App {
  $command = (Get-Command tinyjs).Source
  $log = Join-Path $out 'app.log'
  $arguments = @('dev')
  if ($command -like '*.ps1') { $arguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $command, 'dev'); $command = 'powershell' }
  $script:app = Start-Process -FilePath $command -ArgumentList $arguments -WorkingDirectory $root -PassThru `
    -NoNewWindow -RedirectStandardOutput $log -RedirectStandardError (Join-Path $out 'app-errors.log')
  $until = (Get-Date).AddSeconds(30)
  while ((Get-Date) -lt $until) {
    $script:window = Find-Window
    if ($script:window -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 500
  }
  if ($script:window -eq [IntPtr]::Zero) { throw 'the app did not open; see dist\windows\app-errors.log' }
  Start-Sleep -Seconds 3 # the page loads and the window takes its size
  Focus-Window
}

function Click([double]$X, [double]$Y) {
  $page = Get-Page; $scale = Get-Scale
  [void][Win]::SetCursorPos([int]($page.X + $X * $scale), [int]($page.Y + $Y * $scale))
  Start-Sleep -Milliseconds 100
  [Win]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero) # left button down
  [Win]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero) # and up
  Start-Sleep -Milliseconds 600
}

function Drag([double]$X1, [double]$Y1, [double]$X2, [double]$Y2) {
  $page = Get-Page; $scale = Get-Scale
  [void][Win]::SetCursorPos([int]($page.X + $X1 * $scale), [int]($page.Y + $Y1 * $scale))
  Start-Sleep -Milliseconds 100
  [Win]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero)
  for ($step = 1; $step -le 10; $step++) {
    $x = $X1 + ($X2 - $X1) * $step / 10; $y = $Y1 + ($Y2 - $Y1) * $step / 10
    [void][Win]::SetCursorPos([int]($page.X + $x * $scale), [int]($page.Y + $y * $scale))
    Start-Sleep -Milliseconds 30
  }
  [Win]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero)
  Start-Sleep -Milliseconds 600
}

function Scroll([int]$Steps) {
  $page = Get-Page
  [void][Win]::SetCursorPos([int]($page.X + $page.Width / 2), [int]($page.Y + $page.Height / 2))
  [Win]::mouse_event(0x0800, 0, 0, -120 * $Steps, [IntPtr]::Zero)
  Start-Sleep -Milliseconds 600
}

function Send-Keys([string]$Keys) {
  [System.Windows.Forms.SendKeys]::SendWait($Keys)
  Start-Sleep -Milliseconds 400
}

# SendKeys gives a meaning of its own to + ^ % ~ ( ) { } [ ]; in braces they are typed.
function Write-Text([string]$Text) {
  $escaped = -join ($Text.ToCharArray() | ForEach-Object { if ('+^%~(){}[]'.Contains([string]$_)) { "{$_}" } else { [string]$_ } })
  [System.Windows.Forms.SendKeys]::SendWait($escaped)
  Start-Sleep -Milliseconds 400
}

function Copy-Image([string]$File) {
  $image = [System.Drawing.Image]::FromFile((Resolve-Path $File))
  [System.Windows.Forms.Clipboard]::SetImage($image)
  $image.Dispose()
}

function Shot([string]$Name, [switch]$Screen) {
  Start-Sleep -Milliseconds 400
  if ($Screen) {
    $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $area = @{ X = $bounds.X; Y = $bounds.Y; Width = $bounds.Width; Height = $bounds.Height }
  } else { $area = Get-Page }
  $bitmap = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.CopyFromScreen($area.X, $area.Y, 0, 0, $bitmap.Size)
  $bitmap.Save((Join-Path $out "$Name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $graphics.Dispose(); $bitmap.Dispose()
}

function Set-Size([int]$Width, [int]$Height) {
  $scale = Get-Scale; $page = Get-Page
  $outer = New-Object Win+RECT
  [void][Win]::GetWindowRect($script:window, [ref]$outer)
  # The title bar and the borders stay as they are.
  $extraWidth = ($outer.Right - $outer.Left) - $page.Width
  $extraHeight = ($outer.Bottom - $outer.Top) - $page.Height
  [void][Win]::MoveWindow($script:window, $outer.Left, $outer.Top, [int]($Width * $scale) + $extraWidth, [int]($Height * $scale) + $extraHeight, $true)
  Start-Sleep -Seconds 1
}

function Close-App {
  [void][Win]::PostMessage($script:window, 0x0010, [IntPtr]::Zero, [IntPtr]::Zero) # WM_CLOSE
  Start-Sleep -Seconds 2
  if ($script:app -and -not $script:app.HasExited) { & taskkill /T /F /PID $script:app.Id | Out-Null }
}

try {
  if ($Scenario) { . (Resolve-Path $Scenario) } else {
    Open-App; Shot '1-start'
    Click 250 420; Shot '2-proposal'
    Close-App
  }
} catch {
  Write-Host "Error: $_"
  if ($script:app -and -not $script:app.HasExited) { & taskkill /T /F /PID $script:app.Id | Out-Null }
  exit 1
}
Get-ChildItem $out -Name
