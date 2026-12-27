$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $engine = '..\..\shared\runtime\Godot_v4.8-stable_win64_console.exe'
    if (!(Test-Path $engine)) { throw 'Run ..\..\shared\Install-Godot.ps1 first' }
    New-Item -ItemType Directory -Force review | Out-Null
    node prepare.mjs
    if ($LASTEXITCODE) { throw 'V5 preparation failed' }
    function Invoke-V5Check([string]$name, [string[]]$options, [string]$expected) {
        $log = "$PSScriptRoot/review/$name.log"
        & $engine --path game --log-file $log @options
        if ($LASTEXITCODE -or (Select-String -Quiet -Path $log -Pattern '^(SCRIPT )?ERROR:|Assertion failed|CrashHandler')) {
            throw "V5 $name failed. See $log"
        }
        if ($expected -and !(Select-String -Quiet -Path $log -Pattern $expected)) {
            throw "V5 $name incomplete. See $log"
        }
    }
    Invoke-V5Check 'import' @('--headless','--import') ''
    Invoke-V5Check 'geometry' @('--headless','--script','res://audit.gd') '^SAMPLES 2232 '
    Invoke-V5Check 'verify' @('--resolution','1280x720','--fixed-fps','30','--quit-after','2400','--','--review') '^V5 PASS pairs=16 contacts=24 captures=86'
} finally { Pop-Location }
