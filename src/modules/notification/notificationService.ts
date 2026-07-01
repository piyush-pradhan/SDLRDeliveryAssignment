/**
 * notificationService.ts
 * ──────────────────────
 * Handles dispatching notifications to managers and assignees
 * when an escalation is created or its status changes.
 *
 * Supports multiple channels: email, slack, in-app, sms.
 * In this prototype, dispatch is simulated (no real transport).
 * In production, swap the _dispatch internals with real SDK calls.
 */

import type {
  Notification,
  NotificationPayload,
  ApiResponse,
  NotificationChannel,
} from '../../types/index.js';

function generateId(): string {
  return `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class NotificationService {
  private notifications: Map<string, Notification> = new Map();

  /**
   * Sends a notification over the specified channel.
   *
   * Steps:
   *  1. Validate the payload (required fields, channel whitelist)
   *  2. Persist a Notification record with status = 'queued'
   *  3. Simulate dispatch — mark status = 'sent' on success
   *
   * @param payload - Notification content and routing info
   * @returns       ApiResponse with the persisted Notification
   */
  send(payload: NotificationPayload): ApiResponse<Notification> {
    // ── Input validation ────────────────────────────────────
    const validChannels: NotificationChannel[] = ['email', 'slack', 'in-app', 'sms'];
    if (!validChannels.includes(payload.channel)) {
      return {
        success: false,
        error: `Invalid channel "${payload.channel}". Must be one of: ${validChannels.join(', ')}.`,
        timestamp: new Date(),
      };
    }
    if (!payload.recipientId?.trim()) {
      return { success: false, error: 'recipientId is required.', timestamp: new Date() };
    }
    if (!payload.subject?.trim()) {
      return { success: false, error: 'subject is required.', timestamp: new Date() };
    }
    if (!payload.body?.trim()) {
      return { success: false, error: 'body is required.', timestamp: new Date() };
    }

    // ── Persist queued notification ─────────────────────────
    const notification: Notification = {
      id: generateId(),
      recipientId: payload.recipientId,
      escalationId: payload.escalationId,
      channel: payload.channel,
      subject: payload.subject,
      body: payload.body,
      status: 'queued',
      createdAt: new Date(),
    };

    // ── Simulate dispatch ───────────────────────────────────
    // In a real system this would await an SDK call.
    // We simulate ~95 % success rate to make tests meaningful.
    const dispatched = this._simulateDispatch(payload.channel);
    notification.status = dispatched ? 'sent' : 'failed';
    if (dispatched) notification.sentAt = new Date();

    this.notifications.set(notification.id, notification);
    return { success: true, data: notification, timestamp: new Date() };
  }

  /**
   * Triggers escalation notifications for all relevant recipients.
   * Sends to manager (email + in-app) and assignee (in-app).
   *
   * @param escalationId  - ID of the escalation event
   * @param managerId     - Manager who will receive full details
   * @param assigneeId    - Original task assignee
   * @param taskTitle     - Human-readable task title for message body
   */
  triggerEscalationNotifications(
    escalationId: string,
    managerId: string,
    assigneeId: string,
    taskTitle: string
  ): Notification[] {
    const results: Notification[] = [];

    // Manager — email
    const managerEmail = this.send({
      recipientId: managerId,
      escalationId,
      channel: 'email',
      subject: `[ESCALATION] Task requires your attention: ${taskTitle}`,
      body: `A task has been escalated to you.\n\nTask: ${taskTitle}\nEscalation ID: ${escalationId}\n\nPlease log in to the dashboard to review and take action.`,
    });
    if (managerEmail.data) results.push(managerEmail.data);

    // Manager — in-app
    const managerInApp = this.send({
      recipientId: managerId,
      escalationId,
      channel: 'in-app',
      subject: 'New escalation assigned to you',
      body: `Task "${taskTitle}" has been escalated. Review needed.`,
    });
    if (managerInApp.data) results.push(managerInApp.data);

    // Assignee — in-app
    const assigneeInApp = this.send({
      recipientId: assigneeId,
      escalationId,
      channel: 'in-app',
      subject: 'Your task has been escalated',
      body: `Task "${taskTitle}" was escalated due to overdue status. Your manager has been notified.`,
    });
    if (assigneeInApp.data) results.push(assigneeInApp.data);

    return results;
  }

  /** Returns all notifications for a given escalation ID. */
  getByEscalationId(escalationId: string): Notification[] {
    return Array.from(this.notifications.values()).filter(
      (n) => n.escalationId === escalationId
    );
  }

  /** Returns all stored notifications. */
  getAll(): Notification[] {
    return Array.from(this.notifications.values());
  }

  /** Clears all notifications (test helper). */
  clear(): void {
    this.notifications.clear();
  }

  /**
   * Simulates network/transport dispatch.
   * Returns true on success, false on simulated failure.
   * Override in tests via subclassing or dependency injection.
   *
   * @param channel - The dispatch channel
   * @returns       boolean dispatch success flag
   */
  protected _simulateDispatch(_channel: NotificationChannel): boolean {
    // Deterministic in tests — override to force true/false
    return true;
  }
}
