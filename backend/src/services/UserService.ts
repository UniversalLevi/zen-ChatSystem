import { Types } from 'mongoose';
import { User, IUser } from '../models';
import { UserStatus, UserPermissions, BanType } from '../types';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';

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
    // Validate ObjectId format to prevent CastError
    if (typeof userId === 'string' && (!Types.ObjectId.isValid(userId) || userId.length !== 24)) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    const user = await User.findById(userId);
    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }
    return user;
  }

  static async getByIdOrUsername(identifier: string | Types.ObjectId): Promise<IUser> {
    // If it's a valid ObjectId, try to find by ID
    if (Types.ObjectId.isValid(identifier as string)) {
      try {
        return await this.getById(identifier);
      } catch (error) {
        // If not found, continue to try username
      }
    }
    
    // Try to find by username
    const user = await this.findByUsername(identifier as string);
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
    role: 'USER' | 'ADMIN' | 'SUPER_ADMIN',
    updatedBy?: string
  ): Promise<IUser> {
    const user = await this.getById(userId);
    
    // Check if updater has permission
    if (updatedBy) {
      const updater = await this.getById(updatedBy);
      
      // Cannot change your own role
      if (userId === updatedBy) {
        throw new BadRequestError('Cannot change your own role', 'CANNOT_CHANGE_OWN_ROLE');
      }
      
      // Admins can only update USER/ADMIN roles, not SUPER_ADMIN
      if (updater.role === 'ADMIN') {
        // Admins cannot manage SUPER_ADMIN users
        if (user.role === 'SUPER_ADMIN') {
          throw new ForbiddenError('Admins cannot manage super admin users', 'ADMIN_CANNOT_MANAGE_SUPER_ADMIN');
        }
        // Admins cannot assign SUPER_ADMIN role
        if (role === 'SUPER_ADMIN') {
          throw new ForbiddenError('Admins cannot assign super admin role', 'ADMIN_CANNOT_ASSIGN_SUPER_ADMIN');
        }
        // Admins can only assign USER or ADMIN roles
        if (!['USER', 'ADMIN'].includes(role)) {
          throw new ForbiddenError('Admins can only assign USER or ADMIN roles', 'INVALID_ROLE_FOR_ADMIN');
        }
      }
      
      // Only super admins can demote super admins
      if (user.role === 'SUPER_ADMIN' && role !== 'SUPER_ADMIN' && updater.role !== 'SUPER_ADMIN') {
        throw new ForbiddenError('Cannot demote super admins', 'CANNOT_DEMOTE_SUPER_ADMIN');
      }
    }

    // Prevent demoting the last admin (only if not being updated by super admin)
    if (user.role === 'ADMIN' && role === 'USER' && (!updatedBy || updatedBy === userId)) {
      const adminCount = await User.countDocuments({ role: 'ADMIN' });
      if (adminCount <= 1) {
        throw new BadRequestError('Cannot demote the last admin', 'LAST_ADMIN');
      }
    }
    
    // Prevent demoting the last super admin
    if (user.role === 'SUPER_ADMIN' && role !== 'SUPER_ADMIN') {
      const superAdminCount = await User.countDocuments({ role: 'SUPER_ADMIN' });
      if (superAdminCount <= 1) {
        throw new BadRequestError('Cannot demote the last super admin', 'LAST_SUPER_ADMIN');
      }
    }

    user.role = role;
    await user.save();
    return user;
  }

  static isAdmin(user: IUser): boolean {
    return user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';
  }
  
  static isSuperAdmin(user: IUser): boolean {
    return user.role === 'SUPER_ADMIN';
  }

  static async updateProfile(
    userId: string,
    updates: {
      displayName?: string;
      username?: string;
      bio?: string;
      phone?: string;
    }
  ): Promise<IUser> {
    const user = await this.getById(userId);

    // Check username uniqueness if provided
    if (updates.username) {
      const existingUser = await User.findOne({
        username: updates.username.toLowerCase(),
        _id: { $ne: user._id },
      });
      if (existingUser) {
        throw new BadRequestError('Username already taken', 'USERNAME_EXISTS');
      }
      // Validate username format
      if (!/^[a-z0-9_]+$/.test(updates.username.toLowerCase())) {
        throw new BadRequestError(
          'Username can only contain lowercase letters, numbers, and underscores',
          'INVALID_USERNAME'
        );
      }
      if (updates.username.length < 3 || updates.username.length > 30) {
        throw new BadRequestError(
          'Username must be between 3 and 30 characters',
          'INVALID_USERNAME_LENGTH'
        );
      }
      user.username = updates.username.toLowerCase();
    }

    if (updates.displayName !== undefined) {
      if (updates.displayName.length < 2 || updates.displayName.length > 50) {
        throw new BadRequestError(
          'Display name must be between 2 and 50 characters',
          'INVALID_DISPLAY_NAME'
        );
      }
      user.displayName = updates.displayName;
    }

    if (updates.bio !== undefined) {
      if (updates.bio.length > 2000) {
        throw new BadRequestError('Bio must be 300 words or less (~2000 characters)', 'BIO_TOO_LONG');
      }
      user.bio = updates.bio;
    }

    if (updates.phone !== undefined) {
      user.phone = updates.phone;
    }

    await user.save();
    return user;
  }

  static async updateProfilePicture(userId: string, profilePictureUrl: string): Promise<IUser> {
    const user = await this.getById(userId);
    user.profilePicture = profilePictureUrl;
    await user.save();
    return user;
  }

  static async getPublicProfile(identifier: string): Promise<{
    _id: Types.ObjectId;
    username?: string;
    displayName: string;
    profilePicture?: string;
    bio?: string;
  }> {
    // Check if identifier is a valid ObjectId (must be exactly 24 hex characters)
    const isValidObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);
    
    let user: IUser | null = null;
    
    // If it's a valid ObjectId, try to find by ID first
    if (isValidObjectId) {
      try {
        user = await this.getById(identifier);
      } catch (error) {
        // If not found by ID, try username as fallback (in case someone uses an ObjectId as username, unlikely but possible)
        user = await this.findByUsername(identifier);
      }
    } else {
      // Not a valid ObjectId format, try to find by username
      user = await this.findByUsername(identifier);
    }

    if (!user) {
      throw new NotFoundError('User not found', 'USER_NOT_FOUND');
    }

    return {
      _id: user._id,
      username: user.username,
      displayName: user.displayName,
      profilePicture: user.profilePicture,
      bio: user.bio,
    };
  }

  static async findByUsername(username: string): Promise<IUser | null> {
    return User.findOne({ username: username.toLowerCase() });
  }

  /**
   * Find user by username, displayName, or email (for users without username)
   * This allows DM creation for old users who haven't set up their username
   */
  static async findByUsernameOrDisplayName(identifier: string): Promise<IUser | null> {
    const lowerIdentifier = identifier.toLowerCase().trim();
    
    // First try username (exact match)
    let user = await User.findOne({ username: lowerIdentifier });
    if (user) return user;
    
    // Try displayName (case-insensitive partial match)
    user = await User.findOne({ 
      displayName: { $regex: new RegExp(`^${lowerIdentifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
    });
    if (user) return user;
    
    // Try email (exact match)
    user = await User.findOne({ email: lowerIdentifier });
    if (user) return user;
    
    // Try displayName partial match (contains)
    user = await User.findOne({ 
      displayName: { $regex: new RegExp(lowerIdentifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }
    });
    
    return user;
  }
}

