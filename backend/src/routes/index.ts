import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { env } from '../config/env.config';
import { createAuthRouter } from '../features/auth/auth.routes';
import { userRoutes } from '../features/users/user.routes';
import { roleRoutes } from '../features/roles/role.routes';
import { auditRoutes } from '../features/audit/audit.routes';
import { collectionRoutes } from '../features/collections/collection.routes';
import { companyRoutes } from '../features/company/company.routes';
import { notificationRoutes } from '../features/notifications/notification.routes';
import { swaggerSpec } from '../docs/swagger.config';
import {
  authRateLimiter,
  emailVerificationRateLimiter,
} from '../middleware/rate-limit.middleware';

export interface ApiRouterOptions {
  authLimiter?: typeof authRateLimiter;
  emailVerificationLimiter?: typeof emailVerificationRateLimiter;
}

export function createApiRouter(options: ApiRouterOptions = {}): Router {
  const router = Router();

  // ── Health Check ────────────────────────────────────────────────────────────
  router.get('/health', (_req: Request, res: Response) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      message: dbConnected ? 'RecycleX API is running.' : 'RecycleX API is running without a database connection.',
      environment: env.NODE_ENV,
      database: dbConnected ? 'connected' : 'disconnected',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // ── API Documentation ────────────────────────────────────────────────────────
  router.use(
    '/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customSiteTitle: 'RecycleX API Docs',
    })
  );

  // ── Day 1 Core Security & Account Routes ─────────────────────────────────────
  router.use(
    '/auth',
    createAuthRouter(
      options.authLimiter ?? authRateLimiter,
      options.emailVerificationLimiter ?? emailVerificationRateLimiter
    )
  );
  router.use('/users', userRoutes);
  router.use('/roles', roleRoutes);
  router.use('/audit', auditRoutes);

  // ── Day 2 Core Application Routes ────────────────────────────────────────────
  // Pickup requests, collector operations, admin assignment, and company records.
  // Wallet / financial modules remain intentionally unmounted (postponed).
  router.use('/collections', collectionRoutes);
  router.use('/company', companyRoutes);
  router.use('/notifications', notificationRoutes);

  return router;
}

export const apiRouter = createApiRouter();
