import { Router } from 'express';
import { auditController } from './audit.controller';
import { authenticate } from '../../middleware/authenticate.middleware';
import { authorizePermissions } from '../../middleware/authorize.middleware';
import { Permission } from '../../constants/permissions.constant';
import { validate } from '../../middleware/validate.middleware';
import { auditListQuerySchema, auditUserParamsSchema } from './audit.validation';

const router = Router();

router.use(authenticate, authorizePermissions(Permission.AUDIT_READ));

router.get('/', validate({ query: auditListQuerySchema }), auditController.listLogs);
router.get(
  '/users/:userId',
  validate({ params: auditUserParamsSchema, query: auditListQuerySchema }),
  auditController.getUserActivity
);

export const auditRoutes = router;
