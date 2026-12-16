import { z } from 'zod';
import { PickupType, PickupStatus, WasteCategory } from './collection.model';

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier format.');

export const pickupIdParamsSchema = z.object({
  id: objectIdSchema,
});

export const createPickupSchema = z
  .object({
    type: z.nativeEnum(PickupType).default(PickupType.SCHEDULED),
    categories: z
      .array(z.nativeEnum(WasteCategory))
      .min(1, 'Select at least one waste category.')
      .max(5),
    estimatedWeightKg: z.number().positive().max(100000).optional(),
    scheduledDate: z
      .string()
      .trim()
      .refine((value) => !Number.isNaN(Date.parse(value)), 'scheduledDate must be a valid date.'),
    address: z
      .object({
        street: z.string().trim().min(2, 'Street is required.').max(200),
        subcity: z.string().trim().min(2, 'Subcity is required.').max(120),
        kebele: z.string().trim().max(120).optional(),
        coordinates: z
          .object({
            lat: z.number().min(-90).max(90),
            lng: z.number().min(-180).max(180),
          })
          .optional(),
      })
      .strict(),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

export const listPickupsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  type: z.nativeEnum(PickupType).optional(),
  status: z.nativeEnum(PickupStatus).optional(),
  category: z.nativeEnum(WasteCategory).optional(),
  subcity: z.string().trim().max(120).optional(),
  search: z.string().trim().max(120).optional(),
  customerId: objectIdSchema.optional(),
  collectorId: objectIdSchema.optional(),
});

export const cancelPickupSchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .default({});

// Collectors may only drive the forward operational lifecycle or decline an assignment.
export const collectorUpdateStatusSchema = z
  .object({
    status: z.enum([
      PickupStatus.ACCEPTED,
      PickupStatus.IN_PROGRESS,
      PickupStatus.COMPLETED,
      PickupStatus.REJECTED,
    ]),
    actualWeightKg: z.number().positive().max(100000).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

// Admins may manage the broader lifecycle, but must use the assignment endpoint to set ASSIGNED.
export const adminUpdateStatusSchema = z
  .object({
    status: z.nativeEnum(PickupStatus),
    actualWeightKg: z.number().positive().max(100000).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

export const assignCollectorSchema = z
  .object({
    collectorId: objectIdSchema,
    companyId: objectIdSchema.optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();
