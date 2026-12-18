import { Types } from 'mongoose';
import {
  CollectionModel,
  ICollection,
  PickupStatus,
  PickupType,
  WasteCategory,
} from './collection.model';
import { UserModel } from '../users/user.model';
import { AccountStatus } from '../users/user.types';
import { UserRole } from '../../constants/roles.constant';
import { auditService } from '../audit/audit.service';
import { AuditAction } from '../audit/audit-log.model';
import { AppError } from '../../shared/errors/app-error';
import { HttpStatus } from '../../constants/http-status.constant';
import { ErrorCode } from '../../constants/error-codes.constant';
import {
  NotificationResourceType,
  NotificationType,
} from '../notifications/notification.model';
import { notificationService } from '../notifications/notification.service';

export interface CreatePickupDto {
  type?: PickupType;
  categories: WasteCategory[];
  estimatedWeightKg?: number;
  scheduledDate: string;
  address: {
    street: string;
    subcity: string;
    kebele?: string;
    coordinates?: { lat: number; lng: number };
  };
  notes?: string;
}

export interface ListPickupsOptions {
  page: number;
  limit: number;
  type?: PickupType;
  status?: PickupStatus;
  category?: WasteCategory;
  subcity?: string;
  search?: string;
  customerId?: string;
  collectorId?: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export interface PaginatedPickups {
  items: ICollection[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const STATUS_HISTORY_POPULATE = [
  { path: 'customerId', select: 'fullName phoneNumber' },
  { path: 'assignedCollectorId', select: 'fullName phoneNumber zoneOrSubcity' },
  { path: 'companyId', select: 'fullName companyName' },
];

const CANCELLABLE_BY_CUSTOMER: readonly PickupStatus[] = [
  PickupStatus.PENDING,
  PickupStatus.ASSIGNED,
  PickupStatus.ACCEPTED,
];

// Forward operational lifecycle a collector may drive on their own assignment.
const COLLECTOR_TRANSITIONS: Record<string, readonly PickupStatus[]> = {
  [PickupStatus.ASSIGNED]: [PickupStatus.ACCEPTED, PickupStatus.REJECTED],
  [PickupStatus.ACCEPTED]: [PickupStatus.IN_PROGRESS],
  [PickupStatus.IN_PROGRESS]: [PickupStatus.COMPLETED],
};

// Admin lifecycle. ASSIGNED is intentionally excluded here and handled by the
// assignment endpoint so that a pickup can never become ASSIGNED without a collector.
const ADMIN_TRANSITIONS: Record<string, readonly PickupStatus[]> = {
  [PickupStatus.PENDING]: [PickupStatus.CANCELLED, PickupStatus.REJECTED],
  [PickupStatus.ASSIGNED]: [PickupStatus.ACCEPTED, PickupStatus.REJECTED, PickupStatus.CANCELLED],
  [PickupStatus.ACCEPTED]: [PickupStatus.IN_PROGRESS, PickupStatus.REJECTED, PickupStatus.CANCELLED],
  [PickupStatus.IN_PROGRESS]: [PickupStatus.COMPLETED, PickupStatus.CANCELLED],
  [PickupStatus.REJECTED]: [PickupStatus.CANCELLED],
  [PickupStatus.COMPLETED]: [],
  [PickupStatus.CANCELLED]: [],
};

const STATUSES_REQUIRING_ASSIGNMENT: readonly PickupStatus[] = [
  PickupStatus.ACCEPTED,
  PickupStatus.IN_PROGRESS,
  PickupStatus.COMPLETED,
];

const COLLECTOR_ROLES: readonly UserRole[] = [
  UserRole.KEBELE_COLLECTOR,
  UserRole.COMMUNITY_COLLECTOR,
];

function toObjectId(id: string): Types.ObjectId {
  return new Types.ObjectId(id);
}

export class CollectionService {
  private pushHistory(
    pickup: ICollection,
    status: PickupStatus,
    actorId: string,
    note?: string
  ): void {
    if (!pickup.statusHistory) {
      pickup.statusHistory = [];
    }
    pickup.statusHistory.push({
      status,
      changedBy: toObjectId(actorId),
      changedAt: new Date(),
      ...(note ? { note } : {}),
    });
  }

  private async ensureActiveCollector(collectorId: string): Promise<void> {
    const collector = await UserModel.findById(collectorId).select('role status');
    if (!collector) {
      throw new AppError('Collector not found.', HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_ERROR);
    }
    if (!COLLECTOR_ROLES.includes(collector.role)) {
      throw new AppError(
        'Assigned user is not a collector.',
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR
      );
    }
    if (collector.status !== AccountStatus.ACTIVE) {
      throw new AppError(
        'Assigned collector account is not active.',
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR
      );
    }
  }

  private async ensureActiveCompany(companyId: string): Promise<void> {
    const company = await UserModel.findById(companyId).select('role status');
    if (!company) {
      throw new AppError('Company not found.', HttpStatus.BAD_REQUEST, ErrorCode.VALIDATION_ERROR);
    }
    if (company.role !== UserRole.COMPANY) {
      throw new AppError(
        'Provided companyId does not belong to a company account.',
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR
      );
    }
    if (company.status !== AccountStatus.ACTIVE) {
      throw new AppError(
        'Company account is not active.',
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR
      );
    }
  }

  private async notifyPickup(
    pickup: ICollection,
    recipients: readonly string[],
    type: NotificationType,
    title: string,
    message: string,
    dedupeKey: string
  ): Promise<void> {
    await notificationService.createForUsers(recipients, {
      type,
      title,
      message,
      relatedResourceId: pickup._id.toString(),
      relatedResourceType: NotificationResourceType.COLLECTION,
      dedupeKey,
    });
  }

  private async notifyStatusChange(
    pickup: ICollection,
    status: PickupStatus,
    recipients: readonly string[],
    dedupeKey: string
  ): Promise<void> {
    const notification = ({
      [PickupStatus.ACCEPTED]: {
        type: NotificationType.PICKUP_ACCEPTED,
        title: 'Pickup accepted',
        message: 'Your pickup request has been accepted by the collector.',
      },
      [PickupStatus.IN_PROGRESS]: {
        type: NotificationType.PICKUP_IN_PROGRESS,
        title: 'Pickup in progress',
        message: 'Your pickup request is now in progress.',
      },
      [PickupStatus.COMPLETED]: {
        type: NotificationType.PICKUP_COMPLETED,
        title: 'Pickup completed',
        message: 'Your pickup request has been completed successfully.',
      },
      [PickupStatus.CANCELLED]: {
        type: NotificationType.PICKUP_CANCELLED,
        title: 'Pickup cancelled',
        message: 'Your pickup request has been cancelled.',
      },
    } as Partial<Record<PickupStatus, { type: NotificationType; title: string; message: string }>>)[status];

    if (!notification) return;
    await this.notifyPickup(
      pickup,
      recipients,
      notification.type,
      notification.title,
      notification.message,
      dedupeKey
    );
  }

  async createPickup(customerId: string, dto: CreatePickupDto): Promise<ICollection> {
    const addressData = {
      street: dto.address.street,
      subcity: dto.address.subcity,
      ...(dto.address.kebele ? { kebele: dto.address.kebele } : {}),
      ...(dto.address.coordinates
        ? {
            coordinates: {
              type: 'Point',
              coordinates: [dto.address.coordinates.lng, dto.address.coordinates.lat] as [
                number,
                number
              ],
            },
          }
        : {}),
    };

    const pickup = await CollectionModel.create({
      customerId: toObjectId(customerId),
      type: dto.type ?? PickupType.SCHEDULED,
      categories: dto.categories,
      estimatedWeightKg: dto.estimatedWeightKg,
      scheduledDate: new Date(dto.scheduledDate),
      address: addressData,
      notes: dto.notes,
      status: PickupStatus.PENDING,
      statusHistory: [
        {
          status: PickupStatus.PENDING,
          changedBy: toObjectId(customerId),
          changedAt: new Date(),
          note: 'Pickup requested by customer.',
        },
      ],
    });

    void auditService.log({
      action: AuditAction.PICKUP_CREATED,
      actorId: customerId,
      targetId: pickup._id.toString(),
      targetModel: 'Collection',
      metadata: { type: pickup.type, categories: pickup.categories },
    });

    await this.notifyPickup(
      pickup,
      [customerId],
      NotificationType.PICKUP_CREATED,
      'Pickup request created',
      'Your pickup request has been submitted successfully.',
      `PICKUP_CREATED:${pickup._id.toString()}`
    );

    return pickup;
  }

  async listOwnPickups(customerId: string, options: ListPickupsOptions): Promise<PaginatedPickups> {
    const filter: Record<string, unknown> = { customerId: toObjectId(customerId) };
    if (options.status) filter.status = options.status;

    return this.runPaginatedQuery(filter, options);
  }

  async getOwnPickup(customerId: string, pickupId: string): Promise<ICollection> {
    const pickup = await CollectionModel.findOne({
      _id: toObjectId(pickupId),
      customerId: toObjectId(customerId),
    }).populate(STATUS_HISTORY_POPULATE);

    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return pickup;
  }

  async cancelOwnPickup(customerId: string, pickupId: string, note?: string): Promise<ICollection> {
    const pickup = await CollectionModel.findOne({
      _id: toObjectId(pickupId),
      customerId: toObjectId(customerId),
    });

    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    if (!CANCELLABLE_BY_CUSTOMER.includes(pickup.status)) {
      throw new AppError(
        `Pickup cannot be cancelled from status '${pickup.status}'.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    pickup.status = PickupStatus.CANCELLED;
    this.pushHistory(pickup, PickupStatus.CANCELLED, customerId, note ?? 'Cancelled by customer.');
    await pickup.save();

    void auditService.log({
      action: AuditAction.PICKUP_CANCELLED,
      actorId: customerId,
      targetId: pickupId,
      targetModel: 'Collection',
      ...(note ? { metadata: { note } } : {}),
    });

    const recipients = [customerId, pickup.assignedCollectorId?.toString()].filter(
      (value): value is string => Boolean(value)
    );
    await this.notifyStatusChange(
      pickup,
      PickupStatus.CANCELLED,
      recipients,
      `PICKUP_CANCELLED:${pickupId}`
    );

    return pickup;
  }

  async listAssignedPickups(
    collectorId: string,
    options: ListPickupsOptions
  ): Promise<PaginatedPickups> {
    const filter: Record<string, unknown> = { assignedCollectorId: toObjectId(collectorId) };
    if (options.status) filter.status = options.status;

    return this.runPaginatedQuery(filter, options);
  }

  async getAssignedPickup(collectorId: string, pickupId: string): Promise<ICollection> {
    const pickup = await CollectionModel.findOne({
      _id: toObjectId(pickupId),
      assignedCollectorId: toObjectId(collectorId),
    }).populate(STATUS_HISTORY_POPULATE);

    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return pickup;
  }

  /**
   * Pending pickups within the collector's explicitly authorized service area
   * (`User.zoneOrSubcity`). Collectors without an assigned zone see nothing.
   */
  async listAvailablePickups(
    collectorId: string,
    options: ListPickupsOptions
  ): Promise<PaginatedPickups> {
    const collector = await UserModel.findById(collectorId).select('zoneOrSubcity');
    const zone = collector?.zoneOrSubcity?.trim().toLowerCase();

    if (!zone) {
      return { items: [], total: 0, page: options.page, limit: options.limit, totalPages: 0 };
    }

    const pending = await CollectionModel.find({ status: PickupStatus.PENDING })
      .sort({ scheduledDate: 1 })
      .populate(STATUS_HISTORY_POPULATE);

    const filtered = pending.filter(
      (pickup) => pickup.address.subcity?.trim().toLowerCase() === zone
    );
    const total = filtered.length;
    const start = (options.page - 1) * options.limit;

    return {
      items: filtered.slice(start, start + options.limit),
      total,
      page: options.page,
      limit: options.limit,
      totalPages: Math.ceil(total / options.limit),
    };
  }

  async updateAssignedStatus(
    collectorId: string,
    pickupId: string,
    status: PickupStatus,
    options?: { actualWeightKg?: number; note?: string }
  ): Promise<ICollection> {
    const pickup = await CollectionModel.findOne({
      _id: toObjectId(pickupId),
      assignedCollectorId: toObjectId(collectorId),
    });

    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    const allowed = COLLECTOR_TRANSITIONS[pickup.status] ?? [];
    if (!allowed.includes(status)) {
      throw new AppError(
        `Invalid status transition from '${pickup.status}' to '${status}'.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    pickup.status = status;
    if (status === PickupStatus.COMPLETED) {
      pickup.completedAt = new Date();
      if (options?.actualWeightKg !== undefined) {
        pickup.actualWeightKg = options.actualWeightKg;
      }
    }
    if (status === PickupStatus.REJECTED) {
      // Release the assignment so an administrator can reassign.
      pickup.assignedCollectorId = undefined;
    }
    this.pushHistory(pickup, status, collectorId, options?.note);
    await pickup.save();

    const action =
      status === PickupStatus.COMPLETED
        ? AuditAction.PICKUP_COMPLETED
        : status === PickupStatus.ACCEPTED
          ? AuditAction.PICKUP_ACCEPTED
          : status === PickupStatus.REJECTED
            ? AuditAction.PICKUP_REJECTED
            : AuditAction.PICKUP_STATUS_CHANGED;

    void auditService.log({
      action,
      actorId: collectorId,
      targetId: pickupId,
      targetModel: 'Collection',
      metadata: { status, ...(options?.actualWeightKg !== undefined && { actualWeightKg: options.actualWeightKg }) },
    });

    if (
      status === PickupStatus.ACCEPTED ||
      status === PickupStatus.IN_PROGRESS ||
      status === PickupStatus.COMPLETED
    ) {
      await this.notifyStatusChange(
        pickup,
        status,
        [pickup.customerId.toString()],
        `PICKUP_${status}:${pickupId}`
      );
    }

    return pickup;
  }

  async adminListPickups(options: ListPickupsOptions): Promise<PaginatedPickups> {
    const filter: Record<string, unknown> = {};
    if (options.type) filter.type = options.type;
    if (options.status) filter.status = options.status;
    if (options.category) filter.categories = options.category;
    if (options.subcity) filter['address.subcity'] = options.subcity;
    if (options.customerId) filter.customerId = toObjectId(options.customerId);
    if (options.collectorId) filter.assignedCollectorId = toObjectId(options.collectorId);
    if (options.search && options.search.trim()) {
      const pattern = new RegExp(escapeRegex(options.search.trim()), 'i');
      filter.$or = [
        { 'address.street': pattern },
        { 'address.subcity': pattern },
        { 'address.kebele': pattern },
        { notes: pattern },
      ];
    }

    return this.runPaginatedQuery(filter, options);
  }

  async getStats(): Promise<{
    totalPickups: number;
    byStatus: Record<PickupStatus, number>;
    byType: Record<PickupType, number>;
  }> {
    const [totalPickups, statusEntries, typeEntries] = await Promise.all([
      CollectionModel.countDocuments(),
      Promise.all(
        Object.values(PickupStatus).map(
          async (status) => [status, await CollectionModel.countDocuments({ status })] as const
        )
      ),
      Promise.all(
        Object.values(PickupType).map(
          async (type) => [type, await CollectionModel.countDocuments({ type })] as const
        )
      ),
    ]);

    return {
      totalPickups,
      byStatus: Object.fromEntries(statusEntries) as Record<PickupStatus, number>,
      byType: Object.fromEntries(typeEntries) as Record<PickupType, number>,
    };
  }

  async adminGetPickup(pickupId: string): Promise<ICollection> {
    const pickup = await CollectionModel.findById(toObjectId(pickupId)).populate(
      STATUS_HISTORY_POPULATE
    );
    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return pickup;
  }

  async assignCollector(
    adminId: string,
    pickupId: string,
    dto: { collectorId: string; companyId?: string; note?: string }
  ): Promise<ICollection> {
    const pickup = await CollectionModel.findById(toObjectId(pickupId));
    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    const assignable: readonly PickupStatus[] = [
      PickupStatus.PENDING,
      PickupStatus.ASSIGNED,
      PickupStatus.REJECTED,
    ];
    if (!assignable.includes(pickup.status)) {
      throw new AppError(
        `A pickup in status '${pickup.status}' cannot be assigned.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    await this.ensureActiveCollector(dto.collectorId);
    if (dto.companyId) {
      await this.ensureActiveCompany(dto.companyId);
    }

    const currentCompanyId = pickup.companyId?.toString();
    const targetCompanyId = dto.companyId ?? currentCompanyId;
    if (
      pickup.status === PickupStatus.ASSIGNED &&
      pickup.assignedCollectorId?.toString() === dto.collectorId &&
      currentCompanyId === targetCompanyId
    ) {
      return pickup;
    }

    pickup.assignedCollectorId = toObjectId(dto.collectorId);
    if (dto.companyId) {
      pickup.companyId = toObjectId(dto.companyId);
    }
    pickup.status = PickupStatus.ASSIGNED;
    this.pushHistory(
      pickup,
      PickupStatus.ASSIGNED,
      adminId,
      dto.note ?? `Assigned to collector ${dto.collectorId}.`
    );
    await pickup.save();

    void auditService.log({
      action: AuditAction.PICKUP_ASSIGNED,
      actorId: adminId,
      targetId: pickupId,
      targetModel: 'Collection',
      metadata: {
        collectorId: dto.collectorId,
        ...(dto.companyId && { companyId: dto.companyId }),
      },
    });

    await this.notifyPickup(
      pickup,
      [pickup.customerId.toString(), dto.collectorId],
      NotificationType.PICKUP_ASSIGNED,
      'Pickup assigned',
      'A collector has been assigned to your pickup request.',
      `PICKUP_ASSIGNED:${pickupId}:${dto.collectorId}`
    );

    return pickup;
  }

  async adminUpdateStatus(
    adminId: string,
    pickupId: string,
    status: PickupStatus,
    options?: { actualWeightKg?: number; note?: string }
  ): Promise<ICollection> {
    const pickup = await CollectionModel.findById(toObjectId(pickupId));
    if (!pickup) {
      throw new AppError('Pickup request not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }

    if (status === PickupStatus.ASSIGNED) {
      throw new AppError(
        'Use the assignment endpoint to assign or reassign a collector.',
        HttpStatus.BAD_REQUEST,
        ErrorCode.VALIDATION_ERROR
      );
    }

    const allowed = ADMIN_TRANSITIONS[pickup.status] ?? [];
    if (!allowed.includes(status)) {
      throw new AppError(
        `Invalid status transition from '${pickup.status}' to '${status}'.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    if (STATUSES_REQUIRING_ASSIGNMENT.includes(status) && !pickup.assignedCollectorId) {
      throw new AppError(
        `Status '${status}' requires an assigned collector.`,
        HttpStatus.BAD_REQUEST,
        ErrorCode.CONFLICT
      );
    }

    pickup.status = status;
    if (status === PickupStatus.COMPLETED) {
      pickup.completedAt = new Date();
      if (options?.actualWeightKg !== undefined) {
        pickup.actualWeightKg = options.actualWeightKg;
      }
    }
    this.pushHistory(pickup, status, adminId, options?.note);
    await pickup.save();

    void auditService.log({
      action:
        status === PickupStatus.COMPLETED
          ? AuditAction.PICKUP_COMPLETED
          : status === PickupStatus.CANCELLED
            ? AuditAction.PICKUP_CANCELLED
            : AuditAction.PICKUP_STATUS_CHANGED,
      actorId: adminId,
      targetId: pickupId,
      targetModel: 'Collection',
      metadata: { status },
    });

    if (
      status === PickupStatus.ACCEPTED ||
      status === PickupStatus.IN_PROGRESS ||
      status === PickupStatus.COMPLETED ||
      status === PickupStatus.CANCELLED
    ) {
      const recipients = [pickup.customerId.toString(), pickup.assignedCollectorId?.toString()].filter(
        (value): value is string => Boolean(value)
      );
      await this.notifyStatusChange(pickup, status, recipients, `PICKUP_${status}:${pickupId}`);
    }

    return pickup;
  }

  private async runPaginatedQuery(
    filter: Record<string, unknown>,
    options: ListPickupsOptions
  ): Promise<PaginatedPickups> {
    const skip = (options.page - 1) * options.limit;
    const [items, total] = await Promise.all([
      CollectionModel.find(filter)
        .sort({ scheduledDate: -1 })
        .skip(skip)
        .limit(options.limit)
        .populate(STATUS_HISTORY_POPULATE),
      CollectionModel.countDocuments(filter),
    ]);

    return {
      items,
      total,
      page: options.page,
      limit: options.limit,
      totalPages: Math.ceil(total / options.limit),
    };
  }
}

export const collectionService = new CollectionService();
