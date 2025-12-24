import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';
import { config } from '../config';

// Rate limiter that skips critical endpoints (logout, refresh)
export const apiRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  message: {
    success: false,
    error: 'Too many requests, please try again later',
    code: 'RATE_LIMITED',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    // Skip rate limiting for critical auth endpoints
    // Users should always be able to logout and refresh tokens
    const path = req.path.toLowerCase();
    return (
      path === '/api/auth/logout' ||
      path === '/api/auth/refresh' ||
      path === '/auth/logout' ||
      path === '/auth/refresh'
    );
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per 15 minutes
  message: {
    success: false,
    error: 'Too many authentication attempts, please try again later',
    code: 'AUTH_RATE_LIMITED',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

