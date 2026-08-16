@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title AlgoLoop Source Launcher

echo.
echo ========================================
echo        AlgoLoop Source Launcher
echo ========================================
echo.

if not exist "package.json" (
  echo [ERROR] package.json was not found.
  echo Keep this script in the AlgoLoop project root.
  goto :failed
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found.
  echo Install Node.js 20 or newer from https://nodejs.org/
  goto :failed
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Reinstall Node.js and try again.
  goto :failed
)

for /f "delims=" %%v in ('node --version') do set "NODE_VERSION=%%v"
for /f "delims=" %%v in ('npm --version') do set "NPM_VERSION=%%v"
echo [ENV] Node.js %NODE_VERSION%
echo [ENV] npm %NPM_VERSION%
echo.

set "ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/"

if not exist "node_modules\.bin\electron-vite.cmd" (
  echo [SETUP] Installing project dependencies for the first run...
  echo         Keep this window open while packages are downloaded.
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed.
    goto :failed
  )
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo [SETUP] Downloading the Electron Windows runtime...
  call node "node_modules\electron\install.js"
  if errorlevel 1 (
    echo.
    echo [ERROR] Electron runtime download failed.
    goto :failed
  )
)

if /i "%~1"=="--check" (
  echo [CHECK] The source runtime is ready.
  exit /b 0
)

echo [START] Launching the AlgoLoop development environment...
echo [INFO] Close the AlgoLoop window to stop the development process.
echo.

call npm run dev
set "APP_EXIT_CODE=%ERRORLEVEL%"

if not "%APP_EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] AlgoLoop exited with code %APP_EXIT_CODE%.
  goto :failed
)

echo.
echo [DONE] AlgoLoop exited normally.
exit /b 0

:failed
echo.
echo Fix the error above, then run this launcher again.
echo.
pause
exit /b 1
