@echo off
setlocal
cd /d "%~dp0.."
set "engine=shared\runtime\Godot_v4.8-stable_win64"
if not exist "%engine%_console.exe" (
  echo Run shared\Install-Godot.ps1 first.
  pause
  exit /b 1
)
set "project=archive\%~1\game"
if "%~1"=="comparison" set "project=archive\comparison\godot"
node shared\prepare.mjs "%~1" || (pause & exit /b 1)
"%engine%_console.exe" --headless --path "%project%" --import || (pause & exit /b 1)
start "" "%engine%.exe" --path "%project%"
