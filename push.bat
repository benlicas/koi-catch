@echo off
REM Commits everything and pushes to GitHub. Vercel redeploys automatically.
cd /d "%~dp0"
if not exist .git git init
git add .
git commit -m "Update %date% %time%"
git branch -M main
git remote get-url origin >NUL 2>&1 || git remote add origin https://github.com/benlicas/koi-catch.git
git push -u origin main
echo.
echo Done. Vercel will redeploy in about a minute.
pause
