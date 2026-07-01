# Smart Task Escalation Engine

**Organisation:** Powerweave | **Team:** Platform Engineering | **Phase:** SDLR Delivery (5–7)

---

## Capability Overview

The Smart Task Escalation Engine automatically detects overdue tasks, escalates them to the responsible manager, dispatches multi-channel notifications, and records every state change in a tamper-evident audit trail. It enforces role-based access control (RBAC) so that only authorised users can create, update, or resolve escalations.

---

## Business Objective

Reduce task overdue leakage by **≥ 80 %** within one quarter by replacing manual follow-up with an automated, auditable escalation workflow. This directly supports Powerweave's Q3 OKR: *"Zero unacknowledged critical escalations within 24 hours."*

---

## Setup Instructions

### Prerequisites

| Tool | Version |
|------|---------|
| Node.js | ≥ 20 LTS |
| npm | ≥ 10 |
| PostgreSQL | ≥ 15 (production only; prototype uses in-memory store) |

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/powerweave/smart-escalation-engine.git
cd smart-escalation-engine

# 2. Install dependencies
npm install

# 3. Start the dev server (prototype dashboard)
npm run dev
```

The dashboard will be available at `http://localhost:5173`.

### Running Tests

```bash
# Run all unit tests once
npm run test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

---

## Dependencies

| Package | Purpose |
|---------|---------|
| `vite` | Fast ESM dev server & bundler |
| `typescript` | Static type checking |
| `vitest` | Unit test runner (Vitest is Vite-native, zero config) |
| `@vitest/coverage-v8` | V8-based code coverage |

**Production stack (not in this prototype):**

| Package | Purpose |
|---------|---------|
| `express` | HTTP server |
| `typeorm` | PostgreSQL ORM |
| `jsonwebtoken` | JWT auth |
| `@aws-sdk/client-ses` | Email via AWS SES |
| `@slack/webhook` | Slack notifications |

---

## Quickstart Guide

1. Open `http://localhost:5173` after `npm run dev`.
2. The **Dashboard** tab shows live metrics: overdue tasks, pending escalations, notification count.
3. Click **Tasks** to browse all tasks. Overdue tasks are highlighted with a red `OVERDUE` badge.
4. Click **Escalate** on any task row to manually create an escalation (requires `engineer` role or above).
5. Click **Run Auto-Escalation** (top-right) to simulate the scheduled overdue scanner.
6. Use the **Role Switcher** (sidebar footer) to explore the UI as different roles (`admin`, `manager`, `engineer`, `viewer`) — notice how action buttons appear/disappear based on RBAC.
7. Click **Escalations** to see all cases and resolve/acknowledge/dismiss them.
8. Click **Notifications** to see the dispatch log. Click **Audit Log** for the immutable trail.
9. Click **Architecture** to explore the system design, module map, data flow, and RBAC matrix.
10. Click **SDLR Docs** to read all assignment artifacts in-app.
