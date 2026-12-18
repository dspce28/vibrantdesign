@echo off
cd /d "%~dp0"
echo Installing / checking packages...
call npm install
if errorlevel 1 echo. & echo INSTALL FAILED - send a screenshot of this window.
:run
echo Starting WhatsApp sender...
node sender.js
if %errorlevel%==2 (
  echo Restarting in 5 seconds...
  timeout /t 5 /nobreak >nul
  goto run
)
echo.
echo The sender stopped. Send a screenshot of this window if you did not expect that.
cmd /k
