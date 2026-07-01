/**
 * escalation.test.ts
 * ══════════════════
 * Unit tests for EscalationService and EscalationValidator.
 * Structure: Arrange → Act → Assert
 * Coverage: create, getById, getHistory, update, detectOverdueTasks,
 *           autoEscalateOverdueTasks, validateCreateEscalation,
 *           validateUpdateEscalation
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { EscalationService } from '../modules/escalation/escalationService.js';
import { validateCreateEscalation, validateUpdateEscalation } from '../modules/escalation/escalationValidator.js';
import type { Task, CreateEscalationInput } from '../types/index.js';

// ─── Fixtures ────────────────────────────────────────────────────

const NOW = new Date('2026-07-01T10:00:00Z');
const daysAgo  = (d: number) => new Date(NOW.getTime() - d * 86_400_000);
const daysAhead = (d: number) => new Date(NOW.getTime() + d * 86_400_000);

const VALID_INPUT: CreateEscalationInput = {
  taskId: 'task-001',
  raisedById: 'user-eng-01',
  assignedManagerId: 'user-mgr-01',
  reason: 'overdue',
  severity: 'high',
  notes: 'This task is 3 days overdue.',
};

const SAMPLE_TASKS: Task[] = [
  { id:'t1', title:'Overdue Critical', description:'', assigneeId:'u2', teamId:'team-a', status:'in-progress', priority:'critical', dueDate:daysAgo(2),  createdAt:daysAgo(10), updatedAt:daysAgo(2),  tags:[] },
  { id:'t2', title:'Overdue High',     description:'', assigneeId:'u2', teamId:'team-a', status:'todo',        priority:'high',     dueDate:daysAgo(1),  createdAt:daysAgo(8),  updatedAt:daysAgo(1),  tags:[] },
  { id:'t3', title:'Not Due Yet',      description:'', assigneeId:'u2', teamId:'team-a', status:'todo',        priority:'medium',   dueDate:daysAhead(5),createdAt:daysAgo(3),  updatedAt:daysAgo(1),  tags:[] },
  { id:'t4', title:'Already Done',     description:'', assigneeId:'u2', teamId:'team-a', status:'done',        priority:'low',      dueDate:daysAgo(3),  createdAt:daysAgo(12), updatedAt:daysAgo(3),  tags:[] },
  { id:'t5', title:'Already Escalated',description:'', assigneeId:'u2', teamId:'team-a', status:'escalated',   priority:'high',     dueDate:daysAgo(4),  createdAt:daysAgo(14), updatedAt:daysAgo(1),  tags:[] },
];

// ─── validateCreateEscalation ─────────────────────────────────────

describe('validateCreateEscalation', () => {
  it('returns valid:true for a well-formed input', () => {
    // Arrange
    const input = { ...VALID_INPUT };
    // Act
    const result = validateCreateEscalation(input);
    // Assert
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('returns an error when taskId is empty', () => {
    // Arrange
    const input = { ...VALID_INPUT, taskId: '' };
    // Act
    const result = validateCreateEscalation(input);
    // Assert
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('taskId'))).toBe(true);
  });

  it('rejects self-escalation (raisedById === assignedManagerId)', () => {
    // Arrange
    const input = { ...VALID_INPUT, raisedById: 'u1', assignedManagerId: 'u1' };
    // Act
    const result = validateCreateEscalation(input);
    // Assert
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('same user'))).toBe(true);
  });

  it('rejects an invalid reason value', () => {
    // Arrange
    const input = { ...VALID_INPUT, reason: 'unknown-reason' as 'overdue' };
    // Act
    const result = validateCreateEscalation(input);
    // Assert
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('reason'))).toBe(true);
  });

  it('rejects notes longer than 1000 characters', () => {
    // Arrange
    const input = { ...VALID_INPUT, notes: 'x'.repeat(1001) };
    // Act
    const result = validateCreateEscalation(input);
    // Assert
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('notes'))).toBe(true);
  });
});

// ─── validateUpdateEscalation ─────────────────────────────────────

describe('validateUpdateEscalation', () => {
  it('returns valid:true for a valid status update', () => {
    const result = validateUpdateEscalation({ status: 'resolved' });
    expect(result.valid).toBe(true);
  });

  it('returns an error when no fields are provided', () => {
    const result = validateUpdateEscalation({});
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('At least one'))).toBe(true);
  });

  it('rejects an invalid status value', () => {
    const result = validateUpdateEscalation({ status: 'unknown' as 'resolved' });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('status'))).toBe(true);
  });

  it('rejects a future resolvedAt date', () => {
    const result = validateUpdateEscalation({ resolvedAt: daysAhead(1) });
    expect(result.valid).toBe(false);
    expect(result.errors.some(e => e.includes('future'))).toBe(true);
  });
});

// ─── EscalationService ────────────────────────────────────────────

describe('EscalationService', () => {
  let svc: EscalationService;

  beforeEach(() => { svc = new EscalationService(); });

  it('creates a new escalation and returns it with status pending', () => {
    // Arrange / Act
    const res = svc.create(VALID_INPUT);
    // Assert
    expect(res.success).toBe(true);
    expect(res.data?.status).toBe('pending');
    expect(res.data?.taskId).toBe(VALID_INPUT.taskId);
    expect(res.data?.id).toMatch(/^esc_/);
  });

  it('returns error when validation fails on create', () => {
    // Arrange
    const bad = { ...VALID_INPUT, taskId: '' };
    // Act
    const res = svc.create(bad);
    // Assert
    expect(res.success).toBe(false);
    expect(res.error).toBeTruthy();
  });

  it('retrieves an escalation by ID', () => {
    // Arrange
    const created = svc.create(VALID_INPUT).data!;
    // Act
    const res = svc.getById(created.id);
    // Assert
    expect(res.success).toBe(true);
    expect(res.data?.id).toBe(created.id);
  });

  it('returns error when escalation ID is not found', () => {
    const res = svc.getById('nonexistent-id');
    expect(res.success).toBe(false);
    expect(res.error).toContain('not found');
  });

  it('updates escalation status to resolved and stamps resolvedAt', () => {
    // Arrange
    const created = svc.create(VALID_INPUT).data!;
    // Act
    const res = svc.update(created.id, { status: 'resolved' });
    // Assert
    expect(res.success).toBe(true);
    expect(res.data?.status).toBe('resolved');
    expect(res.data?.resolvedAt).toBeInstanceOf(Date);
  });

  it('returns paginated history with newest-first ordering', () => {
    // Arrange — create 3 escalations
    svc.create(VALID_INPUT);
    svc.create({ ...VALID_INPUT, taskId: 'task-002' });
    svc.create({ ...VALID_INPUT, taskId: 'task-003' });
    // Act
    const res = svc.getHistory(1, 2);
    // Assert
    expect(res.success).toBe(true);
    expect(res.data?.items.length).toBe(2);
    expect(res.data?.total).toBe(3);
    expect(res.data?.totalPages).toBe(2);
  });

  it('detects only tasks that are overdue and not done/escalated', () => {
    // Act
    const overdue = svc.detectOverdueTasks(SAMPLE_TASKS, NOW);
    // Assert — t1 and t2 are overdue; t3 (future), t4 (done), t5 (escalated) are excluded
    expect(overdue.map(t => t.id)).toEqual(expect.arrayContaining(['t1', 't2']));
    expect(overdue.map(t => t.id)).not.toContain('t3');
    expect(overdue.map(t => t.id)).not.toContain('t4');
    expect(overdue.map(t => t.id)).not.toContain('t5');
  });

  it('auto-escalates overdue tasks and skips already-escalated ones', () => {
    // Arrange — pre-create escalation for t1
    svc.create({ ...VALID_INPUT, taskId: 't1', raisedById: 'system', assignedManagerId: 'u1' });
    // Act
    const created = svc.autoEscalateOverdueTasks(SAMPLE_TASKS, 'u1', 'system', NOW);
    // Assert — only t2 should be auto-escalated (t1 already has open escalation)
    expect(created.some(e => e.taskId === 't2')).toBe(true);
    expect(created.some(e => e.taskId === 't1')).toBe(false);
  });
});
