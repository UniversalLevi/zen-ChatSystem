import { Router } from 'express';
import {
  createComment,
  getComments,
  deleteComment,
} from '../controllers/communityCommentController';
import { authenticate } from '../middleware/auth';
import { validate, objectIdSchema, paginationSchema } from '../middleware/validate';
import { z } from 'zod';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Validation schemas
const postIdSchema = z.object({
  params: z.object({
    postId: objectIdSchema,
  }),
});

const commentIdSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});

const createCommentSchema = z.object({
  params: z.object({
    postId: objectIdSchema,
  }),
  body: z.object({
    content: z.string().min(1).max(2000),
  }),
});

const getCommentsSchema = z.object({
  params: z.object({
    postId: objectIdSchema,
  }),
  query: z.object({
    page: z.string().optional().transform((v) => parseInt(v || '1', 10)),
    limit: z.string().optional().transform((v) => parseInt(v || '50', 10)),
  }),
});

// Comment routes (nested under posts)
router.post('/posts/:postId/comments', validate(createCommentSchema), createComment);
router.get('/posts/:postId/comments', validate(getCommentsSchema), getComments);
router.delete('/comments/:id', validate(commentIdSchema), deleteComment);

export default router;

