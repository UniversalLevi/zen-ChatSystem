import { Types } from 'mongoose';
import { Message, IMessage, User, ChatRoom } from '../models';
import { ChatType, MessageType, SendMessagePayload } from '../types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../utils/errors';
import { AuditService } from './AuditService';
import { ChatRoomService } from './ChatRoomService';
import { messageRules } from '../config';

export class ChatService {
  static async sendMessage(
    senderId: string,
    roomId: string,
    payload: SendMessagePayload
  ): Promise<IMessage> {
    const sender = await User.findById(senderId);
    if (!sender) {
      throw new NotFoundError('Sender not found', 'USER_NOT_FOUND');
    }

    const room = await ChatRoomService.getById(roomId);

    // Validate content (allow empty if attachments exist)
    const hasAttachments = payload.attachments && payload.attachments.length > 0;
    const content = (payload.content || '').trim();
    
    if (!hasAttachments) {
      // If no attachments, content is required
      if (!content || content.length < messageRules.minLength) {
        throw new BadRequestError('Message too short', 'MESSAGE_TOO_SHORT');
      }
      if (content.length > messageRules.maxLength) {
        throw new BadRequestError('Message too long', 'MESSAGE_TOO_LONG');
      }
    } else if (content.length > messageRules.maxLength) {
      // If attachments exist, content is optional but must not exceed max length
      throw new BadRequestError('Message too long', 'MESSAGE_TOO_LONG');
    }
    
    // Ensure at least content or attachments exist
    if (!hasAttachments && !content) {
      throw new BadRequestError('Message content or attachment is required', 'EMPTY_MESSAGE');
    }

    const messageData: Partial<IMessage> = {
      senderId: new Types.ObjectId(senderId),
      senderRole: sender.role,
      chatRoomId: new Types.ObjectId(roomId),
      chatType: room.type,
      messageType: 'user',
      content: content,
      visibility: { userVisible: true, adminVisible: true },
    };

    // Handle attachments
    if (payload.attachments && payload.attachments.length > 0) {
      messageData.attachments = payload.attachments.map((att) => ({
        uploadId: new Types.ObjectId(att.uploadId),
        type: att.type,
        url: att.url,
        filename: att.filename,
        size: att.size,
      }));
    }

    // Handle reply
    if (payload.replyTo) {
      const replyMessage = await Message.findById(payload.replyTo);
      if (!replyMessage || replyMessage.chatRoomId.toString() !== roomId) {
        throw new BadRequestError('Invalid reply target', 'INVALID_REPLY');
      }
      messageData.replyTo = new Types.ObjectId(payload.replyTo);
    }

    // Handle display override - ADMIN ONLY
    if (payload.displayOverride) {
      if (sender.role !== 'ADMIN' && sender.role !== 'SUPER_ADMIN') {
        throw new ForbiddenError('Only admins can use display override', 'FORBIDDEN');
      }
      messageData.senderDisplayOverride = payload.displayOverride;

      // Audit log
      await AuditService.log({
        adminId: senderId,
        action: 'display_override_used',
        details: { override: payload.displayOverride, roomId },
        reason: 'Admin used display name override',
        chatRoomId: roomId,
      });
    }

    const message = await Message.create(messageData);

    // Update room's last message time
    await ChatRoomService.updateLastMessageTime(roomId);

    return message;
  }

  static async getMessages(
    roomId: string,
    userId: string,
    userRole: string,
    page: number = 1,
    limit: number = 10000  // Pagination limit (how many messages to load per page) - NOT a sending limit
  ): Promise<{ messages: IMessage[]; total: number }> {
    const query: Record<string, unknown> = {
      chatRoomId: new Types.ObjectId(roomId),
      deletedAt: null,
    };

    // Users can only see user-visible messages (admins and super admins see all)
    if (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
      query['visibility.userVisible'] = true;
    }

    const total = await Message.countDocuments(query);
    const messages = await Message.find(query)
      .populate('senderId', 'displayName role profilePicture')
      .populate({
        path: 'replyTo',
        select: 'content senderId',
        populate: { path: 'senderId', select: 'displayName profilePicture' }
      })
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ pinned: -1, createdAt: -1 }); // Pinned messages first, then by date

    return { messages: messages.reverse(), total };
  }

  static async getPinnedMessages(roomId: string): Promise<IMessage[]> {
    const messages = await Message.find({
      chatRoomId: new Types.ObjectId(roomId),
      pinned: true,
      deletedAt: null,
    })
      .populate('senderId', 'displayName role profilePicture')
      .populate('pinnedBy', 'displayName')
      .populate({
        path: 'replyTo',
        select: 'content senderId',
        populate: { path: 'senderId', select: 'displayName profilePicture' }
      })
      .sort({ pinnedAt: -1 }); // Most recently pinned first

    return messages;
  }

  static async pinMessage(
    messageId: string,
    userId: string,
    userRole: string
  ): Promise<IMessage> {
    // Only admins and super admins can pin messages
    if (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only admins can pin messages', 'FORBIDDEN');
    }

    const message = await Message.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }

    if (message.deletedAt) {
      throw new BadRequestError('Cannot pin deleted message', 'MESSAGE_DELETED');
    }

    // If already pinned, return
    if (message.pinned) {
      return message;
    }

    message.pinned = true;
    message.pinnedAt = new Date();
    message.pinnedBy = new Types.ObjectId(userId);
    await message.save();

    // Audit log
    await AuditService.log({
      adminId: userId,
      action: 'message_pinned',
      details: { messageId, roomId: message.chatRoomId.toString() },
      reason: 'Admin pinned a message',
      chatRoomId: message.chatRoomId.toString(),
    });

    return message.populate([
      { path: 'senderId', select: 'displayName role profilePicture' },
      { path: 'pinnedBy', select: 'displayName' },
    ]);
  }

  static async unpinMessage(
    messageId: string,
    userId: string,
    userRole: string
  ): Promise<IMessage> {
    // Only admins and super admins can unpin messages
    if (userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
      throw new ForbiddenError('Only admins can unpin messages', 'FORBIDDEN');
    }

    const message = await Message.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }

    if (!message.pinned) {
      return message;
    }

    message.pinned = false;
    message.pinnedAt = undefined;
    message.pinnedBy = undefined;
    await message.save();

    // Audit log
    await AuditService.log({
      adminId: userId,
      action: 'message_unpinned',
      details: { messageId, roomId: message.chatRoomId.toString() },
      reason: 'Admin unpinned a message',
      chatRoomId: message.chatRoomId.toString(),
    });

    return message.populate([
      { path: 'senderId', select: 'displayName role profilePicture' },
    ]);
  }

  static async editMessage(
    messageId: string,
    userId: string,
    content: string
  ): Promise<IMessage> {
    const message = await Message.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }

    // Only sender can edit their own message
    if (message.senderId?.toString() !== userId) {
      throw new ForbiddenError('Cannot edit others messages', 'FORBIDDEN');
    }

    // Cannot edit system messages
    if (message.messageType === 'system') {
      throw new ForbiddenError('Cannot edit system messages', 'FORBIDDEN');
    }

    // Validate content
    if (content.length < messageRules.minLength || content.length > messageRules.maxLength) {
      throw new BadRequestError('Invalid message length', 'INVALID_LENGTH');
    }

    message.content = content.trim();
    message.editedAt = new Date();
    await message.save();

    return message;
  }

  static async deleteMessage(
    messageId: string,
    userId: string,
    reason: string,
    userRole: string = 'USER'
  ): Promise<IMessage> {
    const message = await Message.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }

    // Check permission: users can only delete their own messages, admins and super admins can delete any
    const isOwner = message.senderId?.toString() === userId;
    if (!isOwner && userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
      throw new ForbiddenError('You can only delete your own messages', 'FORBIDDEN');
    }

    // Cannot delete system messages
    if (message.messageType === 'system') {
      throw new ForbiddenError('Cannot delete system messages', 'FORBIDDEN');
    }

    message.deletedAt = new Date();
    message.deletedBy = new Types.ObjectId(userId);
    message.visibility.userVisible = false;
    await message.save();

    // Audit log - only log for admin deletions of others' messages
    if ((userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') && !isOwner) {
      await AuditService.log({
        adminId: userId,
        action: 'message_deleted',
        details: { messageId, originalContent: message.content },
        reason,
        chatRoomId: message.chatRoomId.toString(),
        messageId,
      });
    }

    return message;
  }

  static async forwardMessages(
    messageIds: string[],
    targetRoomId: string,
    adminId: string,
    note?: string
  ): Promise<IMessage[]> {
    const admin = await User.findById(adminId);
    if (!admin || (admin.role !== 'ADMIN' && admin.role !== 'SUPER_ADMIN')) {
      throw new ForbiddenError('Only admins can forward messages', 'FORBIDDEN');
    }

    const targetRoom = await ChatRoomService.getById(targetRoomId);
    const forwardedMessages: IMessage[] = [];

    for (const messageId of messageIds) {
      const original = await Message.findById(messageId).populate('senderId', 'displayName');
      if (!original) continue;

      const sender = original.senderId as unknown as { displayName: string };

      const forwarded = await Message.create({
        senderId: new Types.ObjectId(adminId),
        senderRole: 'ADMIN',
        chatRoomId: new Types.ObjectId(targetRoomId),
        chatType: targetRoom.type,
        messageType: 'user',
        content: original.content,
        forwardedFrom: {
          originalMessageId: original._id,
          originalSenderId: original.senderId,
          originalSenderName: sender?.displayName || 'Unknown',
          originalChatType: original.chatType,
          originalTimestamp: original.createdAt,
          adminNote: note,
        },
        visibility: { userVisible: false, adminVisible: true },
      });

      forwardedMessages.push(forwarded);
    }

    // Audit log
    await AuditService.log({
      adminId,
      action: 'message_forwarded',
      details: { messageIds, targetRoomId, note },
      reason: note || 'Messages forwarded',
      chatRoomId: targetRoomId,
    });

    return forwardedMessages;
  }

  static async getMessageById(messageId: string): Promise<IMessage> {
    const message = await Message.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }
    return message;
  }
}

