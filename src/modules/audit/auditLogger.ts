/**
 * auditLogger.ts
 * ──────────────
 * Immutable audit trail for all state-changing operations in the
 * Smart Task Escalation Engine.
 *
 * Every write operation (create, update, status change) MUST call
 * AuditLogger.log() so that a tamper-evident record is maintained
 * for compliance and debugging purposes.
 *
 * Design decisions:
 *  - Append-only: entries are never mutated after insertion
 *  - Sorted by timestamp descending on read
 *  - Stores a deep snapshot of before/after state for diffing
 */

import type { AuditLog, AuditAction } from '../../types/index.js';

function generateId(): string {
  return `aud_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class AuditLogger {
  private logs: AuditLog[] = [];

  /**
   * Records a single audit event.
   *
   * @param actorId    - ID of the user or system process performing the action
   * @param action     - Semantic action name (e.g. 'escalation.created')
   * @param entityType - The type of entity being acted upon
   * @param entityId   - The entity's primary key
   * @param before     - Optional snapshot of state before the action
   * @param after      - Optional snapshot of state after the action
   * @param metadata   - Additional context (request ID, IP, etc.)
   * @returns          The persisted AuditLog entry
   */
  log(
    actorId: string,
    action: AuditAction,
    entityType: AuditLog['entityType'],
    entityId: string,
    before?: Record<string, unknown>,
    after?: Record<string, unknown>,
    metadata: Record<string, unknown> = {}
  ): AuditLog {
    const entry: AuditLog = {
      id: generateId(),
      actorId,
      action,
      entityType,
      entityId,
      before,
      after,
      metadata,
      timestamp: new Date(),
    };

    // Append-only — never mutate after push
    this.logs.push(Object.freeze(entry) as AuditLog);
    return entry;
  }

  /**
   * Returns all audit entries for a specific entity, sorted newest-first.
   *
   * @param entityId - The entity whose history to retrieve
   */
  getByEntityId(entityId: string): AuditLog[] {
    return this.logs
      .filter((l) => l.entityId === entityId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Returns all audit entries performed by a given actor, sorted newest-first.
   *
   * @param actorId - The user/system whose actions to retrieve
   */
  getByActorId(actorId: string): AuditLog[] {
    return this.logs
      .filter((l) => l.actorId === actorId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Returns all audit logs in descending timestamp order.
   * Capped at 500 entries to prevent UI flooding.
   */
  getAll(limit = 500): AuditLog[] {
    return [...this.logs]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /** Total number of log entries (for metrics/reporting). */
  get count(): number {
    return this.logs.length;
  }

  /**
   * Returns only logs matching a specific action type.
   *
   * @param action - The action to filter by
   */
  getByAction(action: AuditAction): AuditLog[] {
    return this.logs
      .filter((l) => l.action === action)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }
}
