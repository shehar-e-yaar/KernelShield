@echo off
wsl.exe -d Ubuntu -u root --exec bash /root/ks-live/private-lab.sh engine
if errorlevel 1 goto failed
timeout /t 5 /nobreak >nul
wsl.exe -d Ubuntu -u root --exec bash /root/ks-live/private-lab.sh workers
if errorlevel 1 goto failed
wsl.exe -d Ubuntu -u root --exec bash /root/ks-live/private-lab.sh monitor
if errorlevel 1 goto failed
echo Open the existing dashboard or run Start-KernelShield.cmd
exit /b 0
:failed
echo Check the dedicated lab services in Ubuntu WSL.
pause
