import { Types } from 'mongoose';
import { UserModel } from './user.model';
import { IUser, UserProfileDto, AccountStatus } from './user.types';
import { RefreshSessionModel } from '../auth/refresh-session.model';
import { auditService } from '../audit/audit.service';
import { AuditAction } from '../audit/audit-log.model';
import { AppError } from '../../shared/errors/app-error';
import { HttpStatus } from '../../constants/http-status.constant';
import { ErrorCode } from '../../constants/error-codes.constant';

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

  async getProfile(userId: string): Promise<IUser> {
    const user = await UserModel.findById(userId).select('-passwordHash');
    if (!user) {
      throw new AppError('User not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return user;
  }

  async updateProfile(userId: string, dto: UserProfileDto): Promise<IUser> {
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

    return user;
  }

  async listUsers(
    page = 1,
    limit = 20,
    statusFilter?: AccountStatus
  ): Promise<{ users: IUser[]; total: number; page: number; totalPages: number }> {
    const skip = (page - 1) * limit;
    const query = statusFilter ? { status: statusFilter } : {};
    const [users, total] = await Promise.all([
      UserModel.find(query).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit),
      UserModel.countDocuments(query),
    ]);
    return { users, total, page, totalPages: Math.ceil(total / limit) };
  }

  async approveAccount(
    userId: string,
    reviewerId: string,
    options?: { decisionNotes?: string; zoneOrSubcity?: string }
  ): Promise<IUser> {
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

    return user;
  }

  async rejectAccount(userId: string, reviewerId: string, reason: string): Promise<IUser> {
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

    return user;
  }

  async updateStatus(userId: string, actorId: string, status: AccountStatus, reason: string): Promise<IUser> {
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

    return existing;
  }
}

export const userService = new UserService();
