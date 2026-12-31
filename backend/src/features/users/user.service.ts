import { Types } from 'mongoose';
import { UserModel } from './user.model';
import { IUser, UserProfileDto, AccountStatus } from './user.types';
import { RefreshSessionModel } from '../auth/refresh-session.model';
import { PasswordSecurity } from '../../security/password.security';
import { emailVerificationService } from '../auth/email-verification.service';
import { RequestMeta } from '../auth/auth.types';
import { auditService } from '../audit/audit.service';
import { AuditAction } from '../audit/audit-log.model';
import { UserRole } from '../../constants/roles.constant';
import { AppError } from '../../shared/errors/app-error';
import { HttpStatus } from '../../constants/http-status.constant';
import { ErrorCode } from '../../constants/error-codes.constant';

const ADMIN_MANAGED_ROLES: readonly UserRole[] = [
  UserRole.KEBELE_COLLECTOR,
  UserRole.COMMUNITY_COLLECTOR,
  UserRole.COMPANY,
];

export interface CreateManagedAccountDto {
  email: string;
  password: string;
  role: UserRole;
  fullName: string;
  phoneNumber: string;
  zoneOrSubcity?: string;
  companyName?: string;
  registrationNumber?: string;
  decisionNotes?: string;
  requireEmailVerification?: boolean;
}

export interface ListUsersFilters {
  page: number;
  limit: number;
  status?: AccountStatus;
  role?: UserRole;
  search?: string;
}

export interface PaginatedUsers {
  users: Record<string, unknown>[];
  total: number;
  page: number;
  totalPages: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Removes sensitive/internal fields (password hash, token version, lockout
 * counters, MFA state) from any user-shaped response payload.
 */
export function toPublicUser(
  user: IUser,
  options: { includeApprovalInfo?: boolean } = {}
): Record<string, unknown> {
  return {
    id: (user._id as Types.ObjectId).toString(),
    email: user.email,
    role: user.role,
    status: user.status,
    fullName: user.fullName,
    phoneNumber: user.phoneNumber,
    ...(user.zoneOrSubcity && { zoneOrSubcity: user.zoneOrSubcity }),
    ...(user.companyName && { companyName: user.companyName }),
    ...(user.registrationNumber && { registrationNumber: user.registrationNumber }),
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    ...(options.includeApprovalInfo &&
      user.approvalInfo && {
        approvalInfo: {
          ...(user.approvalInfo.reviewedBy && {
            reviewedBy: user.approvalInfo.reviewedBy.toString(),
          }),
          ...(user.approvalInfo.reviewedAt && { reviewedAt: user.approvalInfo.reviewedAt }),
          ...(user.approvalInfo.decisionNotes && {
            decisionNotes: user.approvalInfo.decisionNotes,
          }),
          ...(user.approvalInfo.rejectionReason && {
            rejectionReason: user.approvalInfo.rejectionReason,
          }),
        },
      }),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export class UserService {
  private async revokeUserSessions(userId: string, reason: string): Promise<void> {
    await Promise.all([
      RefreshSessionModel.updateMany(
        { userId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: reason } }
      ),
      UserModel.findByIdAndUpdate(userId, { $inc: { tokenVersion: 1 } }),
    ]);
  }

  async getProfile(userId: string): Promise<Record<string, unknown>> {
    const user = await UserModel.findById(userId).select('-passwordHash');
    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return toPublicUser(user);
  }

  async getUserById(userId: string): Promise<Record<string, unknown>> {
    const user = await UserModel.findById(userId).select('-passwordHash');
    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return toPublicUser(user, { includeApprovalInfo: true });
  }

  async updateProfile(userId: string, dto: UserProfileDto): Promise<Record<string, unknown>> {
    // Explicit allow-list prevents mass assignment of role/status/etc.
    const allowedUpdates: UserProfileDto = {
      ...(dto.fullName !== undefined && { fullName: dto.fullName.trim() }),
      ...(dto.phoneNumber !== undefined && { phoneNumber: dto.phoneNumber }),
      ...(dto.zoneOrSubcity !== undefined && { zoneOrSubcity: dto.zoneOrSubcity.trim() }),
    };

    const user = await UserModel.findByIdAndUpdate(
      userId,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    void auditService.log({
      action: AuditAction.PROFILE_UPDATED,
      actorId: userId,
      targetId: userId,
      targetModel: 'User',
      metadata: { fieldsUpdated: Object.keys(allowedUpdates) },
    });

    return toPublicUser(user);
  }

  async listUsers(filters: ListUsersFilters): Promise<PaginatedUsers> {
    const { page, limit } = filters;
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {};
    if (filters.status) query.status = filters.status;
    if (filters.role) query.role = filters.role;
    if (filters.search && filters.search.trim()) {
      const pattern = new RegExp(escapeRegex(filters.search.trim()), 'i');
      query.$or = [{ email: pattern }, { fullName: pattern }, { phoneNumber: pattern }];
    }

    const [users, total] = await Promise.all([
      UserModel.find(query).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit),
      UserModel.countDocuments(query),
    ]);

    return {
      users: users.map((user) => toPublicUser(user)),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getStats(): Promise<{
    totalUsers: number;
    byRole: Record<UserRole, number>;
    byStatus: Record<AccountStatus, number>;
  }> {
    const [totalUsers, roleEntries, statusEntries] = await Promise.all([
      UserModel.countDocuments(),
      Promise.all(
        Object.values(UserRole).map(async (role) => [role, await UserModel.countDocuments({ role })] as const)
      ),
      Promise.all(
        Object.values(AccountStatus).map(
          async (status) => [status, await UserModel.countDocuments({ status })] as const
        )
      ),
    ]);

    return {
      totalUsers,
      byRole: Object.fromEntries(roleEntries) as Record<UserRole, number>,
      byStatus: Object.fromEntries(statusEntries) as Record<AccountStatus, number>,
    };
  }

  async createManagedAccount(
    dto: CreateManagedAccountDto,
    adminId: string,
    meta?: RequestMeta
  ): Promise<Record<string, unknown>> {
    if (!ADMIN_MANAGED_ROLES.includes(dto.role)) {
      throw new AppError(
        'Administrators may only provision kebele_collector, community_collector, or company accounts.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    const normalizedEmail = dto.email.toLowerCase().trim();
    const normalizedPhone = dto.phoneNumber.replace(/[\s()-]/g, '').trim();

    const existing = await UserModel.findOne({
      $or: [{ email: normalizedEmail }, { phoneNumber: normalizedPhone }],
    }).select('_id');

    if (existing) {
      throw new AppError(
        'An account with this email or phone number already exists.',
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT
      );
    }

    const passwordHash = await PasswordSecurity.hash(dto.password);
    const requireVerification = Boolean(dto.requireEmailVerification);

    const created = await UserModel.create({
      email: normalizedEmail,
      passwordHash,
      role: dto.role,
      status: AccountStatus.ACTIVE,
      fullName: dto.fullName.trim(),
      phoneNumber: normalizedPhone,
      ...(dto.zoneOrSubcity?.trim() ? { zoneOrSubcity: dto.zoneOrSubcity.trim() } : {}),
      ...(dto.companyName?.trim() ? { companyName: dto.companyName.trim() } : {}),
      ...(dto.registrationNumber?.trim()
        ? { registrationNumber: dto.registrationNumber.trim() }
        : {}),
      isEmailVerified: !requireVerification,
      isPhoneVerified: false,
      approvalInfo: {
        reviewedBy: new Types.ObjectId(adminId),
        reviewedAt: new Date(),
        decisionNotes: dto.decisionNotes?.trim() || 'Provisioned directly by administrator',
      },
      tokenVersion: 0,
      failedLoginAttempts: 0,
      mfaEnabled: false,
    });

    if (requireVerification) {
      await emailVerificationService.sendInitialVerification(created, meta);
    }

    const targetId = (created._id as Types.ObjectId).toString();
    void auditService.log({
      action: AuditAction.USER_REGISTERED,
      actorId: adminId,
      targetId,
      targetModel: 'User',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      success: true,
      metadata: {
        role: created.role,
        status: created.status,
        isEmailVerified: created.isEmailVerified,
        source: 'ADMIN_CREATED',
      },
    });

    return toPublicUser(created, { includeApprovalInfo: true });
  }

  async approveAccount(
    userId: string,
    reviewerId: string,
    options?: { decisionNotes?: string; zoneOrSubcity?: string }
  ): Promise<Record<string, unknown>> {
    if (userId === reviewerId) {
      throw new AppError(
        'Separation of Duties violation: an administrator cannot approve their own account.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    if (user.status !== AccountStatus.PENDING_APPROVAL) {
      throw new AppError(
        `Account cannot be approved from status '${user.status}'.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    if (user.role === UserRole.CUSTOMER && !user.isEmailVerified) {
      throw new AppError(
        'The customer must verify their email before activation.',
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT
      );
    }

    user.status = AccountStatus.ACTIVE;
    if (options?.zoneOrSubcity) {
      user.zoneOrSubcity = options.zoneOrSubcity.trim();
    }
    user.approvalInfo = {
      reviewedBy: new Types.ObjectId(reviewerId),
      reviewedAt: new Date(),
      decisionNotes: options?.decisionNotes,
    };
    await user.save();

    void auditService.log({
      action: AuditAction.ACCOUNT_STATUS_CHANGED,
      actorId: reviewerId,
      targetId: userId,
      targetModel: 'User',
      metadata: {
        previousStatus: AccountStatus.PENDING_APPROVAL,
        newStatus: AccountStatus.ACTIVE,
        decision: 'APPROVED',
        decisionNotes: options?.decisionNotes,
      },
    });

    return toPublicUser(user, { includeApprovalInfo: true });
  }

  async rejectAccount(userId: string, reviewerId: string, reason: string): Promise<Record<string, unknown>> {
    if (userId === reviewerId) {
      throw new AppError(
        'Separation of Duties violation: an administrator cannot reject their own account.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    if (user.status !== AccountStatus.PENDING_APPROVAL) {
      throw new AppError(
        `Account cannot be rejected from status '${user.status}'.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    user.status = AccountStatus.REJECTED;
    user.approvalInfo = {
      reviewedBy: new Types.ObjectId(reviewerId),
      reviewedAt: new Date(),
      rejectionReason: reason,
    };
    await user.save();
    await this.revokeUserSessions(userId, 'ACCOUNT_REJECTED');

    void auditService.log({
      action: AuditAction.ACCOUNT_STATUS_CHANGED,
      actorId: reviewerId,
      targetId: userId,
      targetModel: 'User',
      metadata: {
        previousStatus: AccountStatus.PENDING_APPROVAL,
        newStatus: AccountStatus.REJECTED,
        decision: 'REJECTED',
        reason,
      },
    });

    return toPublicUser(user, { includeApprovalInfo: true });
  }

  async updateStatus(
    userId: string,
    actorId: string,
    status: AccountStatus,
    reason: string
  ): Promise<Record<string, unknown>> {
    if (userId === actorId) {
      throw new AppError(
        'Administrators cannot alter their own account status.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    const existing = await UserModel.findById(userId);
    if (!existing) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    const previousStatus = existing.status;
    if (
      status === AccountStatus.ACTIVE &&
      existing.role === UserRole.CUSTOMER &&
      !existing.isEmailVerified
    ) {
      throw new AppError(
        'The customer must verify their email before activation.',
        HttpStatus.CONFLICT,
        ErrorCode.CONFLICT
      );
    }
    existing.status = status;
    await existing.save();

    if (status !== AccountStatus.ACTIVE) {
      await this.revokeUserSessions(userId, `STATUS_${status}`);
    }

    void auditService.log({
      action: AuditAction.ACCOUNT_STATUS_CHANGED,
      actorId,
      targetId: userId,
      targetModel: 'User',
      metadata: { previousStatus, newStatus: status, reason },
    });

    return toPublicUser(existing, { includeApprovalInfo: true });
  }
}

export const userService = new UserService();
