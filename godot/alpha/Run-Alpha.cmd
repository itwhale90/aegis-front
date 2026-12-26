@echo off
setlocal
cd /d "%~dp0"
set "engine=..\shared\runtime\Godot_v4.8-stable_win64"
if not exist "%engine%_console.exe" (
  echo Run ..\shared\Install-Godot.ps1 first.
  pause
  exit /b 1
)
powershell.exe -NoProfile -File Build-Rules.ps1 || (pause & exit /b 1)
node prepare.mjs || (pause & exit /b 1)
"%engine%_console.exe" --headless --path game --import || (pause & exit /b 1)
start "" "%engine%.exe" --path game
