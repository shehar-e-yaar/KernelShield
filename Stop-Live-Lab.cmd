@echo off
wsl.exe -d Ubuntu -u root --exec bash /root/ks-live/private-lab.sh stop
if errorlevel 1 pause
