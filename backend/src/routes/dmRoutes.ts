import { Router } from 'express';
import {
  getConversations,
  createConversation,
  getMessages,
  sendMessage,
  markAsRead,
  editMessage,
  deleteMessage,
  getAllConversations,
  getConversationMessagesForAdmin,
} from '../controllers/dmController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

router.get('/conversations', getConversations);
router.post('/conversations', createConversation);
router.get('/conversations/:id/messages', getMessages);
router.post('/conversations/:id/messages', sendMessage);
router.post('/conversations/:id/read', markAsRead);
router.patch('/messages/:id', editMessage);
router.delete('/messages/:id', deleteMessage);

// Admin routes
router.get('/admin/all', requireAdmin, getAllConversations);
router.get('/admin/:conversationId/messages', requireAdmin, getConversationMessagesForAdmin);

export default router;

