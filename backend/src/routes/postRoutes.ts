import { Router } from 'express';
import {
  createPost,
  getFeed,
  getPostById,
  likePost,
  deletePost,
  disableComments,
  enableComments,
  getPostComments,
  createComment,
  deleteComment,
  getPostStats,
} from '../controllers/postController';
import { uploadMiddleware } from '../controllers/uploadController';
import { authenticate } from '../middleware/auth';
import { requireAdmin } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Post routes
// Support both formats:
// 1. Multipart form-data with files (website): Content-Type: multipart/form-data, field: 'media'
// 2. JSON with media IDs (Android app): Content-Type: application/json, body: {"media": ["id1", "id2"], "caption": "text"}
router.post('/', uploadMiddleware.array('media', 5), createPost);
router.get('/stats', getPostStats); // Admin can use this for dashboard
router.get('/', getFeed);
router.get('/:id', getPostById);
router.post('/:id/like', likePost);
router.delete('/:id', deletePost);

// Admin-only routes for comment management
router.post('/:id/comments/disable', requireAdmin, disableComments);
router.post('/:id/comments/enable', requireAdmin, enableComments);

// Comment routes
router.get('/:id/comments', getPostComments);
router.post('/:id/comments', createComment);

export default router;

