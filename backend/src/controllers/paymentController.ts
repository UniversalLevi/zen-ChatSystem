import { Response, NextFunction } from 'express';
import { PaymentService, CommunityMemberService, CommunityService } from '../services';
import { AuthenticatedRequest } from '../types';
import { BadRequestError, NotFoundError } from '../utils/errors';

export const createPaymentOrder = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const userId = req.user!.userId;

    // Verify community exists and is paid
    const community = await CommunityService.getById(communityId);
    
    if (!community.isPaid) {
      res.status(400).json({
        success: false,
        error: 'Community is not a paid community',
        code: 'NOT_PAID_COMMUNITY',
      });
      return;
    }

    if (!community.price) {
      res.status(400).json({
        success: false,
        error: 'Community price not set',
        code: 'PRICE_NOT_SET',
      });
      return;
    }

    // Create payment order
    const order = await PaymentService.createOrder(
      communityId,
      userId,
      community.price,
      community.currency
    );

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyPayment = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const userId = req.user!.userId;
    const { orderId, paymentId, signature } = req.body;

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({
        success: false,
        error: 'Missing payment details',
        code: 'MISSING_PAYMENT_DETAILS',
      });
      return;
    }

    // Verify payment
    const payment = await PaymentService.verifyPayment(
      orderId,
      paymentId,
      signature,
      userId,
      communityId
    );

    // Create or update membership
    try {
      await CommunityMemberService.joinCommunity(communityId, userId);
    } catch (error: any) {
      // If membership already exists, that's okay
      if (error.code !== 'ALREADY_MEMBER') {
        throw error;
      }
    }

    res.json({
      success: true,
      data: payment,
      message: 'Payment verified and membership created',
    });
  } catch (error) {
    next(error);
  }
};

export const getPaymentHistory = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id: communityId } = req.params;
    const userId = req.user!.userId;

    const payments = await PaymentService.getPaymentHistory(communityId, userId);

    res.json({
      success: true,
      data: payments,
    });
  } catch (error) {
    next(error);
  }
};

