@echo off
REM Pushes this folder to github.com/benlicas/koi-catch (first-time setup).
cd /d "%~dp0"
if not exist .git git init
git add .
git commit -m "Koi Catch v0.6"
git branch -M main
git remote get-url origin >nul 2>&1 || git remote add origin https://github.com/benlicas/koi-catch.git
git push -u origin main
echo.
echo Done. You can close this window.
pause
