import { Router } from 'express';
import {
  createPost,
  getFeed,
  getPostById,
  updatePost,
  deletePost,
  pinPost,
  likePost,
} from '../controllers/communityPostController';
import { uploadMiddleware } from '../controllers/uploadController';
import { authenticate } from '../middleware/auth';
import { validate, objectIdSchema } from '../middleware/validate';
import { z } from 'zod';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Validation schemas
const communityIdSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

const postIdSchema = z.object({
  params: z.object({
    postId: objectIdSchema,
  }),
});

const createPostSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    content: z.string().min(1).max(2000),
  }),
});

const updatePostSchema = z.object({
  params: z.object({
    postId: objectIdSchema,
  }),
  body: z.object({
    content: z.string().min(1).max(2000).optional(),
  }),
});

// Post routes (nested under communities)
router.post(
  '/:id/posts',
  validate(communityIdSchema),
  uploadMiddleware.array('media', 5),
  createPost
);
router.get('/:id/posts', validate(communityIdSchema), getFeed);

// Post routes (by postId)
router.get('/posts/:postId', validate(postIdSchema), getPostById);
router.patch('/posts/:postId', validate(updatePostSchema), updatePost);
router.delete('/posts/:postId', validate(postIdSchema), deletePost);
router.post('/posts/:postId/pin', validate(postIdSchema), pinPost);
router.post('/posts/:postId/like', validate(postIdSchema), likePost);

export default router;

