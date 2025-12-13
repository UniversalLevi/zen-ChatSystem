import { Types } from 'mongoose';
import { User, IUser, ChatRoom, Message } from '../models';
import { UserStatus, BanType } from '../types';
import { NotFoundError, ForbiddenError, BadRequestError } from '../utils/errors';
import { UserService } from './UserService';
import { AuditService } from './AuditService';
import { ChatRoomService } from './ChatRoomService';
import { SystemMessageService } from './SystemMessageService';

export interface MutePayload {
  targetUserId: string;
  reason: string;
  roomId?: string; // If provided, chat-specific mute (via room lock)
}

export interface TimeoutPayload {
  targetUserId: string;
  duration: number; // in milliseconds
  reason: string;
}

export interface BanPayload {
  targetUserId: string;
  banType: BanType;
  reason: string;
}

export class ModerationService {
  static async muteUser(
    adminId: string,
    payload: MutePayload
  ): Promise<IUser> {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can mute users', 'FORBIDDEN');
    }

    const targetUser = await UserService.getById(payload.targetUserId);
    
    // Cannot mute admins
    if (targetUser.role === 'ADMIN') {
      throw new ForbiddenError('Cannot mute admins', 'CANNOT_MUTE_ADMIN');
    }

    targetUser.status = 'muted';
    targetUser.statusReason = payload.reason;
    await targetUser.save();

    // Audit log
    await AuditService.log({
      adminId,
      targetUserId: payload.targetUserId,
      action: 'user_muted',
      details: { roomId: payload.roomId },
      reason: payload.reason,
      chatRoomId: payload.roomId,
    });

    return targetUser;
  }

  static async unmuteUser(
    adminId: string,
    targetUserId: string,
    reason: string
  ): Promise<IUser> {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can unmute users', 'FORBIDDEN');
    }

    const targetUser = await UserService.getById(targetUserId);
    
    if (targetUser.status !== 'muted') {
      throw new BadRequestError('User is not muted', 'NOT_MUTED');
    }

    targetUser.status = 'active';
    targetUser.statusReason = undefined;
    await targetUser.save();

    return targetUser;
  }

  static async timeoutUser(
    adminId: string,
    payload: TimeoutPayload
  ): Promise<IUser> {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can timeout users', 'FORBIDDEN');
    }

    const targetUser = await UserService.getById(payload.targetUserId);
    
    if (targetUser.role === 'ADMIN') {
      throw new ForbiddenError('Cannot timeout admins', 'CANNOT_TIMEOUT_ADMIN');
    }

    targetUser.status = 'timed_out';
    targetUser.statusReason = payload.reason;
    targetUser.statusExpiresAt = new Date(Date.now() + payload.duration);
    await targetUser.save();

    // Audit log
    await AuditService.log({
      adminId,
      targetUserId: payload.targetUserId,
      action: 'user_timed_out',
      details: { duration: payload.duration },
      reason: payload.reason,
    });

    return targetUser;
  }

  static async banUser(
    adminId: string,
    payload: BanPayload
  ): Promise<IUser> {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can ban users', 'FORBIDDEN');
    }

    const targetUser = await UserService.getById(payload.targetUserId);
    
    if (targetUser.role === 'ADMIN') {
      throw new ForbiddenError('Cannot ban admins', 'CANNOT_BAN_ADMIN');
    }

    targetUser.status = 'banned';
    targetUser.banType = payload.banType;
    targetUser.statusReason = payload.reason;
    await targetUser.save();

    // Lock all DM rooms involving this user
    const userRooms = await ChatRoom.find({
      participants: new Types.ObjectId(payload.targetUserId),
      type: { $in: ['user_dm', 'admin_dm'] },
    });

    for (const room of userRooms) {
      await ChatRoomService.lockRoom(
        room._id.toString(),
        'User banned',
        adminId
      );
    }

    // Audit log
    await AuditService.log({
      adminId,
      targetUserId: payload.targetUserId,
      action: 'user_banned',
      details: { banType: payload.banType },
      reason: payload.reason,
    });

    return targetUser;
  }

  static async unbanUser(
    adminId: string,
    targetUserId: string,
    reason: string
  ): Promise<IUser> {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can unban users', 'FORBIDDEN');
    }

    const targetUser = await UserService.getById(targetUserId);
    
    if (targetUser.status !== 'banned') {
      throw new BadRequestError('User is not banned', 'NOT_BANNED');
    }

    if (targetUser.banType === 'hard') {
      throw new ForbiddenError('Cannot unban hard-banned users', 'HARD_BAN');
    }

    targetUser.status = 'active';
    targetUser.banType = undefined;
    targetUser.statusReason = undefined;
    await targetUser.save();

    // Audit log
    await AuditService.log({
      adminId,
      targetUserId,
      action: 'user_unbanned',
      details: {},
      reason,
    });

    return targetUser;
  }

  static async restrictToAdminChat(
    adminId: string,
    targetUserId: string,
    reason: string
  ): Promise<IUser> {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can restrict users', 'FORBIDDEN');
    }

    const targetUser = await UserService.getById(targetUserId);
    
    if (targetUser.role === 'ADMIN') {
      throw new ForbiddenError('Cannot restrict admins', 'CANNOT_RESTRICT_ADMIN');
    }

    targetUser.permissions.chatRestrictedToAdmin = true;
    await targetUser.save();

    // Audit log
    await AuditService.log({
      adminId,
      targetUserId,
      action: 'permission_changed',
      details: { chatRestrictedToAdmin: true },
      reason,
    });

    return targetUser;
  }

  static async removeAdminChatRestriction(
    adminId: string,
    targetUserId: string
  ): Promise<IUser> {
    const targetUser = await UserService.getById(targetUserId);
    
    targetUser.permissions.chatRestrictedToAdmin = false;
    await targetUser.save();

    return targetUser;
  }
}

