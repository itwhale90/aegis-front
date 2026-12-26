$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    node ../../scripts/prepare-presentation.mjs
    if ($LASTEXITCODE) { throw 'Invalid presentation package' }
    $tools = '../../test-output/alpha-tools'
    $bundle = "$tools/node_modules/.bin/esbuild.cmd"
    if (Test-Path '../../test-output/v6-tools/node_modules/.bin/esbuild.cmd') { $bundle = '../../test-output/v6-tools/node_modules/.bin/esbuild.cmd' }
    if (!(Test-Path $bundle)) {
        npm.cmd install --prefix $tools --no-fund --no-audit esbuild@0.25.12
        if ($LASTEXITCODE) { throw 'esbuild installation failed' }
    }
    New-Item -ItemType Directory -Force runtime | Out-Null
    & $bundle worker.mjs --bundle --platform=neutral --format=iife --define:import.meta.url=undefined --minify --outfile=runtime/rules.cjs
    if ($LASTEXITCODE) { throw 'Build rules failed' }
} finally { Pop-Location }
