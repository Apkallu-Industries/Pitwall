@echo off
title iRacing AXIS MoTeC Bridge
echo ===================================================
echo   iRacing AXIS (MoTeC i2 Pro) Telemetry Bridge
echo ===================================================
echo.

set BRIDGE_SCRIPT=i2pro-udp-bridge.cjs

echo Starting iRacing Bridge (Listening on Port 9992)...
echo Forwarding to i2 Pro on Port 7573...
echo.
node %BRIDGE_SCRIPT%
echo.
echo If the bridge closed, press any key to exit.
pause
