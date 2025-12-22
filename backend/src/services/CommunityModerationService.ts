import { Types } from 'mongoose';
import { ModerationLog, IModerationLog, CommunityMember, CommunityPost, CommunityComment } from '../models';
import { ModerationAction } from '../models/ModerationLog';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityService } from './CommunityService';
import { CommunityMemberService } from './CommunityMemberService';
import { canModerate } from '../guards/communityGuards';

export interface ModeratePayload {
  action: ModerationAction;
  targetUserId?: string;
  postId?: string;
  commentId?: string;
  reason?: string;
  duration?: number; // in milliseconds for timeout
}

export class CommunityModerationService {
  static async moderate(
    communityId: string,
    moderatorId: string,
    payload: ModeratePayload,
    userRole?: string
  ): Promise<IModerationLog> {
    // Check permissions
    const permission = await canModerate(moderatorId, communityId, payload.action, userRole);
    if (!permission.valid) {
      throw new BadRequestError(permission.error || 'Forbidden', permission.code || 'FORBIDDEN');
    }

    let targetUserId: string | undefined;
    let expiresAt: Date | undefined;

    // Handle different action types
    switch (payload.action) {
      case 'delete_post':
        if (!payload.postId) {
          throw new BadRequestError('Post ID is required for delete_post action', 'POST_ID_REQUIRED');
        }
        await this.deletePost(payload.postId, moderatorId);
        // Get post author as target
        const post = await CommunityPost.findById(payload.postId);
        if (post) {
          targetUserId = post.authorId.toString();
        }
        break;

      case 'delete_comment':
        if (!payload.commentId) {
          throw new BadRequestError('Comment ID is required for delete_comment action', 'COMMENT_ID_REQUIRED');
        }
        await this.deleteComment(payload.commentId, moderatorId);
        // Get comment author as target
        const comment = await CommunityComment.findById(payload.commentId);
        if (comment) {
          targetUserId = comment.authorId.toString();
        }
        break;

      case 'timeout':
        if (!payload.targetUserId) {
          throw new BadRequestError('Target user ID is required for timeout action', 'TARGET_USER_REQUIRED');
        }
        if (!payload.duration) {
          throw new BadRequestError('Duration is required for timeout action', 'DURATION_REQUIRED');
        }
        targetUserId = payload.targetUserId;
        expiresAt = new Date(Date.now() + payload.duration);
        await this.timeoutUser(communityId, targetUserId, payload.duration);
        break;

      case 'softban':
        if (!payload.targetUserId) {
          throw new BadRequestError('Target user ID is required for softban action', 'TARGET_USER_REQUIRED');
        }
        targetUserId = payload.targetUserId;
        await this.softbanUser(communityId, targetUserId);
        break;

      case 'remove':
        if (!payload.targetUserId) {
          throw new BadRequestError('Target user ID is required for remove action', 'TARGET_USER_REQUIRED');
        }
        targetUserId = payload.targetUserId;
        await this.removeMember(communityId, targetUserId);
        break;

      default:
        throw new BadRequestError('Invalid moderation action', 'INVALID_ACTION');
    }

    if (!targetUserId) {
      throw new BadRequestError('Could not determine target user', 'TARGET_USER_NOT_FOUND');
    }

    // Create moderation log
    const moderationLog = await ModerationLog.create({
      communityId: new Types.ObjectId(communityId),
      targetUserId: new Types.ObjectId(targetUserId),
      moderatorId: new Types.ObjectId(moderatorId),
      action: payload.action,
      reason: payload.reason?.trim(),
      expiresAt,
    });

    log.info('Moderation action performed', {
      communityId,
      moderatorId,
      targetUserId,
      action: payload.action,
    });

    // Populate before returning
    await moderationLog.populate('targetUserId', 'displayName username profilePicture');
    await moderationLog.populate('moderatorId', 'displayName username profilePicture');
    await moderationLog.populate('communityId', 'name slug');

    return moderationLog;
  }

  static async deletePost(postId: string, moderatorId: string): Promise<void> {
    const post = await CommunityPost.findOne({
      _id: postId,
      isDeleted: false,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    post.isDeleted = true;
    await post.save();
  }

  static async deleteComment(commentId: string, moderatorId: string): Promise<void> {
    const comment = await CommunityComment.findOne({
      _id: commentId,
      isDeleted: false,
    });

    if (!comment) {
      throw new NotFoundError('Comment not found', 'COMMENT_NOT_FOUND');
    }

    comment.isDeleted = true;
    await comment.save();
  }

  static async timeoutUser(communityId: string, userId: string, duration: number): Promise<void> {
    const membership = await CommunityMemberService.getMembershipOrThrow(communityId, userId);

    // Cannot timeout owner
    if (membership.role === 'owner') {
      throw new BadRequestError('Cannot timeout owner', 'CANNOT_TIMEOUT_OWNER');
    }

    membership.status = 'timeout';
    membership.timeoutUntil = new Date(Date.now() + duration);
    await membership.save();
  }

  static async softbanUser(communityId: string, userId: string): Promise<void> {
    const membership = await CommunityMemberService.getMembershipOrThrow(communityId, userId);

    // Cannot softban owner
    if (membership.role === 'owner') {
      throw new BadRequestError('Cannot softban owner', 'CANNOT_SOFTBAN_OWNER');
    }

    membership.status = 'softbanned';
    membership.timeoutUntil = undefined;
    await membership.save();
  }

  static async removeMember(communityId: string, userId: string): Promise<void> {
    const community = await CommunityService.getById(communityId);

    // Cannot remove owner
    if (community.ownerId.toString() === userId) {
      throw new BadRequestError('Cannot remove owner', 'CANNOT_REMOVE_OWNER');
    }

    const membership = await CommunityMemberService.getMembershipOrThrow(communityId, userId);

    // Remove from admin/moderator lists if applicable
    if (membership.role === 'admin') {
      community.admins = community.admins.filter(
        (id) => id.toString() !== userId
      ) as Types.ObjectId[];
      await community.save();
    }

    if (membership.role === 'moderator') {
      community.moderators = community.moderators.filter(
        (id) => id.toString() !== userId
      ) as Types.ObjectId[];
      await community.save();
    }

    // Delete membership
    await CommunityMember.deleteOne({ _id: membership._id });
  }

  static async getModerationLogs(
    communityId: string,
    filters: {
      action?: ModerationAction;
      targetUserId?: string;
      moderatorId?: string;
    } = {},
    page: number = 1,
    limit: number = 50
  ): Promise<{ logs: IModerationLog[]; total: number }> {
    const query: Record<string, unknown> = {
      communityId: new Types.ObjectId(communityId),
    };

    if (filters.action) {
      query.action = filters.action;
    }

    if (filters.targetUserId) {
      query.targetUserId = new Types.ObjectId(filters.targetUserId);
    }

    if (filters.moderatorId) {
      query.moderatorId = new Types.ObjectId(filters.moderatorId);
    }

    const total = await ModerationLog.countDocuments(query);
    const logs = await ModerationLog.find(query)
      .populate('targetUserId', 'displayName username profilePicture')
      .populate('moderatorId', 'displayName username profilePicture')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    return { logs, total };
  }

  static async checkAndExpireTimeouts(): Promise<void> {
    const now = new Date();
    const expiredMemberships = await CommunityMember.find({
      status: 'timeout',
      timeoutUntil: { $lte: now },
    });

    for (const membership of expiredMemberships) {
      membership.status = 'active';
      membership.timeoutUntil = undefined;
      await membership.save();

      log.info('Timeout expired', {
        communityId: membership.communityId.toString(),
        userId: membership.userId.toString(),
      });
    }
  }
}

