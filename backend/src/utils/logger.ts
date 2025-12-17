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

// Add console transport in development
if (process.env.NODE_ENV !== 'production') {
  logger.add(
    new winston.transports.Console({
      format: consoleFormat,
    })
  );
} else {
  // In production, also log to console but in JSON format
  logger.add(
    new winston.transports.Console({
      format: logFormat,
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

