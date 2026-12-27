@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
set "sys=%SystemRoot%\System32"
set "node=node.exe"
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)" >nul 2>&1
if not errorlevel 1 goto launch

rem Portable fallback for a fresh Windows checkout. No global install or PATH change.
set "version=v24.24.0"
set "hash=48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e"
set "node=runtime\node-%version%\node.exe"
if exist "%node%" (
  call :verify "%node%"
  if not errorlevel 1 goto launch
)
if not exist "runtime\node-%version%" (
  mkdir "runtime\node-%version%" || goto fail
)
echo [Alpha] Downloading portable Node.js %version% from nodejs.org...
"%sys%\curl.exe" -fSL --proto "=https" --retry 2 --connect-timeout 20 --max-time 600 -o "%node%.part" "https://nodejs.org/dist/%version%/win-x64/node.exe" || goto fail
call :verify "%node%.part" || goto integrity
move /y "%node%.part" "%node%" >nul || goto fail

:launch
if /i "%~1"=="--studio" (
  "%node%" "..\..\studio\launch.mjs" "%~2"
) else (
  "%node%" launch.mjs "%~1"
)
if errorlevel 1 goto fail
popd
exit /b 0

:verify
"%sys%\certutil.exe" -hashfile "%~1" SHA256 | "%sys%\findstr.exe" /i /x /c:"%hash%" >nul
exit /b %errorlevel%

:integrity
echo [Alpha] Node.js checksum verification failed. The downloaded file was not run.
:fail
echo [Alpha] Setup failed. Check the error above, network access and folder permissions.
popd
if "%~1"=="" pause
exit /b 1
