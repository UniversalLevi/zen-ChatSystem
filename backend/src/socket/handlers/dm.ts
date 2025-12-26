import { DMService } from '../../services/DMService';
import { UserService } from '../../services/UserService';
import { EmailService } from '../../services/EmailService';
import { AuthenticatedSocket } from '../../middleware/socketAuth';
import { log } from '../../utils/logger';

export function setupDMHandlers(io: any, socket: AuthenticatedSocket) {
  const { userId, role } = socket.user;

  // Join conversation room
  socket.on('dm:join', async ({ conversationId }) => {
    try {
      // Verify user is participant
      await DMService.getConversationById(conversationId, userId);
      socket.join(`dm:${conversationId}`);
      
      // Mark messages as read
      await DMService.markAsRead(conversationId, userId);
      
      // Emit unread count update
      const unreadCount = await DMService.getUnreadCount(userId);
      socket.emit('notification:unread_count', { count: unreadCount });
      
      // Fetch user info for logging
      let userDisplayName = userId;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
      } catch (error) {
        // Continue with ID if fetch fails
      }
      
      log.dm('joined', conversationId, userId, {
        userDisplayName,
      });
    } catch (error) {
      log.error('Failed to join DM conversation', error, { userId, conversationId });
      socket.emit('error', { code: 'JOIN_ERROR', message: 'Failed to join conversation' });
    }
  });

  // Leave conversation room
  socket.on('dm:leave', async ({ conversationId }) => {
    socket.leave(`dm:${conversationId}`);
    
    // Fetch user info for logging
    let userDisplayName = userId;
    try {
      const user = await UserService.getById(userId);
      userDisplayName = user.displayName;
    } catch (error) {
      // Continue with ID if fetch fails
    }
    
    log.dm('left', conversationId, userId, {
      userDisplayName,
    });
  });

  // Send DM
  socket.on('dm:send', async ({ conversationId, content, attachments }) => {
    try {
      // Get conversation to find other participant
      const conversation = await DMService.getConversationById(conversationId, userId);
      const otherParticipant = conversation.participants.find(
        (p) => p.toString() !== userId
      );
      
      // Check if this will be the first message in the conversation (before creating it)
      const { DirectMessage } = await import('../../models');
      const messageCountBefore = await DirectMessage.countDocuments({ 
        conversationId: conversation._id,
        deletedAt: null
      });
      const isFirstMessage = messageCountBefore === 0;
      
      const message = await DMService.sendMessage(conversationId, userId, content || '', attachments);
      
      const populated = await message.populate('senderId', 'displayName username profilePicture role');
      
      // Emit to conversation room
      io.to(`dm:${conversationId}`).emit('dm:new_message', populated);
      
      // Fetch user info for logging
      let userDisplayName = userId;
      let username: string | undefined;
      let targetUserName: string | undefined;
      try {
        const user = await UserService.getById(userId);
        userDisplayName = user.displayName;
        username = user.username;
        if (otherParticipant) {
          const targetUser = await UserService.getById(otherParticipant.toString());
          targetUserName = targetUser.username ? `@${targetUser.username}` : targetUser.displayName;
        }
      } catch (error) {
        // Continue with IDs if fetch fails
      }
      
      log.dm('message_sent', conversationId, userId, {
        messageId: message._id.toString(),
        hasContent: !!content,
        hasAttachments: !!(attachments && attachments.length > 0),
        isFirstMessage,
        recipientId: otherParticipant?.toString(),
        userDisplayName,
        username,
        targetUserName,
        contentPreview: content?.substring(0, 100),
      });
      
      // Emit notification to other participant
      if (otherParticipant) {
        const sender = await UserService.getById(userId);
        
        // Send email notification only for the first message
        if (isFirstMessage) {
          const recipient = await UserService.getById(otherParticipant.toString());
          if (recipient.email) {
            try {
              const roomType = (sender.role === 'ADMIN' || sender.role === 'SUPER_ADMIN') ? 'Admin Direct Message' : 'Direct Message';
              
              if (sender.role === 'ADMIN' || sender.role === 'SUPER_ADMIN') {
                // Admin-to-user DM notification
                await EmailService.sendAdminDMNotification(
                  recipient.email,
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
                  recipient.email,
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
                recipientId: otherParticipant.toString(),
                conversationId,
                isFirstMessage,
              });
            }
          }
        }
        
        // Emit socket notification if user is offline
        const otherSockets = await io.in(`user:${otherParticipant.toString()}`).fetchSockets();
        const isOnline = otherSockets.length > 0;
        
        if (!isOnline) {
          // User is offline, emit notification
          io.to(`user:${otherParticipant.toString()}`).emit('notification:dm', {
            conversationId,
            senderId: userId,
            senderName: sender.displayName,
            preview: content?.substring(0, 100) || 'Sent an attachment',
            unreadCount: await DMService.getUnreadCount(otherParticipant.toString()),
          });
        }
        
        // Update unread count for other participant
        io.to(`user:${otherParticipant.toString()}`).emit('notification:unread_count', {
          count: await DMService.getUnreadCount(otherParticipant.toString()),
        });
      }
      
      // Update unread count for sender
      socket.emit('notification:unread_count', { count: await DMService.getUnreadCount(userId) });
    } catch (error) {
      log.error('Failed to send DM', error, { userId, conversationId });
      socket.emit('error', { code: 'SEND_ERROR', message: 'Failed to send message' });
    }
  });

  // Typing indicator
  socket.on('dm:typing', ({ conversationId, isTyping }) => {
    socket.to(`dm:${conversationId}`).emit('dm:typing', {
      userId,
      conversationId,
      isTyping,
    });
  });

  // Mark as read
  socket.on('dm:read', async ({ conversationId }) => {
    try {
      await DMService.markAsRead(conversationId, userId);
      const unreadCount = await DMService.getUnreadCount(userId);
      socket.emit('notification:unread_count', { count: unreadCount });
    } catch (error) {
      socket.emit('error', { code: 'READ_ERROR', message: 'Failed to mark as read' });
    }
  });
}

