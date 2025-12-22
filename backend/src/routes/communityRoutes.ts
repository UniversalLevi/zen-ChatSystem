import { Router } from 'express';
import {
  createCommunity,
  getCommunities,
  getCommunityBySlug,
  getCommunityById,
  updateCommunity,
  deleteCommunity,
} from '../controllers/communityController';
import { authenticate, optionalAuth } from '../middleware/auth';
import {
  validate,
  createCommunitySchema,
  updateCommunitySchema,
  communitySlugSchema,
  communityIdSchema,
  listCommunitiesSchema,
} from '../middleware/validate';

const router = Router();

// Public routes (with optional auth for visibility checks)
router.get('/', optionalAuth, validate(listCommunitiesSchema), getCommunities);

// Authenticated routes
router.use(authenticate);

router.post('/', validate(createCommunitySchema), createCommunity);
router.get('/id/:id', validate(communityIdSchema), getCommunityById);
router.patch('/:id', validate(updateCommunitySchema), updateCommunity);
router.delete('/:id', validate(communityIdSchema), deleteCommunity);

// Slug route must be last to avoid catching other routes
router.get('/:slug', optionalAuth, validate(communitySlugSchema), getCommunityBySlug);

export default router;

