import { Router } from 'express';
import { deleteComment } from '../controllers/postController';
import { authenticate } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Delete comment
router.delete('/:id', deleteComment);

export default router;

