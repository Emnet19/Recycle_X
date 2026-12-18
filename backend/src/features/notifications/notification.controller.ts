import { NextFunction, Request, Response } from 'express';
import { ApiResponse } from '../../shared/utils/api-response';
import { DevicePlatform } from './device-token.model';
import { NotificationType } from './notification.model';
import { notificationService } from './notification.service';

function listOptions(req: Request): {
  page: number;
  limit: number;
  read?: boolean;
  type?: NotificationType;
} {
  const query = req.query as Record<string, unknown>;
  return {
    page: query.page as number,
    limit: query.limit as number,
    read: query.read as boolean | undefined,
    type: query.type as NotificationType | undefined,
  };
}

function safeDeviceTokenResponse(deviceToken: {
  _id: { toString(): string };
  platform: DevicePlatform;
  active: boolean;
  lastSeenAt: Date;
}) {
  return {
    id: deviceToken._id.toString(),
    platform: deviceToken.platform,
    active: deviceToken.active,
    lastSeenAt: deviceToken.lastSeenAt,
  };
}

export class NotificationController {
  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await notificationService.listForUser(req.user!.id, listOptions(req));
      ApiResponse.success(res, result.items, undefined, undefined, {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  }

  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const notification = await notificationService.markAsRead(req.user!.id, req.params.id);
      ApiResponse.success(res, notification, 'Notification marked as read.');
    } catch (error) {
      next(error);
    }
  }

  async markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updatedCount = await notificationService.markAllAsRead(req.user!.id);
      ApiResponse.success(res, { updatedCount }, 'Notifications marked as read.');
    } catch (error) {
      next(error);
    }
  }

  async unreadCount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const count = await notificationService.getUnreadCount(req.user!.id);
      ApiResponse.success(res, { count });
    } catch (error) {
      next(error);
    }
  }

  async getPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const preferences = await notificationService.getPreferences(req.user!.id);
      ApiResponse.success(res, {
        pickupNotifications: preferences.pickupNotifications,
        promotionalNotifications: preferences.promotionalNotifications,
      });
    } catch (error) {
      next(error);
    }
  }

  async updatePreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const preferences = await notificationService.updatePreferences(req.user!.id, req.body);
      ApiResponse.success(
        res,
        {
          pickupNotifications: preferences.pickupNotifications,
          promotionalNotifications: preferences.promotionalNotifications,
        },
        'Notification preferences updated.'
      );
    } catch (error) {
      next(error);
    }
  }

  async registerDeviceToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const deviceToken = await notificationService.registerDeviceToken(req.user!.id, req.body);
      ApiResponse.success(
        res,
        safeDeviceTokenResponse(deviceToken),
        'Device token registered successfully.'
      );
    } catch (error) {
      next(error);
    }
  }
}

export const notificationController = new NotificationController();
