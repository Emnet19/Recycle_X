import { z } from 'zod';
import { AccountStatus } from './user.types';
import { phoneNumberSchema } from '../auth/auth.validation';

export const objectIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format.'),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phoneNumber: phoneNumberSchema.optional(),
    zoneOrSubcity: z.string().trim().max(120).optional(),
  })
  .strict();

export const updateStatusSchema = z.object({
  status: z.nativeEnum(AccountStatus),
  reason: z.string().trim().min(5, 'Reason for status change is required.').max(500),
});

export const approveAccountSchema = z
  .object({
    decisionNotes: z.string().trim().max(500).optional(),
    zoneOrSubcity: z.string().trim().max(120).optional(),
  })
  .default({});

export const rejectAccountSchema = z.object({
  reason: z.string().trim().min(5, 'Rejection reason must be at least 5 characters.').max(500),
});
