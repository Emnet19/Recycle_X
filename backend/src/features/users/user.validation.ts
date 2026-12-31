import { z } from 'zod';
import { AccountStatus } from './user.types';
import { phoneNumberSchema, strongPasswordSchema } from '../auth/auth.validation';
import { UserRole } from '../../constants/roles.constant';

const ADMIN_CREATABLE_ROLES = [
  UserRole.KEBELE_COLLECTOR,
  UserRole.COMMUNITY_COLLECTOR,
  UserRole.COMPANY,
] as const;

export const createManagedAccountSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Invalid email address format.'),
    password: strongPasswordSchema,
    role: z.enum(ADMIN_CREATABLE_ROLES, {
      errorMap: () => ({
        message: 'Role must be kebele_collector, community_collector, or company.',
      }),
    }),
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    phoneNumber: phoneNumberSchema,
    zoneOrSubcity: z.string().trim().max(120).optional(),
    companyName: z.string().trim().max(150).optional(),
    registrationNumber: z.string().trim().max(100).optional(),
    decisionNotes: z.string().trim().max(500).optional(),
    requireEmailVerification: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.role === UserRole.COMPANY) {
      if (!data.companyName || data.companyName.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['companyName'],
          message: 'Company name is required for company accounts.',
        });
      }
      if (!data.registrationNumber || data.registrationNumber.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['registrationNumber'],
          message: 'Registration number is required for company accounts.',
        });
      }
    } else if (!data.zoneOrSubcity || data.zoneOrSubcity.trim().length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['zoneOrSubcity'],
        message: 'Zone or subcity is required for collector accounts.',
      });
    }
  });

export const objectIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid user ID format.'),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(AccountStatus).optional(),
  role: z.nativeEnum(UserRole).optional(),
  search: z.string().trim().max(120).optional(),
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
