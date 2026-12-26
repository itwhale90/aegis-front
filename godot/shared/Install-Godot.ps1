$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$zip='runtime/godot48.zip'
New-Item -Type Directory -Force runtime | Out-Null
Invoke-WebRequest -Uri 'https://github.com/godotengine/godot-builds/releases/download/4.8-stable/Godot_v4.8-stable_win64.exe.zip' -OutFile $zip
if((Get-FileHash $zip).Hash -ne 'a7e86c1dcbf8a1846f5f26c3d35a2bdd222459b5fc74c52f13f4422941e38001'){throw 'Godot archive checksum mismatch'}
Expand-Archive -LiteralPath $zip -DestinationPath runtime -Force
New-Item -Type File -Force runtime/_sc_ | Out-Null
& '.\runtime\Godot_v4.8-stable_win64_console.exe' --version
