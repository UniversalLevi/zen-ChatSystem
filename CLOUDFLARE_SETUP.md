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

### Step 3: Restart your servers ⚠️ IMPORTANT!

1. **Stop your frontend server** (Ctrl+C)
2. **Restart your frontend server** - This is required for Next.js to pick up the new env variables!
3. **Restart your backend server** (Ctrl+C and restart)

**Note:** Next.js embeds `NEXT_PUBLIC_*` environment variables at server start, so you MUST restart the frontend after running the update script!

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
- The system now automatically detects Cloudflare Tunnel origins - no need to manually add them!
- Make sure you restarted your backend server after updating the env files
- In development mode, the backend automatically accepts requests from Cloudflare Tunnel domains

### "ERR_NAME_NOT_RESOLVED" or wrong URL errors
- **You MUST restart your frontend server after running `update-cloudflared-env.js`!**
- Next.js only reads `NEXT_PUBLIC_*` environment variables when the server starts
- Make sure you ran the update script correctly: `node scripts/update-cloudflared-env.js <frontend-url> <backend-url>`
- Check that `frontend/.env.local` contains the correct `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL`
- The backend URL should be the Cloudflare Tunnel URL for port 5000, NOT the frontend URL

---

## Switching Back to Localhost

To switch back to localhost configuration:

```bash
node scripts/switch-to-localhost.js
```

Then restart both servers.

---

## How It Works

The system automatically detects your environment:

- **On localhost:** Uses `http://localhost:5000` for backend API/Socket
- **On Cloudflare Tunnel:** Automatically uses the configured Cloudflare backend URL
- **Backend CORS:** In development, automatically accepts requests from both localhost and Cloudflare Tunnel domains

No manual configuration needed! Just set up the Cloudflare tunnels and the system adapts automatically.

---

## Stopping the Tunnels

Simply close the two PowerShell windows that are running the tunnels, or press Ctrl+C in each window.





