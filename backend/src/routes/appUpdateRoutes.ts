import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import { apkUploadMiddleware, uploadAppUpdate, getLatestVersion, getAppUpdates } from '../controllers/appUpdateController';

const router = Router();

// Public endpoint - get latest version
router.get('/version', getLatestVersion);

// Admin-only endpoints
router.use(authenticate);
router.use(requireAdmin);

// Upload new app update
router.post('/updates', apkUploadMiddleware.single('apk'), uploadAppUpdate);

// Get all app updates (for admin viewing history)
router.get('/updates', getAppUpdates);

export default router;
