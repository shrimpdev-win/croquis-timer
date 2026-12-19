# Wraps the Tauri NSIS bundle in the Modern Custom WebView2 Setup (installer/).
# Run after `npm run tauri build`; the public setup is the custom wizard, never the raw inner NSIS.
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-windows-setup.ps1
#   (or: npm run build:setup)
[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 3.0

$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content -LiteralPath (Join-Path $root 'src-tauri\tauri.conf.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$version = [string]$config.version
$name = [string]$config.productName
$header = "$name Setup"

$targetRoot = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { Join-Path $root 'src-tauri\target' }
$nsisDir = Join-Path $targetRoot 'release\bundle\nsis'
$manifest = Join-Path $root 'installer\Cargo.toml'
$installerTarget = Join-Path $root 'installer\target'
$payloadDir = Join-Path $root 'installer\payload'
$payload = Join-Path $payloadDir "croquis-timer-$version-nsis.exe"
$launcher = Join-Path $installerTarget 'release\croquis-timer-setup.exe'

function Assert-Product([string]$File, [string]$Description) {
    if (-not (Test-Path -LiteralPath $File -PathType Leaf)) {
        throw "Setup file not found: $File"
    }
    $info = (Get-Item -LiteralPath $File).VersionInfo
    if ($info.ProductVersion -cne $version -or $info.ProductName -cne $name -or $info.FileDescription -cne $Description) {
        throw "Unexpected product, version, or setup type in $File (got ProductName=$($info.ProductName), ProductVersion=$($info.ProductVersion), FileDescription=$($info.FileDescription); expected $name / $version / $Description)"
    }
}

# 1. Every manifest must already carry the release version.
if (-not (Select-String -LiteralPath $manifest -Pattern ('^version = "' + [regex]::Escape($version) + '"$') -Quiet)) {
    throw "Update installer/Cargo.toml to $version before building the setup."
}

# 2. Locate the Tauri NSIS output for this exact version.
$setup = Join-Path $nsisDir ($name + '_' + $version + '_x64-setup.exe')
if (-not (Test-Path -LiteralPath $setup -PathType Leaf)) {
    $found = @(Get-ChildItem -LiteralPath $nsisDir -Filter ('*_' + $version + '_*-setup.exe') -File -ErrorAction SilentlyContinue)
    if ($found.Count -ne 1) {
        throw "Tauri NSIS setup for $name $version not found in $nsisDir. Run 'npm run tauri build' first."
    }
    $setup = $found[0].FullName
}

# 3. Stage the raw NSIS as the payload. A re-run finds the already wrapped setup in place,
#    so reuse the previously staged payload instead of nesting the wizard inside itself.
if ((Get-Item -LiteralPath $setup).VersionInfo.FileDescription -cne $header) {
    Assert-Product $setup $name
    New-Item -ItemType Directory -Path $payloadDir -Force | Out-Null
    Copy-Item -LiteralPath $setup -Destination $payload -Force
} elseif (-not (Test-Path -LiteralPath $payload -PathType Leaf)) {
    throw "$setup is already the custom setup but no staged payload exists at $payload. Rebuild with 'npm run tauri build'."
}
Assert-Product $payload $name
$hash = (Get-FileHash -LiteralPath $payload -Algorithm SHA256).Hash.ToLowerInvariant()

# 4. Build the wrapper with the payload embedded (build.rs hashes it into the binary).
$previous = $env:CROQUIS_TIMER_NSIS_PAYLOAD
try {
    $env:CROQUIS_TIMER_NSIS_PAYLOAD = $payload
    & cargo build --locked --release --manifest-path $manifest --target-dir $installerTarget
    if ($LASTEXITCODE -ne 0) { throw "Custom setup build failed with exit code $LASTEXITCODE" }
} finally {
    $env:CROQUIS_TIMER_NSIS_PAYLOAD = $previous
}

# 5. Verify the wrapper identity and that it embeds exactly this payload digest.
Assert-Product $launcher $header
if (-not [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($launcher)).Contains($hash)) {
    throw "Setup is missing the verified NSIS payload digest $hash."
}

# 6. Replace the public *-setup.exe with the custom wizard.
Copy-Item -LiteralPath $launcher -Destination $setup -Force
Assert-Product $setup $header
$size = [math]::Round((Get-Item -LiteralPath $setup).Length / 1MB, 2)
Write-Output "Custom WebView2 setup ready: $setup ($size MB)"
Write-Output "Embedded NSIS payload SHA-256: $hash"
