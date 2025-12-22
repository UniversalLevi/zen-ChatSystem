import { Response, NextFunction } from 'express';
import { CommunityModerationService } from '../services';
import { AuthenticatedRequest } from '../types';

export const moderate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const moderatorId = req.user!.userId;
    const userRole = req.user!.role;

    const moderationLog = await CommunityModerationService.moderate(
      communityId,
      moderatorId,
      req.body,
      userRole
    );

    const populated = await moderationLog
      .populate('targetUserId', 'displayName username profilePicture')
      .populate('moderatorId', 'displayName username profilePicture')
      .populate('communityId', 'name slug');

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getModerationLogs = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const action = req.query.action as string | undefined;
    const targetUserId = req.query.targetUserId as string | undefined;
    const moderatorId = req.query.moderatorId as string | undefined;

    const { logs, total } = await CommunityModerationService.getModerationLogs(
      communityId,
      { action: action as any, targetUserId, moderatorId },
      page,
      limit
    );

    res.json({
      success: true,
      data: logs,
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

