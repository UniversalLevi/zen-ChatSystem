import { Router } from 'express';
import {
  joinCommunity,
  leaveCommunity,
  getMembers,
  updateMemberRole,
  approveJoinRequest,
  rejectJoinRequest,
  getPendingRequests,
} from '../controllers/communityMemberController';
import { authenticate } from '../middleware/auth';
import {
  validate,
  joinCommunitySchema,
  leaveCommunitySchema,
  updateMemberRoleSchema,
  listMembersSchema,
} from '../middleware/validate';

const router = Router();

// All routes require authentication
router.use(authenticate);

router.post('/:id/join', validate(joinCommunitySchema), joinCommunity);
router.post('/:id/leave', validate(leaveCommunitySchema), leaveCommunity);
router.get('/:id/members', validate(listMembersSchema), getMembers);
router.get('/:id/pending-requests', getPendingRequests);
router.patch('/:id/members/:userId/role', validate(updateMemberRoleSchema), updateMemberRole);
router.post('/:id/members/:userId/approve', approveJoinRequest);
router.post('/:id/members/:userId/reject', rejectJoinRequest);

export default router;

