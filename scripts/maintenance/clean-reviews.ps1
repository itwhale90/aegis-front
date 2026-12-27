# Preview by default. Run with -Apply only after reviewing the list.
[CmdletBinding()]
param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).ProviderPath
$root = Join-Path $repo 'test-output'
if (!(Test-Path -LiteralPath $root -PathType Container)) { return }

function Assert-ReviewPath([string]$Path) {
    $resolved = (Resolve-Path -LiteralPath $Path).ProviderPath
    if ($resolved -ne $Path -or !$resolved.StartsWith($repo + [IO.Path]::DirectorySeparatorChar)) {
        throw "Unexpected path: $Path"
    }
    if ((Get-Item -Force -LiteralPath $Path).Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "Linked path: $Path"
    }
}

Assert-ReviewPath $root
function Get-ReviewGroup($Folder) {
    $dir = $Folder.FullName
    switch -Regex ($Folder.Name) {
        '^presentation-[a-z0-9]{6}$' {
            if (Test-Path -LiteralPath "$dir/restored.json" -PathType Leaf) { return 'presentation' }
        }
        '^foundry-alpha-[a-z0-9]{6}$' {
            if (Test-Path -LiteralPath "$dir/summary.json" -PathType Leaf) { return 'foundry-alpha' }
        }
        '^frames-alpha-[a-z0-9]{6}$' {
            if (Test-Path -LiteralPath "$dir/summary.json" -PathType Leaf) {
                $summary = Get-Content -LiteralPath "$dir/summary.json" -Raw -Encoding utf8 | ConvertFrom-Json
                $frames = $summary.models.PSObject.Properties.Value.frame | Sort-Object -Unique
                if ($frames) { return 'frames-' + ($frames -join '-') }
            }
        }
        '^00-qa-\d{13}$' {
            if (!(Test-Path -LiteralPath "$dir/04-model/model.glb" -PathType Leaf)) { return }
            $unit = Get-Content -LiteralPath "$dir/mech.json" -Raw -Encoding utf8 | ConvertFrom-Json
            if ($unit.id -ne $Folder.Name -or $unit.version -ne 'DRAFT') { return }
            $body = Get-Content -LiteralPath "$dir/02-blueprint/body.json" -Raw -Encoding utf8 | ConvertFrom-Json
            $weapon = if (Test-Path -LiteralPath "$dir/06-production/rifle.blend") { 'rifle' } else { 'none' }
            return "qa-$($body.frame)-$weapon"
        }
    }
}

# Keep the last completed run per configuration. Ignore failed and in-progress runs.
$seen = @{}
$old = @(
    foreach ($dir in (Get-ChildItem -LiteralPath $root -Directory | Sort-Object LastWriteTimeUtc -Descending)) {
        if ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
        $group = Get-ReviewGroup $dir
        if (!$group) { continue }
        if ($seen[$group]) { $dir }
        $seen[$group] = $true
    }
    foreach ($web in 'alpha-web','v6-web') {
        $path = Join-Path $root $web
        if (!(Test-Path -LiteralPath $path -PathType Container)) { continue }
        Assert-ReviewPath $path
        $latest = ''
        if (Test-Path -LiteralPath "$path/latest.txt") {
            $latest = (Get-Content -LiteralPath "$path/latest.txt" -Raw).Trim()
            if ($latest -notmatch '^[a-f0-9]{32}$') { throw "Invalid latest.txt in $web" }
        }
        $keep = $true
        foreach ($dir in (Get-ChildItem -LiteralPath $path -Directory | Sort-Object LastWriteTimeUtc -Descending)) {
            if ($dir.Name -notmatch '^[a-f0-9]{32}$' -or ($dir.Attributes -band [IO.FileAttributes]::ReparsePoint)) { continue }
            $site = Join-Path $dir.FullName 'site'
            if (!(Test-Path -LiteralPath "$site/index.html" -PathType Leaf) -or !(Test-Path -LiteralPath "$site/index.wasm" -PathType Leaf)) { continue }
            if ($keep) { $keep = $false; continue }
            if ($dir.Name -ne $latest -and !(Test-Path -LiteralPath "$site/.vercel")) { $dir }
        }
    }
)
$bytes = 0
foreach ($dir in $old) {
    Assert-ReviewPath $dir.FullName
    if ($dir.Parent.FullName -notin @($root,"$root/alpha-web","$root/v6-web").ForEach({[IO.Path]::GetFullPath($_)})) {
        throw "Unexpected parent: $dir"
    }
    $items = Get-ChildItem -LiteralPath $dir.FullName -Force -Recurse
    if ($items | Where-Object { $_.Attributes -band [IO.FileAttributes]::ReparsePoint -or $_.Name -in '.git','.vercel' -or $_.Name -like '.env*' }) {
        throw "Protected content in $dir"
    }
    $size = ($items | Where-Object { !$_.PSIsContainer } | Measure-Object Length -Sum).Sum
    $bytes += $size
    '{0,7:N1} MiB  {1}' -f ($size / 1MB), $dir.FullName.Substring($root.Length + 1)
}
if ($Apply) {
    foreach ($dir in $old) {
        Assert-ReviewPath $dir.FullName
        Remove-Item -LiteralPath $dir.FullName -Force -Recurse
    }
}
$label = if ($Apply) { 'Removed' } else { 'Preview' }
'{0}: {1} directories, {2:N1} MiB' -f $label, $old.Count, ($bytes / 1MB)
