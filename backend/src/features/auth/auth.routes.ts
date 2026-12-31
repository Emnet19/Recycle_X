import { Router } from 'express';
import { authController } from './auth.controller';
import { validate } from '../../middleware/validate.middleware';
import { authenticate } from '../../middleware/authenticate.middleware';
import {
  authRateLimiter,
  passwordResetRateLimiter,
  emailVerificationRateLimiter,
} from '../../middleware/rate-limit.middleware';
import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  logoutSchema,
  passwordResetRequestSchema,
  passwordResetSchema,
  passwordResetTokenSchema,
  emailVerificationTokenSchema,
  resendEmailVerificationSchema,
} from './auth.validation';

export function createAuthRouter(
  rateLimiter = authRateLimiter,
  verificationRateLimiter = emailVerificationRateLimiter
): Router {
  const router = Router();

  router.post('/register', rateLimiter, validate({ body: registerSchema }), authController.register);
  router.post('/login', rateLimiter, validate({ body: loginSchema }), authController.login);
  router.post(
    '/email-verification/resend',
    verificationRateLimiter,
    validate({ body: resendEmailVerificationSchema }),
    authController.resendEmailVerification
  );
  router.post(
    '/email-verification/verify',
    verificationRateLimiter,
    validate({ body: emailVerificationTokenSchema }),
    authController.verifyEmail
  );
  router.post(
    '/password-reset/request',
    passwordResetRateLimiter,
    validate({ body: passwordResetRequestSchema }),
    authController.requestPasswordReset
  );
  router.post(
    '/password-reset/validate',
    passwordResetRateLimiter,
    validate({ body: passwordResetTokenSchema }),
    authController.validatePasswordResetToken
  );
  router.post(
    '/password-reset/reset',
    passwordResetRateLimiter,
    validate({ body: passwordResetSchema }),
    authController.resetPassword
  );
  router.post(
    '/refresh-token',
    rateLimiter,
    validate({ body: refreshTokenSchema }),
    authController.refreshToken
  );
  router.post('/logout', authenticate, validate({ body: logoutSchema }), authController.logout);
  router.get('/me', authenticate, authController.getMe);

  return router;
}

export const authRoutes = createAuthRouter();
