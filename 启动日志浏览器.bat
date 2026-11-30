@echo off
chcp 65001 >nul
cd /d "%~dp0"
netstat -ano | findstr /R /C:":7788 .*LISTENING" >nul 2>&1
if errorlevel 1 (
  start "" /min node "%~dp0app\server.js"
  ping 127.0.0.1 -n 2 >nul
)
set "EDGE1=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
set "EDGE2=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%EDGE1%" (start "" "%EDGE1%" --app=http://localhost:7788 --window-size=1120,760 & exit /b)
if exist "%EDGE2%" (start "" "%EDGE2%" --app=http://localhost:7788 --window-size=1120,760 & exit /b)
set "CHROME1=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
set "CHROME2=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME1%" (start "" "%CHROME1%" --app=http://localhost:7788 --window-size=1120,760 & exit /b)
if exist "%CHROME2%" (start "" "%CHROME2%" --app=http://localhost:7788 --window-size=1120,760 & exit /b)
start "" http://localhost:7788


