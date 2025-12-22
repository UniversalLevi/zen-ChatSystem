import { Types } from 'mongoose';
import { CommunityComment, ICommunityComment, CommunityPost } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityMemberService } from './CommunityMemberService';

const MAX_COMMENT_LENGTH = 2000;

export class CommunityCommentService {
  static async createComment(
    postId: string,
    authorId: string,
    content: string
  ): Promise<ICommunityComment> {
    // Validate content
    if (!content || content.trim().length === 0) {
      throw new BadRequestError('Comment content is required', 'CONTENT_REQUIRED');
    }

    if (content.length > MAX_COMMENT_LENGTH) {
      throw new BadRequestError(
        `Comment exceeds ${MAX_COMMENT_LENGTH} characters`,
        'COMMENT_TOO_LONG'
      );
    }

    // Check if post exists
    const post = await CommunityPost.findOne({
      _id: new Types.ObjectId(postId),
      isDeleted: false,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    // Check if user can post in this community
    const canPost = await CommunityMemberService.canPost(
      post.communityId.toString(),
      authorId
    );
    if (!canPost) {
      throw new ForbiddenError('You cannot comment in this community', 'CANNOT_POST');
    }

    // Create comment
    const comment = await CommunityComment.create({
      postId: new Types.ObjectId(postId),
      authorId: new Types.ObjectId(authorId),
      content: content.trim(),
      isDeleted: false,
    });

    log.info('Community comment created', {
      commentId: comment._id.toString(),
      postId,
      authorId,
    });

    return comment;
  }

  static async getComments(
    postId: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ comments: ICommunityComment[]; total: number }> {
    const query = {
      postId: new Types.ObjectId(postId),
      isDeleted: false,
    };

    const total = await CommunityComment.countDocuments(query);
    const comments = await CommunityComment.find(query)
      .populate('authorId', 'displayName username profilePicture')
      .sort({ createdAt: 1 }) // Oldest first for comments
      .skip((page - 1) * limit)
      .limit(limit);

    return { comments, total };
  }

  static async deleteComment(
    commentId: string,
    userId: string,
    isModerator: boolean
  ): Promise<ICommunityComment> {
    const comment = await CommunityComment.findOne({
      _id: new Types.ObjectId(commentId),
      isDeleted: false,
    });

    if (!comment) {
      throw new NotFoundError('Comment not found', 'COMMENT_NOT_FOUND');
    }

    // Check authorization
    if (comment.authorId.toString() !== userId && !isModerator) {
      throw new ForbiddenError('Not authorized to delete this comment', 'UNAUTHORIZED');
    }

    // Soft delete
    comment.isDeleted = true;
    await comment.save();

    log.info('Community comment deleted', {
      commentId: comment._id.toString(),
      deletedBy: userId,
      isModerator,
    });

    return comment;
  }
}

