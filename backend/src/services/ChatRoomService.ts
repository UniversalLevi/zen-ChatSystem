import { Types } from 'mongoose';
import { ChatRoom, IChatRoom, User, Message } from '../models';
import { ChatType } from '../types';
import { NotFoundError, ForbiddenError } from '../utils/errors';
import { generateRoomKey } from '../utils/helpers';
import { AuditService } from './AuditService';
import { UserService } from './UserService';

export class ChatRoomService {
  static async getById(roomId: string | Types.ObjectId): Promise<IChatRoom> {
    const room = await ChatRoom.findById(roomId);
    if (!room) {
      throw new NotFoundError('Chat room not found', 'ROOM_NOT_FOUND');
    }
    return room;
  }

  static async getByRoomKey(roomKey: string): Promise<IChatRoom | null> {
    return ChatRoom.findOne({ roomKey });
  }

  static async getOrCreatePublicRoom(): Promise<IChatRoom> {
    const roomKey = 'public:global';
    let room = await this.getByRoomKey(roomKey);

    if (!room) {
      room = await ChatRoom.create({
        type: 'public',
        roomKey,
        isPublic: true,
        participants: [],
        isLocked: false,
        isMonitored: false,
        monitoringAdmins: [],
        lastMessageAt: new Date(),
      });
    }

    return room;
  }

  static async getOrCreateAdminInternalRoom(): Promise<IChatRoom> {
    const roomKey = 'admin:private';
    let room = await this.getByRoomKey(roomKey);

    if (!room) {
      room = await ChatRoom.create({
        type: 'admin_internal',
        roomKey,
        isPublic: false,
        participants: [],
        isLocked: false,
        isMonitored: false,
        monitoringAdmins: [],
        lastMessageAt: new Date(),
      });
    }

    return room;
  }

  static async createRoom(
    type: ChatType,
    name: string,
    description?: string,
    creatorId?: string
  ): Promise<IChatRoom> {
    const roomKey = `${type}:${name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;

    // Add creator as participant for non-public rooms (mentorship, admin_internal)
    // Public rooms don't need participants since they're accessible to all
    const participants = creatorId && (type === 'mentorship' || type === 'admin_internal')
      ? [new Types.ObjectId(creatorId)] 
      : [];

    const room = await ChatRoom.create({
      type,
      roomKey,
      name, // Store the display name
      description,
      isPublic: type === 'public',
      participants,
      isLocked: false,
      isMonitored: false,
      monitoringAdmins: [],
      lastMessageAt: new Date(),
    });

    return room;
  }

  static async deleteRoom(roomId: string, adminId: string): Promise<void> {
    const room = await this.getById(roomId);

    // Don't allow deleting the main public room
    if (room.roomKey === 'public:global') {
      throw new ForbiddenError('Cannot delete the main public room', 'CANNOT_DELETE_PUBLIC');
    }

    // Delete all messages in the room
    await Message.deleteMany({ chatRoomId: room._id });

    // Delete the room
    await ChatRoom.findByIdAndDelete(roomId);

    // Audit log
    await AuditService.log({
      adminId,
      action: 'room_deleted',
      details: { roomId, roomType: room.type, roomKey: room.roomKey },
      reason: 'Room deleted by admin',
    });
  }

  static async deleteRoomForUser(roomId: string, userId: string): Promise<void> {
    const room = await this.getById(roomId);

    // Only allow deleting DMs (user_dm and admin_dm)
    if (room.type !== 'user_dm' && room.type !== 'admin_dm') {
      throw new ForbiddenError('Can only delete direct messages', 'CANNOT_DELETE_ROOM_TYPE');
    }

    // Verify user is a participant
    const isParticipant = room.participants.some(
      (p) => p.toString() === userId
    );
    if (!isParticipant) {
      throw new ForbiddenError('You are not a participant in this room', 'NOT_PARTICIPANT');
    }

    // Delete all messages in the room
    await Message.deleteMany({ chatRoomId: room._id });

    // Delete the room
    await ChatRoom.findByIdAndDelete(roomId);
  }

  static async getOrCreateUserDM(
    userId1: string,
    userId2: string
  ): Promise<IChatRoom> {
    const sortedIds = [userId1, userId2].sort();
    const roomKey = `dm:${sortedIds[0]}:${sortedIds[1]}`;
    
    let room = await this.getByRoomKey(roomKey);

    if (!room) {
      // Fetch both users to get their display names
      // Use displayName as fallback if username is not available
      const user1 = await UserService.getById(sortedIds[0]);
      const user2 = await UserService.getById(sortedIds[1]);
      
      // Use displayName for room name (always available, unlike username)
      const user1Name = user1.displayName || user1.email?.split('@')[0] || 'User';
      const user2Name = user2.displayName || user2.email?.split('@')[0] || 'User';
      const roomName = `${user1Name} and ${user2Name} DM`;

      room = await ChatRoom.create({
        type: 'user_dm',
        roomKey,
        name: roomName,
        isPublic: false,
        participants: [
          new Types.ObjectId(sortedIds[0]),
          new Types.ObjectId(sortedIds[1]),
        ],
        isLocked: false,
        isMonitored: false,
        monitoringAdmins: [],
        lastMessageAt: new Date(),
      });
    } else if (!room.name) {
      // Update existing room if it doesn't have a name
      const user1 = await UserService.getById(sortedIds[0]);
      const user2 = await UserService.getById(sortedIds[1]);
      
      // Use displayName for room name (always available, unlike username)
      const user1Name = user1.displayName || user1.email?.split('@')[0] || 'User';
      const user2Name = user2.displayName || user2.email?.split('@')[0] || 'User';
      const roomName = `${user1Name} and ${user2Name} DM`;
      
      room.name = roomName;
      await room.save();
    }

    return room;
  }

  static async getOrCreateAdminDM(
    adminId: string,
    userId: string
  ): Promise<IChatRoom> {
    const roomKey = `dm:admin:${userId}`;
    
    let room = await this.getByRoomKey(roomKey);

    if (!room) {
      // Fetch both users to get their display names
      // Use displayName as fallback if username is not available
      const admin = await UserService.getById(adminId);
      const user = await UserService.getById(userId);
      
      // Use displayName for room name (always available, unlike username)
      const adminName = admin.displayName || admin.email?.split('@')[0] || 'Admin';
      const userName = user.displayName || user.email?.split('@')[0] || 'User';
      const roomName = `${adminName} and ${userName} DM`;

      room = await ChatRoom.create({
        type: 'admin_dm',
        roomKey,
        name: roomName,
        isPublic: false,
        participants: [
          new Types.ObjectId(adminId),
          new Types.ObjectId(userId),
        ],
        isLocked: false,
        isMonitored: false,
        monitoringAdmins: [],
        lastMessageAt: new Date(),
      });
    } else if (!room.name) {
      // Update existing room if it doesn't have a name
      const admin = await UserService.getById(adminId);
      const user = await UserService.getById(userId);
      
      // Use displayName for room name (always available, unlike username)
      const adminName = admin.displayName || admin.email?.split('@')[0] || 'Admin';
      const userName = user.displayName || user.email?.split('@')[0] || 'User';
      const roomName = `${adminName} and ${userName} DM`;
      
      room.name = roomName;
      await room.save();
    }

    return room;
  }

  static async createMentorshipRoom(
    adminId: string,
    userId: string,
    sessionId: string
  ): Promise<IChatRoom> {
    const roomKey = `mentor:${sessionId}`;

    const room = await ChatRoom.create({
      type: 'mentorship',
      roomKey,
      isPublic: false,
      participants: [
        new Types.ObjectId(adminId),
        new Types.ObjectId(userId),
      ],
      mentorshipSessionId: new Types.ObjectId(sessionId),
      isLocked: false,
      isMonitored: false,
      monitoringAdmins: [],
      lastMessageAt: new Date(),
    });

    return room;
  }

  static async getUserRooms(userId: string): Promise<IChatRoom[]> {
    const rooms = await ChatRoom.find({
      $or: [
        { isPublic: true },
        { participants: new Types.ObjectId(userId) },
      ],
    })
      .populate('participants', 'displayName role profilePicture')
      .sort({ lastMessageAt: -1 });

    return rooms;
  }

  static async getAllRoomsForAdmin(): Promise<IChatRoom[]> {
    // Get all rooms for admin monitoring (including DMs)
    const rooms = await ChatRoom.find({})
      .populate('participants', 'displayName role profilePicture')
      .sort({ lastMessageAt: -1 });

    return rooms;
  }

  static async lockRoom(
    roomId: string,
    reason: string,
    adminId: string
  ): Promise<IChatRoom> {
    const room = await this.getById(roomId);

    room.isLocked = true;
    room.lockReason = reason;
    room.lockedAt = new Date();
    room.lockedBy = new Types.ObjectId(adminId);

    await room.save();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'room_locked',
      details: { roomId, reason },
      reason,
      chatRoomId: roomId,
    });

    return room;
  }

  static async unlockRoom(roomId: string, adminId: string): Promise<IChatRoom> {
    const room = await this.getById(roomId);

    room.isLocked = false;
    room.lockReason = undefined;
    room.lockedAt = undefined;
    room.lockedBy = undefined;

    await room.save();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'room_unlocked',
      details: { roomId },
      reason: 'Room unlocked by admin',
      chatRoomId: roomId,
    });

    return room;
  }

  static async enableMonitoring(
    roomId: string,
    adminId: string,
    silent: boolean = true
  ): Promise<IChatRoom> {
    const room = await this.getById(roomId);

    room.isMonitored = true;
    const adminObjectId = new Types.ObjectId(adminId);
    if (!room.monitoringAdmins.some(id => id.toString() === adminId)) {
      room.monitoringAdmins.push(adminObjectId);
    }
    room.monitoringMeta = {
      enabledBy: adminObjectId,
      startedAt: new Date(),
      silent,
    };

    await room.save();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'chat_monitored',
      details: { roomId, silent },
      reason: 'Admin started monitoring chat',
      chatRoomId: roomId,
    });

    return room;
  }

  static async disableMonitoring(roomId: string, adminId: string): Promise<IChatRoom> {
    const room = await this.getById(roomId);

    room.monitoringAdmins = room.monitoringAdmins.filter(
      (id) => id.toString() !== adminId
    );

    if (room.monitoringAdmins.length === 0) {
      room.isMonitored = false;
      room.monitoringMeta = undefined;
    }

    await room.save();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'monitoring_stopped',
      details: { roomId },
      reason: 'Admin stopped monitoring chat',
      chatRoomId: roomId,
    });

    return room;
  }

  static async updateLastMessageTime(roomId: string | Types.ObjectId): Promise<void> {
    await ChatRoom.findByIdAndUpdate(roomId, { lastMessageAt: new Date() });
  }

  static async canUserAccessRoom(
    userId: string,
    roomId: string,
    userRole: string
  ): Promise<boolean> {
    const room = await this.getById(roomId);

    // Admins and super admins can access all rooms
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      return true;
    }

    // Public rooms are accessible to all
    if (room.isPublic) {
      return true;
    }

    // Check if user is a participant
    return room.participants.some((p) => p.toString() === userId);
  }

  static async addParticipant(
    roomId: string,
    userId: string,
    adminId: string
  ): Promise<IChatRoom> {
    const room = await this.getById(roomId);
    const userObjectId = new Types.ObjectId(userId);

    // Check if user is already a participant
    const alreadyParticipant = room.participants.some(
      (p) => p.toString() === userId
    );

    if (!alreadyParticipant) {
      room.participants.push(userObjectId);
      await room.save();

      // Audit log
      await AuditService.log({
        adminId,
        action: 'participant_added',
        targetUserId: userId,
        details: { roomId, roomKey: room.roomKey },
        reason: 'Added participant to chat room',
        chatRoomId: roomId,
      });
    }

    return room;
  }

  static async removeParticipant(
    roomId: string,
    userId: string,
    adminId: string
  ): Promise<IChatRoom> {
    const room = await this.getById(roomId);

    room.participants = room.participants.filter(
      (p) => p.toString() !== userId
    );
    await room.save();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'participant_removed',
      targetUserId: userId,
      details: { roomId, roomKey: room.roomKey },
      reason: 'Removed participant from chat room',
      chatRoomId: roomId,
    });

    return room;
  }
}
