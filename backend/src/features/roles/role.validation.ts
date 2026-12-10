import { z } from 'zod';
import { UserRole } from '../../constants/roles.constant';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const roleRequestParamsSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid request ID format.'),
});

export const createRoleChangeRequestSchema = z.object({
  targetUserId: z.string().regex(objectIdRegex, 'Invalid target user ID format.'),
  requestedRole: z.nativeEnum(UserRole),
  justification: z.string().trim().min(10, 'Justification must be at least 10 characters.').max(500),
});

export const reviewRoleChangeRequestSchema = z.object({
  approved: z.boolean(),
  reviewNotes: z.string().trim().min(5, 'Review notes must be at least 5 characters.').max(500),
});
