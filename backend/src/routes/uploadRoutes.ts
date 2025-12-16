import { Router } from 'express';
import { uploadFile, getUpload, deleteUpload, uploadMiddleware } from '../controllers/uploadController';
import { authenticate } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

router.post('/', uploadMiddleware.single('file'), uploadFile);
router.get('/:id', getUpload);
router.delete('/:id', deleteUpload);

export default router;

