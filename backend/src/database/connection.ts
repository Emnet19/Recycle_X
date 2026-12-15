import mongoose from 'mongoose';
import { env } from '../config/env.config';
import { logger } from '../config/logger.config';

export async function connectDatabase(uri: string = env.MONGO_URI): Promise<void> {
  mongoose.connection.removeAllListeners('connected');
  mongoose.connection.removeAllListeners('error');
  mongoose.connection.removeAllListeners('disconnected');

  mongoose.connection.on('connected', () => {
    logger.info('✅ DATABASE CONNECTED | MongoDB connection established successfully.');
  });

  mongoose.connection.on('error', (err) => {
    logger.error(
      '❌ DATABASE ERROR | MongoDB connection error:',
      err instanceof Error ? err.message : 'Unknown DB error',
    );
  });

  mongoose.connection.on('disconnected', () => {
    logger.warn('⚠️ DATABASE DISCONNECTED | MongoDB connection closed or lost.');
  });

  try {
    logger.info('⏳ DATABASE CONNECTING | Connecting to MongoDB...');
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Unknown connection error';
    logger.error(`❌ DATABASE UNAVAILABLE | Failed to connect to MongoDB: ${reason}`);
    throw new Error(`Database connection failed: ${reason}`);
  }
}

export async function disconnectDatabase(): Promise<void> {
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
      logger.info('🔌 DATABASE CLOSED | MongoDB connection closed.');
    }
  } catch (error) {
    logger.error('Error closing MongoDB connection:', error instanceof Error ? error.message : 'Unknown error');
  }
}
