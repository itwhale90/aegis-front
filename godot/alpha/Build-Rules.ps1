# Compatibility entry point for Build-Web.ps1 and previous developer commands.
$ErrorActionPreference = 'Stop'
node (Join-Path $PSScriptRoot 'build-rules.mjs')
if ($LASTEXITCODE) { throw 'Alpha rule build failed' }
