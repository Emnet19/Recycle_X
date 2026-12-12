import { z } from 'zod';
import { phoneNumberSchema } from '../auth/auth.validation';
import { PickupStatus } from '../collections/collection.model';

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier format.');

export const companyCollectionIdParamsSchema = z.object({
  id: objectIdSchema,
});

// Strict allow-list: role, status, passwordHash, approvalInfo, etc. are rejected.
export const updateCompanyProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    companyName: z.string().trim().min(2).max(150).optional(),
    registrationNumber: z.string().trim().min(2).max(100).optional(),
    phoneNumber: phoneNumberSchema.optional(),
    zoneOrSubcity: z.string().trim().max(120).optional(),
  })
  .strict();

export const companyCollectionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(PickupStatus).optional(),
});
