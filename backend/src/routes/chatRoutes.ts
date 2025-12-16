import { Router } from 'express';
import {
  getRooms,
  getRoomMessages,
  createOrGetDM,
  createRoom,
  deleteRoom,
  deleteRoomForUser,
  deleteMessage,
  lockRoom,
  unlockRoom,
  startMonitoring,
  stopMonitoring,
  getPublicRoom,
  addParticipant,
  removeParticipant,
  getPinnedMessages,
  pinMessage,
  unpinMessage,
} from '../controllers/chatController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// User routes
router.get('/rooms', getRooms);
router.get('/rooms/public', getPublicRoom);
router.get('/rooms/:roomId/messages', getRoomMessages);
router.get('/rooms/:roomId/pinned', getPinnedMessages);
router.post('/rooms/dm', createOrGetDM);
// Users can delete their own DMs (not public or mentorship)
router.delete('/rooms/:roomId/user', deleteRoomForUser);
// Users can delete their own messages (controller checks ownership)
router.delete('/messages/:id', deleteMessage);

// Admin only routes
router.post('/rooms', requireAdmin, createRoom);
router.delete('/rooms/:roomId', requireAdmin, deleteRoom);
router.patch('/rooms/:roomId/lock', requireAdmin, lockRoom);
router.patch('/rooms/:roomId/unlock', requireAdmin, unlockRoom);
router.post('/rooms/:roomId/monitor', requireAdmin, startMonitoring);
router.delete('/rooms/:roomId/monitor', requireAdmin, stopMonitoring);
router.post('/rooms/:roomId/participants', requireAdmin, addParticipant);
router.delete('/rooms/:roomId/participants/:userId', requireAdmin, removeParticipant);
router.post('/messages/:messageId/pin', requireAdmin, pinMessage);
router.post('/messages/:messageId/unpin', requireAdmin, unpinMessage);

export default router;
