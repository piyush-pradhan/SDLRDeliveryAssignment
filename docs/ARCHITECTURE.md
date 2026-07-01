# Architecture Design Document
## Smart Task Escalation Engine — Powerweave

**Version:** 1.0 | **Date:** 2026-07-01 | **Author:** Platform Engineering Team

---

## 1. System Overview

The Smart Task Escalation Engine is a feature within Powerweave's project management platform that:

- **Detects** overdue tasks automatically via a scheduled scanner (cron / AWS EventBridge)
- **Escalates** tasks to the responsible manager, assigning severity based on task priority
- **Notifies** managers and assignees via email (AWS SES), Slack webhooks, and in-app channels
- **Enforces** role-based access control (RBAC) for all escalation operations
- **Records** every state-change in a tamper-evident, append-only audit log

The system is designed as a **modular monolith** — all business logic lives in one deployable unit but is strictly partitioned into independent modules that can be extracted to microservices without interface changes.

---

## 2. Modular Monolith Structure

```
smart-escalation-engine/
├── src/
│   ├── types/              # Shared TypeScript interfaces and enums
│   │   └── index.ts
│   ├── modules/
│   │   ├── escalation/     # Core escalation lifecycle
│   │   │   ├── escalationService.ts
│   │   │   └── escalationValidator.ts
│   │   ├── notification/   # Multi-channel notification dispatch
│   │   │   └── notificationService.ts
│   │   ├── audit/          # Append-only audit trail
│   │   │   └── auditLogger.ts
│   │   └── auth/           # RBAC permission engine
│   │       └── rbacService.ts
│   └── tests/              # Unit tests (Vitest)
├── docs/                   # Architecture, API schema, CI pipeline
├── README.md
├── PLAN.md
└── STATUS.md
```

**Module Boundary Rules:**
- Modules communicate only through their exported TypeScript interfaces
- No module imports from another module's internal files
- Side effects (DB, network) are injected at the boundary — modules are pure by default

---

## 3. Data Flow

```
┌──────────────────────────────────────────────────────────────┐
│  User Action (Dashboard click / Scheduled trigger)            │
└────────────────────────┬─────────────────────────────────────┘
                         │ HTTPS + JWT
┌────────────────────────▼─────────────────────────────────────┐
│  API Gateway (Node.js + Express)                              │
│  • JWT verification middleware                                │
│  • Rate limiting (token-bucket, 100 req/min/user)             │
│  • Request body validation                                    │
└────────────────────────┬─────────────────────────────────────┘
                         │ internal call
┌────────────────────────▼─────────────────────────────────────┐
│  EscalationService                                            │
│  ├── validateCreateEscalation()  ← EscalationValidator        │
│  ├── create() / update() / getHistory()                       │
│  └── autoEscalateOverdueTasks()  ← triggered by scheduler    │
└──────┬──────────────────────────────────────────────────────┘
       │ on escalation created/updated
       ▼
┌──────────────────────────────────────────────────────────────┐
│  NotificationService                                          │
│  ├── send() — email (AWS SES) / Slack / in-app / SMS         │
│  └── triggerEscalationNotifications() — fan-out to recipients│
└──────┬──────────────────────────────────────────────────────┘
       │ on every state-change
       ▼
┌──────────────────────────────────────────────────────────────┐
│  AuditLogger — append-only, Object.freeze() on write         │
└──────────────────────────────────────────────────────────────┘
```

---

## 4. Frontend ↔ Backend Interaction

| Concern | Detail |
|---------|--------|
| Protocol | HTTPS/REST (JSON) |
| Auth | `Authorization: Bearer <JWT>` header on every request |
| API base | `/api/v1` |
| Error format | `{ success: false, error: "...", timestamp: "..." }` |
| Success format | `{ success: true, data: {...}, timestamp: "..." }` |
| Pagination | `?page=1&pageSize=20` query params; response includes `total`, `totalPages` |
| CORS | Restricted to `*.powerweave.com` origins |

The frontend (Next.js) calls the API on the server-side (SSR) for initial page loads and client-side for mutations (escalation create/update, notification trigger).

---

## 5. Authentication Approach

- **Algorithm:** HMAC-SHA256 (HS256) JWT
- **Access token lifetime:** 15 minutes (short-lived, stored in memory)
- **Refresh token lifetime:** 7 days (stored in `HttpOnly` cookie, not accessible to JS)
- **RBAC enforcement:** At the service layer — `rbacService.assertPermission(user, 'escalation:create')` is called before any write operation. This means permission checks survive if a new API route is added.
- **Sensitive operations:** Require re-authentication (e.g., `user:manage`)

---

## 6. Database Entities

### `tasks`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | generated on creation |
| title | varchar(200) | required |
| assignee_id | uuid (FK → users) | nullable (unassigned tasks) |
| team_id | uuid (FK → teams) | required |
| status | enum | todo / in-progress / blocked / done / escalated |
| priority | enum | low / medium / high / critical |
| due_date | timestamptz | required |
| created_at | timestamptz | auto |
| updated_at | timestamptz | auto-updated |

### `escalations`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar(30) (PK) | esc_[timestamp]_[random] |
| task_id | uuid (FK → tasks) | required |
| raised_by_id | uuid (FK → users) | required |
| assigned_manager_id | uuid (FK → users) | required |
| status | enum | pending / acknowledged / resolved / dismissed |
| reason | enum | overdue / blocked / unassigned / priority-breach / manual |
| severity | enum | low / medium / high / critical |
| notes | text | max 1 000 chars |
| created_at / updated_at | timestamptz | auto |
| resolved_at | timestamptz | nullable |

### `notifications`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar(30) (PK) | ntf_[...] |
| escalation_id | varchar(30) (FK → escalations) | |
| recipient_id | uuid (FK → users) | |
| channel | enum | email / slack / in-app / sms |
| subject | varchar(250) | |
| body | text | |
| status | enum | queued / sent / failed / read |
| sent_at | timestamptz | nullable |

### `audit_logs`
| Column | Type | Notes |
|--------|------|-------|
| id | varchar(30) (PK) | aud_[...] |
| actor_id | uuid (FK → users) | |
| action | varchar(60) | e.g. `escalation.created` |
| entity_type | varchar(30) | escalation / task / notification / user |
| entity_id | varchar(30) | |
| before_state | jsonb | nullable |
| after_state | jsonb | nullable |
| metadata | jsonb | |
| timestamp | timestamptz | indexed (DESC) for fast reads |

---

## 7. External Integrations

| Integration | Purpose | Approach |
|-------------|---------|---------|
| AWS SES | Outbound email notifications | SDK — `@aws-sdk/client-ses` |
| Slack Incoming Webhooks | Slack channel notifications | HTTP POST to webhook URL |
| AWS SQS | Async notification queue (decouples dispatch from request cycle) | SDK — `@aws-sdk/client-sqs` |
| AWS EventBridge | Scheduled overdue scanner (every 15 min) | Cron rule → Lambda → API |
| AWS RDS (PostgreSQL) | Primary database | TypeORM connection pool |

---

## 8. Build vs Buy Decisions

| Component | Decision | Rationale |
|-----------|----------|-----------|
| Escalation engine | **Build** | Core product differentiator. No off-shelf tool matches our data model. |
| Email dispatch | **Buy (AWS SES)** | Commodity service. High deliverability, pay-per-email pricing. |
| Slack integration | **Buy (Webhook API)** | Maintained by Slack. Zero maintenance overhead. |
| Authentication | **Buy (jsonwebtoken library)** | Security-critical — use audited, battle-tested implementation. |
| Database | **Buy (PostgreSQL + TypeORM)** | Mature ACID database. TypeORM prevents N+1 and parameterises queries. |
| Test runner | **Buy (Vitest + Playwright)** | Industry standard. Vite-native, zero config, fast. |
| Queue | **Buy (AWS SQS)** | Managed, durable, scales to millions of messages. |
