@echo off
rem WiFork launcher - double click to view status, or pass an action
rem   run.cmd on         add split routes
rem   run.cmd off        remove split routes
rem   run.cmd status     show current path per target
rem   run.cmd test       verify which adapter each target uses
setlocal
set SCRIPT=%~dp0WiFork.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" %*
if "%~1"=="" pause
endlocal