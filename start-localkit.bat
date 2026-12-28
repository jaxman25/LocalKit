@echo off
setlocal EnableExtensions
cd /d "%~dp0"
set "SYS=%SystemRoot%\System32"

set "BASE_PORT=8080"
if not "%~1"=="" set "BASE_PORT=%~1"
echo %BASE_PORT%| "%SYS%\findstr.exe" /R /C:"^[0-9][0-9]*$" >nul
if errorlevel 1 (
  echo Invalid port: %BASE_PORT%
  echo Run this file without an argument to use port 8080.
  echo.
  pause
  exit /b 1
)
set "PORT=%BASE_PORT%"
set /a "MAX_PORT=BASE_PORT+10"
set "URL=http://localhost:%PORT%"

"%SYS%\netstat.exe" -ano | "%SYS%\findstr.exe" /R /C:":%PORT% .*LISTENING" >nul
if errorlevel 1 goto port_ready

"%SYS%\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri '%URL%/index.html' -TimeoutSec 2; if ($r.Content -match 'LocalKit') { exit 0 } else { exit 1 } } catch { exit 1 }"
if not errorlevel 1 (
  echo LocalKit is already running at %URL%.
  echo Opening it in your browser.
  if not defined LOCALKIT_NO_BROWSER start "" "%URL%"
  "%SYS%\ping.exe" -n 3 127.0.0.1 >nul
  exit /b 0
)

:next_port
set /a "PORT+=1"
if %PORT% GTR %MAX_PORT% goto no_port
"%SYS%\netstat.exe" -ano | "%SYS%\findstr.exe" /R /C:":%PORT% .*LISTENING" >nul
if not errorlevel 1 goto next_port

:port_ready
set "URL=http://localhost:%PORT%"
if not "%PORT%"=="%BASE_PORT%" echo Port %BASE_PORT% is busy. Starting LocalKit at %URL% instead.

set "PY="
"%SYS%\where.exe" py >nul 2>nul
if not errorlevel 1 set "PY=py"
if not defined PY (
  "%SYS%\where.exe" python >nul 2>nul
  if not errorlevel 1 set "PY=python"
)

if defined PY (
  echo Starting LocalKit at %URL%
  echo Keep this window open while you use the app. Press Ctrl+C to stop the server.
  echo.
  if not defined LOCALKIT_NO_BROWSER start "" /b "%SYS%\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process '%URL%'"
  %PY% -m http.server %PORT%
  goto finish
)

"%SYS%\where.exe" npx >nul 2>nul
if errorlevel 1 (
  echo LocalKit needs Python or Node.js to start the local server.
  echo Install Python from https://www.python.org/downloads/ or Node.js from https://nodejs.org/
  echo Then run this file again.
  echo.
  pause
  exit /b 1
)

echo Python was not found. Starting LocalKit with Node.js at %URL%
echo Keep this window open while you use the app. Press Ctrl+C to stop the server.
echo.
if not defined LOCALKIT_NO_BROWSER start "" /b "%SYS%\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process '%URL%'"
call npx --yes serve . -l %PORT%
goto finish

:no_port
echo LocalKit could not find a free port between %BASE_PORT% and %MAX_PORT%.
echo Close the program using port %BASE_PORT%, or pass another port: start-localkit.bat 9000
echo.
pause
exit /b 1

:finish
echo.
echo LocalKit server stopped.
if errorlevel 1 echo If the server did not start, port %PORT% may already be in use.
echo.
pause
endlocal
