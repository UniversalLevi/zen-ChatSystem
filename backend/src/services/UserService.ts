import { Types } from 'mongoose';
import { User, IUser } from '../models';
import { UserStatus, UserPermissions, BanType } from '../types';
import { NotFoundError, BadRequestError } from '../utils/errors';

export interface UpdatePermissionsPayload {
  canUserChatUser?: boolean;
  chatRestrictedToAdmin?: boolean;
  mentorshipEnabled?: boolean;
  monitorable?: boolean;
}

export interface UpdateStatusPayload {
  status: UserStatus;
  reason: string;
  duration?: number; // in milliseconds, for timeout
  banType?: BanType;
}

export class UserService {
  static async getById(userId: string | Types.ObjectId): Promise<IUser> {
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return user;
  }

  static async getByEmail(email: string): Promise<IUser | null> {
    return User.findOne({ email: email.toLowerCase() });
  }

  static async getByPhone(phone: string): Promise<IUser | null> {
    return User.findOne({ phone });
  }

  static async getAllUsers(
    page: number = 1,
    limit: number = 20,
    filters?: { role?: string; status?: string; search?: string }
  ): Promise<{ users: IUser[]; total: number }> {
    const query: Record<string, unknown> = {};

    if (filters?.role) {
      query.role = filters.role;
    }
    if (filters?.status) {
      query.status = filters.status;
    }
    if (filters?.search) {
      query.$or = [
        { displayName: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-passwordHash -refreshToken')
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ createdAt: -1 });

    return { users, total };
  }

  static async updatePermissions(
    userId: string,
    permissions: UpdatePermissionsPayload
  ): Promise<IUser> {
    const user = await this.getById(userId);

    // Update only provided permissions
    Object.entries(permissions).forEach(([key, value]) => {
      if (value !== undefined) {
        (user.permissions as unknown as Record<string, boolean>)[key] = value;
      }
    });

    await user.save();
    return user;
  }

  static async updateStatus(
    userId: string,
    payload: UpdateStatusPayload
  ): Promise<IUser> {
    const user = await this.getById(userId);

    user.status = payload.status;
    user.statusReason = payload.reason;

    if (payload.status === 'timed_out' && payload.duration) {
      user.statusExpiresAt = new Date(Date.now() + payload.duration);
    } else {
      user.statusExpiresAt = undefined;
    }

    if (payload.status === 'banned') {
      user.banType = payload.banType || 'soft';
    } else {
      user.banType = undefined;
    }

    await user.save();
    return user;
  }

  static async checkAndUpdateTimedOutStatus(userId: string): Promise<IUser> {
    const user = await this.getById(userId);

    // Check if timeout has expired
    if (
      user.status === 'timed_out' &&
      user.statusExpiresAt &&
      user.statusExpiresAt < new Date()
    ) {
      user.status = 'active';
      user.statusExpiresAt = undefined;
      user.statusReason = undefined;
      await user.save();
    }

    return user;
  }

  static async canSendMessages(userId: string): Promise<boolean> {
    const user = await this.checkAndUpdateTimedOutStatus(userId);
    return user.status === 'active';
  }

  static async unbanUser(userId: string): Promise<IUser> {
    const user = await this.getById(userId);

    if (user.banType === 'hard') {
      throw new BadRequestError('Cannot unban hard-banned user', 'HARD_BAN');
    }

    user.status = 'active';
    user.banType = undefined;
    user.statusReason = undefined;
    user.statusExpiresAt = undefined;

    await user.save();
    return user;
  }

  static async updateRole(
    userId: string,
    role: 'USER' | 'ADMIN'
  ): Promise<IUser> {
    const user = await this.getById(userId);

    // Prevent demoting the last admin
    if (user.role === 'ADMIN' && role === 'USER') {
      const adminCount = await User.countDocuments({ role: 'ADMIN' });
      if (adminCount <= 1) {
        throw new BadRequestError('Cannot demote the last admin', 'LAST_ADMIN');
      }
    }

    user.role = role;
    await user.save();
    return user;
  }

  static isAdmin(user: IUser): boolean {
    return user.role === 'ADMIN';
  }
}

