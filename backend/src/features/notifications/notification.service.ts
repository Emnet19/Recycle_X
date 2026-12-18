import { Types } from 'mongoose';
import { logger } from '../../config/logger.config';
import { AppError } from '../../shared/errors/app-error';
import { ErrorCode } from '../../constants/error-codes.constant';
import { HttpStatus } from '../../constants/http-status.constant';
import {
  DevicePlatform,
  DeviceTokenModel,
  IDeviceToken,
} from './device-token.model';
import {
  INotification,
  NotificationModel,
  NotificationType,
  NotificationResourceType,
} from './notification.model';
import { INotificationPreferences, NotificationPreferencesModel } from './notification-preferences.model';
import { pushNotificationService } from './push-notification.service';

export interface ListNotificationsOptions {
  page: number;
  limit: number;
  read?: boolean;
  type?: NotificationType;
}

export interface PaginatedNotifications {
  items: INotification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface NotificationPreferencesUpdate {
  pickupNotifications?: boolean;
  promotionalNotifications?: boolean;
}

export interface RegisterDeviceTokenDto {
  token: string;
  platform: DevicePlatform;
  deviceId?: string;
}

export interface CreateNotificationInput {
  title: string;
  message: string;
  type: NotificationType;
  relatedResourceId?: string;
  relatedResourceType?: NotificationResourceType;
  dedupeKey: string;
}

const PICKUP_NOTIFICATION_TYPES: readonly NotificationType[] = [
  NotificationType.PICKUP_CREATED,
  NotificationType.PICKUP_ASSIGNED,
  NotificationType.PICKUP_ACCEPTED,
  NotificationType.PICKUP_IN_PROGRESS,
  NotificationType.PICKUP_COMPLETED,
  NotificationType.PICKUP_CANCELLED,
];

function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export class NotificationService {
  async listForUser(userId: string, options: ListNotificationsOptions): Promise<PaginatedNotifications> {
    const filter: Record<string, unknown> = { recipientId: toObjectId(userId) };
    if (options.read !== undefined) filter.read = options.read;
    if (options.type) filter.type = options.type;

    const skip = (options.page - 1) * options.limit;
    const [items, total] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(options.limit),
      NotificationModel.countDocuments(filter),
    ]);

    return {
      items,
      total,
      page: options.page,
      limit: options.limit,
      totalPages: Math.ceil(total / options.limit),
    };
  }

  async markAsRead(userId: string, notificationId: string): Promise<INotification> {
    const notification = await NotificationModel.findOneAndUpdate(
      { _id: toObjectId(notificationId), recipientId: toObjectId(userId) },
      { $set: { read: true } },
      { new: true }
    );

    if (!notification) {
      throw new AppError('Notification not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return notification;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await NotificationModel.updateMany(
      { recipientId: toObjectId(userId), read: false },
      { $set: { read: true } }
    );
    return result.modifiedCount;
  }

  async getUnreadCount(userId: string): Promise<number> {
    return NotificationModel.countDocuments({ recipientId: toObjectId(userId), read: false });
  }

  async getPreferences(userId: string): Promise<INotificationPreferences> {
    const preferences = await NotificationPreferencesModel.findOneAndUpdate(
      { userId: toObjectId(userId) },
      { $setOnInsert: { userId: toObjectId(userId) } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    if (!preferences) {
      throw new AppError(
        'Notification preferences could not be loaded.',
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR
      );
    }
    return preferences;
  }

  async updatePreferences(
    userId: string,
    update: NotificationPreferencesUpdate
  ): Promise<INotificationPreferences> {
    const preferences = await NotificationPreferencesModel.findOneAndUpdate(
      { userId: toObjectId(userId) },
      {
        $set: update,
        $setOnInsert: { userId: toObjectId(userId) },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    if (!preferences) {
      throw new AppError(
        'Notification preferences could not be updated.',
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR
      );
    }
    return preferences;
  }

  async registerDeviceToken(userId: string, dto: RegisterDeviceTokenDto): Promise<IDeviceToken> {
    const now = new Date();
    const ownerId = toObjectId(userId);
    const existingToken = await DeviceTokenModel.findOne({ token: dto.token });

    if (existingToken && existingToken.userId.toString() !== ownerId.toString()) {
      throw new AppError(
        'Device token is already registered to another account.',
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT
      );
    }

    if (dto.deviceId) {
      await DeviceTokenModel.updateMany(
        {
          userId: ownerId,
          deviceId: dto.deviceId,
          token: { $ne: dto.token },
          active: true,
        },
        { $set: { active: false, lastSeenAt: now } }
      );
    }

    const deviceToken = await DeviceTokenModel.findOneAndUpdate(
      { userId: ownerId, token: dto.token },
      {
        $set: {
          platform: dto.platform,
          ...(dto.deviceId ? { deviceId: dto.deviceId } : {}),
          active: true,
          lastSeenAt: now,
        },
        $setOnInsert: { userId: ownerId, token: dto.token },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    if (!deviceToken) {
      throw new AppError(
        'Device token could not be registered.',
        HttpStatus.INTERNAL_SERVER_ERROR,
        ErrorCode.INTERNAL_ERROR
      );
    }
    return deviceToken;
  }

  async createForUser(recipientId: string, input: CreateNotificationInput): Promise<INotification | null> {
    const preferences = await this.getPreferences(recipientId);
    const pickupType = PICKUP_NOTIFICATION_TYPES.includes(input.type);
    const enabled = pickupType
      ? preferences.pickupNotifications
      : preferences.promotionalNotifications;

    if (!enabled) return null;

    const notification = await NotificationModel.findOneAndUpdate(
      {
        recipientId: toObjectId(recipientId),
        dedupeKey: input.dedupeKey,
      },
      {
        $setOnInsert: {
          recipientId: toObjectId(recipientId),
          title: input.title,
          message: input.message,
          type: input.type,
          ...(input.relatedResourceId
            ? { relatedResourceId: toObjectId(input.relatedResourceId) }
            : {}),
          ...(input.relatedResourceType ? { relatedResourceType: input.relatedResourceType } : {}),
          read: false,
          dedupeKey: input.dedupeKey,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    if (!notification) return null;

    void pushNotificationService.send({
      userId: recipientId,
      notificationId: notification._id.toString(),
      title: notification.title,
      message: notification.message,
      type: notification.type,
      ...(notification.relatedResourceId
        ? { relatedResourceId: notification.relatedResourceId.toString() }
        : {}),
    });

    return notification;
  }

  async createForUsers(recipientIds: readonly string[], input: CreateNotificationInput): Promise<void> {
    const uniqueRecipients = [...new Set(recipientIds.filter(Boolean))];
    await Promise.all(
      uniqueRecipients.map(async (recipientId) => {
        try {
          await this.createForUser(recipientId, input);
        } catch (error) {
          logger.error('Failed to persist in-app notification.', {
            notificationType: input.type,
            dedupeKey: input.dedupeKey,
            recipientId,
            error: error instanceof Error ? error.message : 'Unknown notification error',
          });
        }
      })
    );
  }
}

export const notificationService = new NotificationService();
