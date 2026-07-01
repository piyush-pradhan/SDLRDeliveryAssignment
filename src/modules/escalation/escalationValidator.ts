/**
 * escalationValidator.ts
 * ──────────────────────
 * Validates all inputs before an escalation is persisted.
 * Follows the Arrange → Validate → Return pattern so that
 * every consumer gets a typed result object (no thrown errors
 * on validation failures — only on truly unexpected states).
 */

import type { CreateEscalationInput, UpdateEscalationInput } from '../../types/index.js';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const VALID_REASONS = ['overdue', 'blocked', 'unassigned', 'priority-breach', 'manual'] as const;
const VALID_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
const VALID_STATUSES = ['pending', 'acknowledged', 'resolved', 'dismissed'] as const;

/**
 * Validates a CreateEscalationInput object.
 *
 * Rules enforced:
 *  - taskId, raisedById, assignedManagerId must be non-empty strings
 *  - reason must be one of the allowed EscalationReason values
 *  - severity must be one of: low | medium | high | critical
 *  - notes must not exceed 1 000 characters
 *  - raisedById and assignedManagerId must be different (self-escalation guard)
 *
 * @param input - The raw create payload from the API layer
 * @returns ValidationResult with a boolean flag and list of error messages
 */
export function validateCreateEscalation(input: CreateEscalationInput): ValidationResult {
  const errors: string[] = [];

  // ── Required ID fields ──────────────────────────────────────
  if (!input.taskId?.trim()) {
    errors.push('taskId is required and must be a non-empty string.');
  }
  if (!input.raisedById?.trim()) {
    errors.push('raisedById is required and must be a non-empty string.');
  }
  if (!input.assignedManagerId?.trim()) {
    errors.push('assignedManagerId is required and must be a non-empty string.');
  }

  // ── Self-escalation guard ───────────────────────────────────
  if (
    input.raisedById?.trim() &&
    input.assignedManagerId?.trim() &&
    input.raisedById.trim() === input.assignedManagerId.trim()
  ) {
    errors.push('raisedById and assignedManagerId must not be the same user.');
  }

  // ── Enum validation ─────────────────────────────────────────
  if (!VALID_REASONS.includes(input.reason as (typeof VALID_REASONS)[number])) {
    errors.push(`reason must be one of: ${VALID_REASONS.join(', ')}.`);
  }
  if (!VALID_SEVERITIES.includes(input.severity as (typeof VALID_SEVERITIES)[number])) {
    errors.push(`severity must be one of: ${VALID_SEVERITIES.join(', ')}.`);
  }

  // ── Notes length cap ────────────────────────────────────────
  if (input.notes && input.notes.length > 1000) {
    errors.push('notes must not exceed 1 000 characters.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validates an UpdateEscalationInput object.
 *
 * Rules enforced:
 *  - At least one field must be provided
 *  - status (if provided) must be a valid EscalationStatus
 *  - resolvedAt (if provided) must not be in the future
 *
 * @param input - The partial update payload
 * @returns ValidationResult
 */
export function validateUpdateEscalation(input: UpdateEscalationInput): ValidationResult {
  const errors: string[] = [];

  const hasFields = Object.keys(input).some(
    (k) => input[k as keyof UpdateEscalationInput] !== undefined
  );
  if (!hasFields) {
    errors.push('At least one field must be provided for an update.');
  }

  if (input.status !== undefined) {
    if (!VALID_STATUSES.includes(input.status as (typeof VALID_STATUSES)[number])) {
      errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}.`);
    }
  }

  if (input.resolvedAt !== undefined) {
    if (input.resolvedAt > new Date()) {
      errors.push('resolvedAt must not be a future date.');
    }
  }

  return { valid: errors.length === 0, errors };
}
