import { UserRole } from '@/types';

/**
 * Check if a role is an admin role (ADMIN or SUPER_ADMIN)
 */
export function isAdminRole(role: UserRole | undefined): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN';
}

/**
 * Check if a role is super admin
 */
export function isSuperAdminRole(role: UserRole | undefined): boolean {
  return role === 'SUPER_ADMIN';
}

/**
 * Check if a role can manage admins (only SUPER_ADMIN)
 */
export function canManageAdmins(role: UserRole | undefined): boolean {
  return role === 'SUPER_ADMIN';
}

