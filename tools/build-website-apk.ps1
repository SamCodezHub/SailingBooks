# Run with JDK 21 and the Android SDK configured. The website edition uses
# its own signing identity. Never replace the key when updating the APK.
param([switch]$LocalOnly)
$ErrorActionPreference = 'Stop'
$previous = @{}
foreach ($name in 'JAVA_HOME','ANDROID_HOME','ANDROID_SDK_ROOT','SB_KEYSTORE_PASSWORD','SB_KEY_PASSWORD','SB_KEYSTORE','SB_KEY_ALIAS') {
    $previous[$name] = [Environment]::GetEnvironmentVariable($name)
}
Push-Location (Join-Path $PSScriptRoot '..')
try {
    $version = (Get-Content package.json -Raw | ConvertFrom-Json).version
    $apk = "downloads/Sailing-Books-$version.apk"
    node web/build.js
    if ($LASTEXITCODE) { throw 'Web build failed' }
    if ($LocalOnly) {
        $version = [regex]::Match((Get-Content android/app/build.gradle -Raw),'versionName "([^"]+)"').Groups[1].Value
        New-Item -ItemType Directory -Force -Path release/continue | Out-Null
        $apk = "release/continue/Sailing-Books-$version.apk"
    }
    node node_modules/@capacitor/cli/bin/capacitor sync android
    if ($LASTEXITCODE) { throw 'Android sync failed' }
    $env:SB_KEYSTORE = "$HOME\.toolchain\sailing-books-website.p12"
    $env:JAVA_HOME = "$HOME\.toolchain\jdk21\jdk-21.0.12.1+1"
    $env:ANDROID_HOME = "$HOME\AppData\Local\Android\Sdk"
    $env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
    $secure = Get-Content "$HOME\.toolchain\sailing-books-website.dpapi" -Raw | ConvertTo-SecureString
    $env:SB_KEYSTORE_PASSWORD = [Net.NetworkCredential]::new('', $secure).Password
    $env:SB_KEY_PASSWORD = $env:SB_KEYSTORE_PASSWORD
    $env:SB_KEY_ALIAS = 'sailingbooks'
    & .\android\gradlew.bat -p android --no-daemon -PwebsiteApk assembleRelease
    if ($LASTEXITCODE) { throw 'Android release build failed' }
    $metadata = Get-Content android/app/build/outputs/apk/release/output-metadata.json -Raw | ConvertFrom-Json
    if ($metadata.applicationId -ne 'com.sailingbooks.app.web' -or $metadata.elements[0].versionName -ne $version) {
        throw 'Unexpected Android package ID or version'
    }
    Copy-Item android/app/build/outputs/apk/release/app-release.apk $apk
    node web/build.js
    if ($LASTEXITCODE) { throw 'Website build failed' }
    Get-FileHash $apk
} finally {
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name])
    }
    Pop-Location
}
