import { Router } from 'express';
import authRoutes from './authRoutes';
import userRoutes from './userRoutes';
import chatRoutes from './chatRoutes';
import mentorshipRoutes from './mentorshipRoutes';
import auditRoutes from './auditRoutes';
import searchRoutes from './searchRoutes';
import uploadRoutes from './uploadRoutes';
import dmRoutes from './dmRoutes';
import postRoutes from './postRoutes';
import commentRoutes from './commentRoutes';
import communityRoutes from './communityRoutes';
import communityMemberRoutes from './communityMemberRoutes';
import communityPostRoutes from './communityPostRoutes';
import communityCommentRoutes from './communityCommentRoutes';
import communityModerationRoutes from './communityModerationRoutes';
import courseRoutes from './courseRoutes';
import paymentRoutes from './paymentRoutes';
import groupRoutes from './groupRoutes';
import appUpdateRoutes from './appUpdateRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/chat', chatRoutes);
router.use('/mentorship', mentorshipRoutes);
router.use('/audit', auditRoutes);
router.use('/search', searchRoutes);
router.use('/uploads', uploadRoutes);
router.use('/dm', dmRoutes);
router.use('/posts', postRoutes);
router.use('/comments', commentRoutes);
router.use('/communities', communityRoutes);
router.use('/communities', communityMemberRoutes);
router.use('/communities', communityPostRoutes);
router.use('/communities', communityCommentRoutes);
router.use('/communities', communityModerationRoutes);
router.use('/communities', courseRoutes);
router.use('/communities', paymentRoutes);
router.use('/groups', groupRoutes);
router.use('/app', appUpdateRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;

