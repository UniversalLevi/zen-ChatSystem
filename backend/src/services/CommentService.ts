import { Types } from 'mongoose';
import { Comment, IComment, Post } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { log } from '../utils/logger';

const MAX_COMMENT_LENGTH = 2000;

export class CommentService {
  static async createComment(postId: string, userId: string, content: string): Promise<IComment> {
    // Validate content
    if (!content || content.trim().length === 0) {
      throw new BadRequestError('Comment content is required', 'CONTENT_REQUIRED');
    }

    if (content.length > MAX_COMMENT_LENGTH) {
      throw new BadRequestError(`Comment exceeds ${MAX_COMMENT_LENGTH} characters`, 'COMMENT_TOO_LONG');
    }

    // Check if post exists and comments are enabled
    const post = await Post.findOne({
      _id: new Types.ObjectId(postId),
      deletedAt: null,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    if (post.commentsDisabled) {
      throw new BadRequestError('Comments are disabled for this post', 'COMMENTS_DISABLED');
    }

    // Create comment
    const comment = await Comment.create({
      postId: new Types.ObjectId(postId),
      userId: new Types.ObjectId(userId),
      content: content.trim(),
    });

    // Increment comment count on post
    post.commentCount += 1;
    await post.save();

    return comment;
  }

  static async getComments(postId: string, page: number = 1, limit: number = 50): Promise<{ comments: IComment[]; total: number }> {
    const query = {
      postId: new Types.ObjectId(postId),
      deletedAt: null,
    };

    const total = await Comment.countDocuments(query);
    const comments = await Comment.find(query)
      .populate('userId', 'displayName username profilePicture')
      .sort({ createdAt: 1 }) // Oldest first for comments
      .skip((page - 1) * limit)
      .limit(limit);

    return { comments, total };
  }

  static async deleteComment(commentId: string, userId: string, isAdmin: boolean): Promise<IComment> {
    const comment = await Comment.findOne({
      _id: new Types.ObjectId(commentId),
      deletedAt: null,
    });

    if (!comment) {
      throw new NotFoundError('Comment not found', 'COMMENT_NOT_FOUND');
    }

    // Check authorization
    if (comment.userId.toString() !== userId && !isAdmin) {
      throw new ForbiddenError('Not authorized to delete this comment', 'UNAUTHORIZED');
    }

    // Soft delete
    comment.deletedAt = new Date();
    await comment.save();

    // Decrement comment count on post
    const post = await Post.findById(comment.postId);
    if (post) {
      post.commentCount = Math.max(0, post.commentCount - 1);
      await post.save();
    }

    return comment;
  }
}

