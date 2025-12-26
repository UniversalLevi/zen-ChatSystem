import { Types } from 'mongoose';
import { Message, IMessage, ChatRoom, User } from '../models';
import { SearchQuery, UserRole } from '../types';

export class SearchService {
  static async searchMessages(
    searcherId: string,
    searcherRole: UserRole,
    query: SearchQuery,
    page: number = 1,
    limit: number = 10000  // Pagination limit (how many messages to load per page) - NOT a sending limit
  ): Promise<{ messages: IMessage[]; total: number }> {
    const baseFilter: Record<string, unknown> = { deletedAt: null };

    if (searcherRole === 'USER') {
      // STRICT: Users can only search their own non-sensitive rooms
      const userRooms = await ChatRoom.find({
        $or: [
          { isPublic: true },
          { participants: new Types.ObjectId(searcherId) },
        ],
        type: { $nin: ['mentorship', 'admin_internal'] },
      }).select('_id');

      baseFilter.chatRoomId = { $in: userRooms.map((r) => r._id) };
      baseFilter['visibility.userVisible'] = true;

      // BLOCK sensitive search fields for users
      delete query.email;
      delete query.phone;
      delete query.userId;
    } else {
      // ADMIN: Full access
      if (query.email) {
        const user = await User.findOne({ email: query.email.toLowerCase() });
        if (user) baseFilter.senderId = user._id;
      }
      if (query.phone) {
        const user = await User.findOne({ phone: query.phone });
        if (user) baseFilter.senderId = user._id;
      }
      if (query.userId) {
        baseFilter.senderId = new Types.ObjectId(query.userId);
      }
      if (query.chatType) {
        baseFilter.chatType = query.chatType;
      }
    }

    // Apply common filters
    if (query.text) {
      baseFilter.content = { $regex: query.text, $options: 'i' };
    }
    if (query.roomId) {
      baseFilter.chatRoomId = new Types.ObjectId(query.roomId);
    }
    if (query.dateFrom || query.dateTo) {
      baseFilter.createdAt = {};
      if (query.dateFrom) {
        (baseFilter.createdAt as Record<string, Date>).$gte = query.dateFrom;
      }
      if (query.dateTo) {
        (baseFilter.createdAt as Record<string, Date>).$lte = query.dateTo;
      }
    }

    const total = await Message.countDocuments(baseFilter);
    const messages = await Message.find(baseFilter)
      .populate('senderId', 'displayName role profilePicture')
      .populate('chatRoomId', 'type roomKey')
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ createdAt: -1 });

    return { messages, total };
  }

  static async searchUsers(
    searcherRole: UserRole,
    query: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ users: unknown[]; total: number }> {
    const filter: Record<string, unknown> = {};

    if (searcherRole === 'USER') {
      // Users can only search by display name
      filter.displayName = { $regex: query, $options: 'i' };
    } else {
      // Admins can search by display name, email, or phone
      filter.$or = [
        { displayName: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { phone: { $regex: query, $options: 'i' } },
      ];
    }

    const total = await User.countDocuments(filter);
    const selectFields = searcherRole === 'ADMIN'
      ? '-passwordHash -refreshToken'
      : 'displayName role status';

    const users = await User.find(filter)
      .select(selectFields)
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ displayName: 1 });

    return { users, total };
  }
}

