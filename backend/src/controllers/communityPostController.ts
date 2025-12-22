import { Response, NextFunction } from 'express';
import { CommunityPostService, UploadService } from '../services';
import { AuthenticatedRequest } from '../types';
import { CommunityPostMedia } from '../models';
import { canPost, canPinPost } from '../guards/communityGuards';
import { emitCommunityEvent } from '../socket';

export const createPost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const userId = req.user!.userId;
    const files = req.files as Express.Multer.File[];
    const content = (req.body.content as string) || '';

    // Check permissions
    const permission = await canPost(userId, communityId, req.user!.role);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    // Upload files if provided
    const media: CommunityPostMedia[] = [];
    if (files && files.length > 0) {
      for (const file of files) {
        const uploadType = UploadService.getUploadType(file.mimetype);
        if (!uploadType || (uploadType !== 'image' && uploadType !== 'video')) {
          res.status(400).json({
            success: false,
            error: 'Only images and videos are allowed',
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

        media.push({
          uploadId: upload._id,
          type: uploadType,
          url: upload.url,
          filename: upload.originalName,
          size: upload.size,
        });
      }
    }

    // Create post
    const post = await CommunityPostService.createPost(communityId, userId, { content, media });
    const populated = await CommunityPostService.getPostById(post._id);

    // Emit socket event
    emitCommunityEvent(communityId, 'community:post_created', populated.toObject());

    res.status(201).json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const getFeed = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const cursorParam = req.query.cursor as string | undefined;
    const limit = parseInt(req.query.limit as string) || 20;

    // Parse cursor
    let cursor = null;
    if (cursorParam) {
      try {
        cursor = JSON.parse(decodeURIComponent(cursorParam));
      } catch {
        // Invalid cursor, ignore it
      }
    }

    const { posts, nextCursor } = await CommunityPostService.getFeed(communityId, cursor, limit);

    res.json({
      success: true,
      data: posts,
      nextCursor: nextCursor ? encodeURIComponent(JSON.stringify(nextCursor)) : null,
    });
  } catch (error) {
    next(error);
  }
};

export const getPostById = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;

    const post = await CommunityPostService.getPostById(postId);

    res.json({
      success: true,
      data: post,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;
    const userId = req.user!.userId;

    const post = await CommunityPostService.updatePost(postId, userId, req.body);
    const populated = await CommunityPostService.getPostById(post._id);

    // Emit socket event
    const communityId = (populated.communityId as any)?._id?.toString() || populated.communityId.toString();
    emitCommunityEvent(communityId, 'community:post_updated', populated.toObject());

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const deletePost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;
    const userId = req.user!.userId;

    // Get post to check community and permissions
    const post = await CommunityPostService.getPostById(postId);
    const communityId = (post.communityId as any)?._id?.toString() || post.communityId.toString();

    // Check if user is moderator
    const { CommunityMemberService } = await import('../services');
    const isModerator = await CommunityMemberService.isModeratorOrAbove(communityId, userId);

    await CommunityPostService.deletePost(postId, userId, isModerator);

    // Emit socket event
    emitCommunityEvent(communityId, 'community:post_deleted', { postId });

    res.json({
      success: true,
      message: 'Post deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const pinPost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;
    const userId = req.user!.userId;

    // Get post to get community ID
    const post = await CommunityPostService.getPostById(postId);
    const communityId = (post.communityId as any)?._id?.toString() || post.communityId.toString();

    // Check permissions
    const permission = await canPinPost(userId, communityId, req.user!.role);
    if (!permission.valid) {
      res.status(403).json({
        success: false,
        error: permission.error || 'Forbidden',
        code: permission.code,
      });
      return;
    }

    const updatedPost = await CommunityPostService.pinPost(postId, userId, communityId);
    const populated = await CommunityPostService.getPostById(updatedPost._id);

    // Emit socket event
    emitCommunityEvent(communityId, 'community:post_pinned', {
      postId: populated._id.toString(),
      isPinned: populated.isPinned,
    });

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const likePost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { postId } = req.params;
    const userId = req.user!.userId;

    // Get post to get community ID
    const post = await CommunityPostService.getPostById(postId);
    const communityId = (post.communityId as any)?._id?.toString() || post.communityId.toString();

    // Check if user can view community (required to like)
    const { CommunityService } = await import('../services');
    const canView = await CommunityService.canViewCommunity(communityId, userId, req.user!.role);
    if (!canView) {
      res.status(403).json({
        success: false,
        error: 'You do not have access to this community',
        code: 'FORBIDDEN',
      });
      return;
    }

    const updatedPost = await CommunityPostService.likePost(postId, userId);
    const populated = await CommunityPostService.getPostById(updatedPost._id);

    // Emit socket event
    emitCommunityEvent(communityId, 'community:post_liked', {
      postId: populated._id.toString(),
      likes: populated.likes.length,
    });

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

