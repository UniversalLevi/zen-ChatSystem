import { Request, Response, NextFunction } from 'express';
import { UserService, ModerationService, AuthService, UploadService } from '../services';
import { AuthenticatedRequest } from '../types';
import { AuditService } from '../services/AuditService';

export const getAllUsers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const role = req.query.role as string | undefined;
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    const { users, total } = await UserService.getAllUsers(page, limit, {
      role,
      status,
      search,
    });

    res.json({
      success: true,
      data: users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getUserById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const user = await UserService.getById(id);

    res.json({
      success: true,
      data: {
        _id: user._id,
        email: user.email,
        phone: user.phone,
        displayName: user.displayName,
        role: user.role,
        status: user.status,
        banType: user.banType,
        statusReason: user.statusReason,
        statusExpiresAt: user.statusExpiresAt,
        permissions: user.permissions,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updatePermissions = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const permissions = req.body;

    const user = await UserService.updatePermissions(id, permissions);

    res.json({
      success: true,
      data: {
        _id: user._id,
        displayName: user.displayName,
        permissions: user.permissions,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, reason, duration, banType } = req.body;
    const adminId = req.user!.userId;

    let user;

    switch (status) {
      case 'muted':
        user = await ModerationService.muteUser(adminId, {
          targetUserId: id,
          reason,
        });
        break;
      case 'timed_out':
        user = await ModerationService.timeoutUser(adminId, {
          targetUserId: id,
          duration: duration || 300000, // 5 min default
          reason,
        });
        break;
      case 'banned':
        user = await ModerationService.banUser(adminId, {
          targetUserId: id,
          banType: banType || 'soft',
          reason,
        });
        break;
      case 'active':
        // Unban/unmute
        const currentUser = await UserService.getById(id);
        if (currentUser.status === 'banned') {
          user = await ModerationService.unbanUser(adminId, id, reason);
        } else if (currentUser.status === 'muted') {
          user = await ModerationService.unmuteUser(adminId, id, reason);
        } else {
          user = await UserService.updateStatus(id, { status, reason });
        }
        break;
      default:
        user = await UserService.updateStatus(id, { status, reason });
    }

    res.json({
      success: true,
      data: {
        _id: user._id,
        displayName: user.displayName,
        status: user.status,
        banType: user.banType,
        statusReason: user.statusReason,
        statusExpiresAt: user.statusExpiresAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password, displayName, phone } = req.body;
    const adminId = req.user!.userId;

    if (!email || !password || !displayName || !phone) {
      res.status(400).json({
        success: false,
        error: 'Email, password, display name, and phone number are required',
      });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters',
      });
      return;
    }

    const admin = await AuthService.createAdmin(email, password, displayName, phone);

    // Audit log
    await AuditService.log({
      adminId,
      action: 'permission_changed',
      details: { userId: admin._id.toString(), newRole: 'ADMIN' },
      reason: `Created new admin: ${displayName}`,
      targetUserId: admin._id.toString(),
    });

    res.status(201).json({
      success: true,
      data: {
        _id: admin._id,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
        status: admin.status,
        permissions: admin.permissions,
        createdAt: admin.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateRole = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const adminId = req.user!.userId;
    const adminRole = req.user!.role;

    if (!role || !['USER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) {
      res.status(400).json({
        success: false,
        error: 'Invalid role. Must be USER, ADMIN, or SUPER_ADMIN',
      });
      return;
    }

    const user = await UserService.getById(id);
    const oldRole = user.role;

    // Prevent changing own role
    if (id === adminId) {
      res.status(400).json({
        success: false,
        error: 'Cannot change your own role',
      });
      return;
    }

    // Admins can only update USER/ADMIN roles, not SUPER_ADMIN
    if (adminRole === 'ADMIN') {
      // Admins cannot manage SUPER_ADMIN users
      if (user.role === 'SUPER_ADMIN' || role === 'SUPER_ADMIN') {
        res.status(403).json({
          success: false,
          error: 'Admins cannot manage super admin roles',
          code: 'ADMIN_CANNOT_MANAGE_SUPER_ADMIN',
        });
        return;
      }
      // Admins can only set USER or ADMIN roles
      if (!['USER', 'ADMIN'].includes(role)) {
        res.status(403).json({
          success: false,
          error: 'Admins can only assign USER or ADMIN roles',
          code: 'INVALID_ROLE_FOR_ADMIN',
        });
        return;
      }
    }

    const updatedUser = await UserService.updateRole(id, role, adminId);

    // Audit log
    await AuditService.log({
      adminId,
      action: 'permission_changed',
      details: { userId: id, oldRole, newRole: role },
      reason: `Changed user role from ${oldRole} to ${role}`,
      targetUserId: id,
    });

    res.json({
      success: true,
      data: {
        _id: updatedUser._id,
        displayName: updatedUser.displayName,
        role: updatedUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { displayName, username, bio, phone } = req.body;

    const user = await UserService.updateProfile(userId, {
      displayName,
      username,
      bio,
      phone,
    });

    res.json({
      success: true,
      data: {
        _id: user._id,
        email: user.email,
        phone: user.phone,
        username: user.username,
        displayName: user.displayName,
        profilePicture: user.profilePicture,
        bio: user.bio,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfilePicture = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    // Handle different field names: 'file', 'profilePicture', 'image'
    const files = req.files as Express.Multer.File[] | undefined;
    const file = files && files.length > 0 ? files[0] : undefined;
    const { profilePicture } = req.body;

    let profilePictureUrl: string;

    // Support both multipart file upload (Android app) and JSON with URL (website)
    if (file) {
      // Multipart file upload - upload the file first
      const uploadType = UploadService.getUploadType(file.mimetype);
      if (!uploadType || uploadType !== 'image') {
        res.status(400).json({
          success: false,
          error: 'Only image files are allowed for profile pictures',
        });
        return;
      }

      const upload = await UploadService.createUpload(
        userId,
        file.filename,
        file.originalname,
        file.mimetype,
        file.size,
        uploadType
      );

      profilePictureUrl = upload.url;
    } else if (profilePicture) {
      // JSON body with URL (website behavior - uploads to /api/uploads first, then sends URL)
      profilePictureUrl = profilePicture;
    } else {
      res.status(400).json({
        success: false,
        error: 'Profile picture file or URL is required',
      });
      return;
    }

    const user = await UserService.updateProfilePicture(userId, profilePictureUrl);

    res.json({
      success: true,
      data: {
        _id: user._id,
        profilePicture: user.profilePicture,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicProfile = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const profile = await UserService.getPublicProfile(id);

    res.json({
      success: true,
      data: profile,
    });
  } catch (error) {
    next(error);
  }
};

