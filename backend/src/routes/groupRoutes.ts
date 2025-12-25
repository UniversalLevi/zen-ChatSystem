import { Router } from 'express';
import {
  createGroup,
  getGroups,
  getGroupById,
  updateGroup,
  addMembers,
  removeMembers,
  addGroupAdmin,
  removeGroupAdmin,
  deleteGroup,
  leaveGroup,
} from '../controllers/groupController';
import { authenticate } from '../middleware/auth';
import {
  validate,
  createGroupSchema,
  updateGroupSchema,
  groupIdSchema,
  addMembersSchema,
  removeMembersSchema,
  groupAdminSchema,
} from '../middleware/validate';

const router = Router();

// All group routes require authentication
router.use(authenticate);

// Routes
router.post('/', validate(createGroupSchema), createGroup);
router.get('/', getGroups);
router.get('/:id', validate(groupIdSchema), getGroupById);
router.patch('/:id', validate(updateGroupSchema), updateGroup);
router.post('/:id/members', validate(addMembersSchema), addMembers);
router.delete('/:id/members', validate(removeMembersSchema), removeMembers);
router.post('/:id/admins', validate(groupAdminSchema), addGroupAdmin);
router.delete('/:id/admins', validate(groupAdminSchema), removeGroupAdmin);
router.delete('/:id', validate(groupIdSchema), deleteGroup);
router.post('/:id/leave', validate(groupIdSchema), leaveGroup);

export default router;

