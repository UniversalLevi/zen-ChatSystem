import winston from 'winston';
import path from 'path';
import fs from 'fs';

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// Console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    let msg = `${timestamp} [${level}]: ${message}`;
    if (Object.keys(meta).length > 0) {
      msg += ` ${JSON.stringify(meta)}`;
    }
    return msg;
  })
);

// Readable format for production console (similar to other apps)
const readableFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf((info) => {
    const { timestamp, level, message, type, userId, roomId, messageId, action, ...meta } = info as any;
    
    // Build a readable message
    let msg = message;
    
    // Add context based on type
    if (type === 'socket_event' && action) {
      if (action === 'connection') {
        msg = `User connected: ${userId || 'unknown'}`;
        if (meta.role) msg += ` (${meta.role})`;
      } else if (action === 'disconnection') {
        msg = `User disconnected: ${userId || 'unknown'}`;
      } else {
        msg = `${action}: ${userId || 'unknown'}`;
      }
    } else if (type === 'message' && action) {
      msg = `Message ${action}: ${messageId || 'unknown'}`;
      if (userId) msg += ` by ${userId}`;
      if (roomId) msg += ` in room ${roomId}`;
    } else if (type === 'room' && action) {
      msg = `Room ${action}: ${roomId || 'unknown'}`;
      if (userId) msg += ` by ${userId}`;
    } else if (type === 'dm' && action) {
      msg = `DM ${action}: ${meta.conversationId || 'unknown'}`;
      if (userId) msg += ` by ${userId}`;
    } else if (type === 'admin_action' && action) {
      msg = `Admin ${action}: ${userId || 'unknown'}`;
      if (meta.targetId) msg += ` on ${meta.targetId}`;
    } else if (type === 'auth' && action) {
      msg = `Auth ${action}: ${userId || meta.email || 'unknown'}`;
    } else if (type === 'upload' && action) {
      msg = `Upload ${action}: ${meta.filename || 'unknown'}`;
      if (userId) msg += ` by ${userId}`;
    } else if (type === 'email' && action) {
      msg = `Email ${action}: ${meta.recipient || 'unknown'}`;
      if (meta.type) msg += ` (${meta.type})`;
    } else if (type === 'database' && action) {
      msg = `Database ${action}: ${meta.collection || 'unknown'}`;
    }
    
    // Add error details if present
    if (level === 'error' && meta.error) {
      const error = meta.error;
      if (error && typeof error === 'object' && 'message' in error) {
        msg += ` - ${(error as { message: string }).message}`;
      } else if (typeof error === 'string') {
        msg += ` - ${error}`;
      }
    }
    
    return msg;
  })
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { service: 'zen-chat-backend' },
  transports: [
    // Write all logs to combined.log
    new winston.transports.File({
      filename: path.join(logsDir, 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    // Write errors to error.log
    new winston.transports.File({
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

// Add console transport
if (process.env.NODE_ENV !== 'production') {
  // Development: colorized, readable format
  logger.add(
    new winston.transports.Console({
      format: consoleFormat,
    })
  );
} else {
  // Production: readable format for console (PM2 logs), JSON for files
  logger.add(
    new winston.transports.Console({
      format: readableFormat,
      level: 'info', // Only show info and above in production console
    })
  );
}

// Helper functions for structured logging
export const log = {
  // General info logs
  info: (message: string, meta?: Record<string, unknown>) => {
    logger.info(message, meta);
  },

  // Error logs
  error: (message: string, error?: Error | unknown, meta?: Record<string, unknown>) => {
    const errorMeta: Record<string, unknown> = { ...meta };
    
    if (error instanceof Error) {
      errorMeta.error = {
        message: error.message,
        stack: error.stack,
        name: error.name,
      };
    } else if (error) {
      errorMeta.error = error;
    }
    
    logger.error(message, errorMeta);
  },

  // Warning logs
  warn: (message: string, meta?: Record<string, unknown>) => {
    logger.warn(message, meta);
  },

  // Debug logs
  debug: (message: string, meta?: Record<string, unknown>) => {
    logger.debug(message, meta);
  },

  // User action logs
  userAction: (action: string, userId: string, meta?: Record<string, unknown>) => {
    logger.info(`User Action: ${action}`, {
      type: 'user_action',
      userId,
      ...meta,
    });
  },

  // Socket event logs
  socketEvent: (event: string, userId: string, meta?: Record<string, unknown>) => {
    logger.info(`Socket Event: ${event}`, {
      type: 'socket_event',
      userId,
      ...meta,
    });
  },

  // Message logs
  message: (action: string, messageId: string, userId: string, roomId: string, meta?: Record<string, unknown>) => {
    logger.info(`Message ${action}`, {
      type: 'message',
      action,
      messageId,
      userId,
      roomId,
      ...meta,
    });
  },

  // Room logs
  room: (action: string, roomId: string, userId: string, meta?: Record<string, unknown>) => {
    logger.info(`Room ${action}`, {
      type: 'room',
      action,
      roomId,
      userId,
      ...meta,
    });
  },

  // DM logs
  dm: (action: string, conversationId: string, userId: string, meta?: Record<string, unknown>) => {
    logger.info(`DM ${action}`, {
      type: 'dm',
      action,
      conversationId,
      userId,
      ...meta,
    });
  },

  // Admin action logs
  adminAction: (action: string, adminId: string, targetId?: string, meta?: Record<string, unknown>) => {
    logger.info(`Admin Action: ${action}`, {
      type: 'admin_action',
      adminId,
      targetId,
      ...meta,
    });
  },

  // Authentication logs
  auth: (action: string, userId?: string, meta?: Record<string, unknown>) => {
    logger.info(`Auth: ${action}`, {
      type: 'auth',
      action,
      userId,
      ...meta,
    });
  },

  // File upload logs
  upload: (action: string, userId: string, fileInfo: Record<string, unknown>, meta?: Record<string, unknown>) => {
    logger.info(`Upload ${action}`, {
      type: 'upload',
      action,
      userId,
      fileInfo,
      ...meta,
    });
  },

  // Email logs
  email: (action: string, recipient: string, meta?: Record<string, unknown>) => {
    logger.info(`Email ${action}`, {
      type: 'email',
      action,
      recipient,
      ...meta,
    });
  },

  // Database logs
  database: (action: string, collection: string, meta?: Record<string, unknown>) => {
    logger.info(`Database ${action}`, {
      type: 'database',
      action,
      collection,
      ...meta,
    });
  },
};

export default logger;

