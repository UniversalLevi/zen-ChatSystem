import Razorpay from 'razorpay';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { Payment, IPayment } from '../models';
import { config } from '../config';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { log } from '../utils/logger';
import { CommunityService } from './CommunityService';

// Initialize Razorpay instance
let razorpayInstance: Razorpay | null = null;

function getRazorpayInstance(): Razorpay {
  if (!razorpayInstance) {
    if (!config.razorpay.keyId || !config.razorpay.keySecret) {
      throw new BadRequestError(
        'Payment gateway is not configured. Please contact the administrator.',
        'PAYMENT_GATEWAY_NOT_CONFIGURED'
      );
    }
    razorpayInstance = new Razorpay({
      key_id: config.razorpay.keyId,
      key_secret: config.razorpay.keySecret,
    });
  }
  return razorpayInstance;
}

export interface CreateOrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
}

export class PaymentService {
  /**
   * Create a Razorpay order for community payment
   */
  static async createOrder(
    communityId: string,
    userId: string,
    amount: number,
    currency: string
  ): Promise<CreateOrderResponse> {
    // Verify community exists and is paid
    const community = await CommunityService.getById(communityId);
    
    if (!community.isPaid) {
      throw new BadRequestError('Community is not a paid community', 'NOT_PAID_COMMUNITY');
    }

    if (!community.price || community.price <= 0) {
      throw new BadRequestError('Community price is not set or invalid', 'INVALID_PRICE');
    }

    if (community.price !== amount || community.currency !== currency) {
      throw new BadRequestError('Amount or currency mismatch', 'AMOUNT_MISMATCH');
    }

    // Validate amount is a valid number
    if (typeof amount !== 'number' || isNaN(amount) || amount <= 0) {
      throw new BadRequestError('Invalid payment amount', 'INVALID_AMOUNT');
    }

    // Validate currency
    if (!currency || typeof currency !== 'string' || currency.length !== 3) {
      throw new BadRequestError('Invalid currency code', 'INVALID_CURRENCY');
    }

    // Check if user already has a completed payment for this community
    const existingPayment = await this.getUserPaymentsForCommunity(communityId, userId);
    if (existingPayment && existingPayment.status === 'completed') {
      throw new BadRequestError('Payment already completed for this community', 'PAYMENT_ALREADY_EXISTS');
    }

    try {
      const razorpay = getRazorpayInstance();
      
      // Calculate amount in paise (smallest currency unit)
      // For INR, 1 rupee = 100 paise
      // For other currencies, check if they use cents (USD, EUR use cents)
      const amountInSmallestUnit = currency === 'INR' 
        ? Math.round(amount * 100) 
        : Math.round(amount * 100); // Most currencies use cents (hundredths)
      
      // Ensure minimum amount (Razorpay requires minimum 1 unit in smallest currency)
      if (amountInSmallestUnit < 1) {
        throw new BadRequestError('Payment amount is too small', 'AMOUNT_TOO_SMALL');
      }
      
      // Create order in Razorpay
      // Receipt must be max 40 characters - use shortened format
      const receipt = `comm_${communityId.slice(-8)}_${userId.slice(-8)}_${Date.now().toString().slice(-8)}`;
      
      // Create order in Razorpay
      const order = await razorpay.orders.create({
        amount: amountInSmallestUnit,
        currency: currency.toUpperCase(),
        receipt: receipt.substring(0, 40), // Ensure max 40 chars
        notes: {
          communityId,
          userId,
        },
      });

      log.info('Razorpay order created', {
        orderId: order.id,
        communityId,
        userId,
        amount,
        currency,
      });

      return {
        orderId: order.id,
        amount,
        currency,
        keyId: config.razorpay.keyId,
      };
    } catch (error: any) {
      log.error('Failed to create Razorpay order', error, { 
        communityId, 
        userId,
        amount,
        currency,
        errorDetails: error.error || error.description || error.message,
        fullError: JSON.stringify(error, Object.getOwnPropertyNames(error))
      });
      
      // Provide user-friendly error messages
      if (error.code === 'PAYMENT_GATEWAY_NOT_CONFIGURED') {
        throw error; // Re-throw as-is
      }
      
      // Check for specific Razorpay API errors
      if (error.error?.description) {
        throw new BadRequestError(
          `Payment gateway error: ${error.error.description}`,
          'ORDER_CREATION_FAILED'
        );
      }
      
      // Check for Razorpay error object structure
      if (error.description) {
        throw new BadRequestError(
          `Payment gateway error: ${error.description}`,
          'ORDER_CREATION_FAILED'
        );
      }
      
      // Check if it's a validation error (e.g., invalid amount)
      if (error.message?.includes('amount') || error.message?.includes('currency')) {
        throw new BadRequestError(
          `Invalid payment details: ${error.message}`,
          'ORDER_CREATION_FAILED'
        );
      }
      
      throw new BadRequestError(
        error.message || 'Failed to create payment order. Please try again later.',
        'ORDER_CREATION_FAILED'
      );
    }
  }

  /**
   * Verify payment signature and create payment record
   */
  static async verifyPayment(
    orderId: string,
    paymentId: string,
    signature: string,
    userId: string,
    communityId: string
  ): Promise<IPayment> {
    // Verify signature
    const expectedSignature = crypto
      .createHmac('sha256', config.razorpay.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (expectedSignature !== signature) {
      throw new BadRequestError('Invalid payment signature', 'INVALID_SIGNATURE');
    }

    // Check if payment already exists
    const existingPayment = await Payment.findOne({ razorpayOrderId: orderId });
    if (existingPayment) {
      if (existingPayment.status === 'completed') {
        throw new BadRequestError('Payment already processed', 'PAYMENT_ALREADY_PROCESSED');
      }
      // Update existing payment
      existingPayment.razorpayPaymentId = paymentId;
      existingPayment.razorpaySignature = signature;
      existingPayment.status = 'completed';
      existingPayment.paidAt = new Date();
      await existingPayment.save();
      return existingPayment;
    }

    // Get community to get amount and currency
    const community = await CommunityService.getById(communityId);
    if (!community.isPaid || !community.price) {
      throw new BadRequestError('Community is not a paid community', 'NOT_PAID_COMMUNITY');
    }

    // Verify payment with Razorpay
    try {
      const razorpay = getRazorpayInstance();
      const payment = await razorpay.payments.fetch(paymentId);

      if (payment.status !== 'captured' && payment.status !== 'authorized') {
        throw new BadRequestError('Payment not captured', 'PAYMENT_NOT_CAPTURED');
      }

      // Create payment record
      const paymentRecord = await Payment.create({
        communityId: new Types.ObjectId(communityId),
        userId: new Types.ObjectId(userId),
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
        amount: community.price,
        currency: community.currency,
        status: 'completed',
        paidAt: new Date(),
      });

      log.info('Payment verified and recorded', {
        paymentId,
        orderId,
        communityId,
        userId,
        amount: community.price,
      });

      return paymentRecord;
    } catch (error: any) {
      log.error('Failed to verify payment', error, { paymentId, orderId, userId, communityId });
      
      // Create failed payment record
      try {
        await Payment.create({
          communityId: new Types.ObjectId(communityId),
          userId: new Types.ObjectId(userId),
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
          amount: community.price,
          currency: community.currency,
          status: 'failed',
        });
      } catch (createError) {
        log.error('Failed to create failed payment record', createError);
      }

      throw new BadRequestError(
        error.message || 'Failed to verify payment',
        'PAYMENT_VERIFICATION_FAILED'
      );
    }
  }

  /**
   * Get payment by order ID
   */
  static async getPaymentByOrderId(orderId: string): Promise<IPayment | null> {
    return Payment.findOne({ razorpayOrderId: orderId });
  }

  /**
   * Get user's payments for a community
   */
  static async getUserPaymentsForCommunity(
    communityId: string,
    userId: string
  ): Promise<IPayment | null> {
    return Payment.findOne({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(userId),
      status: 'completed',
    }).sort({ createdAt: -1 });
  }

  /**
   * Get payment history for a user in a community
   */
  static async getPaymentHistory(
    communityId: string,
    userId: string
  ): Promise<IPayment[]> {
    return Payment.find({
      communityId: new Types.ObjectId(communityId),
      userId: new Types.ObjectId(userId),
    })
      .sort({ createdAt: -1 })
      .populate('communityId', 'name slug')
      .exec();
  }
}

