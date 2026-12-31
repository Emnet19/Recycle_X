import { Request, Response, NextFunction } from 'express';
import { userService, ListUsersFilters } from './user.service';
import { ApiResponse } from '../../shared/utils/api-response';
import { AccountStatus } from './user.types';
import { UserRole } from '../../constants/roles.constant';

function extractListFilters(req: Request): ListUsersFilters {
  const query = req.query as Record<string, unknown>;
  return {
    page: Math.max(1, Number(query.page) || 1),
    limit: Math.min(100, Math.max(1, Number(query.limit) || 20)),
    status:
      typeof query.status === 'string' && Object.values(AccountStatus).includes(query.status as AccountStatus)
        ? (query.status as AccountStatus)
        : undefined,
    role:
      typeof query.role === 'string' && Object.values(UserRole).includes(query.role as UserRole)
        ? (query.role as UserRole)
        : undefined,
    search: typeof query.search === 'string' ? query.search : undefined,
  };
}

export class UserController {
  async getOwnProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await userService.getProfile(req.user!.id);
      ApiResponse.success(res, user);
    } catch (error) {
      next(error);
    }
  }

  async updateOwnProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await userService.updateProfile(req.user!.id, req.body);
      ApiResponse.success(res, updated, 'Profile updated successfully.');
    } catch (error) {
      next(error);
    }
  }

  async createAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const created = await userService.createManagedAccount(req.body, req.user!.id, {
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });
      ApiResponse.created(res, created, 'Account created successfully.');
    } catch (error) {
      next(error);
    }
  }

  async listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = extractListFilters(req);
      const result = await userService.listUsers(filters);
      ApiResponse.success(res, result.users, undefined, 200, {
        page: result.page,
        limit: filters.limit,
        total: result.total,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  }

  async getStats(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const stats = await userService.getStats();
      ApiResponse.success(res, stats);
    } catch (error) {
      next(error);
    }
  }

  async getUserDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await userService.getUserById(req.params.id);
      ApiResponse.success(res, user);
    } catch (error) {
      next(error);
    }
  }

  async listPendingApprovals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const filters = extractListFilters(req);
      const result = await userService.listUsers({
        ...filters,
        status: AccountStatus.PENDING_APPROVAL,
      });
      ApiResponse.success(res, result.users, undefined, 200, {
        page: result.page,
        limit: filters.limit,
        total: result.total,
        totalPages: result.totalPages,
      });
    } catch (error) {
      next(error);
    }
  }

  async approveAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const updated = await userService.approveAccount(req.params.id, req.user!.id, req.body);
      ApiResponse.success(res, updated, 'Account approved successfully.');
    } catch (error) {
      next(error);
    }
  }

  async rejectAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { reason } = req.body as { reason: string };
      const updated = await userService.rejectAccount(req.params.id, req.user!.id, reason);
      ApiResponse.success(res, updated, 'Account rejected successfully.');
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status, reason } = req.body as { status: AccountStatus; reason: string };
      const updated = await userService.updateStatus(id, req.user!.id, status, reason);
      ApiResponse.success(res, updated, 'User status updated successfully.');
    } catch (error) {
      next(error);
    }
  }
}

export const userController = new UserController();
