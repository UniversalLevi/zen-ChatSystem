import { Router } from 'express';
import { getLogs, exportLogs } from '../controllers/auditController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// All routes require admin
router.use(authenticate, requireAdmin);

router.get('/logs', getLogs);
router.get('/logs/export', exportLogs);

export default router;

