import { Router } from 'express';
import authRoutes from './authRoutes';
import userRoutes from './userRoutes';
import chatRoutes from './chatRoutes';
import mentorshipRoutes from './mentorshipRoutes';
import auditRoutes from './auditRoutes';
import searchRoutes from './searchRoutes';
import uploadRoutes from './uploadRoutes';
import dmRoutes from './dmRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/chat', chatRoutes);
router.use('/mentorship', mentorshipRoutes);
router.use('/audit', auditRoutes);
router.use('/search', searchRoutes);
router.use('/uploads', uploadRoutes);
router.use('/dm', dmRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;

