import os from 'os';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './database/connection';
import { roleService } from './features/roles/role.service';
import { env } from './config/env.config';
import { logger } from './config/logger.config';

function getLanIpv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(interfaces)) {
    for (const info of entries ?? []) {
      if (info.family === 'IPv4' && !info.internal) {
        addresses.push(info.address);
      }
    }
  }
  return addresses;
}

async function bootstrap(): Promise<void> {
  logger.info('🚀 BACKEND STARTING | Starting RecycleX API server...');

  // Connect to MongoDB (fail safely and exit if DB connection fails)
  try {
    await connectDatabase();
    await roleService.seedDefaultRoles();
  } catch (err) {
    logger.error(
      '❌ BACKEND STOPPED | Startup aborted:',
      err instanceof Error ? err.message : 'Database initialization failed.',
    );
    process.exit(1);
  }

  const app = createApp();

  const server = app.listen(env.PORT, env.HOST, () => {
    const lanIps = getLanIpv4Addresses();
    logger.info('✅ BACKEND READY | RecycleX API server started successfully.');
    logger.info(`Environment : ${env.NODE_ENV}`);
    logger.info(`Bind Host   : ${env.HOST}:${env.PORT}`);
    logger.info(`Local URL   : http://localhost:${env.PORT}${env.API_PREFIX}`);
    logger.info(`Emulator URL: http://10.0.2.2:${env.PORT}${env.API_PREFIX}`);
    for (const ip of lanIps) {
      logger.info(`LAN URL     : http://${ip}:${env.PORT}${env.API_PREFIX}`);
    }
    logger.info(`Docs        : http://localhost:${env.PORT}${env.API_PREFIX}/docs`);
    logger.info(`Health      : http://localhost:${env.PORT}${env.API_PREFIX}/health`);
  });

  // ── Graceful Shutdown ─────────────────────────────────────────────────────
  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      logger.info('HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  process.on('unhandledRejection', (reason: unknown) => {
    logger.error('Unhandled Promise Rejection:', reason instanceof Error ? reason.message : 'Unknown rejection');
  });

  process.on('uncaughtException', (err: Error) => {
    logger.error('Uncaught Exception:', err.message);
    process.exit(1);
  });
}

bootstrap();
