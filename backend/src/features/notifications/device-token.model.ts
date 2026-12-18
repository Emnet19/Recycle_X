import { Document, Schema, Types, model } from 'mongoose';

export enum DevicePlatform {
  ANDROID = 'ANDROID',
  IOS = 'IOS',
  WEB = 'WEB',
}

export interface IDeviceToken extends Document {
  userId: Types.ObjectId;
  token: string;
  platform: DevicePlatform;
  deviceId?: string;
  active: boolean;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DeviceTokenSchema = new Schema<IDeviceToken>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
      index: true,
      select: false,
      trim: true,
    },
    platform: {
      type: String,
      enum: Object.values(DevicePlatform),
      required: true,
    },
    deviceId: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

DeviceTokenSchema.index({ userId: 1, active: 1 });
DeviceTokenSchema.index(
  { userId: 1, deviceId: 1 },
  { unique: true, partialFilterExpression: { active: true, deviceId: { $exists: true } } }
);

export const DeviceTokenModel = model<IDeviceToken>('DeviceToken', DeviceTokenSchema);
