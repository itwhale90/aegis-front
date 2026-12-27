$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $engine = Join-Path $PSScriptRoot 'shared/runtime/Godot_v4.8-stable_win64_console.exe'
    if (!(Test-Path $engine)) { throw 'Run shared/Install-Godot.ps1 first' }
    New-Item -ItemType Directory -Force review | Out-Null
    function Invoke-SceneCheck([string]$name, [string]$project, [string[]]$options, [string]$expected) {
        $log = "$PSScriptRoot/review/$name.log"
        & $engine --path "archive/$project" --log-file $log @options
        if ($LASTEXITCODE -or (Select-String -Quiet -Path $log -Pattern '^(SCRIPT )?ERROR:|Assertion failed')) {
            throw "$name failed. See $log"
        }
        if ($expected -and !(Select-String -Quiet -Path $log -Pattern $expected)) {
            throw "$name incomplete. See $log"
        }
    }
    Push-Location archive/duel-v1
    try {
        node synth.mjs
        if ($LASTEXITCODE) { throw 'V1 generation failed' }
        $files = @(Get-ChildItem ../../shared/sfx/*.wav)
        if ($files.Count -ne 9) { throw 'Expected 9 shared sounds' }
        foreach ($file in $files) {
            if ((Get-FileHash $file.FullName).Hash -ne (Get-FileHash "game/sfx/$($file.Name)").Hash) {
                throw "V1 sound mismatch $($file.Name)"
            }
        }
        Write-Output 'V1 SFX PASS 9'
    } finally { Pop-Location }
    node shared/prepare.mjs comparison duel-v2 duel-v3
    if ($LASTEXITCODE) { throw 'Resource preparation failed' }
    foreach ($project in 'comparison/godot','duel-v2/game','duel-v3/game') {
        Invoke-SceneCheck ($project.Split('/')[0]+'-import') $project @('--headless','--import') ''
    }
    Invoke-SceneCheck 'comparison' 'comparison/godot' @('--fixed-fps','60','--quit-after','900','--','--autotest') '^COMPARISON_RUNTIME_PASS '
    Invoke-SceneCheck 'v2' 'duel-v2/game' @('--fixed-fps','60','--quit-after','1200','--','--shots') '^V2 PASS 5 \[4, 1\]'
    $matrix = @('--fixed-fps','30','--quit-after','2000','--','--matrix')
    Invoke-SceneCheck 'v34' 'duel-v3/game' $matrix '^MATRIX PASS 12 '
    Invoke-SceneCheck 'v34-clean' 'duel-v3/game' ($matrix + '--clean') '^MATRIX PASS 12 '
    & ./archive/duel-v4/Verify-V4.ps1
    & "$PSScriptRoot/archive/duel-v5/Verify-V5.ps1"
    Write-Output 'ALL PASS'
} finally { Pop-Location }
