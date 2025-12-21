import { Types } from 'mongoose';
import { Post, IPost, PostMedia, Upload, User } from '../models';
import { NotFoundError, BadRequestError, ForbiddenError } from '../utils/errors';
import { UploadService } from './UploadService';
import { log } from '../utils/logger';

const MAX_IMAGES = 5;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB
const MAX_CAPTION_LENGTH = 2000;

export interface CreatePostPayload {
  media: PostMedia[];
  caption: string;
}

export interface FeedCursor {
  _id: string;
  createdAt: string;
}

export class PostService {
  static async createPost(userId: string, payload: CreatePostPayload): Promise<IPost> {
    // Validate media
    if (!payload.media || payload.media.length === 0) {
      throw new BadRequestError('At least one media item is required', 'MEDIA_REQUIRED');
    }

    if (payload.media.length > MAX_IMAGES) {
      throw new BadRequestError(`Maximum ${MAX_IMAGES} media items allowed`, 'TOO_MANY_MEDIA');
    }

    // Validate each media item and check upload exists
    for (const mediaItem of payload.media) {
      const upload = await Upload.findById(mediaItem.uploadId);
      if (!upload) {
        throw new NotFoundError(`Upload ${mediaItem.uploadId} not found`, 'UPLOAD_NOT_FOUND');
      }

      // Check ownership
      if (upload.userId.toString() !== userId) {
        throw new ForbiddenError('Cannot use upload from another user', 'UNAUTHORIZED');
      }

      // Validate size
      if (mediaItem.type === 'image' && upload.size > MAX_IMAGE_SIZE) {
        throw new BadRequestError('Image size exceeds 10MB limit', 'IMAGE_TOO_LARGE');
      }

      if (mediaItem.type === 'video' && upload.size > MAX_VIDEO_SIZE) {
        throw new BadRequestError('Video size exceeds 100MB limit', 'VIDEO_TOO_LARGE');
      }
    }

    // Validate caption
    if (payload.caption && payload.caption.length > MAX_CAPTION_LENGTH) {
      throw new BadRequestError(`Caption exceeds ${MAX_CAPTION_LENGTH} characters`, 'CAPTION_TOO_LONG');
    }

    // Create post
    const post = await Post.create({
      userId: new Types.ObjectId(userId),
      media: payload.media,
      caption: payload.caption || '',
      likeCount: 0,
      commentCount: 0,
      likedBy: [],
      commentsDisabled: false,
    });

    // Fetch user info for logging
    let userDisplayName = userId;
    try {
      const user = await User.findById(userId);
      userDisplayName = user?.displayName || userId;
    } catch (error) {
      // Continue with ID if fetch fails
    }

    log.info('Post created', {
      postId: post._id.toString(),
      userId,
      userDisplayName,
      mediaCount: payload.media.length,
    });

    return post;
  }

  static async getFeed(cursor: FeedCursor | null = null, limit: number = 20): Promise<{ posts: IPost[]; nextCursor: FeedCursor | null }> {
    const query: Record<string, unknown> = {
      deletedAt: null, // Only non-deleted posts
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

    const posts = await Post.find(query)
      .populate('userId', 'displayName username profilePicture')
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1); // Fetch one extra to determine if there's more

    const hasMore = posts.length > limit;
    const result = hasMore ? posts.slice(0, limit) : posts;

    // Determine next cursor
    let nextCursor: FeedCursor | null = null;
    if (hasMore && result.length > 0) {
      const lastPost = result[result.length - 1];
      nextCursor = {
        _id: lastPost._id.toString(),
        createdAt: lastPost.createdAt.toISOString(),
      };
    }

    return { posts: result, nextCursor };
  }

  static async getPostById(postId: string, userId?: string): Promise<IPost & { isLiked?: boolean }> {
    const post = await Post.findOne({
      _id: new Types.ObjectId(postId),
      deletedAt: null,
    }).populate('userId', 'displayName username profilePicture');

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    // Add isLiked field if userId provided
    const postObj = post.toObject() as IPost & { isLiked?: boolean };
    if (userId) {
      postObj.isLiked = post.likedBy.some(
        (id) => id.toString() === userId
      );
    }

    return postObj;
  }

  static async likePost(postId: string, userId: string): Promise<{ liked: boolean; likeCount: number }> {
    const post = await Post.findOne({
      _id: new Types.ObjectId(postId),
      deletedAt: null,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    const userIdObj = new Types.ObjectId(userId);
    const alreadyLiked = post.likedBy.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      // Unlike
      post.likedBy = post.likedBy.filter((id) => id.toString() !== userId);
      post.likeCount = Math.max(0, post.likeCount - 1);
    } else {
      // Like
      post.likedBy.push(userIdObj);
      post.likeCount += 1;
    }

    await post.save();

    return {
      liked: !alreadyLiked,
      likeCount: post.likeCount,
    };
  }

  static async deletePost(postId: string, userId: string, isAdmin: boolean): Promise<void> {
    const post = await Post.findOne({
      _id: new Types.ObjectId(postId),
      deletedAt: null,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    // Check authorization
    if (post.userId.toString() !== userId && !isAdmin) {
      throw new ForbiddenError('Not authorized to delete this post', 'UNAUTHORIZED');
    }

    // Soft delete
    post.deletedAt = new Date();
    await post.save();

    // Fetch user info for logging
    let userDisplayName = userId;
    try {
      const user = await User.findById(userId);
      userDisplayName = user?.displayName || userId;
    } catch (error) {
      // Continue with ID if fetch fails
    }

    log.info('Post deleted', {
      postId: post._id.toString(),
      deletedBy: userId,
      userDisplayName,
      isAdmin,
    });
  }

  static async disableComments(postId: string, adminId: string): Promise<IPost> {
    const post = await Post.findOne({
      _id: new Types.ObjectId(postId),
      deletedAt: null,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    post.commentsDisabled = true;
    await post.save();

    return post;
  }

  static async enableComments(postId: string, adminId: string): Promise<IPost> {
    const post = await Post.findOne({
      _id: new Types.ObjectId(postId),
      deletedAt: null,
    });

    if (!post) {
      throw new NotFoundError('Post not found', 'POST_NOT_FOUND');
    }

    post.commentsDisabled = false;
    await post.save();

    return post;
  }

  static async getPostCount(): Promise<number> {
    return Post.countDocuments({ deletedAt: null });
  }
}

