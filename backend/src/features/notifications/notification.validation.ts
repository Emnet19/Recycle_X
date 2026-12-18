import { z } from 'zod';
import { DevicePlatform } from './device-token.model';
import { NotificationType } from './notification.model';

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid notification ID format.');

const booleanQuery = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  read: booleanQuery.optional(),
  type: z.nativeEnum(NotificationType).optional(),
});

export const notificationIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const updateNotificationPreferencesSchema = z
  .object({
    pickupNotifications: z.boolean().optional(),
    promotionalNotifications: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one notification preference must be provided.',
  });

export const registerDeviceTokenSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(20, 'Device token is too short.')
      .max(4096, 'Device token is too long.')
      .refine((value) => !/[\u0000-\u001F\u007F]/.test(value), 'Device token contains invalid characters.'),
    platform: z.nativeEnum(DevicePlatform),
    deviceId: z.string().trim().min(1).max(200).optional(),
  })
  .strict();
