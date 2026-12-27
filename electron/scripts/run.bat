@echo off
setlocal

for %%I in ("%~dp0..\..") do set "PROJECT_ROOT=%%~fI"
set "BACKEND_DIR=%PROJECT_ROOT%\backend"
set "FRONTEND_DIR=%PROJECT_ROOT%\frontend"
if not defined DAIT_PORT set "DAIT_PORT=8000"

if not exist "%BACKEND_DIR%\app\main.py" (
  echo Backend application not found: "%BACKEND_DIR%\app\main.py"
  pause
  exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules" (
  echo Frontend dependencies not found. Run "npm install" in the frontend folder first.
  pause
  exit /b 1
)

if not exist "%BACKEND_DIR%\.venv\Scripts\python.exe" (
  echo Backend virtual environment not found: "%BACKEND_DIR%\.venv\Scripts\python.exe"
  echo Create it and install backend\requirements.txt before starting.
  pause
  exit /b 1
)

start "DAIT Backend" /D "%BACKEND_DIR%" "%BACKEND_DIR%\.venv\Scripts\python.exe" -m uvicorn app.main:app --reload --host 127.0.0.1 --port %DAIT_PORT%
start "DAIT Frontend" /D "%FRONTEND_DIR%" cmd.exe /k "npm.cmd run dev -- --host 127.0.0.1"

echo.
echo Backend:  http://127.0.0.1:%DAIT_PORT%
echo Frontend: http://127.0.0.1:5173
echo Close the DAIT Backend and DAIT Frontend windows to stop the services.
pause
