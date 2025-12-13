import { Types } from 'mongoose';
import { ChatRoom, IChatRoom, User } from '../models';
import { ChatType } from '../types';
import { NotFoundError, ForbiddenError } from '../utils/errors';
import { generateRoomKey } from '../utils/helpers';
import { AuditService } from './AuditService';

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

  static async getOrCreateUserDM(
    userId1: string,
    userId2: string
  ): Promise<IChatRoom> {
    const sortedIds = [userId1, userId2].sort();
    const roomKey = `dm:${sortedIds[0]}:${sortedIds[1]}`;
    
    let room = await this.getByRoomKey(roomKey);

    if (!room) {
      room = await ChatRoom.create({
        type: 'user_dm',
        roomKey,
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
      room = await ChatRoom.create({
        type: 'admin_dm',
        roomKey,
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
    }).sort({ lastMessageAt: -1 });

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

    return room;
  }

  static async startMonitoring(
    roomId: string,
    adminId: string,
    silent: boolean = true
  ): Promise<IChatRoom> {
    const room = await this.getById(roomId);

    room.isMonitored = true;
    if (!room.monitoringAdmins.includes(new Types.ObjectId(adminId))) {
      room.monitoringAdmins.push(new Types.ObjectId(adminId));
    }
    room.monitoringMeta = {
      enabledBy: new Types.ObjectId(adminId),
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

  static async stopMonitoring(roomId: string, adminId: string): Promise<IChatRoom> {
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

    // Admins can access all rooms
    if (userRole === 'ADMIN') {
      return true;
    }

    // Public rooms are accessible to all
    if (room.isPublic) {
      return true;
    }

    // Check if user is a participant
    return room.participants.some((p) => p.toString() === userId);
  }
}

