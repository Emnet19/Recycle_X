export type UserRole =
  | 'customer'
  | 'kebele_collector'
  | 'community_collector'
  | 'company'
  | 'admin';

export type WebRole = 'admin' | 'kebele_collector' | 'company';

export type AdminCreatableRole = 'kebele_collector' | 'community_collector' | 'company';

export interface AdminCreateUserPayload {
  role: AdminCreatableRole;
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
  decisionNotes?: string;
  requireEmailVerification?: boolean;
}

export type AccountStatus = 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';

export interface ApprovalInfo {
  reviewedBy?: string;
  reviewedAt?: string;
  decisionNotes?: string;
}

export interface UserRecord {
  id: string;
  _id?: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  fullName: string;
  phoneNumber: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  approvalInfo?: ApprovalInfo;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserStatsResponse {
  totalUsers: number;
  byRole: Record<UserRole, number>;
  byStatus: Record<AccountStatus, number>;
}

export interface CompanyProfile {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  fullName: string;
  phoneNumber: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type PickupType = 'SCHEDULED' | 'EMERGENCY';

export type PickupStatus =
  | 'PENDING'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type WasteCategory = 'plastic' | 'paper' | 'metal' | 'organic' | 'electronic';

export interface PopulatedParty {
  _id: string;
  fullName?: string;
  phoneNumber?: string;
  zoneOrSubcity?: string;
  companyName?: string;
}

export interface PickupStatusHistoryEntry {
  status: PickupStatus;
  changedBy?: string;
  changedAt: string;
  note?: string;
}

export interface PickupRecord {
  _id: string;
  customerId: PopulatedParty | string;
  assignedCollectorId?: PopulatedParty | string | null;
  companyId?: PopulatedParty | string | null;
  type: PickupType;
  status: PickupStatus;
  categories: WasteCategory[];
  estimatedWeightKg?: number;
  actualWeightKg?: number;
  scheduledDate: string;
  address: {
    street: string;
    subcity: string;
    kebele?: string;
  };
  notes?: string;
  statusHistory?: PickupStatusHistoryEntry[];
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PickupStatsResponse {
  totalPickups: number;
  byStatus: Record<PickupStatus, number>;
  byType: Record<PickupType, number>;
}

export interface AuditActor {
  _id: string;
  fullName?: string;
  email?: string;
  role?: string;
}

export interface AuditLogEntry {
  _id: string;
  action: string;
  actorId?: AuditActor | string | null;
  targetId?: string;
  targetModel?: string;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface PaginatedMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  errorCode?: string;
  data: T;
  meta?: PaginatedMeta;
}
