@echo off
setlocal
set "PACKAGER=%~dp0create-release-zips.py"

where py.exe >nul 2>nul
if not errorlevel 1 goto use_py

where python.exe >nul 2>nul
if errorlevel 1 (
  echo Python 3 is required to create the ZIP archives.
  exit /b 1
)
python.exe "%PACKAGER%"
exit /b %ERRORLEVEL%

:use_py
py.exe -3 "%PACKAGER%"
exit /b %ERRORLEVEL%
