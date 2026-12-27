@echo off
setlocal

for %%I in ("%~dp0..") do set "PROJECT_ROOT=%%~fI"
set "DATABASE=%PROJECT_ROOT%\backend\dait.db"
set "STORAGE=%PROJECT_ROOT%\backend\storage"
set "BACKUP_ROOT=%PROJECT_ROOT%\scripts\database-backups"

set "FOUND_DATA="
for %%F in ("%DATABASE%" "%DATABASE%-wal" "%DATABASE%-shm" "%DATABASE%-journal") do (
  if exist "%%~F" set "FOUND_DATA=1"
)
if exist "%STORAGE%\" set "FOUND_DATA=1"
if not defined FOUND_DATA (
  echo No repository-local development database or storage was found. Nothing was changed.
  exit /b 0
)

echo This resets only repository-local development data:
echo   %DATABASE%
echo   %STORAGE%
echo Storage will be backed up before removal.
echo It does not touch the installed DAIT profile.
echo Stop the development backend before continuing.
set /p "CONFIRM=Type RESET to back up and remove the development database and storage: "
if /I not "%CONFIRM%"=="RESET" (
  echo Cancelled. Nothing was changed.
  exit /b 0
)

for /f "delims=" %%T in ('powershell.exe -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "STAMP=%%T"
if not defined STAMP (
  echo Could not create a timestamp for the backup.
  exit /b 1
)
set "BACKUP_DIR=%BACKUP_ROOT%\dev-reset-%STAMP%"
if exist "%BACKUP_DIR%\" (
  echo Backup directory already exists. Nothing was removed: "%BACKUP_DIR%"
  exit /b 1
)
mkdir "%BACKUP_DIR%" 2>nul
if errorlevel 1 (
  echo Could not create the backup directory: "%BACKUP_DIR%"
  exit /b 1
)

for %%F in ("%DATABASE%" "%DATABASE%-wal" "%DATABASE%-shm" "%DATABASE%-journal") do (
  if exist "%%~F" (
    copy /b /y "%%~F" "%BACKUP_DIR%\%%~nxF" >nul
    if errorlevel 1 (
      echo Backup failed. The database was not removed.
      exit /b 1
    )
  )
)

if exist "%STORAGE%\" (
  robocopy "%STORAGE%" "%BACKUP_DIR%\storage" /E /COPY:DAT /DCOPY:DAT /R:2 /W:1 /XJ >nul
  if errorlevel 8 (
    echo Storage backup failed. The database and storage were not removed.
    exit /b 1
  )
)

for %%F in ("%DATABASE%" "%DATABASE%-wal" "%DATABASE%-shm" "%DATABASE%-journal") do (
  if exist "%%~F" (
    del /f /q "%%~F"
    if errorlevel 1 (
      echo Cleanup was incomplete. A backup is available at "%BACKUP_DIR%".
      exit /b 1
    )
  )
)

if exist "%STORAGE%\" (
  rmdir /s /q "%STORAGE%"
  if exist "%STORAGE%\" (
    echo Cleanup was incomplete. A backup is available at "%BACKUP_DIR%".
    exit /b 1
  )
)

echo Development database and storage reset. Backup: "%BACKUP_DIR%"
exit /b 0
