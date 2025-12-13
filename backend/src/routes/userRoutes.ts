import { Router } from 'express';
import { getAllUsers, getUserById, updatePermissions, updateStatus } from '../controllers/userController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// All routes require admin
router.use(authenticate, requireAdmin);

router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.patch('/:id/permissions', updatePermissions);
router.patch('/:id/status', updateStatus);

export default router;

