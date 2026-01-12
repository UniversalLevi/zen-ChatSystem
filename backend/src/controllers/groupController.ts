import { Response, NextFunction } from 'express';
import { GroupService } from '../services';
import { AuthenticatedRequest } from '../types';

export const createGroup = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { name, description, participantIds } = req.body;

    const group = await GroupService.createGroup(userId, {
      name,
      description,
      participantIds,
    });

    const populated = await group.populate([
      { path: 'participants', select: 'displayName username profilePicture' },
      { path: 'groupOwner', select: 'displayName username profilePicture' },
      { path: 'groupAdmins', select: 'displayName username profilePicture' },
    ]);

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getGroups = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const groups = await GroupService.listGroups(userId, userRole);

    res.json({
      success: true,
      data: groups,
    });
  } catch (error) {
    next(error);
  }
};

export const getGroupById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const userRole = req.user!.role;

    const group = await GroupService.getGroupById(id);

    // Check if user has access (must be a member unless admin or super admin)
    const isMember = group.participants.some(
      p => p.toString() === userId
    );

    if (!isMember && userRole !== 'ADMIN' && userRole !== 'SUPER_ADMIN') {
      res.status(403).json({
        success: false,
        error: 'Access denied',
        code: 'ACCESS_DENIED',
      });
      return;
    }

    const populated = await group.populate([
      { path: 'participants', select: 'displayName username profilePicture' },
      { path: 'groupOwner', select: 'displayName username profilePicture' },
      { path: 'groupAdmins', select: 'displayName username profilePicture' },
    ]);

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const updateGroup = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { name, description } = req.body;

    const group = await GroupService.updateGroup(id, userId, {
      name,
      description,
    });

    const populated = await group.populate([
      { path: 'participants', select: 'displayName username profilePicture' },
      { path: 'groupOwner', select: 'displayName username profilePicture' },
      { path: 'groupAdmins', select: 'displayName username profilePicture' },
    ]);

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const addMembers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { memberIds } = req.body;

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      res.status(400).json({
        success: false,
        error: 'memberIds must be a non-empty array',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const group = await GroupService.addMembers(id, userId, memberIds);

    res.json({
      success: true,
      data: group,
    });
  } catch (error) {
    next(error);
  }
};

export const removeMembers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { memberIds } = req.body;

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      res.status(400).json({
        success: false,
        error: 'memberIds must be a non-empty array',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const group = await GroupService.removeMembers(id, userId, memberIds);

    res.json({
      success: true,
      data: group,
    });
  } catch (error) {
    next(error);
  }
};

export const addGroupAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { adminId } = req.body;

    if (!adminId) {
      res.status(400).json({
        success: false,
        error: 'adminId is required',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const group = await GroupService.addGroupAdmin(id, userId, adminId);

    res.json({
      success: true,
      data: group,
    });
  } catch (error) {
    next(error);
  }
};

export const removeGroupAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { adminId } = req.body;

    if (!adminId) {
      res.status(400).json({
        success: false,
        error: 'adminId is required',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const group = await GroupService.removeGroupAdmin(id, userId, adminId);

    res.json({
      success: true,
      data: group,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteGroup = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    await GroupService.deleteGroup(id, userId);

    res.json({
      success: true,
      message: 'Group deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const leaveGroup = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    await GroupService.leaveGroup(id, userId);

    res.json({
      success: true,
      message: 'Left group successfully',
    });
  } catch (error) {
    next(error);
  }
};

