import { z } from 'zod';
import { UserRole } from '../../constants/roles.constant';

const PUBLIC_REGISTRATION_ROLES = [
  UserRole.CUSTOMER,
  UserRole.KEBELE_COLLECTOR,
  UserRole.COMMUNITY_COLLECTOR,
  UserRole.COMPANY,
] as const;

export const strongPasswordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must contain at least one digit.')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character.');

export const phoneNumberSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s()-]/g, ''))
  .refine(
    (val) => /^\+?[0-9]{9,15}$/.test(val),
    'Phone number must contain 9 to 15 digits and may start with +.'
  );

export const registerSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Invalid email address format.'),
    password: strongPasswordSchema,
    role: z
      .nativeEnum(UserRole, {
        errorMap: () => ({ message: 'Invalid role specified.' }),
      })
      .default(UserRole.CUSTOMER),
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    phoneNumber: phoneNumberSchema,
    zoneOrSubcity: z.string().trim().max(120).optional(),
    companyName: z.string().trim().max(150).optional(),
    registrationNumber: z.string().trim().max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (!PUBLIC_REGISTRATION_ROLES.includes(data.role as (typeof PUBLIC_REGISTRATION_ROLES)[number])) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['role'],
        message: 'Public registration is not permitted for this role.',
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Invalid email address format.'),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required.'),
});

export const logoutSchema = z
  .object({
    refreshToken: z.string().min(1).optional(),
  })
  .default({});

export const passwordResetRequestSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Invalid email address format.'),
  })
  .strict();

export const passwordResetTokenSchema = z
  .object({
    token: z.string().trim().min(32).max(200),
  })
  .strict();

export const passwordResetSchema = z
  .object({
    token: z.string().trim().min(32).max(200),
    newPassword: strongPasswordSchema,
  })
  .strict();

export const emailVerificationTokenSchema = z
  .object({
    token: z.string().trim().min(32).max(200),
  })
  .strict();

export const resendEmailVerificationSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Invalid email address format.'),
  })
  .strict();
