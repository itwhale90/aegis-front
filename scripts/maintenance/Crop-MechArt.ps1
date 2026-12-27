# Crop exact source pixels on Windows. No resampling, compositing, palette or pose changes.
[CmdletBinding()]
param(
    [Parameter(Mandatory,Position=0)][ValidatePattern('^[0-9]{2,}-[a-z0-9-]+$')][string[]]$Id,
    [switch]$Draft,
    [switch]$Check
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$repo=Join-Path $PSScriptRoot '../..'
foreach ($key in $Id) {
    $dir=Join-Path $repo "mechs/$key"
    if ($Draft) {
        $dir=Join-Path $repo "production/drafts/$key"
        if (!(Test-Path -LiteralPath "$dir/mech.json") -and (Test-Path -LiteralPath "$repo/tmp/$key/mech.json")) {
            $dir=Join-Path $repo "tmp/$key"
        }
    }
    $mech=Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $dir 'mech.json') | ConvertFrom-Json
    $main=$mech.images | Where-Object id -eq 'main'
    $src=[Drawing.Bitmap]::new((Join-Path $dir $main.file))
    try {
        foreach ($item in $mech.images | Where-Object { $_.crop }) {
            if ($item.file -notmatch '^03-illustration/[a-z0-9-]+\.png$' -or $main.file -eq $item.file) { throw 'Unsafe crop target' }
            $dst=Join-Path $dir $item.file
            $x,$y,$w,$h=$item.crop
            if ($item.crop.Count -ne 4 -or $x -lt 0 -or $y -lt 0 -or $w -lt 1 -or $h -lt 1 -or ($x+$w) -gt $src.Width -or ($y+$h) -gt $src.Height) { throw "Invalid rectangle for $key" }
            $crop=$src.Clone([Drawing.Rectangle]::new($x,$y,$w,$h),$src.PixelFormat)
            try {
                if ($Check) {
                    $stream=[IO.MemoryStream]::new()
                    try {
                        $crop.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
                        $stream.Position=0
                        if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $dst).Hash) { throw "Stale crop $dst" }
                    } finally { $stream.Dispose() }
                } else { $crop.Save($dst,[Drawing.Imaging.ImageFormat]::Png) }
                Write-Output "$key $($item.id) $w x $h"
            } finally { $crop.Dispose() }
        }
    } finally { $src.Dispose() }
}
