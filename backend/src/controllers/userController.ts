import { Request, Response, NextFunction } from 'express';
import { UserService, ModerationService } from '../services';
import { AuthenticatedRequest } from '../types';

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

