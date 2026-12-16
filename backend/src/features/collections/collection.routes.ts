import { Router } from 'express';
import { collectionController } from './collection.controller';
import { authenticate } from '../../middleware/authenticate.middleware';
import { authorizePermissions } from '../../middleware/authorize.middleware';
import { validate } from '../../middleware/validate.middleware';
import { sensitiveRateLimiter } from '../../middleware/rate-limit.middleware';
import { Permission } from '../../constants/permissions.constant';
import {
  adminUpdateStatusSchema,
  assignCollectorSchema,
  cancelPickupSchema,
  collectorUpdateStatusSchema,
  createPickupSchema,
  listPickupsQuerySchema,
  pickupIdParamsSchema,
} from './collection.validation';

const router = Router();

router.use(authenticate);

// ── Customer pickup lifecycle ────────────────────────────────────────────────
router.post(
  '/',
  authorizePermissions(Permission.PICKUP_CREATE),
  sensitiveRateLimiter,
  validate({ body: createPickupSchema }),
  collectionController.createPickup
);

router.get(
  '/my',
  authorizePermissions(Permission.PICKUP_READ_OWN),
  validate({ query: listPickupsQuerySchema }),
  collectionController.listOwnPickups
);

router.get(
  '/my/:id',
  authorizePermissions(Permission.PICKUP_READ_OWN),
  validate({ params: pickupIdParamsSchema }),
  collectionController.getOwnPickup
);

router.patch(
  '/my/:id/cancel',
  authorizePermissions(Permission.PICKUP_CANCEL_OWN),
  validate({ params: pickupIdParamsSchema, body: cancelPickupSchema }),
  collectionController.cancelOwnPickup
);

// ── Collector operations (own assignments / authorized service area) ─────────
router.get(
  '/assigned',
  authorizePermissions(Permission.PICKUP_READ_ASSIGNED),
  validate({ query: listPickupsQuerySchema }),
  collectionController.listAssignedPickups
);

router.get(
  '/available',
  authorizePermissions(Permission.PICKUP_READ_ASSIGNED),
  validate({ query: listPickupsQuerySchema }),
  collectionController.listAvailablePickups
);

router.get(
  '/assigned/:id',
  authorizePermissions(Permission.PICKUP_READ_ASSIGNED),
  validate({ params: pickupIdParamsSchema }),
  collectionController.getAssignedPickup
);

router.patch(
  '/assigned/:id/status',
  authorizePermissions(Permission.PICKUP_STATUS_UPDATE),
  validate({ params: pickupIdParamsSchema, body: collectorUpdateStatusSchema }),
  collectionController.updateAssignedStatus
);

// ── Admin pickup management ──────────────────────────────────────────────────
router.get(
  '/stats',
  authorizePermissions(Permission.PICKUP_READ_ANY),
  collectionController.adminGetStats
);

router.get(
  '/',
  authorizePermissions(Permission.PICKUP_READ_ANY),
  validate({ query: listPickupsQuerySchema }),
  collectionController.adminListPickups
);

router.get(
  '/:id',
  authorizePermissions(Permission.PICKUP_READ_ANY),
  validate({ params: pickupIdParamsSchema }),
  collectionController.adminGetPickup
);

router.patch(
  '/:id/assign',
  authorizePermissions(Permission.PICKUP_ASSIGN),
  sensitiveRateLimiter,
  validate({ params: pickupIdParamsSchema, body: assignCollectorSchema }),
  collectionController.assignCollector
);

// Admin status management requires an admin-only permission in addition to the
// shared status-update permission so collectors cannot reach this route.
router.patch(
  '/:id/status',
  authorizePermissions(Permission.PICKUP_STATUS_UPDATE, Permission.PICKUP_READ_ANY),
  validate({ params: pickupIdParamsSchema, body: adminUpdateStatusSchema }),
  collectionController.adminUpdateStatus
);

export const collectionRoutes = router;
