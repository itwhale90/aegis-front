$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot '../Run-Game.cmd') --check
if ($LASTEXITCODE) { throw 'Game verification failed' }
