import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../../middleware/socketAuth';
import { ChatRoomService, ChatService, ModerationService, SystemMessageService, UserService } from '../../services';
import { canMonitorRoom } from '../../guards/roomGuards';
import { emitToRoom, emitToUser } from '../index';
import { log } from '../../utils/logger';

export const setupAdminHandlers = (io: Server, socket: AuthenticatedSocket): void => {
  const { userId, role } = socket.user;

  // Only setup admin handlers for admins and super admins
  if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
    return;
  }

  // Start monitoring a room
  socket.on('admin:monitor', async ({ roomId, silent = true }) => {
    try {
      const validation = await canMonitorRoom(userId, roomId);
      
      if (!validation.valid) {
        socket.emit('error', { code: validation.code, message: validation.error });
        return;
      }

      await ChatRoomService.enableMonitoring(roomId, userId, silent);
      
      // Join the room to receive messages
      socket.join(roomId);
      socket.join(`monitor:${roomId}`);

      socket.emit('monitoring_started', { roomId, silent });

      // Fetch user and room info for logging
      let userDisplayName = userId;
      let roomName = roomId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        const room = await ChatRoomService.getById(roomId);
        roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
      } catch (error) {
        // Continue with IDs if fetch fails
      }

      log.adminAction('start_monitoring', userId, roomId, { 
        silent,
        userDisplayName,
        roomName,
      });

      // If not silent, notify the room
      if (!silent) {
        const room = await ChatRoomService.getById(roomId);
        await SystemMessageService.createSystemMessage(
          roomId,
          room.type,
          'ADMIN_JOINED',
          'Admin'
        );
      }
    } catch (error) {
      log.error('Failed to start monitoring', error, { userId, roomId });
      socket.emit('error', { code: 'MONITOR_ERROR', message: 'Failed to start monitoring' });
    }
  });

  // Stop monitoring
  socket.on('admin:stop_monitor', async ({ roomId }) => {
    try {
      await ChatRoomService.disableMonitoring(roomId, userId);
      
      socket.leave(`monitor:${roomId}`);
      socket.emit('monitoring_stopped', { roomId });
      log.adminAction('stop_monitoring', userId, roomId);
    } catch (error) {
      log.error('Failed to stop monitoring', error, { userId, roomId });
    }
  });

  // Forward messages
  socket.on('admin:forward', async ({ messageIds, targetRoomId, note }) => {
    try {
      const forwardedMessages = await ChatService.forwardMessages(
        messageIds,
        targetRoomId,
        userId,
        note
      );

      // Emit to target room (admin only visibility)
      forwardedMessages.forEach((msg) => {
        io.to(targetRoomId).emit('new_message', msg);
      });

      socket.emit('messages_forwarded', {
        count: forwardedMessages.length,
        targetRoomId,
      });
      // Fetch user and room info for logging
      let userDisplayName = userId;
      let targetRoomName = targetRoomId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        const room = await ChatRoomService.getById(targetRoomId);
        targetRoomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
      } catch (error) {
        // Continue with IDs if fetch fails
      }

      log.adminAction('forward_messages', userId, undefined, {
        messageCount: messageIds.length,
        targetRoomId,
        targetRoomName,
        userDisplayName,
      });
    } catch (error) {
      log.error('Failed to forward messages', error, { userId, messageIds, targetRoomId });
      socket.emit('error', { code: 'FORWARD_ERROR', message: 'Failed to forward messages' });
    }
  });

  // Delete message (real-time notification)
  socket.on('admin:delete_message', async ({ messageId, reason }) => {
    try {
      const message = await ChatService.deleteMessage(messageId, userId, reason, 'ADMIN');

      // Notify room
      io.to(message.chatRoomId.toString()).emit('message_deleted', { messageId });

      socket.emit('message_deleted_success', { messageId });
      log.adminAction('delete_message', userId, messageId, {
        roomId: message.chatRoomId.toString(),
        reason,
      });
    } catch (error) {
      log.error('Failed to delete message', error, { userId, messageId });
      socket.emit('error', { code: 'DELETE_ERROR', message: 'Failed to delete message' });
    }
  });

  // Mute user (real-time notification)
  socket.on('admin:mute_user', async ({ targetUserId, reason, roomId }) => {
    try {
      const user = await ModerationService.muteUser(userId, {
        targetUserId,
        reason,
        roomId,
      });

      // Notify the muted user
      io.to(`user:${targetUserId}`).emit('user_status_changed', {
        userId: targetUserId,
        status: 'muted',
        reason,
      });

      // If room-specific, create system message
      if (roomId) {
        const room = await ChatRoomService.getById(roomId);
        await SystemMessageService.createSystemMessage(
          roomId,
          room.type,
          'USER_MUTED',
          user.displayName
        );
      }

      socket.emit('user_muted_success', { targetUserId });
      
      // Fetch user info for logging
      let userDisplayName = userId;
      let targetDisplayName = targetUserId;
      try {
        const admin = await UserService.getById(userId);
        userDisplayName = admin.displayName;
        const target = await UserService.getById(targetUserId);
        targetDisplayName = target.displayName;
      } catch (error) {
        // Continue with IDs if fetch fails
      }
      
      log.adminAction('mute_user', userId, targetUserId, { 
        reason, 
        roomId,
        userDisplayName,
        targetDisplayName,
      });
    } catch (error) {
      log.error('Failed to mute user', error, { userId, targetUserId, roomId });
      socket.emit('error', { code: 'MUTE_ERROR', message: 'Failed to mute user' });
    }
  });

  // Lock room
  socket.on('admin:lock_room', async ({ roomId, reason }) => {
    try {
      await ChatRoomService.lockRoom(roomId, reason, userId);

      // Notify room
      io.to(roomId).emit('room_locked', { roomId, reason });

      // Create system message
      const room = await ChatRoomService.getById(roomId);
      await SystemMessageService.createSystemMessage(
        roomId,
        room.type,
        'ROOM_LOCKED',
        reason
      );

      socket.emit('room_locked_success', { roomId });
      log.adminAction('lock_room', userId, roomId, { reason });
    } catch (error) {
      log.error('Failed to lock room', error, { userId, roomId });
      socket.emit('error', { code: 'LOCK_ERROR', message: 'Failed to lock room' });
    }
  });

  // Unlock room
  socket.on('admin:unlock_room', async ({ roomId }) => {
    try {
      await ChatRoomService.unlockRoom(roomId, userId);

      io.to(roomId).emit('room_unlocked', { roomId });
      socket.emit('room_unlocked_success', { roomId });
      
      // Fetch user and room info for logging
      let userDisplayName = userId;
      let roomName = roomId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        const room = await ChatRoomService.getById(roomId);
        roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
      } catch (error) {
        // Continue with IDs if fetch fails
      }

      log.adminAction('unlock_room', userId, roomId, {
        userDisplayName,
        roomName,
      });
    } catch (error) {
      log.error('Failed to unlock room', error, { userId, roomId });
      socket.emit('error', { code: 'UNLOCK_ERROR', message: 'Failed to unlock room' });
    }
  });
};

