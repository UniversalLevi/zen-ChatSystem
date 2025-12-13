import { Router } from 'express';
import {
  getRooms,
  getRoomMessages,
  createOrGetDM,
  deleteMessage,
  lockRoom,
  getPublicRoom,
} from '../controllers/chatController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/rooms', getRooms);
router.get('/rooms/public', getPublicRoom);
router.get('/rooms/:roomId/messages', getRoomMessages);
router.post('/rooms/dm', createOrGetDM);

// Admin only routes
router.delete('/messages/:id', requireAdmin, deleteMessage);
router.post('/rooms/:roomId/lock', requireAdmin, lockRoom);

export default router;

