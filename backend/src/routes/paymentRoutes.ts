import { Router } from 'express';
import {
  createPaymentOrder,
  verifyPayment,
  getPaymentHistory,
} from '../controllers/paymentController';
import { authenticate } from '../middleware/auth';
import { validate, communityIdSchema } from '../middleware/validate';
import { z } from 'zod';

const router = Router();

// All payment routes require authentication
router.use(authenticate);

// Validation schemas
const verifyPaymentSchema = z.object({
  body: z.object({
    orderId: z.string().min(1, 'Order ID is required'),
    paymentId: z.string().min(1, 'Payment ID is required'),
    signature: z.string().min(1, 'Signature is required'),
  }),
});

// Routes
router.post(
  '/:id/payment/create-order',
  validate(communityIdSchema),
  createPaymentOrder
);

router.post(
  '/:id/payment/verify',
  validate(communityIdSchema),
  validate(verifyPaymentSchema),
  verifyPayment
);

router.get(
  '/:id/payment/history',
  validate(communityIdSchema),
  getPaymentHistory
);

export default router;

