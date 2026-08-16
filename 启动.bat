@echo off
cd /d "%~dp0"
call "%~dp0run-source.bat" %*
exit /b %ERRORLEVEL%
