import { Router } from 'express';
import { companyController } from './company.controller';
import { authenticate } from '../../middleware/authenticate.middleware';
import { authorizeRoles, authorizePermissions } from '../../middleware/authorize.middleware';
import { validate } from '../../middleware/validate.middleware';
import { Permission } from '../../constants/permissions.constant';
import { UserRole } from '../../constants/roles.constant';
import {
  companyCollectionIdParamsSchema,
  companyCollectionsQuerySchema,
  updateCompanyProfileSchema,
} from './company.validation';

const router = Router();

router.use(authenticate, authorizeRoles(UserRole.COMPANY));

// Own company profile
router.get('/profile', authorizePermissions(Permission.PROFILE_READ_OWN), companyController.getProfile);
router.patch(
  '/profile',
  authorizePermissions(Permission.COMPANY_PROFILE_MANAGE),
  validate({ body: updateCompanyProfileSchema }),
  companyController.updateProfile
);

// Collection records tied to this company only
router.get(
  '/collections',
  authorizePermissions(Permission.COMPANY_COLLECTIONS_VIEW),
  validate({ query: companyCollectionsQuerySchema }),
  companyController.listCollections
);

router.get(
  '/collections/:id',
  authorizePermissions(Permission.COMPANY_COLLECTIONS_VIEW),
  validate({ params: companyCollectionIdParamsSchema }),
  companyController.getCollection
);

export const companyRoutes = router;
