import { Router } from 'express';
import { getAllUsers, getUserById, updatePermissions, updateStatus, createAdmin, updateRole, updateProfile, updateProfilePicture, getPublicProfile } from '../controllers/userController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// Public profile route (no auth required)
router.get('/:id/profile', getPublicProfile);

// Profile routes (authenticated users can update their own profile)
router.patch('/profile', authenticate, updateProfile);
router.post('/profile-picture', authenticate, updateProfilePicture);

// All routes below require admin
router.use(authenticate, requireAdmin);

router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.post('/admin', createAdmin);
router.patch('/:id/permissions', updatePermissions);
router.patch('/:id/status', updateStatus);
router.patch('/:id/role', updateRole);

export default router;

