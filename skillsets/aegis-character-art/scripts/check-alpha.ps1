param([Parameter(Mandatory)][string[]]$Png)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
foreach($path in $Png){
    $file=Get-Item -LiteralPath $path
    $image=[System.Drawing.Bitmap]::new($file.FullName)
    try {
        if($image.RawFormat.Guid -ne [System.Drawing.Imaging.ImageFormat]::Png.Guid){throw "Expected PNG: $path"}
        $clear=0
        $solid=0
        $step=[Math]::Max(1,[int]([Math]::Min($image.Width,$image.Height)/128))
        for($y=0;$y -lt $image.Height;$y+=$step){
            for($x=0;$x -lt $image.Width;$x+=$step){
                $a=$image.GetPixel($x,$y).A
                if($a -eq 0){$clear++}
                if($a -ge 240){$solid++}
            }
        }
        if(!$clear -or !$solid){throw "Missing transparent background or opaque subject: $path"}
        "$($file.Name) $($image.Width)x$($image.Height) transparent=$clear opaque=$solid"
    } finally {$image.Dispose()}
}
