import { Router, Request, Response } from 'express';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { env } from '../config/env.config';
import { createAuthRouter } from '../features/auth/auth.routes';
import { userRoutes } from '../features/users/user.routes';
import { roleRoutes } from '../features/roles/role.routes';
import { auditRoutes } from '../features/audit/audit.routes';
import { swaggerSpec } from '../docs/swagger.config';
import { authRateLimiter } from '../middleware/rate-limit.middleware';

export interface ApiRouterOptions {
  authLimiter?: typeof authRateLimiter;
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
  // Note: collections, wallet, and company modules are preserved on disk for Days 2-4
  // and intentionally unmounted during Day 1.
  router.use('/auth', createAuthRouter(options.authLimiter ?? authRateLimiter));
  router.use('/users', userRoutes);
  router.use('/roles', roleRoutes);
  router.use('/audit', auditRoutes);

  return router;
}

export const apiRouter = createApiRouter();
