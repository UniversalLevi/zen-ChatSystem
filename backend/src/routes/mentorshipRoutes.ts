import { Router } from 'express';
import {
  getSessions,
  createSession,
  getSession,
  updateSessionStatus,
  updateSessionNotes,
  exportSession,
} from '../controllers/mentorshipController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// All routes require admin
router.use(authenticate, requireAdmin);

router.get('/sessions', getSessions);
router.post('/sessions', createSession);
router.get('/sessions/:id', getSession);
router.patch('/sessions/:id/status', updateSessionStatus);
router.patch('/sessions/:id/notes', updateSessionNotes);
router.get('/sessions/:id/export', exportSession);

export default router;

