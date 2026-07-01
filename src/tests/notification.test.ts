/**
 * notification.test.ts
 * ════════════════════
 * Unit tests for NotificationService.
 * Structure: Arrange → Act → Assert
 * Coverage: send validation, invalid channel, triggerEscalationNotifications
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { NotificationService } from '../modules/notification/notificationService.js';
import type { NotificationPayload } from '../types/index.js';

// ─── Test double: always-succeeding dispatcher ────────────────────
class AlwaysSuccessNotificationService extends NotificationService {
  protected override _simulateDispatch(): boolean { return true; }
}

// ─── Test double: always-failing dispatcher ───────────────────────
class AlwaysFailNotificationService extends NotificationService {
  protected override _simulateDispatch(): boolean { return false; }
}

// ─── Fixtures ────────────────────────────────────────────────────

const VALID_PAYLOAD: NotificationPayload = {
  recipientId:  'user-mgr-01',
  escalationId: 'esc-001',
  channel:      'email',
  subject:      'Task escalated: implement JWT refresh',
  body:         'Task is 3 days overdue. Please review.',
};

// ─── Tests ───────────────────────────────────────────────────────

describe('NotificationService.send', () => {
  let svc: AlwaysSuccessNotificationService;

  beforeEach(() => { svc = new AlwaysSuccessNotificationService(); });

  it('sends a valid notification and returns status=sent', () => {
    // Arrange / Act
    const res = svc.send(VALID_PAYLOAD);
    // Assert
    expect(res.success).toBe(true);
    expect(res.data?.status).toBe('sent');
    expect(res.data?.channel).toBe('email');
    expect(res.data?.id).toMatch(/^ntf_/);
  });

  it('rejects an invalid channel', () => {
    // Arrange
    const payload = { ...VALID_PAYLOAD, channel: 'fax' as 'email' };
    // Act
    const res = svc.send(payload);
    // Assert
    expect(res.success).toBe(false);
    expect(res.error).toContain('Invalid channel');
  });

  it('rejects a missing recipientId', () => {
    // Arrange
    const payload = { ...VALID_PAYLOAD, recipientId: '' };
    // Act
    const res = svc.send(payload);
    // Assert
    expect(res.success).toBe(false);
    expect(res.error).toContain('recipientId');
  });

  it('rejects a missing subject', () => {
    // Arrange
    const payload = { ...VALID_PAYLOAD, subject: '  ' };
    // Act
    const res = svc.send(payload);
    // Assert
    expect(res.success).toBe(false);
    expect(res.error).toContain('subject');
  });

  it('marks notification as failed when dispatch fails', () => {
    // Arrange — use always-failing dispatcher
    const failSvc = new AlwaysFailNotificationService();
    // Act
    const res = failSvc.send(VALID_PAYLOAD);
    // Assert
    expect(res.success).toBe(true); // record was persisted
    expect(res.data?.status).toBe('failed');
    expect(res.data?.sentAt).toBeUndefined();
  });

  it('persists notification and retrieves by escalationId', () => {
    // Arrange
    svc.send(VALID_PAYLOAD);
    svc.send({ ...VALID_PAYLOAD, channel: 'in-app', subject: 'In-app alert' });
    // Act
    const byEsc = svc.getByEscalationId(VALID_PAYLOAD.escalationId);
    // Assert
    expect(byEsc.length).toBe(2);
  });
});

describe('NotificationService.triggerEscalationNotifications', () => {
  let svc: AlwaysSuccessNotificationService;

  beforeEach(() => { svc = new AlwaysSuccessNotificationService(); });

  it('sends 3 notifications: manager email, manager in-app, assignee in-app', () => {
    // Arrange
    const managerId = 'user-mgr-01';
    const assigneeId = 'user-eng-01';
    // Act
    const notifications = svc.triggerEscalationNotifications('esc-001', managerId, assigneeId, 'JWT Task');
    // Assert
    expect(notifications.length).toBe(3);
    const channels = notifications.map(n => n.channel);
    expect(channels).toContain('email');
    expect(channels.filter(c => c === 'in-app').length).toBe(2);
  });

  it('addresses manager email with correct subject prefix', () => {
    // Arrange / Act
    const notifications = svc.triggerEscalationNotifications('esc-002', 'mgr-1', 'eng-1', 'DB Migration');
    // Assert
    const managerEmail = notifications.find(n => n.channel === 'email');
    expect(managerEmail?.subject).toContain('[ESCALATION]');
    expect(managerEmail?.subject).toContain('DB Migration');
  });
});
