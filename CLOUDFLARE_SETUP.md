# Cloudflare Tunnel Setup (Free Alternative to Ngrok)

Cloudflare Tunnel (cloudflared) is completely **FREE** and doesn't require an account for basic use!

## Quick Start

### Step 1: Start the tunnels

**Windows:**
```batch
.\scripts\start-cloudflared.bat
```

**Or if you prefer PowerShell:**
```powershell
.\scripts\start-cloudflared.ps1
```

> **Note:** Batch file (`.bat`) is recommended for Windows as it avoids PowerShell parsing issues.

This will open two PowerShell windows, one for each tunnel. Wait 10-15 seconds for the URLs to appear in each window.

The URLs will look like:
- `https://xxxx-xx-xx-xx-xx.trycloudflare.com`

### Step 2: Configure environment

**Option A - Interactive (Recommended):**
```powershell
node scripts/auto-setup-cloudflared.js
```
Then paste the URLs when prompted.

**Option B - Direct:**
```powershell
node scripts/update-cloudflared-env.js <frontend-url> <backend-url>
```

Example:
```powershell
node scripts/update-cloudflared-env.js https://abc-123.trycloudflare.com https://def-456.trycloudflare.com
```

### Step 3: Restart your servers

1. Restart your backend server
2. Restart your frontend server

### Step 4: Share the URL!

Share the frontend URL (from the port 3000 tunnel) with your friend.

---

## What You Need Running

- ✅ Backend server on port 5000
- ✅ Frontend server on port 3000

**Note:** Use `start-cloudflared.bat` (batch file) for Windows - it's simpler and avoids PowerShell issues!

---

## Advantages Over Ngrok

- ✅ **Completely free** - No account needed
- ✅ **Multiple tunnels** - Can run as many as you want
- ✅ **No time limits** - Tunnels stay up as long as you keep them running
- ✅ **Fast and reliable** - Powered by Cloudflare's network
- ✅ **No signup required** - Just works!

---

## Troubleshooting

### "cloudflared not found"
- The script will automatically install it via `npx` on first run
- First run might take a moment to download

### URLs not appearing
- Wait a bit longer (10-15 seconds)
- Check the tunnel windows for any error messages
- Make sure ports 5000 and 3000 are accessible (servers are running)

### CORS errors
- Make sure you restarted your backend server after updating the env files
- Check that the frontend URL is in the CORS_ORIGIN in backend/.env

---

## Stopping the Tunnels

Simply close the two PowerShell windows that are running the tunnels, or press Ctrl+C in each window.

