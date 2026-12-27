$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $engine = '..\..\shared\runtime\Godot_v4.8-stable_win64_console.exe'
    if (!(Test-Path $engine)) { throw 'Run ..\..\shared\Install-Godot.ps1 first' }
    New-Item -ItemType Directory -Force review | Out-Null
    node prepare.mjs
    if ($LASTEXITCODE) { throw 'Resource preparation failed' }
    node verify.mjs
    if ($LASTEXITCODE) { throw 'Rules verification failed' }
    function Invoke-V6Check([string]$name,[string[]]$options,[string]$expected){
        $log = "$PSScriptRoot/review/$name.log"
        & $engine --path game --log-file $log @options
        if ($LASTEXITCODE -or (Select-String -Quiet -Path $log -Pattern '^(SCRIPT )?ERROR:|Assertion failed|CrashHandler')) {
            throw "V6 $name failed. See $log"
        }
        if ($expected -and !(Select-String -Quiet -Path $log -Pattern $expected)) { throw "V6 $name incomplete" }
    }
    Invoke-V6Check 'import' @('--headless','--import') ''
    Invoke-V6Check 'verify' @('--resolution','1280x720','--fixed-fps','30','--quit-after','3200','--','--review') '^V6 PASS checks='
} finally { Pop-Location }
