import { Types } from 'mongoose';
import { Conversation, IConversation, DirectMessage, IDirectMessage, User } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { Attachment } from '../types';

export class DMService {
  static async getOrCreateConversation(userId1: string, userId2: string): Promise<IConversation> {
    // Sort IDs to ensure consistent lookup
    const participants = [userId1, userId2]
      .map((id) => new Types.ObjectId(id))
      .sort((a, b) => a.toString().localeCompare(b.toString()));

    // Try to find existing conversation
    let conversation = await Conversation.findOne({
      $and: [
        { participants: { $elemMatch: { $eq: participants[0] } } },
        { participants: { $elemMatch: { $eq: participants[1] } } },
      ],
    });

    if (!conversation) {
      conversation = await Conversation.create({
        participants: participants as [Types.ObjectId, Types.ObjectId],
      });
    }

    return conversation;
  }

  static async getConversations(userId: string): Promise<IConversation[]> {
    const conversations = await Conversation.find({
      participants: new Types.ObjectId(userId),
    })
      .populate('participants', 'displayName username profilePicture')
      .populate('lastMessage')
      .sort({ lastMessageAt: -1, updatedAt: -1 });

    return conversations;
  }

  static async getConversationById(conversationId: string, userId: string): Promise<IConversation> {
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: new Types.ObjectId(userId),
    })
      .populate('participants', 'displayName username profilePicture');

    if (!conversation) {
      throw new NotFoundError('Conversation not found', 'CONVERSATION_NOT_FOUND');
    }

    return conversation;
  }

  static async sendMessage(
    conversationId: string,
    senderId: string,
    content: string,
    attachments?: Attachment[]
  ): Promise<IDirectMessage> {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw new NotFoundError('Conversation not found', 'CONVERSATION_NOT_FOUND');
    }

    // Verify sender is a participant
    const isParticipant = conversation.participants.some(
      (p) => p.toString() === senderId
    );
    if (!isParticipant) {
      throw new ForbiddenError('Not a participant in this conversation', 'NOT_PARTICIPANT');
    }

    // Validate content
    if (!content.trim() && (!attachments || attachments.length === 0)) {
      throw new BadRequestError('Message content or attachment required', 'EMPTY_MESSAGE');
    }
    if (content.length > 2000) {
      throw new BadRequestError('Message too long', 'MESSAGE_TOO_LONG');
    }

    const message = await DirectMessage.create({
      conversationId: new Types.ObjectId(conversationId),
      senderId: new Types.ObjectId(senderId),
      content: content.trim(),
      attachments: attachments?.map((att) => ({
        uploadId: new Types.ObjectId(att.uploadId),
        type: att.type,
        url: att.url,
        filename: att.filename,
        size: att.size,
      })),
    });

    // Update conversation
    conversation.lastMessage = message._id;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    return message;
  }

  static async getMessages(
    conversationId: string,
    userId: string,
    page: number = 1,
    limit: number = 10000  // Pagination limit (how many messages to load per page) - NOT a sending limit
  ): Promise<{ messages: IDirectMessage[]; total: number }> {
    // Verify user is participant
    const conversation = await this.getConversationById(conversationId, userId);

    const query = {
      conversationId: new Types.ObjectId(conversationId),
      deletedAt: null,
    };

    const total = await DirectMessage.countDocuments(query);
    const messages = await DirectMessage.find(query)
      .populate('senderId', 'displayName username profilePicture role')
      .populate('replyTo', 'content senderId')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return { messages: messages.reverse(), total };
  }

  static async markAsRead(conversationId: string, userId: string): Promise<void> {
    await DirectMessage.updateMany(
      {
        conversationId: new Types.ObjectId(conversationId),
        senderId: { $ne: new Types.ObjectId(userId) },
        readAt: null,
      },
      {
        readAt: new Date(),
      }
    );
  }

  static async getUnreadCount(userId: string): Promise<number> {
    const conversations = await Conversation.find({
      participants: new Types.ObjectId(userId),
    });

    const conversationIds = conversations.map((c) => c._id);

    const unreadCount = await DirectMessage.countDocuments({
      conversationId: { $in: conversationIds },
      senderId: { $ne: new Types.ObjectId(userId) },
      readAt: null,
      deletedAt: null,
    });

    return unreadCount;
  }

  static async getUnreadCountsByConversation(userId: string): Promise<Map<string, number>> {
    const conversations = await Conversation.find({
      participants: new Types.ObjectId(userId),
    });

    const conversationIds = conversations.map((c) => c._id);

    const unreadMessages = await DirectMessage.aggregate([
      {
        $match: {
          conversationId: { $in: conversationIds },
          senderId: { $ne: new Types.ObjectId(userId) },
          readAt: null,
          deletedAt: null,
        },
      },
      {
        $group: {
          _id: '$conversationId',
          count: { $sum: 1 },
        },
      },
    ]);

    const unreadMap = new Map<string, number>();
    conversations.forEach((conv) => {
      unreadMap.set(conv._id.toString(), 0);
    });

    unreadMessages.forEach((item) => {
      unreadMap.set(item._id.toString(), item.count);
    });

    return unreadMap;
  }

  static async editMessage(messageId: string, senderId: string, content: string): Promise<IDirectMessage> {
    const message = await DirectMessage.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }

    if (message.senderId.toString() !== senderId) {
      throw new ForbiddenError('Not authorized to edit this message', 'UNAUTHORIZED');
    }

    if (message.deletedAt) {
      throw new BadRequestError('Cannot edit deleted message', 'MESSAGE_DELETED');
    }

    message.content = content.trim();
    message.editedAt = new Date();
    await message.save();

    return message;
  }

  static async deleteMessage(messageId: string, senderId: string): Promise<void> {
    const message = await DirectMessage.findById(messageId);
    if (!message) {
      throw new NotFoundError('Message not found', 'MESSAGE_NOT_FOUND');
    }

    if (message.senderId.toString() !== senderId) {
      throw new ForbiddenError('Not authorized to delete this message', 'UNAUTHORIZED');
    }

    message.deletedAt = new Date();
    await message.save();
  }

  // Admin methods
  static async getAllConversations(): Promise<IConversation[]> {
    return Conversation.find()
      .populate('participants', 'displayName username profilePicture email')
      .populate('lastMessage')
      .sort({ lastMessageAt: -1 });
  }

  static async getConversationMessagesForAdmin(conversationId: string): Promise<IDirectMessage[]> {
    return DirectMessage.find({
      conversationId: new Types.ObjectId(conversationId),
      deletedAt: null,
    })
      .populate('senderId', 'displayName username profilePicture role email')
      .populate('replyTo', 'content senderId')
      .sort({ createdAt: 1 });
  }
}

