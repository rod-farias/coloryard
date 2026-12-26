; SPDX-License-Identifier: GPL-3.0-or-later
;
; The installer for Windows, for Inno Setup 6.3 or newer. tools\package-windows.ps1 runs
; it, with /DVersion=1.2.3 and /DSource=the folder with the app.
;
; It installs only for the person who runs it, so it needs no administrator, which many
; people do not have at work. Uninstalling keeps the saved palettes, which are in
; %APPDATA%\cl.ffr.coloryard.

[Setup]
; What Windows knows the app by. It must not change, or updates would install a second one.
AppId=cl.ffr.coloryard
AppName=Coloryard
AppVersion={#Version}
AppVerName=Coloryard {#Version}
AppPublisher=Rodrigo Farías
AppPublisherURL=https://github.com/rod-farias/coloryard
AppSupportURL=https://github.com/rod-farias/coloryard/issues
AppCopyright=Copyright (C) 2026 Rodrigo Farías
VersionInfoVersion={#Version}
PrivilegesRequired=lowest
DefaultDirName={autopf}\Coloryard
DisableProgramGroupPage=yes
MinVersion=10.0
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
SetupIconFile=..\..\brand\favicon.ico
UninstallDisplayIcon={app}\coloryard.exe
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
OutputDir=..\..\dist\packages
OutputBaseFilename=coloryard-{#Version}-windows-x64-setup

[Languages]
Name: "en"; MessagesFile: "compiler:Default.isl"
Name: "es"; MessagesFile: "compiler:Languages\Spanish.isl"

[CustomMessages]
en.NoWebView=Coloryard needs Microsoft Edge WebView2, which is not on this computer. Windows 11 always has it.%n%nDo you want to open its download page? Coloryard will work once it is installed.
es.NoWebView=Coloryard necesita Microsoft Edge WebView2, que no está en este computador. Windows 11 siempre lo trae.%n%n¿Quieres abrir su página de descarga? Coloryard funcionará cuando esté instalado.

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#Source}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
; The name and the ID that tinyjs would give to its own shortcut, so that there is only one.
Name: "{autoprograms}\Coloryard"; Filename: "{app}\coloryard.exe"; AppUserModelID: "tinyjs.Coloryard"
Name: "{autodesktop}\Coloryard"; Filename: "{app}\coloryard.exe"; AppUserModelID: "tinyjs.Coloryard"; Tasks: desktopicon

[Run]
Filename: "{app}\coloryard.exe"; Description: "{cm:LaunchProgram,Coloryard}"; Flags: nowait postinstall skipifsilent

[Code]
const
  WebView = 'Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';

// Where Microsoft says to look for the runtime.
function HasWebView: Boolean;
var
  Found: String;
begin
  Result := (RegQueryStringValue(HKLM32, 'SOFTWARE\' + WebView, 'pv', Found) or
    RegQueryStringValue(HKCU, 'Software\' + WebView, 'pv', Found)) and
    (Found <> '') and (Found <> '0.0.0.0');
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Code: Integer;
begin
  if (CurStep = ssPostInstall) and not HasWebView then
    if SuppressibleMsgBox(CustomMessage('NoWebView'), mbInformation, MB_YESNO, IDNO) = IDYES then
      ShellExec('open', 'https://developer.microsoft.com/microsoft-edge/webview2/', '', '', SW_SHOWNORMAL, ewNoWait, Code);
end;
