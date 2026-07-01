/**
 * escalationService.ts
 * ────────────────────
 * Core business logic for the Smart Task Escalation Engine.
 *
 * Responsibilities:
 *  1. Detect overdue tasks and auto-generate escalations
 *  2. Create / update / resolve / dismiss escalations
 *  3. Return paginated escalation history
 *
 * This module is intentionally side-effect free (no HTTP, no DB calls).
 * It operates on in-memory stores injected at construction time, making
 * it trivially testable and portable to any persistence layer.
 */

import type {
  Task,
  Escalation,
  CreateEscalationInput,
  UpdateEscalationInput,
  ApiResponse,
  PaginatedResponse,
} from '../../types/index.js';
import { validateCreateEscalation, validateUpdateEscalation } from './escalationValidator.js';

// ─── Thin ID generator (no crypto dependency required) ───────
function generateId(): string {
  return `esc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class EscalationService {
  /** In-memory store — swap with a DB repository in production. */
  private escalations: Map<string, Escalation> = new Map();

  // ── Create ────────────────────────────────────────────────

  /**
   * Creates a new escalation after validating the input.
   *
   * @param input - Validated creation payload (taskId, reason, severity …)
   * @returns ApiResponse wrapping the persisted Escalation entity
   */
  create(input: CreateEscalationInput): ApiResponse<Escalation> {
    const validation = validateCreateEscalation(input);
    if (!validation.valid) {
      return {
        success: false,
        error: validation.errors.join(' | '),
        timestamp: new Date(),
      };
    }

    const escalation: Escalation = {
      id: generateId(),
      taskId: input.taskId,
      raisedById: input.raisedById,
      assignedManagerId: input.assignedManagerId,
      status: 'pending',
      reason: input.reason,
      severity: input.severity,
      notes: input.notes ?? '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.escalations.set(escalation.id, escalation);
    return { success: true, data: escalation, timestamp: new Date() };
  }

  // ── Read ──────────────────────────────────────────────────

  /**
   * Retrieves a single escalation by ID.
   */
  getById(id: string): ApiResponse<Escalation> {
    const esc = this.escalations.get(id);
    if (!esc) {
      return { success: false, error: `Escalation ${id} not found.`, timestamp: new Date() };
    }
    return { success: true, data: esc, timestamp: new Date() };
  }

  /**
   * Returns a paginated list of escalations, optionally filtered by taskId.
   *
   * @param page     - 1-based page index (default: 1)
   * @param pageSize - Items per page (default: 20, max: 100)
   * @param taskId   - Optional filter: only return escalations for this task
   */
  getHistory(
    page = 1,
    pageSize = 20,
    taskId?: string
  ): ApiResponse<PaginatedResponse<Escalation>> {
    const clampedSize = Math.min(Math.max(pageSize, 1), 100);
    let items = Array.from(this.escalations.values());

    if (taskId) {
      items = items.filter((e) => e.taskId === taskId);
    }

    // Sort newest first
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / clampedSize));
    const safePage = Math.min(Math.max(page, 1), totalPages);
    const start = (safePage - 1) * clampedSize;
    const pageItems = items.slice(start, start + clampedSize);

    return {
      success: true,
      data: { items: pageItems, total, page: safePage, pageSize: clampedSize, totalPages },
      timestamp: new Date(),
    };
  }

  // ── Update ────────────────────────────────────────────────

  /**
   * Partially updates an escalation's status and/or notes.
   * Automatically stamps resolvedAt when status transitions to 'resolved'.
   *
   * @param id    - Target escalation ID
   * @param input - Fields to update
   */
  update(id: string, input: UpdateEscalationInput): ApiResponse<Escalation> {
    const existing = this.escalations.get(id);
    if (!existing) {
      return { success: false, error: `Escalation ${id} not found.`, timestamp: new Date() };
    }

    const validation = validateUpdateEscalation(input);
    if (!validation.valid) {
      return { success: false, error: validation.errors.join(' | '), timestamp: new Date() };
    }

    const updated: Escalation = {
      ...existing,
      ...input,
      updatedAt: new Date(),
      // Auto-stamp resolvedAt if transitioning to resolved
      resolvedAt:
        input.status === 'resolved' ? (input.resolvedAt ?? new Date()) : existing.resolvedAt,
    };

    this.escalations.set(id, updated);
    return { success: true, data: updated, timestamp: new Date() };
  }

  // ── Overdue Detection ─────────────────────────────────────

  /**
   * Scans a list of tasks and returns those that are overdue
   * (dueDate is in the past and status is not 'done' or 'escalated').
   *
   * This is the entry point for the automated escalation scheduler.
   *
   * @param tasks - Full task list to scan
   * @param now   - Reference timestamp (injectable for testing)
   * @returns     Array of overdue Tasks
   */
  detectOverdueTasks(tasks: Task[], now: Date = new Date()): Task[] {
    return tasks.filter(
      (task) =>
        task.dueDate < now &&
        task.status !== 'done' &&
        task.status !== 'escalated'
    );
  }

  /**
   * Auto-escalates every overdue task in the provided list.
   * Skips tasks that already have an open (pending/acknowledged) escalation.
   *
   * @param tasks           - List of tasks to check
   * @param defaultManagerId - Manager ID to assign auto-escalations to
   * @param systemUserId    - Actor ID used as raisedById for automated escalations
   * @param now             - Reference timestamp (injectable for testing)
   * @returns               Array of newly created Escalation entities
   */
  autoEscalateOverdueTasks(
    tasks: Task[],
    defaultManagerId: string,
    systemUserId: string,
    now: Date = new Date()
  ): Escalation[] {
    const overdue = this.detectOverdueTasks(tasks, now);
    const existingTaskIds = new Set(
      Array.from(this.escalations.values())
        .filter((e) => e.status === 'pending' || e.status === 'acknowledged')
        .map((e) => e.taskId)
    );

    const created: Escalation[] = [];
    for (const task of overdue) {
      if (existingTaskIds.has(task.id)) continue;

      const result = this.create({
        taskId: task.id,
        raisedById: systemUserId,
        assignedManagerId: defaultManagerId,
        reason: 'overdue',
        severity: task.priority === 'critical' ? 'critical' : task.priority === 'high' ? 'high' : 'medium',
        notes: `Auto-escalated: task "${task.title}" passed due date ${task.dueDate.toISOString()}.`,
      });

      if (result.success && result.data) {
        created.push(result.data);
      }
    }
    return created;
  }

  // ── Utility ───────────────────────────────────────────────

  /** Returns all escalations as an array (useful for seeding UI). */
  getAll(): Escalation[] {
    return Array.from(this.escalations.values());
  }

  /** Clears all in-memory escalations (test helper). */
  clear(): void {
    this.escalations.clear();
  }
}
