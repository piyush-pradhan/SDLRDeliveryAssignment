// ============================================================
// Smart Task Escalation Engine — Core Type Definitions
// SDLR Delivery Assignment | Powerweave
// ============================================================

// ─── Role & Permission ──────────────────────────────────────

export type Role = 'admin' | 'manager' | 'engineer' | 'viewer';

export type Permission =
  | 'task:read'
  | 'task:write'
  | 'task:delete'
  | 'escalation:create'
  | 'escalation:read'
  | 'escalation:update'
  | 'escalation:delete'
  | 'notification:send'
  | 'audit:read'
  | 'user:manage';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string;
  createdAt: Date;
}

// ─── Task ───────────────────────────────────────────────────

export type TaskStatus = 'todo' | 'in-progress' | 'blocked' | 'done' | 'escalated';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export interface Task {
  id: string;
  title: string;
  description: string;
  assigneeId: string;
  teamId: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: Date;
  createdAt: Date;
  updatedAt: Date;
  tags: string[];
}

// ─── Escalation ─────────────────────────────────────────────

export type EscalationStatus = 'pending' | 'acknowledged' | 'resolved' | 'dismissed';
export type EscalationReason =
  | 'overdue'
  | 'blocked'
  | 'unassigned'
  | 'priority-breach'
  | 'manual';

export interface Escalation {
  id: string;
  taskId: string;
  raisedById: string;
  assignedManagerId: string;
  status: EscalationStatus;
  reason: EscalationReason;
  severity: 'low' | 'medium' | 'high' | 'critical';
  notes: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
}

export interface CreateEscalationInput {
  taskId: string;
  raisedById: string;
  assignedManagerId: string;
  reason: EscalationReason;
  severity: Escalation['severity'];
  notes: string;
}

export interface UpdateEscalationInput {
  status?: EscalationStatus;
  notes?: string;
  resolvedAt?: Date;
}

// ─── Notification ────────────────────────────────────────────

export type NotificationChannel = 'email' | 'slack' | 'in-app' | 'sms';
export type NotificationStatus = 'queued' | 'sent' | 'failed' | 'read';

export interface Notification {
  id: string;
  recipientId: string;
  escalationId: string;
  channel: NotificationChannel;
  subject: string;
  body: string;
  status: NotificationStatus;
  sentAt?: Date;
  createdAt: Date;
}

export interface NotificationPayload {
  recipientId: string;
  escalationId: string;
  channel: NotificationChannel;
  subject: string;
  body: string;
}

// ─── Audit ──────────────────────────────────────────────────

export type AuditAction =
  | 'escalation.created'
  | 'escalation.updated'
  | 'escalation.resolved'
  | 'escalation.dismissed'
  | 'notification.sent'
  | 'task.status_changed'
  | 'user.role_changed';

export interface AuditLog {
  id: string;
  actorId: string;
  action: AuditAction;
  entityType: 'escalation' | 'task' | 'notification' | 'user';
  entityId: string;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  metadata: Record<string, unknown>;
  timestamp: Date;
  ipAddress?: string;
}

// ─── API Response Wrappers ───────────────────────────────────

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: Date;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
