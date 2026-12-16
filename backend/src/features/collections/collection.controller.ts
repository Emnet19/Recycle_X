import { Request, Response, NextFunction } from 'express';
import { collectionService, ListPickupsOptions } from './collection.service';
import { PickupStatus, PickupType, WasteCategory } from './collection.model';
import { ApiResponse } from '../../shared/utils/api-response';

function extractListOptions(req: Request): ListPickupsOptions {
  const query = req.query as Record<string, unknown>;
  return {
    page: Number(query.page) || 1,
    limit: Number(query.limit) || 20,
    type: query.type as PickupType | undefined,
    status: query.status as PickupStatus | undefined,
    category: query.category as WasteCategory | undefined,
    subcity: typeof query.subcity === 'string' ? query.subcity : undefined,
    search: typeof query.search === 'string' ? query.search : undefined,
    customerId: typeof query.customerId === 'string' ? query.customerId : undefined,
    collectorId: typeof query.collectorId === 'string' ? query.collectorId : undefined,
  };
}

function sendPaginated(
  res: Response,
  result: { items: unknown[]; total: number; page: number; limit: number; totalPages: number },
  message?: string
): void {
  ApiResponse.success(res, result.items, message, undefined, {
    page: result.page,
    limit: result.limit,
    total: result.total,
    totalPages: result.totalPages,
  });
}

export class CollectionController {
  async createPickup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pickup = await collectionService.createPickup(req.user!.id, req.body);
      ApiResponse.created(res, pickup, 'Pickup request submitted successfully.');
    } catch (error) {
      next(error);
    }
  }

  async listOwnPickups(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await collectionService.listOwnPickups(req.user!.id, extractListOptions(req));
      sendPaginated(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getOwnPickup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pickup = await collectionService.getOwnPickup(req.user!.id, req.params.id);
      ApiResponse.success(res, pickup);
    } catch (error) {
      next(error);
    }
  }

  async cancelOwnPickup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { note } = req.body as { note?: string };
      const pickup = await collectionService.cancelOwnPickup(req.user!.id, req.params.id, note);
      ApiResponse.success(res, pickup, 'Pickup request cancelled.');
    } catch (error) {
      next(error);
    }
  }

  async listAssignedPickups(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await collectionService.listAssignedPickups(
        req.user!.id,
        extractListOptions(req)
      );
      sendPaginated(res, result);
    } catch (error) {
      next(error);
    }
  }

  async listAvailablePickups(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await collectionService.listAvailablePickups(
        req.user!.id,
        extractListOptions(req)
      );
      sendPaginated(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getAssignedPickup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pickup = await collectionService.getAssignedPickup(req.user!.id, req.params.id);
      ApiResponse.success(res, pickup);
    } catch (error) {
      next(error);
    }
  }

  async updateAssignedStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status, actualWeightKg, note } = req.body as {
        status: PickupStatus;
        actualWeightKg?: number;
        note?: string;
      };
      const pickup = await collectionService.updateAssignedStatus(req.user!.id, req.params.id, status, {
        actualWeightKg,
        note,
      });
      ApiResponse.success(res, pickup, 'Pickup status updated.');
    } catch (error) {
      next(error);
    }
  }

  async adminListPickups(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await collectionService.adminListPickups(extractListOptions(req));
      sendPaginated(res, result);
    } catch (error) {
      next(error);
    }
  }

  async adminGetStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await collectionService.getStats();
      ApiResponse.success(res, stats);
    } catch (error) {
      next(error);
    }
  }

  async adminGetPickup(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const pickup = await collectionService.adminGetPickup(req.params.id);
      ApiResponse.success(res, pickup);
    } catch (error) {
      next(error);
    }
  }

  async assignCollector(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { collectorId, companyId, note } = req.body as {
        collectorId: string;
        companyId?: string;
        note?: string;
      };
      const pickup = await collectionService.assignCollector(req.user!.id, req.params.id, {
        collectorId,
        companyId,
        note,
      });
      ApiResponse.success(res, pickup, 'Collector assigned successfully.');
    } catch (error) {
      next(error);
    }
  }

  async adminUpdateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status, actualWeightKg, note } = req.body as {
        status: PickupStatus;
        actualWeightKg?: number;
        note?: string;
      };
      const pickup = await collectionService.adminUpdateStatus(req.user!.id, req.params.id, status, {
        actualWeightKg,
        note,
      });
      ApiResponse.success(res, pickup, 'Pickup status updated.');
    } catch (error) {
      next(error);
    }
  }
}

export const collectionController = new CollectionController();
