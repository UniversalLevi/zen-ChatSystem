@echo off
REM Start Cloudflare Tunnel (cloudflared) for both backend and frontend
REM This is FREE and doesn't require an account!

echo ========================================
echo   Cloudflare Tunnel Setup
echo   (Free alternative to ngrok)
echo ========================================
echo.

REM Get the script directory and project root
set SCRIPT_DIR=%~dp0
set PROJECT_ROOT=%SCRIPT_DIR%..

echo Starting Cloudflare tunnels...
echo   Backend tunnel:  port 5000
echo   Frontend tunnel: port 3000
echo.
echo This will open two command windows.
echo Wait for URLs to appear, then run the auto-config script!
echo.

REM Start backend tunnel in a new window
echo Starting backend tunnel (port 5000)...
start "Backend Tunnel (port 5000)" cmd /k "cd /d %PROJECT_ROOT% && echo Backend Tunnel (port 5000): && echo Waiting for URL... && npx --yes cloudflared tunnel --url http://localhost:5000"

timeout /t 2 /nobreak >nul

REM Start frontend tunnel in a new window
echo Starting frontend tunnel (port 3000)...
start "Frontend Tunnel (port 3000)" cmd /k "cd /d %PROJECT_ROOT% && echo Frontend Tunnel (port 3000): && echo Waiting for URL... && npx --yes cloudflared tunnel --url http://localhost:3000"

echo.
echo ✓ Tunnels are starting!
echo.
echo Wait 10-15 seconds for URLs to appear in the two windows.
echo Then run this command in a NEW terminal:
echo   node scripts\auto-setup-cloudflared.js
echo.
echo Or manually copy the URLs from the tunnel windows and run:
echo   node scripts\update-cloudflared-env.js frontend-url backend-url
echo.
pause


















