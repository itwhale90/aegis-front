@echo off
echo [GitHub Sync Start]
echo.
echo 1. Pulling latest changes from server...
git pull origin main
echo.
echo 2. Saving your local changes...
git add .
set /p msg="Enter change message (press Enter for default 'update'): "
if "%msg%"=="" set msg=update
git commit -m "%msg%"
echo.
echo 3. Uploading to GitHub...
git push origin main
echo.
echo =======================================
echo [Sync Complete! Your work is safe.]
echo =======================================
pause
