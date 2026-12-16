import { AuditLogModel, AuditAction, IAuditLog } from './audit-log.model';
import { logger } from '../../config/logger.config';

export class AuditService {
  async log(params: {
    action: AuditAction;
    actorId?: string;
    targetId?: string;
    targetModel?: string;
    ipAddress?: string;
    userAgent?: string;
    success?: boolean;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await AuditLogModel.create(params);
    } catch (error) {
      // Audit failures must never crash the main request flow
      logger.error('Failed to write audit log:', error);
    }
  }

  async listLogs(
    page = 1,
    limit = 50,
    filters: { action?: string; success?: boolean } = {}
  ): Promise<{ logs: IAuditLog[]; total: number }> {
    const safePage = Math.max(1, Math.floor(page));
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
    const skip = (safePage - 1) * safeLimit;
    const query: Record<string, unknown> = {};
    if (filters.action) query.action = filters.action;
    if (filters.success !== undefined) query.success = filters.success;

    const [logs, total] = await Promise.all([
      AuditLogModel.find(query)
        .populate('actorId', 'fullName email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit),
      AuditLogModel.countDocuments(query),
    ]);
    return { logs, total };
  }

  async listUserActivity(userId: string, limit = 30): Promise<IAuditLog[]> {
    const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
    return AuditLogModel.find({
      $or: [{ actorId: userId }, { targetId: userId }],
    })
      .sort({ createdAt: -1 })
      .limit(safeLimit);
  }
}

export const auditService = new AuditService();
