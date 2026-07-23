@echo off
setlocal
cd /d "%~dp0"
where python.exe >NUL 2>&1
if errorlevel 1 (
  echo python.exe was not found. Install Python or add Python to PATH.
  pause
  exit /b 1
)
python.exe "%~dp0run.py"
if errorlevel 1 (
  echo.
  echo The app exited with an error. See logs\app.log.
  pause
  exit /b 1
)
exit /b
