/**
 * rbac.test.ts
 * ════════════
 * Unit tests for RbacService.
 * Structure: Arrange → Act → Assert
 * Coverage: hasPermission, assertPermission, getPermissions,
 *           getRolesWithPermission, canAccess team-scoping
 */

import { describe, it, expect } from 'vitest';
import { RbacService } from '../modules/auth/rbacService.js';
import type { User } from '../types/index.js';

// ─── Fixtures ────────────────────────────────────────────────────

const _admin:   User = { id:'u-admin',   name:'Carol Admin',   email:'carol@pw.com', role:'admin',    teamId:'team-a', createdAt:new Date() }; void _admin;
const manager:  User = { id:'u-manager', name:'Alice Manager', email:'alice@pw.com', role:'manager',  teamId:'team-a', createdAt:new Date() };
const engineer: User = { id:'u-eng',     name:'Bob Engineer',  email:'bob@pw.com',   role:'engineer', teamId:'team-a', createdAt:new Date() };
const viewer:   User = { id:'u-viewer',  name:'Dave Viewer',   email:'dave@pw.com',  role:'viewer',   teamId:'team-b', createdAt:new Date() };

describe('RbacService', () => {
  const rbac = new RbacService();

  // ── hasPermission ─────────────────────────────────────────────

  it('grants admin all permissions', () => {
    expect(rbac.hasPermission('admin', 'user:manage')).toBe(true);
    expect(rbac.hasPermission('admin', 'escalation:delete')).toBe(true);
    expect(rbac.hasPermission('admin', 'task:delete')).toBe(true);
  });

  it('grants manager escalation:create but not escalation:delete', () => {
    expect(rbac.hasPermission('manager', 'escalation:create')).toBe(true);
    expect(rbac.hasPermission('manager', 'escalation:delete')).toBe(false);
  });

  it('grants engineer task:write and escalation:create but not audit:read', () => {
    expect(rbac.hasPermission('engineer', 'task:write')).toBe(true);
    expect(rbac.hasPermission('engineer', 'escalation:create')).toBe(true);
    expect(rbac.hasPermission('engineer', 'audit:read')).toBe(false);
  });

  it('grants viewer only task:read and escalation:read', () => {
    expect(rbac.hasPermission('viewer', 'task:read')).toBe(true);
    expect(rbac.hasPermission('viewer', 'escalation:read')).toBe(true);
    expect(rbac.hasPermission('viewer', 'task:write')).toBe(false);
    expect(rbac.hasPermission('viewer', 'notification:send')).toBe(false);
  });

  // ── assertPermission ──────────────────────────────────────────

  it('does not throw when user has the required permission', () => {
    expect(() => rbac.assertPermission(manager, 'escalation:update')).not.toThrow();
  });

  it('throws an error when user lacks the required permission', () => {
    // Arrange / Act + Assert
    expect(() => rbac.assertPermission(viewer, 'escalation:update')).toThrowError(/Access denied/);
  });

  it('error message includes user id, role, and permission', () => {
    try {
      rbac.assertPermission(engineer, 'user:manage');
    } catch (e: unknown) {
      const msg = (e as Error).message;
      expect(msg).toContain(engineer.id);
      expect(msg).toContain('engineer');
      expect(msg).toContain('user:manage');
    }
  });

  // ── getPermissions ────────────────────────────────────────────

  it('returns the correct permission list for manager role', () => {
    const perms = rbac.getPermissions('manager');
    expect(perms).toContain('escalation:create');
    expect(perms).toContain('audit:read');
    expect(perms).not.toContain('user:manage');
    expect(perms).not.toContain('escalation:delete');
  });

  // ── getRolesWithPermission ────────────────────────────────────

  it('returns all roles that hold task:read', () => {
    const roles = rbac.getRolesWithPermission('task:read');
    expect(roles).toContain('admin');
    expect(roles).toContain('manager');
    expect(roles).toContain('engineer');
    expect(roles).toContain('viewer');
  });

  it('returns only admin for user:manage', () => {
    const roles = rbac.getRolesWithPermission('user:manage');
    expect(roles).toEqual(['admin']);
  });

  // ── canAccess team-scoping ────────────────────────────────────

  it('allows engineer to access a resource in their own team', () => {
    // Arrange
    const resourceTeamId = 'team-a'; // same as engineer.teamId
    // Act + Assert
    expect(rbac.canAccess(engineer, 'task:read', resourceTeamId)).toBe(true);
  });

  it('denies engineer access to a resource in a different team', () => {
    // Arrange
    const resourceTeamId = 'team-b'; // different from engineer.teamId
    // Act + Assert
    expect(rbac.canAccess(engineer, 'task:read', resourceTeamId)).toBe(false);
  });

  it('allows manager to access resources in any team', () => {
    // Managers are not team-scoped
    expect(rbac.canAccess(manager, 'escalation:read', 'team-b')).toBe(true);
    expect(rbac.canAccess(manager, 'escalation:read', 'team-c')).toBe(true);
  });

  it('denies access when user lacks the permission regardless of team', () => {
    // viewer does not have escalation:update
    expect(rbac.canAccess(viewer, 'escalation:update', 'team-b')).toBe(false);
  });
});
