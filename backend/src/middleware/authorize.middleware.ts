import { Request, Response, NextFunction } from 'express';
import { UserRole } from '../constants/roles.constant';
import { Permission } from '../constants/permissions.constant';
import { hasAllPermissions } from '../constants/rbac.constant';
import { AppError } from '../shared/errors/app-error';
import { HttpStatus } from '../constants/http-status.constant';
import { ErrorCode } from '../constants/error-codes.constant';

function requireAuthenticatedUser(req: Request): void {
  if (!req.user) {
    throw new AppError('Authentication required.', HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED);
  }
}

/**
 * Role-based guard. Kept for the Day 1 endpoints; new endpoints should prefer
 * the finer-grained `authorizePermissions` guard.
 */
export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    requireAuthenticatedUser(req);

    if (!allowedRoles.includes(req.user!.role)) {
      throw new AppError(
        `Access denied. Role '${req.user!.role}' lacks permission for this action.`,
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    next();
  };
}

/**
 * Permission-based guard backed by the centralized RBAC matrix.
 * The route declares the required permission(s); the guard resolves them
 * against the *fresh* database role held in `req.user` (set by `authenticate`).
 */
export function authorizePermissions(...requiredPermissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    requireAuthenticatedUser(req);

    if (!hasAllPermissions(req.user!.role, requiredPermissions)) {
      throw new AppError(
        'Access denied. You do not have permission to perform this action.',
        HttpStatus.FORBIDDEN,
        ErrorCode.FORBIDDEN
      );
    }

    next();
  };
}
