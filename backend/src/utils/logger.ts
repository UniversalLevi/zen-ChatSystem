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
    
    // Helper to get readable user identifier
    const getUserName = () => {
      if (meta.userDisplayName) return meta.userDisplayName;
      if (meta.username) return `@${meta.username}`;
      if (meta.userEmail) return meta.userEmail;
      return userId ? userId.substring(0, 8) + '...' : 'unknown';
    };
    
    // Helper to get readable room identifier
    const getRoomName = () => {
      if (meta.roomName) return `"${meta.roomName}"`;
      if (meta.roomType === 'public') return 'Public Chat';
      if (meta.roomType === 'admin_internal') return 'Admin Internal';
      if (meta.roomType === 'mentorship') return 'Mentorship Session';
      if (meta.roomType === 'user_dm') return 'User DM';
      if (meta.roomType === 'admin_dm') return 'Admin DM';
      return roomId ? roomId.substring(0, 8) + '...' : 'unknown';
    };
    
    // Build a readable message
    let msg = message;
    
    // Add context based on type
    if (type === 'socket_event' && action) {
      if (action === 'connection') {
        msg = `User connected: ${getUserName()}`;
        if (meta.role) msg += ` (${meta.role})`;
      } else if (action === 'disconnection') {
        msg = `User disconnected: ${getUserName()}`;
      } else {
        msg = `${action}: ${getUserName()}`;
      }
    } else if (type === 'message' && action) {
      msg = `Message ${action}`;
      if (meta.contentPreview) {
        msg += ` "${meta.contentPreview.substring(0, 50)}${meta.contentPreview.length > 50 ? '...' : ''}"`;
      }
      msg += ` by ${getUserName()}`;
      msg += ` in ${getRoomName()}`;
    } else if (type === 'room' && action) {
      msg = `Room ${action}: ${getRoomName()}`;
      if (userId) msg += ` by ${getUserName()}`;
    } else if (type === 'user_action' && action) {
      msg = `User ${action.replace(/_/g, ' ')}: ${getUserName()}`;
      if (meta.roomName) msg += ` in ${getRoomName()}`;
    } else if (type === 'dm' && action) {
      msg = `DM ${action}`;
      if (meta.targetUserName) msg += ` with ${meta.targetUserName}`;
      if (userId) msg += ` by ${getUserName()}`;
      if (meta.contentPreview) {
        msg += ` "${meta.contentPreview.substring(0, 50)}${meta.contentPreview.length > 50 ? '...' : ''}"`;
      }
    } else if (type === 'admin_action' && action) {
      msg = `Admin ${action.replace(/_/g, ' ')}: ${getUserName()}`;
      if (meta.targetDisplayName) {
        msg += ` on ${meta.targetDisplayName}`;
      } else if (meta.targetId) {
        msg += ` on ${meta.targetId.substring(0, 8)}...`;
      }
      if (meta.roomName) msg += ` in ${meta.roomName}`;
      if (meta.reason) msg += ` (${meta.reason})`;
    } else if (type === 'auth' && action) {
      msg = `Auth ${action}: ${getUserName()}`;
      if (meta.ip) msg += ` from ${meta.ip}`;
    } else if (type === 'upload' && action) {
      msg = `Upload ${action}: ${meta.filename || meta.originalName || 'unknown'}`;
      if (userId) msg += ` by ${getUserName()}`;
      if (meta.type) msg += ` (${meta.type})`;
    } else if (type === 'email' && action) {
      msg = `Email ${action}: ${meta.recipient || 'unknown'}`;
      if (meta.type) msg += ` (${meta.type})`;
      if (meta.senderName) msg += ` from ${meta.senderName}`;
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
      action: event,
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

