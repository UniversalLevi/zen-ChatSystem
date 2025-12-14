import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../../middleware/socketAuth';
import { ChatService, ChatRoomService, MentorshipService, UserService } from '../../services';
import { canSendMessage, canJoinRoom, canEditMessage } from '../../guards/messageGuards';
import { emitToRoom } from '../index';

export const setupChatHandlers = (io: Server, socket: AuthenticatedSocket): void => {
  const { userId, role } = socket.user;

  // Join room
  socket.on('join_room', async ({ roomId }) => {
    try {
      const validation = await canJoinRoom(userId, roomId, role);
      
      if (!validation.valid) {
        socket.emit('error', { code: validation.code, message: validation.error });
        return;
      }

      socket.join(roomId);
      
      // Notify room (optional, based on room type)
      const room = await ChatRoomService.getById(roomId);
      if (!room.isPublic && room.type !== 'mentorship') {
        const user = await UserService.getById(userId);
        io.to(roomId).emit('user_joined', { roomId, userId, displayName: user.displayName });
      }

      socket.emit('joined_room', { roomId });
    } catch (error) {
      console.error('Error joining room:', error);
      socket.emit('error', { code: 'JOIN_ERROR', message: 'Failed to join room' });
    }
  });

  // Leave room
  socket.on('leave_room', async ({ roomId }) => {
    try {
      socket.leave(roomId);

      const room = await ChatRoomService.getById(roomId);
      if (!room.isPublic) {
        const user = await UserService.getById(userId);
        io.to(roomId).emit('user_left', { roomId, userId, displayName: user.displayName });
      }

      socket.emit('left_room', { roomId });
    } catch (error) {
      console.error('Error leaving room:', error);
    }
  });

  // Send message
  socket.on('send_message', async ({ roomId, content, replyTo }) => {
    try {
      // Validate through guard
      const validation = await canSendMessage(userId, roomId, content, role);
      
      if (!validation.valid) {
        socket.emit('error', { code: validation.code, message: validation.error });
        return;
      }

      // Send message through service
      const message = await ChatService.sendMessage(userId, roomId, {
        content,
        replyTo,
      });

      // Populate sender info and reply
      const populatedMessage = await message.populate([
        { path: 'senderId', select: 'displayName role' },
        { path: 'replyTo', select: 'content senderId', populate: { path: 'senderId', select: 'displayName' } }
      ]);

      // Emit to room
      io.to(roomId).emit('new_message', populatedMessage);

      // If mentorship room, increment message count
      const room = await ChatRoomService.getById(roomId);
      if (room.type === 'mentorship' && room.mentorshipSessionId) {
        await MentorshipService.incrementMessageCount(room.mentorshipSessionId.toString());
      }

      // Emit to monitoring admins if room is monitored
      if (room.isMonitored) {
        room.monitoringAdmins.forEach((adminId) => {
          io.to(`user:${adminId.toString()}`).emit('monitored_message', {
            roomId,
            message: populatedMessage,
          });
        });
      }
    } catch (error) {
      console.error('Error sending message:', error);
      socket.emit('error', { code: 'SEND_ERROR', message: 'Failed to send message' });
    }
  });

  // Edit message
  socket.on('edit_message', async ({ messageId, content }) => {
    try {
      const validation = await canEditMessage(userId, messageId);
      
      if (!validation.valid) {
        socket.emit('error', { code: validation.code, message: validation.error });
        return;
      }

      const message = await ChatService.editMessage(messageId, userId, content);

      // Emit to room
      io.to(message.chatRoomId.toString()).emit('message_edited', {
        messageId,
        content: message.content,
        editedAt: message.editedAt?.toISOString(),
      });
    } catch (error) {
      console.error('Error editing message:', error);
      socket.emit('error', { code: 'EDIT_ERROR', message: 'Failed to edit message' });
    }
  });

  // Typing indicators
  socket.on('typing_start', async ({ roomId }) => {
    try {
      const user = await UserService.getById(userId);
      socket.to(roomId).emit('user_typing', {
        roomId,
        userId,
        displayName: user.displayName,
      });
    } catch (error) {
      console.error('Error with typing indicator:', error);
    }
  });

  socket.on('typing_stop', ({ roomId }) => {
    socket.to(roomId).emit('user_stopped_typing', { roomId, userId });
  });
};

