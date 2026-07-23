@echo off
setlocal
cd /d "%~dp0"
where pythonw.exe >NUL 2>&1
if errorlevel 1 (
  echo pythonw.exe was not found. Install Python or add Python to PATH.
  pause
  exit /b 1
)
start "" pythonw.exe "%~dp0run.py"
exit /b
