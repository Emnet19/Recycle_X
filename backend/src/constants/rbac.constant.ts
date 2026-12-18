import { UserRole } from './roles.constant';
import { Permission } from './permissions.constant';

/**
 * Centralized Role-Based Access Control (RBAC) permission matrix.
 *
 * This is the single source of truth used by both the authorization middleware
 * and the role seeding service. Keeping it in one place prevents permission
 * drift between enforcement and documentation.
 */
export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  [UserRole.CUSTOMER]: [
    Permission.AUTH_LOGIN,
    Permission.AUTH_REGISTER,
    Permission.PROFILE_READ_OWN,
    Permission.PROFILE_UPDATE_OWN,
    Permission.NOTIFICATION_READ_OWN,
    Permission.NOTIFICATION_MANAGE_OWN,
    Permission.NOTIFICATION_PREFERENCES_MANAGE,
    Permission.NOTIFICATION_DEVICE_MANAGE,
    Permission.PICKUP_CREATE,
    Permission.PICKUP_READ_OWN,
    Permission.PICKUP_CANCEL_OWN,
  ],

  [UserRole.KEBELE_COLLECTOR]: [
    Permission.AUTH_LOGIN,
    Permission.AUTH_REGISTER,
    Permission.PROFILE_READ_OWN,
    Permission.PROFILE_UPDATE_OWN,
    Permission.NOTIFICATION_READ_OWN,
    Permission.NOTIFICATION_MANAGE_OWN,
    Permission.NOTIFICATION_PREFERENCES_MANAGE,
    Permission.NOTIFICATION_DEVICE_MANAGE,
    Permission.PICKUP_READ_ASSIGNED,
    Permission.PICKUP_STATUS_UPDATE,
    Permission.PICKUP_COMPLETE,
  ],

  [UserRole.COMMUNITY_COLLECTOR]: [
    Permission.AUTH_LOGIN,
    Permission.AUTH_REGISTER,
    Permission.PROFILE_READ_OWN,
    Permission.PROFILE_UPDATE_OWN,
    Permission.NOTIFICATION_READ_OWN,
    Permission.NOTIFICATION_MANAGE_OWN,
    Permission.NOTIFICATION_PREFERENCES_MANAGE,
    Permission.NOTIFICATION_DEVICE_MANAGE,
    Permission.PICKUP_READ_ASSIGNED,
    Permission.PICKUP_STATUS_UPDATE,
    Permission.PICKUP_COMPLETE,
  ],

  [UserRole.COMPANY]: [
    Permission.AUTH_LOGIN,
    Permission.AUTH_REGISTER,
    Permission.PROFILE_READ_OWN,
    Permission.PROFILE_UPDATE_OWN,
    Permission.NOTIFICATION_READ_OWN,
    Permission.NOTIFICATION_MANAGE_OWN,
    Permission.NOTIFICATION_PREFERENCES_MANAGE,
    Permission.NOTIFICATION_DEVICE_MANAGE,
    Permission.COMPANY_PROFILE_MANAGE,
    Permission.COMPANY_COLLECTIONS_VIEW,
  ],

  // Administrators hold the complete permission set.
  [UserRole.ADMIN]: Object.values(Permission),
};

export function getRolePermissions(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return getRolePermissions(role).includes(permission);
}

export function hasAnyPermission(role: UserRole, permissions: readonly Permission[]): boolean {
  return permissions.some((permission) => hasPermission(role, permission));
}

export function hasAllPermissions(role: UserRole, permissions: readonly Permission[]): boolean {
  return permissions.every((permission) => hasPermission(role, permission));
}
