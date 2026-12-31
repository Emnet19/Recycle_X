import { Document, Types } from 'mongoose';
import { UserRole } from '../../constants/roles.constant';

export enum AccountStatus {
  PENDING_EMAIL_VERIFICATION = 'PENDING_EMAIL_VERIFICATION',
  PENDING_APPROVAL = 'PENDING_APPROVAL',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REJECTED = 'REJECTED',
  DEACTIVATED = 'DEACTIVATED',
}

export interface ApprovalInfo {
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  decisionNotes?: string;
  rejectionReason?: string;
}

export interface IUser extends Document {
  email: string;
  passwordHash: string;
  role: UserRole;
  status: AccountStatus;
  fullName: string;
  phoneNumber: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  approvalInfo?: ApprovalInfo;
  tokenVersion: number;
  failedLoginAttempts: number;
  lockoutUntil?: Date;
  mfaEnabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserProfileDto {
  fullName?: string;
  phoneNumber?: string;
  zoneOrSubcity?: string;
}
