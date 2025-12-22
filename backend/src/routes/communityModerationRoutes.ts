import { Router } from 'express';
import { moderate, getModerationLogs } from '../controllers/communityModerationController';
import { authenticate } from '../middleware/auth';
import { validate, objectIdSchema, paginationSchema } from '../middleware/validate';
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

const moderateSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    action: z.enum(['delete_post', 'delete_comment', 'timeout', 'softban', 'remove', 'pin_post', 'unpin_post']),
    targetUserId: z.string().optional(),
    postId: z.string().optional(),
    commentId: z.string().optional(),
    reason: z.string().max(1000).optional(),
    duration: z.number().optional(), // milliseconds
  }),
});

const getModerationLogsSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  query: z.object({
    page: z.string().optional().transform((v) => parseInt(v || '1', 10)),
    limit: z.string().optional().transform((v) => parseInt(v || '50', 10)),
    action: z.string().optional(),
    targetUserId: z.string().optional(),
    moderatorId: z.string().optional(),
  }),
});

router.post('/:id/moderate', validate(moderateSchema), moderate);
router.get('/:id/moderation-logs', validate(getModerationLogsSchema), getModerationLogs);

export default router;

