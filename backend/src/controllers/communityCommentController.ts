import { Response, NextFunction } from 'express';
import { CommunityCommentService, CommunityPostService } from '../services';
import { AuthenticatedRequest } from '../types';
import { emitCommunityEvent } from '../socket';

export const createComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;
    const userId = req.user!.userId;
    const { content } = req.body;

    const comment = await CommunityCommentService.createComment(postId, userId, content);
    const populated = await comment.populate('authorId', 'displayName username profilePicture');

    // Get post to emit to community
    const post = await CommunityPostService.getPostById(postId);
    const communityId = (post.communityId as any)?._id?.toString() || post.communityId.toString();

    // Emit socket event
    emitCommunityEvent(communityId, 'community:comment_added', {
      postId,
      comment: populated.toObject(),
    });

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getComments = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const { comments, total } = await CommunityCommentService.getComments(postId, page, limit);

    res.json({
      success: true,
      data: comments,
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

export const deleteComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: commentId } = req.params;
    const userId = req.user!.userId;

    // Get comment to check post and permissions
    const { CommunityComment } = await import('../models');
    const comment = await CommunityComment.findById(commentId).populate('postId');
    if (!comment) {
      res.status(404).json({
        success: false,
        error: 'Comment not found',
      });
      return;
    }

    const post = await CommunityPostService.getPostById(comment.postId.toString());
    const communityId = (post.communityId as any)?._id?.toString() || post.communityId.toString();

    // Check if user is moderator
    const { CommunityMemberService } = await import('../services');
    const isModerator = await CommunityMemberService.isModeratorOrAbove(communityId, userId);

    await CommunityCommentService.deleteComment(commentId, userId, isModerator);

    // Emit socket event
    emitCommunityEvent(communityId, 'community:comment_deleted', {
      postId: comment.postId.toString(),
      commentId,
    });

    res.json({
      success: true,
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

