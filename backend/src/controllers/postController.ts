import { Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { PostService, CommentService, UploadService, AuditService } from '../services';
import { AuthenticatedRequest } from '../types';
import { PostMedia } from '../models';
import { emitPostEvent } from '../socket';

export const createPost = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const files = req.files as Express.Multer.File[];
    const caption = (req.body.caption as string) || '';

    if (!files || files.length === 0) {
      res.status(400).json({
        success: false,
        error: 'At least one media file is required',
      });
      return;
    }

    // Upload files first and get upload IDs
    const media: PostMedia[] = [];
    for (const file of files) {
      const uploadType = UploadService.getUploadType(file.mimetype);
      if (!uploadType || (uploadType !== 'image' && uploadType !== 'video')) {
        res.status(400).json({
          success: false,
          error: 'Only images and videos are allowed for posts',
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

    // Create post
    const post = await PostService.createPost(userId, { media, caption });
    const populatedPost = await PostService.getPostById(post._id.toString(), userId);

    // Emit socket event
    emitPostEvent('post:new', populatedPost);

    res.status(201).json({
      success: true,
      data: populatedPost,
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
    const userId = req.user!.userId;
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

    const { posts, nextCursor } = await PostService.getFeed(cursor, limit);

    // Add isLiked field to each post
    const postsWithLikes = posts.map((post) => {
      const postObj = post.toObject();
      (postObj as typeof postObj & { isLiked: boolean }).isLiked = post.likedBy.some(
        (id) => id.toString() === userId
      );
      return postObj;
    });

    res.json({
      success: true,
      data: postsWithLikes,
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
    const { id } = req.params;
    const userId = req.user!.userId;

    const post = await PostService.getPostById(id, userId);

    res.json({
      success: true,
      data: post,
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
    const { id } = req.params;
    const userId = req.user!.userId;

    const result = await PostService.likePost(id, userId);

    // Emit socket event
    emitPostEvent('post:like:update', {
      postId: id,
      likeCount: result.likeCount,
      liked: result.liked,
    });

    res.json({
      success: true,
      data: result,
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
    const { id } = req.params;
    const userId = req.user!.userId;
    const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPER_ADMIN';

    // Get post before deletion for audit log
    const post = await PostService.getPostById(id);
    // getPostById populates userId, so it's an object with _id
    const postUserId = (post.userId as any)?._id?.toString() || (post.userId as Types.ObjectId).toString();

    await PostService.deletePost(id, userId, isAdmin);

    // Audit log for admin deletions
    if (isAdmin && postUserId !== userId) {
      await AuditService.log({
        adminId: userId,
        action: 'post_deleted',
        targetUserId: postUserId,
        details: { postId: id },
        reason: 'Admin deleted post',
      });
    }

    // Emit socket event
    emitPostEvent('post:delete', { postId: id });

    res.json({
      success: true,
      message: 'Post deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const disableComments = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const adminId = req.user!.userId;

    const post = await PostService.disableComments(id, adminId);
    const postUserId = post.userId.toString();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'post_comments_disabled',
      targetUserId: postUserId,
      details: { postId: id },
      reason: 'Admin disabled comments on post',
    });

    res.json({
      success: true,
      message: 'Comments disabled for this post',
    });
  } catch (error) {
    next(error);
  }
};

export const enableComments = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const adminId = req.user!.userId;

    const post = await PostService.enableComments(id, adminId);
    const postUserId = post.userId.toString();

    // Audit log
    await AuditService.log({
      adminId,
      action: 'post_comments_enabled',
      targetUserId: postUserId,
      details: { postId: id },
      reason: 'Admin enabled comments on post',
    });

    res.json({
      success: true,
      message: 'Comments enabled for this post',
    });
  } catch (error) {
    next(error);
  }
};

export const getPostComments = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const { comments, total } = await CommentService.getComments(id, page, limit);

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

export const createComment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { content } = req.body;

    const comment = await CommentService.createComment(id, userId, content);
    const populatedComment = await comment.populate('userId', 'displayName username profilePicture');

    // Emit socket event
    emitPostEvent('post:comment', {
      postId: id,
      comment: populatedComment.toObject(),
    });

    res.status(201).json({
      success: true,
      data: populatedComment,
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
    const { id } = req.params;
    const userId = req.user!.userId;
    const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPER_ADMIN';

    const comment = await CommentService.deleteComment(id, userId, isAdmin);
    const postId = comment.postId.toString();

    // Emit socket event
    emitPostEvent('post:comment:deleted', {
      postId,
      commentId: id,
    });

    res.json({
      success: true,
      message: 'Comment deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const getPostStats = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const totalPosts = await PostService.getPostCount();

    res.json({
      success: true,
      data: {
        totalPosts,
      },
    });
  } catch (error) {
    next(error);
  }
};
