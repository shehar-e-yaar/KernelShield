@echo off
cd /d "%~dp0"
echo Open http://127.0.0.1:8080/ in your browser. Press Ctrl+C to stop.
wsl.exe -d Ubuntu -- ./build/ks-web
if errorlevel 1 pause
