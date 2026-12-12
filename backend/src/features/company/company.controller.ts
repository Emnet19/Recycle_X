import { Request, Response, NextFunction } from 'express';
import { companyService } from './company.service';
import { PickupStatus } from '../collections/collection.model';
import { ApiResponse } from '../../shared/utils/api-response';

function extractListOptions(req: Request): { page: number; limit: number; status?: PickupStatus } {
  const query = req.query as Record<string, unknown>;
  return {
    page: Number(query.page) || 1,
    limit: Number(query.limit) || 20,
    status: query.status as PickupStatus | undefined,
  };
}

export class CompanyController {
  async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const profile = await companyService.getProfile(req.user!.id);
      ApiResponse.success(res, profile);
    } catch (error) {
      next(error);
    }
  }

  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await companyService.updateProfile(req.user!.id, req.body);
      ApiResponse.success(res, updated, 'Company profile updated.');
    } catch (error) {
      next(error);
    }
  }

  async listCollections(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await companyService.listCollections(req.user!.id, extractListOptions(req));
      ApiResponse.success(res, result.items, undefined, undefined, {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  }

  async getCollection(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const collection = await companyService.getCollection(req.user!.id, req.params.id);
      ApiResponse.success(res, collection);
    } catch (error) {
      next(error);
    }
  }
}

export const companyController = new CompanyController();
