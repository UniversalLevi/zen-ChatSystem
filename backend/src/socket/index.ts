import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { config } from '../config';
import { socketAuthMiddleware, AuthenticatedSocket } from '../middleware/socketAuth';
import { setupChatHandlers } from './handlers/chat';
import { setupAdminHandlers } from './handlers/admin';
import { setupDMHandlers } from './handlers/dm';
import { setupPostHandlers } from './handlers/posts';
import { setupCommunityHandlers } from './handlers/community';
import { ChatRoomService, UserService } from '../services';
import { log } from '../utils/logger';

let io: Server;

export const initializeSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    path: '/socket.io/',
    cors: {
      origin: config.cors.origin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000,
    allowEIO3: true,
    maxHttpBufferSize: 1e8, // 100MB
  });

  // Authentication middleware
  io.use(socketAuthMiddleware);

  io.on('connection', async (socket: Socket) => {
    const authSocket = socket as AuthenticatedSocket;
    const { userId, role } = authSocket.user;

    // Fetch user info for logging
    let userDisplayName = userId;
    let username: string | undefined;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
      username = user.username;
    } catch (error) {
      // If user fetch fails, continue with userId
    }

    log.socketEvent('connection', userId, {
      socketId: socket.id,
      role,
      ip: socket.handshake.address,
      userAgent: socket.handshake.headers['user-agent'],
      userDisplayName,
      username,
    });

    // Auto-join public room
    try {
      const publicRoom = await ChatRoomService.getOrCreatePublicRoom();
      socket.join(publicRoom._id.toString());
      log.room('auto_joined', publicRoom._id.toString(), userId, { 
        roomType: 'public',
        roomName: publicRoom.name || 'Public Chat',
        userDisplayName,
        username,
      });
    } catch (error) {
      log.error('Failed to auto-join public room', error, { userId, userDisplayName });
    }

    // Join user's personal notification room
    socket.join(`user:${userId}`);

    // Emit initial unread count for DMs
    try {
      const { DMService } = await import('../services/DMService');
      const unreadCount = await DMService.getUnreadCount(userId);
      socket.emit('notification:unread_count', { count: unreadCount });
      log.dm('unread_count_sent', '', userId, { unreadCount });
    } catch (error) {
      log.error('Failed to get unread count', error, { userId });
    }

    // If admin or super admin, join admin room
    if (role === 'ADMIN' || role === 'SUPER_ADMIN') {
      try {
        const adminRoom = await ChatRoomService.getOrCreateAdminInternalRoom();
        socket.join(adminRoom._id.toString());
        socket.join('admin:notifications');
        log.room('admin_joined', adminRoom._id.toString(), userId, { 
          roomType: 'admin_internal',
          roomName: adminRoom.name || 'Admin Internal',
          userDisplayName,
          username,
        });
      } catch (error) {
        log.error('Failed to join admin room', error, { userId, userDisplayName });
      }
    }

    // Setup event handlers
    setupChatHandlers(io, authSocket);
    setupAdminHandlers(io, authSocket);
    setupDMHandlers(io, authSocket);
    setupPostHandlers(io, authSocket);
    setupCommunityHandlers(io, authSocket);

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      const connectionTime = (socket.handshake as any).time;
      const duration = connectionTime ? Date.now() - connectionTime : undefined;
      
      log.socketEvent('disconnection', userId, {
        socketId: socket.id,
        reason,
        userDisplayName,
        username,
        ...(duration !== undefined && { duration }),
      });
    });

    // Handle errors
    socket.on('error', (error) => {
      log.error('Socket error', error, { userId, socketId: socket.id });
      socket.emit('error', { code: 'SOCKET_ERROR', message: 'An error occurred' });
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};

// Utility functions for emitting events
export const emitToRoom = (roomId: string, event: string, data: unknown): void => {
  io.to(roomId).emit(event, data);
};

export const emitToUser = (userId: string, event: string, data: unknown): void => {
  io.to(`user:${userId}`).emit(event, data);
};

export const emitToAdmins = (event: string, data: unknown): void => {
  io.to('admin:notifications').emit(event, data);
};

// Broadcast post events to all connected clients (global feed)
export const emitPostEvent = (event: string, data: unknown): void => {
  io.emit(event, data);
};

// Emit community events to specific community room
export const emitCommunityEvent = (communityId: string, event: string, data: unknown): void => {
  io.to(`community:${communityId}`).emit(event, data);
};

