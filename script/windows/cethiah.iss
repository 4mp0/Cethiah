[Setup]
AppId=ai.cethiah.desktop
AppName=Cethiah
AppVersion={#Version}
AppPublisher=Cethiah
AppSupportURL=https://github.com/4mp0/cethiah/issues
DefaultDirName={localappdata}\Programs\Cethiah
DefaultGroupName=Cethiah
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
WizardStyle=modern
Compression=lzma2/normal
SolidCompression=yes
OutputDir={#Destination}
OutputBaseFilename=Cethiah-{#Version}-Windows-x64-Setup
UninstallDisplayIcon={app}\opencode-desktop.exe
CloseApplications=yes
RestartApplications=no
ChangesEnvironment=yes
SetupLogging=yes

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
Name: "clipath"; Description: "Make cethiah available in new terminals"

[Files]
Source: "{#Stage}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Cethiah"; Filename: "{app}\cethiah-desktop.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\opencode-desktop.exe"; Flags: runminimized
Name: "{group}\Cethiah Terminal"; Filename: "{cmd}"; Parameters: "/K """"{app}\cethiah.cmd"""""; WorkingDir: "{%USERPROFILE}"
Name: "{autodesktop}\Cethiah"; Filename: "{app}\cethiah-desktop.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\opencode-desktop.exe"; Tasks: desktopicon; Flags: runminimized

[Run]
Filename: "{app}\cethiah-desktop.cmd"; Description: "Launch Cethiah"; Flags: nowait postinstall skipifsilent runminimized shellexec

[Code]
procedure UpdateUserPath(Adding: Boolean);
var
  Current, Folder, Wrapped: String;
  Index: Integer;
begin
  Folder := ExpandConstant('{app}');
  if not RegQueryStringValue(HKCU, 'Environment', 'Path', Current) then begin
    if RegValueExists(HKCU, 'Environment', 'Path') then exit;
    Current := '';
  end;
  Wrapped := ';' + Current + ';';
  Index := Pos(';' + Lowercase(Folder) + ';', Lowercase(Wrapped));
  if Adding then begin
    if Index <> 0 then exit;
    if Current <> '' then Current := Current + ';';
    if RegWriteExpandStringValue(HKCU, 'Environment', 'Path', Current + Folder) then
      RegWriteStringValue(HKCU, 'Software\Cethiah\Setup', 'AddedPath', Folder);
  end else begin
    if not RegQueryStringValue(HKCU, 'Software\Cethiah\Setup', 'AddedPath', Folder) then exit;
    if Folder <> ExpandConstant('{app}') then exit;
    if Index > 0 then begin
      Delete(Wrapped, Index, Length(Folder) + 1);
      RegWriteExpandStringValue(HKCU, 'Environment', 'Path', Copy(Wrapped, 2, Length(Wrapped) - 2));
    end;
    RegDeleteValue(HKCU, 'Software\Cethiah\Setup', 'AddedPath');
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then UpdateUserPath(WizardIsTaskSelected('clipath'));
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usUninstall then UpdateUserPath(False);
end;
