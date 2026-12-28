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
    # Only export issued frames, even on PCs that still have old imports.
    Get-ChildItem game -Exclude '.godot','catalog.json','standard.json','models','art' | Copy-Item -Destination $game.FullName -Recurse
    $issued = (Get-Content game/catalog.json -Raw -Encoding utf8 | ConvertFrom-Json).models.PSObject.Properties.Name
    foreach ($folder in 'models','art') {
        $dest = New-Item -ItemType Directory -Path "$game/$folder"
        Get-ChildItem "game/$folder" -File | Where-Object {
            ($_.Name -split '\.')[0] -in $issued -or $_.Name -match '^(line\.|scout\.|shield\.|cannon\.|sniper\.|tempest\.|hangar\.|vfx-|eteru-)'
        } | Copy-Item -Destination $dest.FullName
    }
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
    # Publish only a successful export. Retire the previous generated site,
    # never user projects or an unfinished parallel build.
    $exports = $build.Parent.FullName
    $marker = Join-Path $exports 'latest.txt'
    $previous = if (Test-Path -LiteralPath $marker) { (Get-Content -LiteralPath $marker -Raw).Trim() }
    Set-Content -LiteralPath $marker -Value $build.Name -Encoding ascii
    function Remove-GeneratedExportPath([string]$relative) {
        if ($relative -notmatch '^[0-9a-f]{32}(\\game)?$') { return }
        $expected = Join-Path $exports $relative
        if (!(Test-Path -LiteralPath $expected -PathType Container)) { return }
        $dir = Get-Item -LiteralPath $expected -Force
        if ($dir.FullName -ne $expected -or ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint)) { return }
        if (Get-ChildItem -LiteralPath $expected -Force -Recurse -Attributes ReparsePoint | Select-Object -First 1) { return }
        Remove-Item -LiteralPath $expected -Recurse -Force -ErrorAction Continue
    }
    Remove-GeneratedExportPath ($build.Name + '\game')
    if ($previous -match '^[0-9a-f]{32}$' -and $previous -ne $build.Name) {
        $old = Join-Path $exports $previous
        if ((Test-Path -LiteralPath "$old/site/index.pck") -and (Test-Path -LiteralPath "$old/export.log") -and
            !(Get-ChildItem -LiteralPath $old -Force | Where-Object { $_.Name -notin 'site','game','import.log','export.log' })) {
            Remove-GeneratedExportPath $previous
        }
    }
    Write-Output "Alpha Web ready: $out"
} finally { Pop-Location }
