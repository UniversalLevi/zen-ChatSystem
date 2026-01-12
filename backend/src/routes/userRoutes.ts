import { Router } from 'express';
import { getAllUsers, getUserById, updatePermissions, updateStatus, createAdmin, updateRole, updateProfile, updateProfilePicture, getPublicProfile } from '../controllers/userController';
import { authenticate, requireAdmin, requireSuperAdmin } from '../middleware/auth';
import { uploadMiddleware } from '../controllers/uploadController';

const router = Router();

// Public profile route (no auth required)
router.get('/:id/profile', getPublicProfile);

// Profile routes (authenticated users can update their own profile)
router.patch('/profile', authenticate, updateProfile);
// Support both multipart file upload (Android: field name can be 'file', 'profilePicture', or 'image') and JSON with URL (website)
router.post('/profile-picture', authenticate, uploadMiddleware.any(), updateProfilePicture);

// All routes below require admin
router.use(authenticate, requireAdmin);

router.get('/', getAllUsers);
router.get('/:id', getUserById);
router.post('/admin', createAdmin);
router.patch('/:id/permissions', updatePermissions);
router.patch('/:id/status', updateStatus);
// Role management - only super admins can change roles
router.patch('/:id/role', authenticate, requireAdmin, updateRole);

export default router;

