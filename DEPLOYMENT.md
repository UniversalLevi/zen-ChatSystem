# ZEN Chat System - Production Deployment Guide

This guide covers deploying the ZEN Chat System on a VPS (Virtual Private Server).

## Prerequisites

- Node.js 18+ installed on your VPS
- MongoDB (local or MongoDB Atlas)
- Nginx or another reverse proxy (recommended)
- PM2 for process management (recommended)
- Domain name with SSL certificate

## Quick Start

### 1. Clone and Install

```bash
# Clone the repository
git clone <your-repo-url> /var/www/zen-chat
cd /var/www/zen-chat

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Configure Environment Variables

#### Backend (`backend/.env`)

```bash
cd backend
cp env.production.example .env
nano .env  # Edit with your production values
```

Required settings:
```env
PORT=5000
NODE_ENV=production
MONGODB_URI=mongodb://localhost:27017/zen-chat  # or MongoDB Atlas URI
JWT_ACCESS_SECRET=<generate-secure-random-string>
JWT_REFRESH_SECRET=<generate-secure-random-string>
CORS_ORIGIN=https://yourdomain.com
```

Generate secure secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

#### Frontend (`frontend/.env.local`)

```bash
cd frontend
cp env.production.example .env.local
nano .env.local  # Edit with your production values
```

Required settings:
```env
NEXT_PUBLIC_API_URL=https://yourdomain.com
```

### 3. Build the Frontend

```bash
cd frontend
npm run build
```

### 4. Create Admin User

```bash
cd backend
npx tsx scripts/seed-admin.ts
```

### 5. Start with PM2

```bash
# Install PM2 globally
npm install -g pm2

# Start backend
cd backend
pm2 start npm --name "zen-backend" -- start

# Start frontend
cd ../frontend
pm2 start npm --name "zen-frontend" -- start

# Save PM2 configuration
pm2 save
pm2 startup  # Follow instructions to enable auto-start on boot
```

### 6. Configure Nginx Reverse Proxy

Create `/etc/nginx/sites-available/zen-chat`:

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    # SSL certificates (use Let's Encrypt)
    ssl_certificate /etc/letsencrypt/live/yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/yourdomain.com/privkey.pem;

    # Frontend (Next.js)
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API
    location /api {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # WebSocket for Socket.IO
    location /socket.io {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/zen-chat /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 7. SSL with Let's Encrypt

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

## Environment Variables Reference

### Backend

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 5000 |
| `NODE_ENV` | Environment (development/production) | development |
| `MONGODB_URI` | MongoDB connection string | - |
| `JWT_ACCESS_SECRET` | JWT access token secret | - |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | - |
| `JWT_ACCESS_EXPIRES_IN` | Access token expiry | 15m |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token expiry | 7d |
| `CORS_ORIGIN` | Allowed CORS origins | http://localhost:3000 |

### Frontend

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_URL` | Backend API URL | http://localhost:5000 |
| `NEXT_PUBLIC_SOCKET_URL` | Socket.IO URL (optional) | Same as API URL |

## Useful Commands

```bash
# View logs
pm2 logs zen-backend
pm2 logs zen-frontend

# Restart services
pm2 restart zen-backend
pm2 restart zen-frontend

# Monitor
pm2 monit

# Update after code changes
cd /var/www/zen-chat
git pull
cd backend && npm install
cd ../frontend && npm install && npm run build
pm2 restart all
```

## Troubleshooting

### WebSocket Connection Issues
- Ensure Nginx is configured to proxy WebSocket connections
- Check that the Socket.IO path is correct in Nginx config
- Verify CORS settings in backend

### MongoDB Connection Issues
- Check MongoDB is running: `sudo systemctl status mongod`
- Verify connection string in `.env`
- Check firewall rules if using MongoDB Atlas

### SSL Certificate Issues
- Run `sudo certbot renew --dry-run` to test renewal
- Check certificate expiry: `sudo certbot certificates`

