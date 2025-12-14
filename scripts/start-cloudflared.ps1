# Start Cloudflare Tunnel (cloudflared) for both backend and frontend
# This is FREE and doesn't require an account!

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  Cloudflare Tunnel Setup" -ForegroundColor Cyan
Write-Host "  (Free alternative to ngrok)" -ForegroundColor Gray
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if cloudflared is available
Write-Host "Checking for cloudflared..." -ForegroundColor Yellow
$cloudflared = Get-Command cloudflared -ErrorAction SilentlyContinue

if (-not $cloudflared) {
    Write-Host "cloudflared not found. Installing via npx..." -ForegroundColor Yellow
    Write-Host "First run might take a moment to download..." -ForegroundColor Gray
    Write-Host ""
}

$projectRoot = Split-Path -Parent $PSScriptRoot

Write-Host "Starting Cloudflare tunnels..." -ForegroundColor Green
Write-Host "  Backend tunnel:  port 5000" -ForegroundColor Gray
Write-Host "  Frontend tunnel: port 3000" -ForegroundColor Gray
Write-Host ""
Write-Host "This will open two PowerShell windows." -ForegroundColor Yellow
Write-Host "Wait for URLs to appear, then run the auto-config script!" -ForegroundColor Yellow
Write-Host ""

# Start backend tunnel
Write-Host "Starting backend tunnel (port 5000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectRoot'; Write-Host 'Backend Tunnel (port 5000):' -ForegroundColor Green; Write-Host 'Waiting for URL...' -ForegroundColor Yellow; npx --yes cloudflared tunnel --url http://localhost:5000"

Start-Sleep -Seconds 2

# Start frontend tunnel
Write-Host "Starting frontend tunnel (port 3000)..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$projectRoot'; Write-Host 'Frontend Tunnel (port 3000):' -ForegroundColor Green; Write-Host 'Waiting for URL...' -ForegroundColor Yellow; npx --yes cloudflared tunnel --url http://localhost:3000"

Write-Host ""
Write-Host "✓ Tunnels are starting!" -ForegroundColor Green
Write-Host ""
Write-Host "Wait 10-15 seconds for URLs to appear in the two windows." -ForegroundColor Yellow
Write-Host "Then run this command in a NEW terminal:" -ForegroundColor Yellow
Write-Host "  node scripts/auto-setup-cloudflared.js" -ForegroundColor Cyan
Write-Host ""
Write-Host "Or manually copy the URLs from the tunnel windows and run:" -ForegroundColor Gray
Write-Host "  node scripts/update-cloudflared-env.js frontend-url backend-url" -ForegroundColor Gray

