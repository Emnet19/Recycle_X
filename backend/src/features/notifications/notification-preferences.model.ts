import { Document, Schema, Types, model } from 'mongoose';

export interface INotificationPreferences extends Document {
  userId: Types.ObjectId;
  pickupNotifications: boolean;
  promotionalNotifications: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationPreferencesSchema = new Schema<INotificationPreferences>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    pickupNotifications: {
      type: Boolean,
      default: true,
    },
    promotionalNotifications: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const NotificationPreferencesModel = model<INotificationPreferences>(
  'NotificationPreferences',
  NotificationPreferencesSchema
);
