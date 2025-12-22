import { Response, NextFunction } from 'express';
import { CommunityMemberService, CommunityService } from '../services';
import { AuthenticatedRequest } from '../types';
import { canViewCommunity } from '../guards/communityGuards';

export const joinCommunity = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const membership = await CommunityMemberService.joinCommunity(id, userId);
    const populated = await membership.populate('userId', 'displayName username profilePicture');
    const communityPopulated = await populated.populate('communityId', 'name slug');

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const leaveCommunity = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    await CommunityMemberService.leaveCommunity(id, userId);

    res.json({
      success: true,
      message: 'Left community successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getMembers = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    // Check if user can view community
    const permission = await canViewCommunity(userId, id, userRole);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const role = req.query.role as string | undefined;
    const status = req.query.status as string | undefined;
    const search = req.query.search as string | undefined;

    const { members, total } = await CommunityMemberService.listMembers(
      id,
      { role: role as any, status: status as any, search },
      page,
      limit
    );

    res.json({
      success: true,
      data: members,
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

export const updateMemberRole = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id, userId: targetUserId } = req.params;
    const moderatorId = req.user!.userId;
    const { role } = req.body;

    const membership = await CommunityMemberService.updateMemberRole(
      id,
      targetUserId,
      role,
      moderatorId
    );
    const populated = await membership.populate('userId', 'displayName username profilePicture');

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const approveJoinRequest = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id, userId: targetUserId } = req.params;
    const moderatorId = req.user!.userId;

    const membership = await CommunityMemberService.approveJoinRequest(
      id,
      targetUserId,
      moderatorId
    );
    const populated = await membership.populate('userId', 'displayName username profilePicture');

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectJoinRequest = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id, userId: targetUserId } = req.params;
    const moderatorId = req.user!.userId;

    await CommunityMemberService.rejectJoinRequest(id, targetUserId, moderatorId);

    res.json({
      success: true,
      message: 'Join request rejected',
    });
  } catch (error) {
    next(error);
  }
};

export const getPendingRequests = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const { members, total } = await CommunityMemberService.getPendingRequests(id, page, limit);

    res.json({
      success: true,
      data: members,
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

