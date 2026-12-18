import { logger } from '../../config/logger.config';
import { NotificationType } from './notification.model';

export interface PushNotificationMessage {
  userId: string;
  notificationId: string;
  title: string;
  message: string;
  type: NotificationType;
  relatedResourceId?: string;
}

export interface PushNotificationProvider {
  send(message: PushNotificationMessage): Promise<void>;
}

/**
 * Deliberately inert provider for Day 4. In-app persistence is independent of
 * push delivery, and no Firebase/APNs credentials are assumed or required.
 */
class UnconfiguredPushNotificationProvider implements PushNotificationProvider {
  async send(_message: PushNotificationMessage): Promise<void> {
    return Promise.resolve();
  }
}

export class PushNotificationService {
  constructor(private readonly provider: PushNotificationProvider = new UnconfiguredPushNotificationProvider()) {}

  async send(message: PushNotificationMessage): Promise<void> {
    try {
      await this.provider.send(message);
    } catch (error) {
      logger.error('Push notification delivery failed.', {
        notificationId: message.notificationId,
        userId: message.userId,
        error: error instanceof Error ? error.message : 'Unknown provider error',
      });
    }
  }
}

export const pushNotificationService = new PushNotificationService();
