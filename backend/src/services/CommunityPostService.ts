import { Types } from 'mongoose';
import { CommunityPost, ICommunityPost, CommunityPostMedia, Upload } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityService } from './CommunityService';
import { CommunityMemberService } from './CommunityMemberService';

const MAX_MEDIA_ITEMS = 5;
const MAX_CONTENT_LENGTH = 2000;

export interface CreateCommunityPostPayload {
  content: string;
  media?: CommunityPostMedia[];
}

export interface FeedCursor {
  _id: string;
  createdAt: string;
}

export class CommunityPostService {
  static async createPost(
    communityId: string,
    authorId: string,
    payload: CreateCommunityPostPayload
  ): Promise<ICommunityPost> {
    // Verify community exists
    await CommunityService.getById(communityId);

    // Check if user can post
    const canPost = await CommunityMemberService.canPost(communityId, authorId);
    if (!canPost) {
      throw new ForbiddenError('You cannot post in this community', 'CANNOT_POST');
    }

    // Validate content
    if (!payload.content || payload.content.trim().length === 0) {
      throw new BadRequestError('Post content is required', 'CONTENT_REQUIRED');
    }

    if (payload.content.length > MAX_CONTENT_LENGTH) {
      throw new BadRequestError(
        `Post content exceeds ${MAX_CONTENT_LENGTH} characters`,
        'CONTENT_TOO_LONG'
      );
    }

    // Validate media if provided
    if (payload.media && payload.media.length > 0) {
      if (payload.media.length > MAX_MEDIA_ITEMS) {
        throw new BadRequestError(
          `Maximum ${MAX_MEDIA_ITEMS} media items allowed`,
          'TOO_MANY_MEDIA'
        );
      }

      // Validate each media item
      for (const mediaItem of payload.media) {
        const upload = await Upload.findById(mediaItem.uploadId);
        if (!upload) {
          throw new NotFoundError(`Upload ${mediaItem.uploadId} not found`, 'UPLOAD_NOT_FOUND');
        }

        // Check ownership
        if (upload.userId.toString() !== authorId) {
          throw new ForbiddenError('Cannot use upload from another user', 'UNAUTHORIZED');
        }
      }
    }

    // Create post
    const post = await CommunityPost.create({
      communityId: new Types.ObjectId(communityId),
      authorId: new Types.ObjectId(authorId),
      content: payload.content.trim(),
      media: payload.media || [],
      isPinned: false,
      isDeleted: false,
    });

    log.info('Community post created', {
      postId: post._id.toString(),
      communityId,
      authorId,
    });

    return post;
  }

  static async getPostById(postId: string | Types.ObjectId): Promise<ICommunityPost> {
    const post = await CommunityPost.findOne({
      _id: postId,
      isDeleted: false,
    })
      .populate('authorId', 'displayName username profilePicture')
      .populate('communityId', 'name slug');

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    return post;
  }

  static async getFeed(
    communityId: string,
    cursor: FeedCursor | null = null,
    limit: number = 20
  ): Promise<{ posts: ICommunityPost[]; nextCursor: FeedCursor | null }> {
    const query: Record<string, unknown> = {
      communityId: new Types.ObjectId(communityId),
      isDeleted: false,
    };

    // Cursor-based pagination
    if (cursor) {
      query.$or = [
        { createdAt: { $lt: new Date(cursor.createdAt) } },
        {
          createdAt: new Date(cursor.createdAt),
          _id: { $lt: new Types.ObjectId(cursor._id) },
        },
      ];
    }

    // Get pinned posts first, then regular posts
    const pinnedPosts = await CommunityPost.find({
      ...query,
      isPinned: true,
    })
      .populate('authorId', 'displayName username profilePicture')
      .sort({ createdAt: -1 })
      .limit(limit);

    const regularLimit = limit - pinnedPosts.length;
    const regularPosts =
      regularLimit > 0
        ? await CommunityPost.find({
            ...query,
            isPinned: false,
          })
            .populate('authorId', 'displayName username profilePicture')
            .sort({ createdAt: -1 })
            .limit(regularLimit)
        : [];

    const allPosts = [...pinnedPosts, ...regularPosts];

    // Generate next cursor
    let nextCursor: FeedCursor | null = null;
    if (allPosts.length === limit) {
      const lastPost = allPosts[allPosts.length - 1];
      nextCursor = {
        _id: lastPost._id.toString(),
        createdAt: lastPost.createdAt.toISOString(),
      };
    }

    return { posts: allPosts, nextCursor };
  }

  static async updatePost(
    postId: string,
    userId: string,
    updates: { content?: string }
  ): Promise<ICommunityPost> {
    const post = await CommunityPost.findOne({
      _id: postId,
      isDeleted: false,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    // Check authorization
    if (post.authorId.toString() !== userId) {
      throw new ForbiddenError('Not authorized to edit this post', 'UNAUTHORIZED');
    }

    // Update content if provided
    if (updates.content !== undefined) {
      if (updates.content.trim().length === 0) {
        throw new BadRequestError('Post content cannot be empty', 'CONTENT_REQUIRED');
      }
      if (updates.content.length > MAX_CONTENT_LENGTH) {
        throw new BadRequestError(
          `Post content exceeds ${MAX_CONTENT_LENGTH} characters`,
          'CONTENT_TOO_LONG'
        );
      }
      post.content = updates.content.trim();
    }

    await post.save();

    log.info('Community post updated', {
      postId: post._id.toString(),
      updatedBy: userId,
    });

    return post;
  }

  static async deletePost(postId: string, userId: string, isModerator: boolean): Promise<void> {
    const post = await CommunityPost.findOne({
      _id: postId,
      isDeleted: false,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    // Check authorization
    if (post.authorId.toString() !== userId && !isModerator) {
      throw new ForbiddenError('Not authorized to delete this post', 'UNAUTHORIZED');
    }

    // Soft delete
    post.isDeleted = true;
    await post.save();

    log.info('Community post deleted', {
      postId: post._id.toString(),
      deletedBy: userId,
      isModerator,
    });
  }

  static async pinPost(postId: string, userId: string, communityId: string): Promise<ICommunityPost> {
    const post = await CommunityPost.findOne({
      _id: postId,
      communityId: new Types.ObjectId(communityId),
      isDeleted: false,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    // Check if user can pin (must be moderator or above)
    const canPin = await CommunityMemberService.isModeratorOrAbove(communityId, userId);
    if (!canPin) {
      throw new ForbiddenError('Only moderators and admins can pin posts', 'FORBIDDEN');
    }

    // Unpin all other posts in this community
    if (!post.isPinned) {
      await CommunityPost.updateMany(
        {
          communityId: new Types.ObjectId(communityId),
          isPinned: true,
          isDeleted: false,
        },
        { isPinned: false }
      );
    }

    // Toggle pin status
    post.isPinned = !post.isPinned;
    await post.save();

    log.info('Community post pin toggled', {
      postId: post._id.toString(),
      isPinned: post.isPinned,
      toggledBy: userId,
    });

    return post;
  }

  static async likePost(postId: string, userId: string): Promise<ICommunityPost> {
    const post = await this.getPostById(postId);
    
    const userIdObj = new Types.ObjectId(userId);
    const isLiked = post.likes.some(
      (likeId) => likeId.toString() === userId
    );

    if (isLiked) {
      // Unlike: remove user from likes array
      post.likes = post.likes.filter(
        (likeId) => likeId.toString() !== userId
      );
    } else {
      // Like: add user to likes array
      post.likes.push(userIdObj);
    }

    await post.save();
    return post;
  }
}

