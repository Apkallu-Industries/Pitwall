@echo off
title DDRE i2 Pro Live Bridge
echo ===================================================
echo   DDRE i2 Pro Live Telemetry Bridge Launcher
echo ===================================================
echo.

set BRIDGE_SCRIPT=i2pro-udp-bridge.cjs

echo [1] Launch PMR Bridge (Port 9991 -> 7573)
echo [2] Launch iRacing Bridge (Port 9992 -> 7573)
echo [3] Launch BOTH (Parallel)
echo.

set /p choice="Select Option (1-3): "

if "%choice%"=="1" (
    echo Starting PMR Bridge...
    node %BRIDGE_SCRIPT% pmr 9991
) else if "%choice%"=="2" (
    echo Starting iRacing Bridge...
    node %BRIDGE_SCRIPT% iracing 9992
) else if "%choice%"=="3" (
    echo Starting Dual Bridge Mode...
    start "i2Pro Bridge: PMR" node %BRIDGE_SCRIPT% pmr 9991
    start "i2Pro Bridge: iRacing" node %BRIDGE_SCRIPT% iracing 9992
    echo Bridges are running in separate windows.
    pause
) else (
    echo Invalid choice.
)
pause
