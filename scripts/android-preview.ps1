param([string]$Sdk = $env:ANDROID_HOME, [string]$Config = 'android/config.v1.2.9-preview.json')
$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (-not $Sdk -or -not (Test-Path -LiteralPath (Join-Path $Sdk 'platforms\android-36\android.jar'))) { throw 'Set ANDROID_HOME to an SDK containing platform 36 and Build Tools 36.1.0.' }
$env:ANDROID_HOME = [IO.Path]::GetFullPath($Sdk)
Push-Location $projectRoot
try {
    if (-not (Test-Path -LiteralPath 'frontend\node_modules')) { npm --prefix frontend ci; if ($LASTEXITCODE) { throw 'Frontend install failed.' } }
    Push-Location 'android/academic_reader'
    try {
        flutter pub get
        if ($LASTEXITCODE) { throw 'Flutter dependencies could not be installed.' }
        flutter build aar --no-debug --no-profile --release
        if ($LASTEXITCODE) { throw 'Flutter academic reader build failed.' }
    } finally { Pop-Location }
    npm --prefix frontend run build
    if ($LASTEXITCODE) { throw 'Frontend build failed.' }
    node scripts/android-prepare.mjs --config $Config --local-web frontend/dist
    if ($LASTEXITCODE) { throw 'Android source preparation failed.' }
    Push-Location 'android\generated'
    try { & .\gradlew.bat --no-daemon --console=plain -PrequireFlutterReader assembleDebug; if ($LASTEXITCODE) { throw 'Preview APK compilation failed.' } }
    finally { Pop-Location }
    $apk = Join-Path $projectRoot 'android\out\veltech-ams-mini-v1.2.9-preview.apk'
    $signer = Join-Path $env:ANDROID_HOME 'build-tools\36.1.0\apksigner.bat'
    & $signer verify --verbose 'android\generated\app\build\outputs\apk\debug\app-debug.apk'
    if ($LASTEXITCODE) { throw 'APK signature verification failed.' }
    New-Item -ItemType Directory -Path (Split-Path $apk -Parent) -Force | Out-Null
    Copy-Item -LiteralPath 'android\generated\app\build\outputs\apk\debug\app-debug.apk' -Destination $apk -Force
    $hash = (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant()
    [IO.File]::WriteAllText($apk+'.sha256', $hash+'  '+[IO.Path]::GetFileName($apk)+[Environment]::NewLine)
    Write-Output "Test-signed preview APK: $apk"
    Write-Output 'An update to the existing installed release requires its original private signing key. See README-HOW-TO-RUN.md.'
} finally { Pop-Location }
