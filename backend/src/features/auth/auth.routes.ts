import { Router } from 'express';
import { authController } from './auth.controller';
import { validate } from '../../middleware/validate.middleware';
import { authenticate } from '../../middleware/authenticate.middleware';
import { authRateLimiter } from '../../middleware/rate-limit.middleware';
import { registerSchema, loginSchema, refreshTokenSchema, logoutSchema } from './auth.validation';

export function createAuthRouter(rateLimiter = authRateLimiter): Router {
  const router = Router();

  router.post('/register', rateLimiter, validate({ body: registerSchema }), authController.register);
  router.post('/login', rateLimiter, validate({ body: loginSchema }), authController.login);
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
