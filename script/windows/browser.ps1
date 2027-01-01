# Called from packages/desktop. Use the same stock CEF distribution as Linux.
param(
    [Parameter(Mandatory)][ValidateSet('x64','arm64')][string] $Arch,
    [Parameter(Mandatory)][string] $Destination
)
$ErrorActionPreference = 'Stop'
$cpu = if ($Arch -eq 'arm64') { 'aarch64' } else { 'x86_64' }
$triple = "$cpu-pc-windows-msvc"
# CEF's longest MSVC object path adds 203 characters on x64, 204 on ARM64.
# The checkout-relative path hit 262 characters on windows-2025.
$build = if ($env:CETHIAH_BROWSER_BUILD_DIR) {
    [IO.Path]::GetFullPath($env:CETHIAH_BROWSER_BUILD_DIR)
} elseif ($env:GITHUB_ACTIONS -eq 'true' -and $env:RUNNER_TEMP) {
    Join-Path $env:RUNNER_TEMP 'cb'
} else {
    Join-Path $env:LOCALAPPDATA 'Cethiah\build'
}
$target = Join-Path $build 't'
if ($target.Length + 204 -ge 260) {
    throw 'Choose a shorter writable path for CETHIAH_BROWSER_BUILD_DIR before building the Windows browser.'
}
$lock = Get-Content -Raw -LiteralPath 'apps/browser-engine/Cargo.lock'
if ($lock -notmatch 'name = "cef-dll-sys"\r?\nversion = "[^"]+\+([\d.]+)"') { throw 'Missing CEF version in the engine lockfile.' }
$version = $Matches[1]
$cache = Join-Path $build 'cef'
$previousCef = $env:CEF_PATH
$previousFlags = $env:RUSTFLAGS
try {
    $env:CEF_PATH = $cache
    # Use the same sandboxed client DLL and CRT linkage as the native engine packager.
    $env:RUSTFLAGS = '-C target-feature=+crt-static -C link-arg=/NODEFAULTLIB:libucrt.lib -C link-arg=/DEFAULTLIB:ucrt.lib'
    Write-Host "Building Cethiah browser with CEF $version ($Arch) in $target"
    & cargo build --manifest-path apps/browser-engine/Cargo.toml --target-dir $target --target $triple --release --locked --lib --jobs 1
    if ($LASTEXITCODE) { throw 'Browser engine build failed.' }
} finally {
    $env:CEF_PATH = $previousCef
    $env:RUSTFLAGS = $previousFlags
}

$cef = Join-Path $cache "$version/cef_windows_$cpu"
New-Item -ItemType Directory -Path $Destination | Out-Null
foreach ($file in @('chrome_elf.dll','libcef.dll','dxcompiler.dll','resources.pak','icudtl.dat','chrome_100_percent.pak','chrome_200_percent.pak','v8_context_snapshot.bin','CREDITS.html')) {
    Copy-Item -LiteralPath (Join-Path $cef $file) -Destination $Destination
}
Copy-Item -LiteralPath (Join-Path $cef 'locales') -Destination $Destination -Recurse
Copy-Item -LiteralPath (Join-Path $target "$triple/release/opencode_browser_engine.dll") -Destination (Join-Path $Destination 'opencode-browser-engine.dll')

# Stock CEF keeps the license in the verified archive alongside its extracted files.
$archive = (Get-Content -LiteralPath (Join-Path $cef 'archive.json') -Raw | ConvertFrom-Json).name
if ($archive -notmatch '^(cef_binary_[\w.+-]+_windows(?:64|arm64)_minimal)\.tar\.bz2$') { throw 'Unexpected Windows CEF archive name.' }
& "$env:SystemRoot\System32\tar.exe" -xf (Join-Path $cache "$version/$archive") -C $Destination --strip-components 1 "$($Matches[1])/LICENSE.txt"
if ($LASTEXITCODE -or !(Test-Path -LiteralPath (Join-Path $Destination 'LICENSE.txt') -PathType Leaf)) { throw 'CEF license extraction failed.' }

# CEF starts the sandbox through bootstrap.exe. Match Chromium's 8 MiB stack reserve.
$engine = Join-Path $Destination 'opencode-browser-engine.exe'
Copy-Item -LiteralPath (Join-Path $cef 'bootstrap.exe') -Destination $engine
$editbin = (Get-Command editbin.exe -ErrorAction SilentlyContinue).Source
if (!$editbin) {
    $vswhere = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Microsoft Visual Studio/Installer/vswhere.exe'
    $editbin = & $vswhere -latest -products '*' -find "VC\Tools\MSVC\**\bin\Host$Arch\$Arch\editbin.exe" | Sort-Object -Descending | Select-Object -First 1
}
if (!$editbin) { throw 'Visual Studio Build Tools editbin.exe is required for the browser.' }
& $editbin /NOLOGO /STACK:8388608 $engine
if ($LASTEXITCODE) { throw 'CEF bootstrap stack configuration failed.' }
