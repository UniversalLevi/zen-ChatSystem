import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import path from 'path';
import fs from 'fs';
import { config } from './config';
import { connectDatabase } from './config/database';
import { initializeSocket } from './socket';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import { UploadService } from './services/UploadService';
import { AppUpdateService } from './services/AppUpdateService';
import { log } from './utils/logger';

const app = express();
const httpServer = createServer(app);

// Trust proxy for rate limiting to work behind reverse proxies (Cloudflare, nginx, etc.)
app.set('trust proxy', 1);

// Middleware
// CORS configuration: supports both function (for dynamic origins) and array (for static origins)
app.use(cors({
  origin: typeof config.cors.origin === 'function' ? config.cors.origin : config.cors.origin,
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logging (must be before routes)
app.use(requestLogger);

// Rate limiting
app.use('/api', apiRateLimiter);

// Ensure upload directories exist
UploadService.ensureUploadDirectories();

// Ensure APK directory exists
AppUpdateService.ensureAPKDirectory();

// Log upload directory status
const uploadsDir = path.join(process.cwd(), 'uploads');
if (fs.existsSync(uploadsDir)) {
  const imagesDir = path.join(uploadsDir, 'images');
  const videosDir = path.join(uploadsDir, 'videos');
  const voiceDir = path.join(uploadsDir, 'voice');
  const apksDir = path.join(uploadsDir, 'apks');
  log.info('Upload directories initialized', {
    baseDir: uploadsDir,
    imagesExists: fs.existsSync(imagesDir),
    videosExists: fs.existsSync(videosDir),
    voiceExists: fs.existsSync(voiceDir),
    apksExists: fs.existsSync(apksDir),
  });
} else {
  log.warn('Uploads directory does not exist', { path: uploadsDir });
}

// Static file serving for uploads (primary method)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), {
  setHeaders: (res, filePath) => {
    // Set proper content-type headers
    if (filePath.endsWith('.webm') || filePath.endsWith('.mp3') || filePath.endsWith('.wav') || filePath.endsWith('.ogg')) {
      res.setHeader('Content-Type', 'audio/webm');
    } else if (filePath.endsWith('.mp4') || filePath.endsWith('.webm')) {
      res.setHeader('Content-Type', 'video/mp4');
    } else if (filePath.endsWith('.jpeg') || filePath.endsWith('.jpg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    } else if (filePath.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else if (filePath.endsWith('.gif')) {
      res.setHeader('Content-Type', 'image/gif');
    } else if (filePath.endsWith('.apk')) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment');
    }
    // Enable CORS for uploads
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  }
}));

// Fallback route handler for uploads (in case static middleware doesn't work behind reverse proxy)
app.get('/uploads/:type/:filename', (req, res, next) => {
  const { type, filename } = req.params;
  
  // Validate type
  if (!['images', 'videos', 'voice', 'apks'].includes(type)) {
    return res.status(400).json({ success: false, error: 'Invalid upload type' });
  }
  
  const filePath = path.join(process.cwd(), 'uploads', type, filename);
  
  // Check if file exists
  if (!fs.existsSync(filePath)) {
    log.upload('not_found', 'anonymous', { type, filename, filePath });
    return res.status(404).json({ success: false, error: 'File not found' });
  }
  
  // Determine content type
  let contentType = 'application/octet-stream';
  if (type === 'images') {
    if (filename.endsWith('.jpeg') || filename.endsWith('.jpg')) contentType = 'image/jpeg';
    else if (filename.endsWith('.png')) contentType = 'image/png';
    else if (filename.endsWith('.gif')) contentType = 'image/gif';
    else if (filename.endsWith('.webp')) contentType = 'image/webp';
  } else if (type === 'videos') {
    if (filename.endsWith('.mp4')) contentType = 'video/mp4';
    else if (filename.endsWith('.webm')) contentType = 'video/webm';
    else if (filename.endsWith('.mov')) contentType = 'video/quicktime';
  } else if (type === 'voice') {
    if (filename.endsWith('.webm')) contentType = 'audio/webm';
    else if (filename.endsWith('.mp3')) contentType = 'audio/mpeg';
    else if (filename.endsWith('.wav')) contentType = 'audio/wav';
    else if (filename.endsWith('.ogg')) contentType = 'audio/ogg';
  } else if (type === 'apks') {
    if (filename.endsWith('.apk')) {
      contentType = 'application/vnd.android.package-archive';
      res.setHeader('Content-Disposition', 'attachment');
    }
  }
  
  // Set headers
  res.setHeader('Content-Type', contentType);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=31536000'); // Cache for 1 year
  
  // Send file
  res.sendFile(filePath, (err) => {
    if (err) {
      log.upload('serve_error', 'anonymous', { type, filename, error: err.message });
      next(err);
    }
  });
});

// Routes
app.use('/api', routes);

// Log registered routes in development
if (config.nodeEnv === 'development') {
  log.info('API routes registered', {
    communities: '/api/communities',
    communitiesTest: '/api/communities/test',
  });
}

// Error handler
app.use(errorHandler);

// Initialize
const startServer = async () => {
  try {
    // Connect to database
    await connectDatabase();

    // Initialize Socket.IO
    initializeSocket(httpServer);

    // Start server
    httpServer.listen(config.port, () => {
      log.info(`Server started on port ${config.port} (${config.nodeEnv})`);
    });
  } catch (error) {
    log.error('Failed to start server', error);
    process.exit(1);
  }
};

startServer();

export { app, httpServer };

