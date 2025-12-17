import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import path from 'path';
import { config } from './config';
import { connectDatabase } from './config/database';
import { initializeSocket } from './socket';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { apiRateLimiter } from './middleware/rateLimit';
import { requestLogger } from './middleware/requestLogger';
import { UploadService } from './services/UploadService';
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

// Static file serving for uploads
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Routes
app.use('/api', routes);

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

