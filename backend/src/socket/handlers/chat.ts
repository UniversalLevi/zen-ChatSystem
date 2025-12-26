import { Server } from 'socket.io';
import { AuthenticatedSocket } from '../../middleware/socketAuth';
import { ChatService, ChatRoomService, MentorshipService, UserService } from '../../services';
import { EmailService } from '../../services/EmailService';
import { canSendMessage, canJoinRoom, canEditMessage } from '../../guards/messageGuards';
import { emitToRoom } from '../index';
import { log } from '../../utils/logger';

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
      
      // Fetch user info for logging
      let userDisplayName = userId;
      let username: string | undefined;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        username = user.username;
      } catch (error) {
        // Continue with userId if fetch fails
      }
      
      log.room('joined', roomId, userId, { 
        roomType: room.type,
        roomName: room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type),
        userDisplayName,
        username,
      });
    } catch (error) {
      log.error('Failed to join room', error, { userId, roomId });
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
      
      // Fetch user and room info for logging
      let userDisplayName = userId;
      let username: string | undefined;
      let roomName = roomId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        username = user.username;
        roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
      } catch (error) {
        // Continue with IDs if fetch fails
      }
      
      log.room('left', roomId, userId, {
        roomType: room.type,
        roomName,
        userDisplayName,
        username,
      });
    } catch (error) {
      log.error('Failed to leave room', error, { userId, roomId });
    }
  });

  // Send message
  socket.on('send_message', async ({ roomId, content, replyTo, attachments }) => {
    try {
      // Validate through guard (allow empty content if attachments exist)
      const hasContent = content && content.trim().length > 0;
      const hasAttachments = attachments && attachments.length > 0;
      const validation = await canSendMessage(userId, roomId, hasContent ? content : (hasAttachments ? ' ' : ''), role);
      
      if (!validation.valid) {
        socket.emit('error', { code: validation.code, message: validation.error });
        return;
      }

      const room = await ChatRoomService.getById(roomId);
      
      // Check if this will be the first message in the room (before creating it)
      const { Message } = await import('../../models');
      const messageCountBefore = await Message.countDocuments({ 
        chatRoomId: room._id,
        messageType: 'user',
        deletedAt: null
      });
      const isFirstMessage = messageCountBefore === 0;
      
      // Send message through service
      const message = await ChatService.sendMessage(userId, roomId, {
        content: content || '',
        replyTo,
        attachments,
      });

      // Populate sender info and reply
      const populatedMessage = await message.populate([
        { path: 'senderId', select: 'displayName role profilePicture username' },
        { path: 'replyTo', select: 'content senderId', populate: { path: 'senderId', select: 'displayName profilePicture' } }
      ]);

      // Emit to room
      io.to(roomId).emit('new_message', populatedMessage);
      
      // Fetch user and room info for logging
      let userDisplayName = userId;
      let username: string | undefined;
      let roomName = roomId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        username = user.username;
        roomName = room.name || (room.type === 'public' ? 'Public Chat' : room.type === 'admin_internal' ? 'Admin Internal' : room.type);
      } catch (error) {
        // Continue with IDs if fetch fails
      }
      
      log.message('sent', message._id.toString(), userId, roomId, {
        roomType: room.type,
        roomName,
        hasContent: !!content,
        hasAttachments: !!(attachments && attachments.length > 0),
        attachmentCount: attachments?.length || 0,
        isFirstMessage,
        replyTo: replyTo || undefined,
        userDisplayName,
        username,
        contentPreview: content?.substring(0, 100),
      });
      
      // Send email notification only for the first message
      if (isFirstMessage) {
        const sender = await UserService.getById(userId);
        
        // Handle mentorship rooms
        if (room.type === 'mentorship' && room.mentorshipSessionId) {
          await MentorshipService.incrementMessageCount(room.mentorshipSessionId.toString());
          
          const session = await MentorshipService.getById(room.mentorshipSessionId.toString());
          const otherParticipantId = session.adminId.toString() === userId 
            ? session.userId.toString() 
            : session.adminId.toString();
          
          const otherParticipant = await UserService.getById(otherParticipantId);
          
          if (otherParticipant.email) {
            try {
              await EmailService.sendMentorSessionNotification(
                otherParticipant.email,
                {
                  displayName: sender.displayName,
                  username: sender.username,
                  role: sender.role,
                },
                {
                  sessionId: session._id.toString(),
                  messagePreview: content?.substring(0, 100) || 'Sent an attachment',
                }
              );
              } catch (error) {
                log.error('Failed to send mentorship email notification', error, {
                  userId,
                  recipientId: otherParticipantId,
                  sessionId: session._id.toString(),
                });
              }
          }
        }
        
        // Handle DM rooms (user_dm and admin_dm)
        if (room.type === 'user_dm' || room.type === 'admin_dm') {
          // Find the other participant
          const otherParticipantId = room.participants.find(
            (p) => p.toString() !== userId
          );
          
          if (otherParticipantId) {
            const otherParticipant = await UserService.getById(otherParticipantId.toString());
            
            if (otherParticipant.email) {
              try {
                const roomType = room.type === 'admin_dm' ? 'Admin Direct Message' : 'Direct Message';
                
                if (sender.role === 'ADMIN' || sender.role === 'SUPER_ADMIN') {
                  // Admin-to-user DM notification
                  await EmailService.sendAdminDMNotification(
                    otherParticipant.email,
                    {
                      displayName: sender.displayName,
                      username: sender.username,
                      role: sender.role,
                    },
                    content?.substring(0, 100) || 'Sent an attachment',
                    roomType
                  );
                } else {
                  // User-to-user DM notification
                  await EmailService.sendUserDMNotification(
                    otherParticipant.email,
                    {
                      displayName: sender.displayName,
                      username: sender.username,
                      role: sender.role,
                    },
                    content?.substring(0, 100) || 'Sent an attachment',
                    roomType
                  );
                }
              } catch (error) {
                log.error('Failed to send DM email notification', error, {
                  userId,
                  recipientId: otherParticipantId,
                  roomType: room.type,
                });
              }
            }
          }
        }
      } else if (room.type === 'mentorship' && room.mentorshipSessionId) {
        // Still increment message count even if not first message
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
      log.error('Typing indicator error', error, { userId, roomId });
    }
  });

  socket.on('typing_stop', ({ roomId }) => {
    socket.to(roomId).emit('user_stopped_typing', { roomId, userId });
  });
};

