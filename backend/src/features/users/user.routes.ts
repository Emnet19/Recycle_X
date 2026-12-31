import { Router } from 'express';
import { userController } from './user.controller';
import { authenticate } from '../../middleware/authenticate.middleware';
import { authorizePermissions } from '../../middleware/authorize.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Permission } from '../../constants/permissions.constant';
import {
  objectIdParamsSchema,
  updateProfileSchema,
  updateStatusSchema,
  approveAccountSchema,
  rejectAccountSchema,
  listUsersQuerySchema,
  createManagedAccountSchema,
} from './user.validation';

const router = Router();

// Own profile routes
router.get('/profile', authenticate, userController.getOwnProfile);
router.patch('/profile', authenticate, validate({ body: updateProfileSchema }), userController.updateOwnProfile);

// Admin-only user management & approval routes
router.post(
  '/',
  authenticate,
  authorizePermissions(Permission.USERS_MANAGE),
  validate({ body: createManagedAccountSchema }),
  userController.createAccount
);
router.get(
  '/stats',
  authenticate,
  authorizePermissions(Permission.USERS_READ_ALL),
  userController.getStats
);
router.get(
  '/pending',
  authenticate,
  authorizePermissions(Permission.USERS_READ_ALL),
  validate({ query: listUsersQuerySchema }),
  userController.listPendingApprovals
);
router.get(
  '/',
  authenticate,
  authorizePermissions(Permission.USERS_READ_ALL),
  validate({ query: listUsersQuerySchema }),
  userController.listUsers
);
router.get(
  '/:id',
  authenticate,
  authorizePermissions(Permission.USERS_READ_DETAIL),
  validate({ params: objectIdParamsSchema }),
  userController.getUserDetail
);

router.patch(
  '/:id/approve',
  authenticate,
  authorizePermissions(Permission.USERS_MANAGE),
  validate({ params: objectIdParamsSchema, body: approveAccountSchema }),
  userController.approveAccount
);

router.patch(
  '/:id/reject',
  authenticate,
  authorizePermissions(Permission.USERS_MANAGE),
  validate({ params: objectIdParamsSchema, body: rejectAccountSchema }),
  userController.rejectAccount
);

router.patch(
  '/:id/status',
  authenticate,
  authorizePermissions(Permission.USERS_STATUS_UPDATE),
  validate({ params: objectIdParamsSchema, body: updateStatusSchema }),
  userController.updateStatus
);

export const userRoutes = router;
