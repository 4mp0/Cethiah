# Build a portable Cethiah desktop folder on native Windows.
param(
    [string] $Output = '',
    [ValidateRange(1, 4)][int] $Jobs = 1,
    [switch] $CliOnly
)

$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Run this script on Windows.' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$arch = [Runtime.InteropServices.RuntimeInformation]::ProcessArchitecture.ToString().ToLowerInvariant()
if ($arch -notin @('x64', 'arm64')) { throw "Unsupported process architecture $arch" }
if (-not $Output) { $Output = Join-Path $root "artifacts/cethiah-windows-$arch-$([DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss'))" }
$Output = [IO.Path]::GetFullPath($Output)
if (Test-Path -LiteralPath $Output) { throw 'Choose a new output directory.' }
if (-not $CliOnly) {
    $missing = @('cmake.exe','ninja.exe','tar.exe') | Where-Object {
        !(Get-Command $_ -CommandType Application -ErrorAction SilentlyContinue)
    }
    if ($missing) {
        throw "Missing browser build tools: $($missing -join ', '). Enable C++ CMake tools in Visual Studio and open Developer PowerShell."
    }
}
$started = Get-Date
$saved = @{}
foreach ($name in @('OPENCODE_CHANNEL', 'OPENCODE_VERSION', 'OPENCODE_RUNE_BUILD_CHANNEL', 'OPENCODE_RUNE_BUNDLE_ID', 'OPENCODE_RUNE_WINDOW_TITLE', 'OPENCODE_RUNE_URL_SCHEME', 'CARGO_INCREMENTAL')) {
    $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}

try {
    Push-Location $root
    try {
        if ((& bun --version).Trim() -ne '1.4.4') { throw 'Bun 1.4.4 is required.' }
        Write-Host 'Installing workspace dependencies'
        & bun install --frozen-lockfile --ignore-scripts
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
        $version = (Get-Content 'packages/cli/package.json' -Raw | ConvertFrom-Json).version
        $env:OPENCODE_CHANNEL = 'local'
        $env:OPENCODE_VERSION = $version
        Write-Host 'Building CLI'
        Push-Location 'packages/cli'
        try {
            & bun run build --single --skip-web-ui --skip-install
            if ($LASTEXITCODE -ne 0) { throw 'CLI build failed.' }
        } finally { Pop-Location }

        if (-not $CliOnly) {
            Write-Host "Building desktop with $Jobs Cargo job(s)"
            $env:OPENCODE_RUNE_BUILD_CHANNEL = 'local'
            $env:OPENCODE_RUNE_BUNDLE_ID = 'ai.cethiah.desktop'
            $env:OPENCODE_RUNE_WINDOW_TITLE = 'Cethiah'
            $env:OPENCODE_RUNE_URL_SCHEME = 'cethiah'
            $env:CARGO_INCREMENTAL = '0'
            Push-Location 'packages/desktop'
            try {
                & cargo build --locked -j $Jobs --profile dev-fast --no-default-features --features 'embed-plugins,knobs' -p opencode-desktop --config 'profile.dev-fast.package.rune-runtime.opt-level=0'
                if ($LASTEXITCODE -ne 0) { throw 'Desktop build failed.' }
            } finally { Pop-Location }
        }

        $cli = Join-Path $root "packages/cli/dist/cli-windows-$arch/bin/opencode.exe"
        $target = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { Join-Path $root 'packages/desktop/target' }
        $desktop = Join-Path $target 'dev-fast/opencode-desktop.exe'
        if (-not (Test-Path -LiteralPath $cli -PathType Leaf)) { throw 'Built CLI not found.' }
        if (-not $CliOnly -and -not (Test-Path -LiteralPath $desktop -PathType Leaf)) { throw 'Built desktop not found.' }
        New-Item -ItemType Directory -Path $Output | Out-Null
        Copy-Item -LiteralPath $cli -Destination (Join-Path $Output 'opencode-cli.exe')
        Set-Content -LiteralPath (Join-Path $Output 'opencode-cli.version') -Value $version -Encoding Ascii
        if (-not $CliOnly) {
            Copy-Item -LiteralPath $desktop -Destination (Join-Path $Output 'opencode-desktop.exe')
            Copy-Item -LiteralPath 'packages/desktop/plugins' -Destination (Join-Path $Output 'plugins') -Recurse
            Push-Location 'packages/desktop'
            try {
                & (Join-Path $root 'script/windows/browser.ps1') -Arch $arch -Destination (Join-Path $Output 'browser')
            } finally { Pop-Location }
        }
        Copy-Item -LiteralPath 'script/cethiah-agents' -Destination (Join-Path $Output 'agents') -Recurse
        $environment = @'
@echo off
set "CETHIAH_ISOLATED_PROFILE=1"
set "OPENCODE_DISABLE_AUTOUPDATE=1"
set "OPENCODE_DESKTOP_SERVER_CHANNEL=local"
set "RUNE_DIRS_ROOT=%LOCALAPPDATA%\Cethiah\profile\rune"
set "XDG_STATE_HOME=%LOCALAPPDATA%\Cethiah\profile\state"
set "XDG_DATA_HOME=%LOCALAPPDATA%\Cethiah\profile\data"
if not defined GH_CONFIG_DIR if defined XDG_CONFIG_HOME set "GH_CONFIG_DIR=%XDG_CONFIG_HOME%\gh"
if not defined GH_CONFIG_DIR set "GH_CONFIG_DIR=%APPDATA%\GitHub CLI"
set "XDG_CONFIG_HOME=%LOCALAPPDATA%\Cethiah\profile\config"
set "XDG_CACHE_HOME=%LOCALAPPDATA%\Cethiah\profile\cache"
set "OPENCODE_CONFIG_DIR=%XDG_CONFIG_HOME%\opencode"
set "OPENCODE_DB=opencode-local.db"
if not exist "%OPENCODE_CONFIG_DIR%\agents" mkdir "%OPENCODE_CONFIG_DIR%\agents"
for %%F in (study.md technical-guide.md) do (
  if not exist "%OPENCODE_CONFIG_DIR%\agents\%%F" if not exist "%OPENCODE_CONFIG_DIR%\agent\%%F" copy /-Y "%~dp0agents\%%F" "%OPENCODE_CONFIG_DIR%\agents\%%F" >nul
)
'@
        Set-Content -LiteralPath (Join-Path $Output 'cethiah-env.cmd') -Value $environment -Encoding Ascii
        Set-Content -LiteralPath (Join-Path $Output 'cethiah.cmd') -Value '@echo off', 'call "%~dp0cethiah-env.cmd"', '"%~dp0opencode-cli.exe" %*' -Encoding Ascii
        if (-not $CliOnly) {
            Set-Content -LiteralPath (Join-Path $Output 'cethiah-desktop.cmd') -Value @(
                '@echo off'
                'call "%~dp0cethiah-env.cmd"'
                'set "CETHIAH_PLUGINS_DIR=%~dp0plugins"'
                'set "OPENCODE_BROWSER_ENGINE_BIN=%~dp0browser\opencode-browser-engine.exe"'
                'set "OPENCODE_BROWSER_PROFILE=%XDG_STATE_HOME%\browser-profile"'
                'start "" "%~dp0opencode-desktop.exe" %*'
            ) -Encoding Ascii
        }
        Write-Host "Portable build staged at $Output"
    } finally { Pop-Location }
} finally {
    foreach ($name in $saved.Keys) { [Environment]::SetEnvironmentVariable($name, $saved[$name], 'Process') }
    Write-Host "Elapsed $((Get-Date) - $started)"
}
