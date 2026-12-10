import rateLimit from 'express-rate-limit';
import { env } from '../config/env.config';
import { ErrorCode } from '../constants/error-codes.constant';

export function createAuthRateLimiter(maxRequests = env.AUTH_RATE_LIMIT_MAX) {
  return rateLimit({
    windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        errorCode: ErrorCode.UNAUTHORIZED,
        message: 'Too many authentication attempts. Please try again later.',
        timestamp: new Date().toISOString(),
      });
    },
  });
}

export const authRateLimiter = createAuthRateLimiter();
