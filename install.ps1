# Native Windows CLI installer. Run from a checked-out Cethiah repository.
param([switch]$SkipBuild)
$ErrorActionPreference = 'Stop'
function Invoke-Checked {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE)" }
}
if ($env:OS -ne 'Windows_NT') { throw 'Windows required.' }
Push-Location $PSScriptRoot
try {
    $manifest = Get-Content package.json -Raw | ConvertFrom-Json
    if (-not $SkipBuild) {
        if (-not (Get-Command bun.exe -ErrorAction SilentlyContinue)) {
            Invoke-Checked winget.exe @('install','--id','Oven-sh.Bun','--exact')
            $env:Path += ";$HOME\.bun\bin;" + [Environment]::GetEnvironmentVariable('Path','User')
        }
        $bun = (Get-Command bun.exe -ErrorAction Stop).Source
        $required = $manifest.packageManager -replace '^bun@',''
        if ((& $bun --version) -ne $required) {
            throw "Bun $required required. Install that version and rerun."
        }
        $env:HUSKY = '0'
        Invoke-Checked $bun @('install','--frozen-lockfile','--ignore-scripts')
        $env:OPENCODE_CHANNEL = 'local'
        $env:OPENCODE_VERSION = (Get-Content packages/cli/package.json -Raw | ConvertFrom-Json).version
        Invoke-Checked $bun @('run','--cwd','packages/cli','build','--single','--skip-web-ui','--skip-install')
    }
    $arch = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()
    $source = Join-Path $PSScriptRoot "packages/cli/dist/cli-windows-$arch/bin/opencode.exe"
    if (-not (Test-Path -LiteralPath $source)) { throw "Missing compiled CLI: $source" }
    $version = & $source --version
    if ($LASTEXITCODE -ne 0 -or "$version" -notmatch '^cethiah v[0-9a-zA-Z._-]+$') {
        throw "Unexpected CLI version: $version"
    }
    $root = Join-Path $env:LOCALAPPDATA 'Cethiah'
    $bin = Join-Path $root 'bin'
    New-Item -ItemType Directory -Force -Path $bin | Out-Null
    Copy-Item -LiteralPath $source -Destination (Join-Path $bin 'opencode.exe') -Force
    @'
@echo off
setlocal
set "CETHIAH_ISOLATED_PROFILE=1"
set "OPENCODE_DISABLE_AUTOUPDATE=1"
set "OPENCODE_DESKTOP_SERVER_CHANNEL=local"
set "RUNE_DIRS_ROOT=%LOCALAPPDATA%\Cethiah\rune"
set "XDG_STATE_HOME=%LOCALAPPDATA%\Cethiah\state"
set "XDG_DATA_HOME=%LOCALAPPDATA%\Cethiah\data"
set "XDG_CONFIG_HOME=%LOCALAPPDATA%\Cethiah\config"
set "XDG_CACHE_HOME=%LOCALAPPDATA%\Cethiah\cache"
set "OPENCODE_CONFIG="
set "OPENCODE_CONFIG_DIR="
set "OPENCODE_CONFIG_CONTENT="
set "OPENCODE_DB=opencode-local.db"
"%~dp0opencode.exe" %*
exit /b %errorlevel%
'@ | Set-Content -LiteralPath (Join-Path $bin 'cethiah.cmd') -Encoding ASCII
    Invoke-Checked (Join-Path $bin 'cethiah.cmd') @('--version')
    $userPath = [Environment]::GetEnvironmentVariable('Path','User')
    if (($userPath -split ';') -notcontains $bin) {
        [Environment]::SetEnvironmentVariable('Path', (($userPath,$bin | Where-Object { $_ }) -join ';'), 'User')
    }
    Write-Host "Installed $version. Open a new terminal and run cethiah."
} finally {
    Pop-Location
}
