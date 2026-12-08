@echo off
setlocal
cd /d "%~dp0"
set "PORT=4173"
set "NODE_USE_ENV_PROXY=1"
set "NO_PROXY=127.0.0.1,localhost,%NO_PROXY%"

where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.13 or later before starting Tickleaf.
  pause
  exit /b 1
)
if not exist "node_modules\unpdf\package.json" (
  echo Installing project dependencies...
  call npm ci
  if errorlevel 1 goto failed
)
echo Open http://127.0.0.1:4173/announcements?q=300750
echo Keep this window open while using Tickleaf. Press Ctrl+C to stop.
node scripts/start.mjs
if errorlevel 1 goto failed
exit /b 0

:failed
echo Tickleaf could not start. See the error above.
pause
exit /b 1
