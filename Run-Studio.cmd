@echo off
call "%~dp0godot\alpha2\Run-Alpha.cmd" --studio "%~1"
if errorlevel 1 (
  if "%~1"=="" pause
  exit /b 1
)
if /i not "%~1"=="--check" start "" "http://127.0.0.1:4179/studio/"
exit /b 0
