$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$engine = '..\..\shared\runtime\Godot_v4.8-stable_win64_console.exe'
if (!(Test-Path $engine)) { throw 'Run Install-Godot.ps1 first' }
New-Item -ItemType Directory -Force review | Out-Null
node prepare.mjs
if ($LASTEXITCODE) { throw 'V4 data validation failed' }
function Invoke-DuelCheck([string]$name, [string[]]$options, [string]$expected) {
    $log = "$PWD/review/$name.log"
    & $engine --path game --log-file $log @options
    if ($LASTEXITCODE -or (Select-String -Quiet -Path $log -Pattern '^(SCRIPT )?ERROR:|Assertion failed')) {
        throw "V4 $name failed. See $log"
    }
    if ($expected -and !(Select-String -Quiet -Path $log -Pattern $expected)) {
        throw "V4 $name incomplete. See $log"
    }
}
Invoke-DuelCheck 'import' @('--headless','--import') ''
Invoke-DuelCheck 'geometry' @('--headless','--script','res://audit.gd') '^SAMPLES '
Invoke-DuelCheck 'verify' @('--resolution','1152x648','--quit-after','1800','--','--review') '^V4 PASS pairs=9 contacts=15 captures=35'
