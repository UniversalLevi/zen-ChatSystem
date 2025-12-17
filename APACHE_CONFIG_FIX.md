# Apache Configuration Fix for Uploads

## Problem
The Apache reverse proxy is currently routing `/uploads` requests to the frontend (Next.js) instead of the backend (Express), causing 404 errors.

## Solution
Add a specific proxy rule for `/uploads` **BEFORE** the frontend proxy rule.

## Updated Apache Configuration

Add this to `/etc/apache2/sites-available/zen-chat.conf` in the `<VirtualHost *:443>` section:

```apache
<VirtualHost *:443>
    ServerName zenguardhq.com

    SSLEngine on
    SSLCertificateFile /etc/letsencrypt/live/zenguardhq.com/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/zenguardhq.com/privkey.pem

    # Enable required modules for WebSocket
    RewriteEngine On

    # Backend API
    ProxyPass /api http://127.0.0.1:5001/api
    ProxyPassReverse /api http://127.0.0.1:5001/api

    # Uploads - MUST be before frontend proxy
    ProxyPass /uploads http://127.0.0.1:5001/uploads
    ProxyPassReverse /uploads http://127.0.0.1:5001/uploads

    # Socket.IO WebSocket
    RewriteCond %{HTTP:Upgrade} websocket [NC]
    RewriteCond %{HTTP:Connection} upgrade [NC]
    RewriteRule ^/socket.io/(.*) ws://127.0.0.1:5001/socket.io/$1 [P,L]

    ProxyPass /socket.io http://127.0.0.1:5001/socket.io
    ProxyPassReverse /socket.io http://127.0.0.1:5001/socket.io

    # Frontend (Next.js) - MUST be last
    ProxyPass / http://127.0.0.1:3001/
    ProxyPassReverse / http://127.0.0.1:3001/

    # Required headers
    ProxyPreserveHost On
    RequestHeader set X-Forwarded-Proto "https"
    RequestHeader set X-Forwarded-Port "443"
</VirtualHost>
```

## Steps to Apply

1. **Edit the Apache configuration:**
   ```bash
   sudo nano /etc/apache2/sites-available/zen-chat.conf
   ```

2. **Add the uploads proxy lines** (after `/api` and before `/socket.io`):
   ```apache
   # Uploads - MUST be before frontend proxy
   ProxyPass /uploads http://127.0.0.1:5001/uploads
   ProxyPassReverse /uploads http://127.0.0.1:5001/uploads
   ```

3. **Test the configuration:**
   ```bash
   sudo apache2ctl configtest
   ```

4. **If test passes, reload Apache:**
   ```bash
   sudo systemctl reload apache2
   # OR
   sudo service apache2 reload
   ```

5. **Verify the backend is running on port 5001:**
   ```bash
   pm2 list
   # Should show your backend process running
   ```

## Why This Works

- Apache processes `ProxyPass` directives in order
- More specific paths (like `/uploads`) must come before generic paths (like `/`)
- By adding `/uploads` before the frontend proxy, Apache will route upload requests to the backend
- The backend Express server has both static file serving and a fallback route handler for `/uploads`

## Verification

After applying the changes, test by accessing:
- `https://zenguardhq.com/uploads/images/2d3885b7-f74c-49ce-90b0-a821a1bb829b.jpeg`
- Should return the image instead of a 404

## Alternative: Serve Uploads Directly from Apache

If you prefer to serve uploads directly from Apache (faster, less load on Node.js):

```apache
# Serve uploads directly from filesystem (before any ProxyPass)
Alias /uploads /var/www/zen-ChatSystem/backend/uploads

<Directory /var/www/zen-ChatSystem/backend/uploads>
    Options -Indexes
    AllowOverride None
    Require all granted
    
    # Set proper MIME types
    <FilesMatch "\.(jpe?g|png|gif|webp)$">
        Header set Content-Type "image/jpeg"
    </FilesMatch>
    <FilesMatch "\.(mp4|webm|mov)$">
        Header set Content-Type "video/mp4"
    </FilesMatch>
    <FilesMatch "\.(webm|mp3|wav|ogg)$">
        Header set Content-Type "audio/webm"
    </FilesMatch>
    
    # CORS headers
    Header set Access-Control-Allow-Origin "*"
    Header set Cache-Control "public, max-age=31536000"
</Directory>
```

**Note:** If using the Alias method, you'll need to enable the `headers` module:
```bash
sudo a2enmod headers
sudo systemctl reload apache2
```

