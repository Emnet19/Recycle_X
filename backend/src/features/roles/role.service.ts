import { Types } from 'mongoose';
import { RoleModel, IRole } from './role.model';
import { RoleChangeRequestModel, IRoleChangeRequest, RoleChangeStatus } from './role-change-request.model';
import { UserModel } from '../users/user.model';
import { RefreshSessionModel } from '../auth/refresh-session.model';
import { auditService } from '../audit/audit.service';
import { AuditAction } from '../audit/audit-log.model';
import { UserRole } from '../../constants/roles.constant';
import { Permission } from '../../constants/permissions.constant';
import { AppError } from '../../shared/errors/app-error';
import { HttpStatus } from '../../constants/http-status.constant';
import { ErrorCode } from '../../constants/error-codes.constant';

const DEFAULT_ROLE_DEFINITIONS: Array<{
  name: UserRole;
  description: string;
  permissions: Permission[];
}> = [
  {
    name: UserRole.CUSTOMER,
    description: 'Residential or commercial waste generator.',
    permissions: [
      Permission.AUTH_LOGIN,
      Permission.AUTH_REGISTER,
      Permission.PROFILE_READ_OWN,
      Permission.PROFILE_UPDATE_OWN,
      Permission.PICKUP_CREATE,
      Permission.PICKUP_READ_OWN,
      Permission.WALLET_READ_OWN,
      Permission.WALLET_TRANSACT,
    ],
  },
  {
    name: UserRole.KEBELE_COLLECTOR,
    description: 'Municipal Kebele sanitation worker assigned to a zone.',
    permissions: [
      Permission.AUTH_LOGIN,
      Permission.AUTH_REGISTER,
      Permission.PROFILE_READ_OWN,
      Permission.PROFILE_UPDATE_OWN,
      Permission.PICKUP_READ_ASSIGNED,
      Permission.PICKUP_STATUS_UPDATE,
      Permission.PICKUP_COMPLETE,
      Permission.WALLET_READ_OWN,
    ],
  },
  {
    name: UserRole.COMMUNITY_COLLECTOR,
    description: 'Community-based drop-off center or youth cooperative collector.',
    permissions: [
      Permission.AUTH_LOGIN,
      Permission.AUTH_REGISTER,
      Permission.PROFILE_READ_OWN,
      Permission.PROFILE_UPDATE_OWN,
      Permission.PICKUP_READ_ASSIGNED,
      Permission.PICKUP_STATUS_UPDATE,
      Permission.PICKUP_COMPLETE,
      Permission.WALLET_READ_OWN,
    ],
  },
  {
    name: UserRole.COMPANY,
    description: 'Licensed recycling plant or industrial bulk buyer.',
    permissions: [
      Permission.AUTH_LOGIN,
      Permission.AUTH_REGISTER,
      Permission.PROFILE_READ_OWN,
      Permission.PROFILE_UPDATE_OWN,
      Permission.COMPANY_PROFILE_MANAGE,
      Permission.COMPANY_MATERIALS_MANAGE,
      Permission.COMPANY_BATCHES_MANAGE,
    ],
  },
  {
    name: UserRole.ADMIN,
    description: 'System administrator overseeing approvals, RBAC, and audit logs.',
    permissions: Object.values(Permission),
  },
];

export class RoleService {
  async seedDefaultRoles(): Promise<void> {
    await Promise.all(
      DEFAULT_ROLE_DEFINITIONS.map((roleDef) =>
        RoleModel.updateOne(
          { name: roleDef.name },
          {
            $setOnInsert: {
              name: roleDef.name,
              description: roleDef.description,
              permissions: roleDef.permissions,
              isSystem: true,
            },
          },
          { upsert: true }
        )
      )
    );
  }

  async listRoles(): Promise<IRole[]> {
    return RoleModel.find().sort({ name: 1 });
  }

  async createChangeRequest(
    requesterId: string,
    targetUserId: string,
    requestedRole: UserRole,
    justification: string
  ): Promise<IRoleChangeRequest> {
    const targetUser = await UserModel.findById(targetUserId).select('role email');
    if (!targetUser) {
      throw new AppError('Target user not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    if (targetUser.role === requestedRole) {
      throw new AppError('User already has this role.', HttpStatus.BAD_REQUEST, ErrorCode.CONFLICT);
    }

    const request = await RoleChangeRequestModel.create({
      targetUserId,
      requesterId,
      currentRole: targetUser.role,
      requestedRole,
      justification,
      status: RoleChangeStatus.PENDING,
    });

    void auditService.log({
      action: AuditAction.ROLE_CHANGE_REQUESTED,
      actorId: requesterId,
      targetId: targetUserId,
      targetModel: 'User',
      metadata: {
        requestId: request._id.toString(),
        currentRole: targetUser.role,
        requestedRole,
      },
    });

    return request;
  }

  async reviewChangeRequest(
    requestId: string,
    reviewerId: string,
    approved: boolean,
    reviewNotes: string
  ): Promise<IRoleChangeRequest> {
    const request = await RoleChangeRequestModel.findById(requestId);
    if (!request) {
      throw new AppError('Role change request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    if (request.status !== RoleChangeStatus.PENDING) {
      throw new AppError('Request has already been processed.', HttpStatus.BAD_REQUEST, ErrorCode.CONFLICT);
    }

    // Separation of Duties: neither the requester nor the target user may approve the request
    if (request.requesterId.toString() === reviewerId || request.targetUserId.toString() === reviewerId) {
      throw new AppError(
        'Separation of Duties violation: a user cannot review or approve their own role change request.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    request.status = approved ? RoleChangeStatus.APPROVED : RoleChangeStatus.REJECTED;
    request.reviewedBy = new Types.ObjectId(reviewerId);
    request.reviewedAt = new Date();
    request.reviewNotes = reviewNotes;
    await request.save();

    if (approved) {
      await Promise.all([
        UserModel.findByIdAndUpdate(request.targetUserId, {
          $set: { role: request.requestedRole },
          $inc: { tokenVersion: 1 },
        }),
        RefreshSessionModel.updateMany(
          { userId: request.targetUserId, revokedAt: null },
          { $set: { revokedAt: new Date(), revokedReason: 'ROLE_CHANGED' } }
        ),
      ]);

      void auditService.log({
        action: AuditAction.ROLE_CHANGED,
        actorId: reviewerId,
        targetId: request.targetUserId.toString(),
        targetModel: 'User',
        metadata: {
          from: request.currentRole,
          to: request.requestedRole,
          requestId,
        },
      });
    }

    void auditService.log({
      action: approved ? AuditAction.ROLE_CHANGE_APPROVED : AuditAction.ROLE_CHANGE_REJECTED,
      actorId: reviewerId,
      targetId: requestId,
      targetModel: 'RoleChangeRequest',
      metadata: { reviewNotes },
    });

    return request;
  }
}

export const roleService = new RoleService();
