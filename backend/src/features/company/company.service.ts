import { Types } from 'mongoose';
import { UserModel } from '../users/user.model';
import { IUser } from '../users/user.types';
import { CollectionModel, ICollection, PickupStatus } from '../collections/collection.model';
import { AppError } from '../../shared/errors/app-error';
import { HttpStatus } from '../../constants/http-status.constant';
import { ErrorCode } from '../../constants/error-codes.constant';
import { auditService } from '../audit/audit.service';
import { AuditAction } from '../audit/audit-log.model';

export interface UpdateCompanyProfileDto {
  fullName?: string;
  companyName?: string;
  registrationNumber?: string;
  phoneNumber?: string;
  zoneOrSubcity?: string;
}

export interface ListCompanyCollectionsOptions {
  page: number;
  limit: number;
  status?: PickupStatus;
}

export interface PaginatedCollections {
  items: ICollection[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function toPublicCompany(user: IUser): Record<string, unknown> {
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
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

const COLLECTION_POPULATE = [
  { path: 'customerId', select: 'fullName phoneNumber' },
  { path: 'assignedCollectorId', select: 'fullName phoneNumber' },
];

export class CompanyService {
  async getProfile(companyId: string): Promise<Record<string, unknown>> {
    const company = await UserModel.findById(companyId);
    if (!company) {
      throw new AppError('Company not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return toPublicCompany(company);
  }

  async updateProfile(
    companyId: string,
    dto: UpdateCompanyProfileDto
  ): Promise<Record<string, unknown>> {
    const allowedUpdates: Record<string, unknown> = {};
    if (dto.fullName !== undefined) allowedUpdates.fullName = dto.fullName.trim();
    if (dto.companyName !== undefined) allowedUpdates.companyName = dto.companyName.trim();
    if (dto.registrationNumber !== undefined)
      allowedUpdates.registrationNumber = dto.registrationNumber.trim();
    if (dto.phoneNumber !== undefined) allowedUpdates.phoneNumber = dto.phoneNumber;
    if (dto.zoneOrSubcity !== undefined) allowedUpdates.zoneOrSubcity = dto.zoneOrSubcity.trim();

    const company = await UserModel.findByIdAndUpdate(
      companyId,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    );
    if (!company) {
      throw new AppError('Company not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    void auditService.log({
      action: AuditAction.PROFILE_UPDATED,
      actorId: companyId,
      targetId: companyId,
      targetModel: 'User',
      metadata: { fieldsUpdated: Object.keys(allowedUpdates), profileType: 'COMPANY' },
      success: true,
    });
    return toPublicCompany(company);
  }

  async listCollections(
    companyId: string,
    options: ListCompanyCollectionsOptions
  ): Promise<PaginatedCollections> {
    const filter: Record<string, unknown> = { companyId: new Types.ObjectId(companyId) };
    if (options.status) filter.status = options.status;

    const skip = (options.page - 1) * options.limit;
    const [items, total] = await Promise.all([
      CollectionModel.find(filter)
        .sort({ scheduledDate: -1 })
        .skip(skip)
        .limit(options.limit)
        .populate(COLLECTION_POPULATE),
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

  async getCollection(companyId: string, collectionId: string): Promise<ICollection> {
    // Ownership filter: a company can only ever resolve records linked to itself.
    const collection = await CollectionModel.findOne({
      _id: new Types.ObjectId(collectionId),
      companyId: new Types.ObjectId(companyId),
    }).populate(COLLECTION_POPULATE);

    if (!collection) {
      throw new AppError('Collection record not found.', HttpStatus.NOT_FOUND, ErrorCode.NOT_FOUND);
    }
    return collection;
  }
}

export const companyService = new CompanyService();
