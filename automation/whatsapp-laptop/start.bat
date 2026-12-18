@echo off
cd /d "%~dp0"
echo Installing / checking packages...
call npm install
if errorlevel 1 echo. & echo INSTALL FAILED - send a screenshot of this window.
echo Starting WhatsApp sender...
node sender.js
echo.
echo The sender stopped. Send a screenshot of this window if you did not expect that.
cmd /k
