import { Request, Response, NextFunction } from 'express';
import { log } from '../utils/logger';

export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const { method, originalUrl } = req;

  // Override res.end to capture response details
  const originalEnd = res.end.bind(res);
  res.end = function (chunk?: any, encoding?: any, cb?: any): Response {
    const duration = Date.now() - startTime;
    const statusCode = res.statusCode;
    const contentLength = res.get('content-length') || '-';
    
    // Get user info if available
    const userId = (req as any).user?.userId;
    const userDisplayName = (req as any).user?.displayName;
    
    // Format: METHOD PATH STATUSCODE DURATION SIZE
    // Similar to: GET /api/stores/693525180facd3d49ed2b1a7 304 32.727 ms - -
    const logMessage = `${method} ${originalUrl} ${statusCode} ${duration.toFixed(3)} ms - ${contentLength}`;
    
    log.http(logMessage, {
      method,
      path: originalUrl,
      statusCode,
      duration,
      contentLength,
      userId,
      userDisplayName,
      ip: req.ip,
    });

    // Call original end
    return originalEnd(chunk, encoding, cb);
  };

  next();
};

