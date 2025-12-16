import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { config } from '../config';
import { socketAuthMiddleware, AuthenticatedSocket } from '../middleware/socketAuth';
import { setupChatHandlers } from './handlers/chat';
import { setupAdminHandlers } from './handlers/admin';
import { setupDMHandlers } from './handlers/dm';
import { ChatRoomService } from '../services';

let io: Server;

export const initializeSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: config.cors.origin,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  // Authentication middleware
  io.use(socketAuthMiddleware);

  io.on('connection', async (socket: Socket) => {
    const authSocket = socket as AuthenticatedSocket;
    const { userId, role } = authSocket.user;

    console.log(`User connected: ${userId} (${role})`);

    // Auto-join public room
    try {
      const publicRoom = await ChatRoomService.getOrCreatePublicRoom();
      socket.join(publicRoom._id.toString());
    } catch (error) {
      console.error('Error joining public room:', error);
    }

    // Join user's personal notification room
    socket.join(`user:${userId}`);

    // Emit initial unread count for DMs
    try {
      const { DMService } = await import('../services/DMService');
      const unreadCount = await DMService.getUnreadCount(userId);
      socket.emit('notification:unread_count', { count: unreadCount });
    } catch (error) {
      console.error('Error getting unread count:', error);
    }

    // If admin, join admin room
    if (role === 'ADMIN') {
      try {
        const adminRoom = await ChatRoomService.getOrCreateAdminInternalRoom();
        socket.join(adminRoom._id.toString());
        socket.join('admin:notifications');
      } catch (error) {
        console.error('Error joining admin room:', error);
      }
    }

    // Setup event handlers
    setupChatHandlers(io, authSocket);
    setupAdminHandlers(io, authSocket);
    setupDMHandlers(io, authSocket);

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User disconnected: ${userId}`);
    });

    // Handle errors
    socket.on('error', (error) => {
      console.error(`Socket error for user ${userId}:`, error);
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

