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

export const passwordResetRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      errorCode: ErrorCode.TOO_MANY_REQUESTS,
      message: 'Too many password-reset attempts. Please try again later.',
      timestamp: new Date().toISOString(),
    });
  },
});

export function createEmailVerificationRateLimiter(maxRequests = 5) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        errorCode: ErrorCode.TOO_MANY_REQUESTS,
        message: 'Too many email-verification attempts. Please try again later.',
        timestamp: new Date().toISOString(),
      });
    },
  });
}

export const emailVerificationRateLimiter = createEmailVerificationRateLimiter();

/**
 * Light rate limiter for state-changing Day 2 operations (pickup creation,
 * collector assignment). Keeps abusive clients from hammering write endpoints.
 */
export function createSensitiveRateLimiter(maxRequests = 300) {
  return rateLimit({
    windowMs: 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        errorCode: ErrorCode.TOO_MANY_REQUESTS,
        message: 'Too many requests. Please slow down and try again later.',
        timestamp: new Date().toISOString(),
      });
    },
  });
}

export const sensitiveRateLimiter = createSensitiveRateLimiter();
