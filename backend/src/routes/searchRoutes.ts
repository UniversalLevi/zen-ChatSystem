import { Router } from 'express';
import { searchMessages, searchUsers } from '../controllers/searchController';
import { authenticate } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/messages', searchMessages);
router.get('/users', searchUsers);

export default router;

