import { Document, Schema, Types, model } from 'mongoose';

export enum NotificationType {
  PICKUP_CREATED = 'PICKUP_CREATED',
  PICKUP_ASSIGNED = 'PICKUP_ASSIGNED',
  PICKUP_ACCEPTED = 'PICKUP_ACCEPTED',
  PICKUP_IN_PROGRESS = 'PICKUP_IN_PROGRESS',
  PICKUP_COMPLETED = 'PICKUP_COMPLETED',
  PICKUP_CANCELLED = 'PICKUP_CANCELLED',
  GENERAL = 'GENERAL',
}

export enum NotificationResourceType {
  COLLECTION = 'Collection',
}

export interface INotification extends Document {
  recipientId: Types.ObjectId;
  title: string;
  message: string;
  type: NotificationType;
  relatedResourceId?: Types.ObjectId;
  relatedResourceType?: NotificationResourceType;
  read: boolean;
  dedupeKey: string;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    type: {
      type: String,
      enum: Object.values(NotificationType),
      required: true,
    },
    relatedResourceId: {
      type: Schema.Types.ObjectId,
      index: true,
    },
    relatedResourceType: {
      type: String,
      enum: Object.values(NotificationResourceType),
    },
    read: {
      type: Boolean,
      default: false,
    },
    dedupeKey: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

NotificationSchema.index({ recipientId: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, read: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, type: 1, createdAt: -1 });
NotificationSchema.index({ recipientId: 1, dedupeKey: 1 }, { unique: true });

export const NotificationModel = model<INotification>('Notification', NotificationSchema);
