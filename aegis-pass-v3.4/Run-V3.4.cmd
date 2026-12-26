@echo off
cd /d "%~dp0"
set "engine=..\aegis-godot-comparison\runtime\godot\Godot_v4.8-stable_win64.exe"
if not exist "%engine%" set "engine=..\..\aegis-godot-comparison\runtime\godot\Godot_v4.8-stable_win64.exe"
if not exist "%engine%" set "engine=godot.exe"
if not exist "game\.godot\imported" start "" /wait "%engine%" --headless --path game --import
start "" "%engine%" --path game --rendering-method forward_plus
