import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.middleware';
import { authorizePermissions } from '../../middleware/authorize.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Permission } from '../../constants/permissions.constant';
import { notificationController } from './notification.controller';
import {
  listNotificationsQuerySchema,
  notificationIdParamsSchema,
  registerDeviceTokenSchema,
  updateNotificationPreferencesSchema,
} from './notification.validation';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorizePermissions(Permission.NOTIFICATION_READ_OWN),
  validate({ query: listNotificationsQuerySchema }),
  notificationController.list
);
router.get('/unread-count', authorizePermissions(Permission.NOTIFICATION_READ_OWN), notificationController.unreadCount);
router.get(
  '/preferences',
  authorizePermissions(Permission.NOTIFICATION_PREFERENCES_MANAGE),
  notificationController.getPreferences
);
router.patch(
  '/preferences',
  authorizePermissions(Permission.NOTIFICATION_PREFERENCES_MANAGE),
  validate({ body: updateNotificationPreferencesSchema }),
  notificationController.updatePreferences
);
router.post(
  '/device-token',
  authorizePermissions(Permission.NOTIFICATION_DEVICE_MANAGE),
  validate({ body: registerDeviceTokenSchema }),
  notificationController.registerDeviceToken
);
router.patch(
  '/read-all',
  authorizePermissions(Permission.NOTIFICATION_MANAGE_OWN),
  notificationController.markAllAsRead
);
router.patch(
  '/:id/read',
  authorizePermissions(Permission.NOTIFICATION_MANAGE_OWN),
  validate({ params: notificationIdParamsSchema }),
  notificationController.markAsRead
);

export const notificationRoutes = router;
