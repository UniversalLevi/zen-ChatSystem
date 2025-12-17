# Fix for Next.js Static Files 404 Errors

## Problem
Next.js static files (`_next/static/`, CSS, JS) are returning 404 because Apache isn't proxying them correctly.

## Quick Fix

Add this line to your Apache config **BEFORE** the frontend proxy rule:

```apache
# Next.js static files
ProxyPass /_next http://127.0.0.1:3001/_next
ProxyPassReverse /_next http://127.0.0.1:3001/_next
```

## Complete Updated Configuration

```apache
<VirtualHost *:443>
    ServerName zenguardhq.com

    SSLEngine on
    SSLCertificateFile /etc/letsencrypt/live/zenguardhq.com/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/zenguardhq.com/privkey.pem

    RewriteEngine On

    # Backend API
    ProxyPass /api http://127.0.0.1:5001/api
    ProxyPassReverse /api http://127.0.0.1:5001/api

    # Uploads
    ProxyPass /uploads http://127.0.0.1:5001/uploads
    ProxyPassReverse /uploads http://127.0.0.1:5001/uploads

    # Socket.IO WebSocket
    RewriteCond %{HTTP:Upgrade} websocket [NC]
    RewriteCond %{HTTP:Connection} upgrade [NC]
    RewriteRule ^/socket.io/(.*) ws://127.0.0.1:5001/socket.io/$1 [P,L]

    ProxyPass /socket.io http://127.0.0.1:5001/socket.io
    ProxyPassReverse /socket.io http://127.0.0.1:5001/socket.io

    # Next.js static files - ADD THIS
    ProxyPass /_next http://127.0.0.1:3001/_next
    ProxyPassReverse /_next http://127.0.0.1:3001/_next

    # Frontend (Next.js) - MUST be last
    ProxyPass / http://127.0.0.1:3001/
    ProxyPassReverse / http://127.0.0.1:3001/

    ProxyPreserveHost On
    RequestHeader set X-Forwarded-Proto "https"
    RequestHeader set X-Forwarded-Port "443"
</VirtualHost>
```

## Steps

1. Edit config: `sudo nano /etc/apache2/sites-available/zen-chat.conf`
2. Add the `/_next` proxy lines (shown above)
3. Test: `sudo apache2ctl configtest`
4. Reload: `sudo systemctl reload apache2`

The key is that `/_next` must be proxied BEFORE the catch-all `/` proxy.

