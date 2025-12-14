import { Router } from 'express';
import { getAllUsers, getUserById, updatePermissions, updateStatus, createAdmin, updateRole } from '../controllers/userController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// All routes require admin
router.use(authenticate, requireAdmin);

router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.post('/admin', createAdmin);
router.patch('/:id/permissions', updatePermissions);
router.patch('/:id/status', updateStatus);
router.patch('/:id/role', updateRole);

export default router;

