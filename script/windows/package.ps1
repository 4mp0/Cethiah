# Build one offline installer. No toolchain is needed on the destination PC.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$destination = Join-Path $root 'artifacts/setup'
$stage = Join-Path $env:TEMP ("cethiah-" + [guid]::NewGuid().ToString('N'))
if ([Runtime.InteropServices.RuntimeInformation]::ProcessArchitecture.ToString() -ne 'X64') { throw 'Build on Windows x64.' }
$iscc = (Get-Command ISCC.exe -ErrorAction SilentlyContinue).Source
if (!$iscc) { $iscc = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe' }
if (!(Test-Path -LiteralPath $iscc)) { throw 'Install Inno Setup 6.3 or newer.' }
$version = (Get-Content (Join-Path $root 'packages/cli/package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+([.-][a-zA-Z0-9.-]+)?$') { throw 'Invalid package version.' }
New-Item -ItemType Directory -Force -Path $destination | Out-Null
$jobs = if ($env:GITHUB_ACTIONS -eq 'true') { 3 } else { 1 }
& (Join-Path $root 'script/build-cethiah.ps1') -Output $stage -Jobs $jobs
Copy-Item -LiteralPath (Join-Path $root 'LICENSE') -Destination (Join-Path $stage 'LICENSE.txt')
foreach ($entry in @('opencode-cli.exe','opencode-desktop.exe','cethiah-desktop.cmd','cethiah.cmd','plugins/cethiah-companion/character/manifest.json')) {
    if (!(Test-Path -LiteralPath (Join-Path $stage $entry) -PathType Leaf)) { throw "Missing payload file $entry" }
}
& $iscc "/DStage=$stage" "/DDestination=$destination" "/DVersion=$version" (Join-Path $PSScriptRoot 'cethiah.iss')
if ($LASTEXITCODE -ne 0) { throw "Installer compilation failed ($LASTEXITCODE)." }
$name = "Cethiah-$version-Windows-x64-Setup.exe"
$exe = Join-Path $destination $name
$hash = (Get-FileHash -LiteralPath $exe -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$exe.sha256" -Value "$hash  $name" -Encoding Ascii
Write-Host "Installer ready at $exe"
