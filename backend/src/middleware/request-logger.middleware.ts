import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.config';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const request = `${req.method} ${req.originalUrl}`;

    if (res.statusCode >= 200 && res.statusCode < 400) {
      logger.info(`✅ REQUEST SUCCESS | ${request} | ${res.statusCode} | ${duration}ms`);
    } else if (res.statusCode >= 400 && res.statusCode < 500) {
      logger.warn(`⚠️ REQUEST FAILED | ${request} | ${res.statusCode} | ${duration}ms`);
    } else {
      logger.error(`❌ REQUEST FAILED | ${request} | ${res.statusCode} | ${duration}ms`);
    }
  });
  next();
}
