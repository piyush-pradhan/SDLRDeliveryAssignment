/**
 * audit.test.ts
 * ═════════════
 * Unit tests for AuditLogger.
 * Structure: Arrange → Act → Assert
 * Coverage: log, getByEntityId, getByActorId, getAll with limit,
 *           getByAction, count, immutability of entries
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AuditLogger } from '../modules/audit/auditLogger.js';

describe('AuditLogger', () => {
  let logger: AuditLogger;

  beforeEach(() => { logger = new AuditLogger(); });

  // ── log ──────────────────────────────────────────────────────

  it('creates a log entry with the correct fields', () => {
    // Arrange
    const before = { status: 'pending' };
    const after  = { status: 'resolved' };
    // Act
    const entry = logger.log('u1', 'escalation.resolved', 'escalation', 'esc-001', before, after, { ip: '127.0.0.1' });
    // Assert
    expect(entry.id).toMatch(/^aud_/);
    expect(entry.actorId).toBe('u1');
    expect(entry.action).toBe('escalation.resolved');
    expect(entry.entityType).toBe('escalation');
    expect(entry.entityId).toBe('esc-001');
    expect(entry.before).toEqual(before);
    expect(entry.after).toEqual(after);
    expect(entry.metadata).toEqual({ ip: '127.0.0.1' });
    expect(entry.timestamp).toBeInstanceOf(Date);
  });

  it('increments count after each log call', () => {
    // Arrange / Act
    logger.log('u1', 'escalation.created', 'escalation', 'e1');
    logger.log('u2', 'escalation.updated', 'escalation', 'e2');
    // Assert
    expect(logger.count).toBe(2);
  });

  // ── immutability ──────────────────────────────────────────────

  it('freezes log entries so they cannot be mutated after insertion', () => {
    // Arrange
    const entry = logger.log('u1', 'escalation.created', 'escalation', 'e1');
    // Act + Assert
    expect(() => {
      (entry as unknown as Record<string, unknown>).actorId = 'hacked';
    }).toThrow(); // Object.freeze throws in strict mode
  });

  // ── getByEntityId ─────────────────────────────────────────────

  it('returns only entries for the specified entityId', () => {
    // Arrange
    logger.log('u1', 'escalation.created', 'escalation', 'esc-001');
    logger.log('u2', 'escalation.updated', 'escalation', 'esc-002');
    logger.log('u1', 'escalation.resolved', 'escalation', 'esc-001');
    // Act
    const entries = logger.getByEntityId('esc-001');
    // Assert
    expect(entries.length).toBe(2);
    expect(entries.every(e => e.entityId === 'esc-001')).toBe(true);
  });

  it('returns entries sorted newest-first for getByEntityId', () => {
    // Arrange — log 3 entries for same entity
    logger.log('u1', 'escalation.created', 'escalation', 'esc-001');
    logger.log('u1', 'escalation.updated', 'escalation', 'esc-001');
    logger.log('u1', 'escalation.resolved', 'escalation', 'esc-001');
    // Act
    const entries = logger.getByEntityId('esc-001');
    // Assert — newest timestamp first
    expect(entries[0].timestamp.getTime()).toBeGreaterThanOrEqual(entries[1].timestamp.getTime());
  });

  // ── getByActorId ──────────────────────────────────────────────

  it('returns only entries for the specified actorId', () => {
    // Arrange
    logger.log('u1', 'escalation.created', 'escalation', 'e1');
    logger.log('u2', 'escalation.updated', 'escalation', 'e2');
    logger.log('u1', 'notification.sent', 'notification', 'n1');
    // Act
    const entries = logger.getByActorId('u1');
    // Assert
    expect(entries.length).toBe(2);
    expect(entries.every(e => e.actorId === 'u1')).toBe(true);
  });

  // ── getAll with limit ─────────────────────────────────────────

  it('caps getAll results at the specified limit', () => {
    // Arrange — create 10 entries
    for (let i = 0; i < 10; i++) {
      logger.log('u1', 'escalation.created', 'escalation', `e${i}`);
    }
    // Act
    const capped = logger.getAll(5);
    // Assert
    expect(capped.length).toBe(5);
  });

  // ── getByAction ───────────────────────────────────────────────

  it('returns only entries matching the specified action', () => {
    // Arrange
    logger.log('u1', 'escalation.created',  'escalation', 'e1');
    logger.log('u1', 'escalation.resolved', 'escalation', 'e2');
    logger.log('u2', 'escalation.created',  'escalation', 'e3');
    // Act
    const created = logger.getByAction('escalation.created');
    // Assert
    expect(created.length).toBe(2);
    expect(created.every(e => e.action === 'escalation.created')).toBe(true);
  });
});
