/**
 * rbacService.ts
 * ──────────────
 * Role-Based Access Control (RBAC) engine for the Smart Task Escalation Engine.
 *
 * Permission matrix:
 *
 * | Permission           | admin | manager | engineer | viewer |
 * |----------------------|-------|---------|----------|--------|
 * | task:read            |  ✓    |   ✓     |    ✓     |   ✓    |
 * | task:write           |  ✓    |   ✓     |    ✓     |        |
 * | task:delete          |  ✓    |   ✓     |          |        |
 * | escalation:create    |  ✓    |   ✓     |    ✓     |        |
 * | escalation:read      |  ✓    |   ✓     |    ✓     |   ✓    |
 * | escalation:update    |  ✓    |   ✓     |          |        |
 * | escalation:delete    |  ✓    |          |          |        |
 * | notification:send    |  ✓    |   ✓     |          |        |
 * | audit:read           |  ✓    |   ✓     |          |        |
 * | user:manage          |  ✓    |          |          |        |
 */

import type { Role, Permission, User } from '../../types/index.js';

// ─── Permission Matrix ────────────────────────────────────────────────────────

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  admin: [
    'task:read',
    'task:write',
    'task:delete',
    'escalation:create',
    'escalation:read',
    'escalation:update',
    'escalation:delete',
    'notification:send',
    'audit:read',
    'user:manage',
  ],
  manager: [
    'task:read',
    'task:write',
    'task:delete',
    'escalation:create',
    'escalation:read',
    'escalation:update',
    'notification:send',
    'audit:read',
  ],
  engineer: [
    'task:read',
    'task:write',
    'escalation:create',
    'escalation:read',
  ],
  viewer: [
    'task:read',
    'escalation:read',
  ],
};

export class RbacService {
  /**
   * Checks whether a role has a specific permission.
   *
   * @param role       - The role to check
   * @param permission - The permission required
   * @returns          true if allowed, false otherwise
   */
  hasPermission(role: Role, permission: Permission): boolean {
    return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
  }

  /**
   * Asserts that a user has the required permission.
   * Throws an Error if access is denied (mimics a 403 Forbidden response).
   *
   * @param user       - The authenticated user
   * @param permission - The required permission
   */
  assertPermission(user: User, permission: Permission): void {
    if (!this.hasPermission(user.role, permission)) {
      throw new Error(
        `Access denied: user "${user.id}" with role "${user.role}" does not have permission "${permission}".`
      );
    }
  }

  /**
   * Returns the full list of permissions for a role.
   *
   * @param role - The role to inspect
   * @returns    Array of Permission strings
   */
  getPermissions(role: Role): Permission[] {
    return [...(ROLE_PERMISSIONS[role] ?? [])];
  }

  /**
   * Returns all roles that hold a specific permission.
   * Useful for building "who can do X?" audit reports.
   *
   * @param permission - The permission to reverse-lookup
   * @returns          Array of Role strings
   */
  getRolesWithPermission(permission: Permission): Role[] {
    return (Object.entries(ROLE_PERMISSIONS) as [Role, Permission[]][])
      .filter(([, perms]) => perms.includes(permission))
      .map(([role]) => role);
  }

  /**
   * Returns whether a user can perform an action on a resource.
   * Extends hasPermission with optional team-scoping logic.
   *
   * @param user        - The acting user
   * @param permission  - Required permission
   * @param resourceTeamId - Team that owns the resource (optional scope check)
   * @returns           true if authorized
   */
  canAccess(user: User, permission: Permission, resourceTeamId?: string): boolean {
    if (!this.hasPermission(user.role, permission)) return false;
    // Team-scope guard: viewers and engineers can only access their own team's resources
    if (resourceTeamId && (user.role === 'engineer' || user.role === 'viewer')) {
      return user.teamId === resourceTeamId;
    }
    return true;
  }
}
