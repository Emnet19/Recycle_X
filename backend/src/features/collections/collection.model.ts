import { Schema, model, Document, Types } from 'mongoose';

export enum PickupType {
  SCHEDULED = 'SCHEDULED',
  EMERGENCY = 'EMERGENCY',
}

/**
 * Controlled pickup lifecycle.
 *
 * PENDING -> ASSIGNED -> ACCEPTED -> IN_PROGRESS -> COMPLETED
 * Terminal / off-ramp states: CANCELLED (customer/admin) and REJECTED (collector/admin).
 */
export enum PickupStatus {
  PENDING = 'PENDING',
  ASSIGNED = 'ASSIGNED',
  ACCEPTED = 'ACCEPTED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
}

export enum WasteCategory {
  PLASTIC = 'plastic',
  PAPER = 'paper',
  METAL = 'metal',
  ORGANIC = 'organic',
  ELECTRONIC = 'electronic',
}

export interface PickupStatusHistoryEntry {
  status: PickupStatus;
  changedBy: Types.ObjectId;
  changedAt: Date;
  note?: string;
}

export interface PickupAddress {
  street: string;
  subcity: string;
  kebele?: string;
  coordinates?: {
    type: string;
    coordinates: [number, number]; // [lng, lat]
  };
}

export interface ICollection extends Document {
  customerId: Types.ObjectId;
  assignedCollectorId?: Types.ObjectId;
  /** Company that will receive/process the recovered material (optional). */
  companyId?: Types.ObjectId;
  type: PickupType;
  status: PickupStatus;
  categories: WasteCategory[];
  estimatedWeightKg?: number;
  actualWeightKg?: number;
  scheduledDate: Date;
  address: PickupAddress;
  notes?: string;
  statusHistory: PickupStatusHistoryEntry[];
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const StatusHistorySchema = new Schema<PickupStatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: Object.values(PickupStatus),
      required: true,
    },
    changedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    note: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const CollectionSchema = new Schema<ICollection>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedCollectorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    companyId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(PickupType),
      default: PickupType.SCHEDULED,
    },
    status: {
      type: String,
      enum: Object.values(PickupStatus),
      default: PickupStatus.PENDING,
      index: true,
    },
    categories: {
      type: [
        {
          type: String,
          enum: Object.values(WasteCategory),
        },
      ],
      validate: {
        validator: (value: WasteCategory[]) => Array.isArray(value) && value.length > 0,
        message: 'At least one waste category is required.',
      },
    },
    estimatedWeightKg: {
      type: Number,
      min: 0,
    },
    actualWeightKg: {
      type: Number,
      min: 0,
    },
    scheduledDate: {
      type: Date,
      required: true,
    },
    address: {
      street: { type: String, required: true, trim: true },
      subcity: { type: String, required: true, trim: true },
      kebele: { type: String, trim: true },
      coordinates: {
        type: { type: String, default: 'Point' },
        coordinates: { type: [Number] },
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    statusHistory: {
      type: [StatusHistorySchema],
      default: [],
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Frequently queried access paths.
CollectionSchema.index({ customerId: 1, status: 1 });
CollectionSchema.index({ assignedCollectorId: 1, status: 1 });
CollectionSchema.index({ companyId: 1, status: 1 });
CollectionSchema.index({ status: 1, scheduledDate: 1 });
CollectionSchema.index({ 'address.subcity': 1, status: 1 });

export const CollectionModel = model<ICollection>('Collection', CollectionSchema);
