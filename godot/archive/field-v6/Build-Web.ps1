$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $engine = Resolve-Path '..\..\shared\runtime\Godot_v4.8-stable_win64_console.exe'
    $template = '..\..\shared\runtime\editor_data\export_templates\4.8.stable\web_nothreads_release.zip'
    if (!(Test-Path $template)) { throw "Install Godot 4.8 Web template at $template" }
    $tools = '../../../.local/v6-tools'
    $bundle = "$tools/node_modules/.bin/esbuild.cmd"
    if (!(Test-Path $bundle)) {
        npm.cmd install --prefix $tools --no-fund --no-audit esbuild@0.25.12
        if ($LASTEXITCODE) { throw 'esbuild installation failed' }
    }
    node prepare.mjs
    if ($LASTEXITCODE) { throw 'V6 preparation failed' }
    node verify.mjs
    if ($LASTEXITCODE) { throw 'V6 rules failed' }

    # Keep the desktop import cache, worker location and save slot private.
    $build = New-Item -ItemType Directory -Path "../../../test-output/v6-web/$([guid]::NewGuid().ToString('N'))"
    $game = New-Item -ItemType Directory -Path "$build/game"
    $out = New-Item -ItemType Directory -Path "$build/site"
    Get-ChildItem game -Exclude '.godot','catalog.json' | Copy-Item -Destination $game.FullName -Recurse
    Add-Content -Path "$game/project.godot" -Value 'textures/vram_compression/import_etc2_astc=true' -Encoding utf8
    node --input-type=module -e "import fs from 'node:fs';const data=JSON.parse(fs.readFileSync('game/catalog.json'));delete data.node;fs.writeFileSync(process.argv[1],JSON.stringify(data))" "$game/catalog.json"
    if ($LASTEXITCODE) { throw 'Catalog failed' }
    & $bundle web-bridge.mjs --bundle --platform=browser --format=iife --define:process=undefined --define:import.meta.url=location.href --minify "--outfile=$out/battle.js"
    if ($LASTEXITCODE) { throw 'Battle bundle failed' }
    node verify-web.mjs "$out/battle.js"
    if ($LASTEXITCODE) { throw 'Web rules verification failed' }
    & $engine --headless --path $game.FullName --import *> "$build/import.log"
    if ($LASTEXITCODE -or (Select-String -Quiet -Path "$build/import.log" -Pattern '^(SCRIPT )?ERROR:')) { throw "See $build/import.log" }
    & $engine --headless --path $game.FullName --export-release Web "$out/index.html" *> "$build/export.log"
    if ($LASTEXITCODE -or (Select-String -Quiet -Path "$build/export.log" -Pattern '^(SCRIPT )?ERROR:')) { throw "See $build/export.log" }
    foreach ($file in 'index.wasm','index.pck','index.js','index.html','battle.js') {
        if (!(Test-Path "$out/$file")) { throw "Missing $file" }
    }
    Copy-Item "$out/index.html" -Destination "$out/field.html"
    Copy-Item web-index.html -Destination "$out/index.html"
    Copy-Item web.css,manifest.webmanifest -Destination $out.FullName
    Copy-Item web-vercel.json -Destination "$out/vercel.json"
    Write-Output "V6 Web ready: $out"
} finally { Pop-Location }
