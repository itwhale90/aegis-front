$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $engine = Resolve-Path '..\shared\runtime\Godot_v4.8-stable_win64_console.exe'
    $template = '..\shared\runtime\editor_data\export_templates\4.8.stable\web_nothreads_release.zip'
    if (!(Test-Path $template)) { throw "Install Godot 4.8 Web template at $template" }
    .\Build-Rules.ps1
    node prepare.mjs
    if ($LASTEXITCODE) { throw 'Alpha preparation failed' }
    node verify-alpha.mjs
    if ($LASTEXITCODE) { throw 'Alpha rules failed' }

    # Keep the desktop import cache, worker location and save slot private.
    $build = New-Item -ItemType Directory -Path "../../test-output/alpha2-web/$([guid]::NewGuid().ToString('N'))"
    $game = New-Item -ItemType Directory -Path "$build/game"
    $out = New-Item -ItemType Directory -Path "$build/site"
    Get-ChildItem game -Exclude '.godot','catalog.json' | Copy-Item -Destination $game.FullName -Recurse
    Add-Content -Path "$game/project.godot" -Value 'textures/vram_compression/import_etc2_astc=true' -Encoding utf8
    node --input-type=module -e "import fs from 'node:fs';const data=JSON.parse(fs.readFileSync('game/catalog.json'));delete data.node;fs.writeFileSync(process.argv[1],JSON.stringify(data))" "$game/catalog.json"
    if ($LASTEXITCODE) { throw 'Catalog failed' }
    Copy-Item runtime/rules.cjs -Destination "$out/rules.js"
    Copy-Item web-bridge.mjs -Destination "$out/battle.js"
    & $engine --headless --path $game.FullName --import *> "$build/import.log"
    if ($LASTEXITCODE -or (Select-String -Quiet -Path "$build/import.log" -Pattern '^(SCRIPT )?ERROR:')) { throw "See $build/import.log" }
    & $engine --headless --path $game.FullName --export-release Web "$out/index.html" *> "$build/export.log"
    if ($LASTEXITCODE -or (Select-String -Quiet -Path "$build/export.log" -Pattern '^(SCRIPT )?ERROR:')) { throw "See $build/export.log" }
    foreach ($file in 'index.wasm','index.pck','index.js','index.html','battle.js','rules.js') {
        if (!(Test-Path "$out/$file")) { throw "Missing $file" }
    }
    Copy-Item "$out/index.html" -Destination "$out/field.html"
    Copy-Item web-index.html -Destination "$out/index.html"
    Copy-Item web.css,manifest.webmanifest -Destination $out.FullName
    Copy-Item web-vercel.json -Destination "$out/vercel.json"
    Set-Content -LiteralPath '../../test-output/alpha2-web/latest.txt' -Value $build.Name -Encoding ascii
    Write-Output "Alpha Web ready: $out"
} finally { Pop-Location }
