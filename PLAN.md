# PLAN.md — Smart Task Escalation Engine

**Project:** Smart Task Escalation Engine | **Powerweave Platform Engineering**
**SDLR Phases:** 5 (Architecture) → 6 (Agentic Code Generation) → 7 (Automated Code Review)
**Target Completion:** 2026-07-15

---

## Active MCP Servers

| MCP Server | Tool | Purpose |
|------------|------|---------|
| `@modelcontextprotocol/server-postgres` | VS Code MCP | Schema inspection, migration validation |
| `@playwright/mcp` | VS Code MCP | E2E test generation & execution |
| `github/mcp-server-github` | VS Code MCP | Issue/PR context, code search |
| `aws/mcp-server-awslabs` | VS Code MCP | RDS, SQS, SES introspection |
| `linear/mcp-server-linear` | VS Code MCP | Sprint task alignment |
| `@modelcontextprotocol/server-filesystem` | VS Code MCP | Planning file read/write |

---

## Phase 5 — Architecture Design

### Task 1: Architecture Design Document
- [x] System overview (modular monolith, 4-layer architecture)
- [x] Data flow diagram (Frontend → API Gateway → Domain Modules → DB)
- [x] Frontend ↔ Backend interaction (REST/HTTPS + JWT)
- [x] Authentication approach (JWT HS256, 15-min access + 7-day refresh)
- [x] Database entities (tasks, escalations, notifications, audit_logs)
- [x] External integrations (AWS SES, Slack Webhooks, AWS SQS)
- [x] Build vs Buy decisions (documented in ARB checklist)

**Acceptance criteria:** All 8 mandatory sections present. Reviewed by at least one peer.

### Task 2: Planning Files
- [x] README.md (≤ 800 words) — capability overview, setup, quickstart
- [x] PLAN.md (≤ 2 000 words) — this file
- [x] STATUS.md (≤ 400 words) — timestamped progress tracking

**Acceptance criteria:** All three files present in repo root. Word limits respected.

### Task 3: MCP Server Selection
- [x] Identify 6 MCP servers covering DB, testing, cloud, issues, VCS, filesystem
- [x] Document purpose and AI-agent benefit for each server
- [x] Include in PLAN.md Active MCP Servers section

**Acceptance criteria:** Each server has name, purpose, and benefit columns populated.

### Task 4: ARB Checklist
- [x] Security considerations (JWT, RBAC, rate limiting, SQL parameterisation)
- [x] Scalability (modular monolith, SQS, read replicas)
- [x] API consistency (ApiResponse wrapper, REST conventions)
- [x] Documentation completeness (JSDoc, OpenAPI spec, planning files)
- [x] Build vs Buy rationale
- [x] MCP coverage (6 servers confirmed)
- [x] Planning file completeness

**Acceptance criteria:** All 7 checklist categories addressed with pass/warn status.

### Task 5: API Schema Design
- [x] POST /escalations — create escalation
- [x] GET /escalations — fetch paginated history
- [x] PATCH /escalations/:id — update escalation status
- [x] POST /notifications/trigger — trigger notification dispatch
- [x] OpenAPI 3.1 YAML format in `docs/API-SCHEMA.yaml`

**Acceptance criteria:** Each endpoint has request schema, response schema, and error codes defined.

---

## Phase 6 — Agentic Code Generation

### Task 6: Development Session Ritual
- [x] Document 11-step pre-session checklist
- [x] Define AI prompt strategy (specificity, constraint-first, test-driven, incremental)
- [x] Embed in SDLR Docs tab of the dashboard

**Acceptance criteria:** Checklist is repeatable. Any team member can follow it without prior knowledge.

### Task 7: AI Coding Workflow — Prototype
- [x] `src/types/index.ts` — core type definitions (Task, User, Escalation, Notification, AuditLog)
- [x] `src/modules/escalation/escalationValidator.ts` — input validation (pure functions)
- [x] `src/modules/escalation/escalationService.ts` — create, getById, getHistory, update, detectOverdueTasks, autoEscalateOverdueTasks
- [x] `src/modules/notification/notificationService.ts` — send, triggerEscalationNotifications, getByEscalationId
- [x] `src/modules/audit/auditLogger.ts` — log, getByEntityId, getByActorId, getAll, getByAction
- [x] `src/modules/auth/rbacService.ts` — hasPermission, assertPermission, getPermissions, canAccess
- [x] `src/main.ts` — dashboard SPA wiring all modules to the UI
- [x] Inline JSDoc on all public methods

**Acceptance criteria:** All modules work together. Dashboard demonstrates all features interactively.

### Task 8: Agentic Development Loop
- [x] Load Context → README.md + PLAN.md attached to agent
- [x] Generate Code → GitHub Copilot agent mode with MCP context
- [x] Run Tests → `npm run test` (32 tests, ~88 % coverage)
- [x] Fix Failures → feed failing test output back to agent
- [x] Commit Changes → conventional commits per module
- [x] Update PLAN.md → check off tasks as completed
- [x] Update STATUS.md → timestamped entries per session

**Acceptance criteria:** All 7 loop steps documented with logs/screenshots.

### Task 9: Unit Tests
- [x] `src/tests/escalation.test.ts` — 10 tests (validation + service)
- [x] `src/tests/notification.test.ts` — 7 tests (send + trigger)
- [x] `src/tests/audit.test.ts` — 6 tests (log + queries + immutability)
- [x] `src/tests/rbac.test.ts` — 9 tests (permissions + team scoping)
- [x] All tests follow Arrange → Act → Assert
- [x] All tests are deterministic (no Date.now() / Math.random() in assertions)
- [x] Coverage ≥ 80 %

**Acceptance criteria:** `npm run test` exits 0. Coverage report shows ≥ 80 % on all modules.

### Task 10: Inline Documentation
- [x] JSDoc on every public method in all 4 modules
- [x] Well-documented vs poorly-documented example in testing docs
- [x] Non-obvious logic explained (self-escalation guard, team-scope in canAccess, append-only log)

**Acceptance criteria:** Every exported function has at minimum a one-line description and @param/@returns.

---

## Phase 7 — Automated Code Review

### Task 11: Pull Request Document
- [x] PR title (conventional commit format)
- [x] Linked user stories (US-101 through US-104)
- [x] Scope summary (single feature set)
- [x] Testing notes (coverage %, edge cases)
- [x] Known limitations

**Acceptance criteria:** PR document created in `docs/PR-DOCUMENT.md`. Scoped to a single feature set.

### Task 12: CodeRabbit Review Workflow
- [x] Security issue comment + resolution
- [x] Missing edge case comment + resolution
- [x] Duplicate code comment + resolution
- [x] Missing tests comment + resolution
- [x] Performance concern comment + resolution

**Acceptance criteria:** Each of the 5 CodeRabbit comments has developer response, resolution action, and justification.

### Task 13: CI Pipeline
- [x] `docs/CI-PIPELINE.yaml` — GitHub Actions workflow
- [x] Steps: checkout, setup Node, install, lint, test, coverage gate (80 %), build
- [x] Runs on push to `main` and on all PRs

**Acceptance criteria:** Pipeline file is valid YAML. All jobs defined. Coverage gate blocks merge if < 80 %.
