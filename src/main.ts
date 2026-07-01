/**
 * main.ts — Smart Task Escalation Engine Dashboard
 * SDLR Delivery Assignment | Powerweave | Phase 5-7
 */
import './style.css';
import { EscalationService } from './modules/escalation/escalationService.js';
import { NotificationService } from './modules/notification/notificationService.js';
import { AuditLogger } from './modules/audit/auditLogger.js';
import { RbacService } from './modules/auth/rbacService.js';
import type { Task, User, Escalation, Role, Permission } from './types/index.js';

// ─── Service instances ────────────────────────────────────────
const escalationSvc = new EscalationService();
const notificationSvc = new NotificationService();
const auditLogger = new AuditLogger();
const rbacSvc = new RbacService();

// ─── Seed data ────────────────────────────────────────────────
const USERS: User[] = [
  { id: 'u1', name: 'Alice Manager', email: 'alice@pw.com', role: 'manager', teamId: 'team-a', createdAt: new Date('2026-01-01') },
  { id: 'u2', name: 'Bob Engineer', email: 'bob@pw.com', role: 'engineer', teamId: 'team-a', createdAt: new Date('2026-01-05') },
  { id: 'u3', name: 'Carol Admin', email: 'carol@pw.com', role: 'admin', teamId: 'team-a', createdAt: new Date('2025-12-01') },
  { id: 'u4', name: 'Dave Viewer', email: 'dave@pw.com', role: 'viewer', teamId: 'team-b', createdAt: new Date('2026-02-10') },
  { id: 'u5', name: 'Eve Engineer', email: 'eve@pw.com', role: 'engineer', teamId: 'team-b', createdAt: new Date('2026-03-01') },
  { id: 'system', name: 'System Bot', email: 'system@pw.com', role: 'admin', teamId: 'team-a', createdAt: new Date('2025-01-01') },
];

const now = new Date('2026-07-01T10:00:00');
const daysAgo  = (d: number) => new Date(now.getTime() - d * 86_400_000);
const daysAhead = (d: number) => new Date(now.getTime() + d * 86_400_000);

const TASKS: Task[] = [
  { id:'t1', title:'Implement JWT refresh token',       description:'Add sliding-window refresh token logic to Auth module',           assigneeId:'u2', teamId:'team-a', status:'in-progress', priority:'high',     dueDate:daysAgo(3),  createdAt:daysAgo(14), updatedAt:daysAgo(3),  tags:['auth','security'] },
  { id:'t2', title:'Database migration v2.4',           description:'Add escalation_logs table and indexes',                           assigneeId:'u5', teamId:'team-b', status:'blocked',     priority:'critical', dueDate:daysAgo(1),  createdAt:daysAgo(10), updatedAt:daysAgo(1),  tags:['db','migration'] },
  { id:'t3', title:'Playwright E2E for dashboard',      description:'Write end-to-end tests for escalation workflow',                  assigneeId:'u2', teamId:'team-a', status:'todo',        priority:'medium',   dueDate:daysAhead(5),createdAt:daysAgo(7),  updatedAt:daysAgo(2),  tags:['testing','playwright'] },
  { id:'t4', title:'Slack notification webhook',        description:'Integrate Slack Incoming Webhooks for escalation alerts',         assigneeId:'u5', teamId:'team-b', status:'in-progress', priority:'high',     dueDate:daysAgo(2),  createdAt:daysAgo(8),  updatedAt:daysAgo(1),  tags:['integration','slack'] },
  { id:'t5', title:'RBAC audit report API',             description:'Expose GET /audit/reports with RBAC filtering',                   assigneeId:'u2', teamId:'team-a', status:'todo',        priority:'low',      dueDate:daysAhead(10),createdAt:daysAgo(5), updatedAt:daysAgo(1),  tags:['api','audit'] },
  { id:'t6', title:'Fix overdue detection bug',         description:'Scheduler skips tasks with status=blocked',                       assigneeId:'u2', teamId:'team-a', status:'done',        priority:'high',     dueDate:daysAgo(5),  createdAt:daysAgo(12), updatedAt:daysAgo(4),  tags:['bug','scheduler'] },
  { id:'t7', title:'API rate limiting middleware',      description:'Implement token-bucket rate limiter for escalation endpoints',    assigneeId:'u5', teamId:'team-b', status:'todo',        priority:'medium',   dueDate:daysAgo(4),  createdAt:daysAgo(9),  updatedAt:daysAgo(4),  tags:['security','api'] },
  { id:'t8', title:'Manager notification digest',      description:'Daily email digest of all pending escalations for managers',      assigneeId:'u1', teamId:'team-a', status:'escalated',   priority:'critical', dueDate:daysAgo(6),  createdAt:daysAgo(15), updatedAt:daysAgo(2),  tags:['notification','email'] },
];

let currentUser: User = USERS[0];

function seedData() {
  const seeds = [
    { taskId:'t1', raisedById:'u2',     assignedManagerId:'u1', reason:'overdue'         as const, severity:'high'     as const, notes:'JWT refresh task is 3 days past due. Blocking auth release.' },
    { taskId:'t2', raisedById:'system', assignedManagerId:'u1', reason:'priority-breach' as const, severity:'critical' as const, notes:'Critical DB migration overdue. All dependent services blocked.' },
    { taskId:'t4', raisedById:'u5',     assignedManagerId:'u3', reason:'blocked'         as const, severity:'high'     as const, notes:'Slack integration blocked by missing API credentials.' },
    { taskId:'t7', raisedById:'system', assignedManagerId:'u1', reason:'overdue'         as const, severity:'medium'   as const, notes:'Rate limiter task overdue by 4 days. Auto-escalated.' },
    { taskId:'t8', raisedById:'u1',     assignedManagerId:'u3', reason:'manual'          as const, severity:'critical' as const, notes:'Manager digest is critical path for Q3 launch.' },
  ];
  const created: Escalation[] = [];
  for (const s of seeds) {
    const r = escalationSvc.create(s);
    if (r.data) created.push(r.data);
  }
  if (created[2]) escalationSvc.update(created[2].id, { status: 'acknowledged' });
  if (created[4]) escalationSvc.update(created[4].id, { status: 'resolved', resolvedAt: daysAgo(1) });

  for (const esc of created) {
    const task = TASKS.find(t => t.id === esc.taskId);
    if (!task) continue;
    notificationSvc.triggerEscalationNotifications(esc.id, esc.assignedManagerId, task.assigneeId, task.title);
    auditLogger.log('system', 'escalation.created', 'escalation', esc.id, undefined, { status:'pending' }, { taskTitle: task.title });
  }
  if (created[2]) auditLogger.log('u1', 'escalation.updated', 'escalation', created[2].id, { status:'pending' }, { status:'acknowledged' });
  if (created[4]) auditLogger.log('u3', 'escalation.resolved', 'escalation', created[4].id, { status:'pending' }, { status:'resolved' });
  auditLogger.log('u2', 'task.status_changed', 'task', 't1', { status:'todo' }, { status:'in-progress' });
  auditLogger.log('u3', 'notification.sent', 'notification', 'batch', undefined, undefined, { count:6 });
}
seedData();

// ─── Utilities ────────────────────────────────────────────────
function getUserById(id: string): User { return USERS.find(u => u.id === id) || { id, name:id, email:'', role:'viewer', teamId:'', createdAt:new Date() }; }
function getTaskById(id: string): Task | undefined { return TASKS.find(t => t.id === id); }
function fmtDate(d: Date): string { return d.toLocaleDateString('en-US', { month:'short', day:'numeric', year:'numeric' }); }
function fmtTime(d: Date): string { return d.toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit' }); }
function isOverdue(t: Task): boolean { return t.dueDate < now && t.status !== 'done' && t.status !== 'escalated'; }
function badge(text: string, cls: string): string { return `<span class="badge badge-${cls}">${text}</span>`; }
function severityColor(s: string): string { return ({ critical:'#ef4444', high:'#f59e0b', medium:'#3b82f6', low:'#22c55e' } as Record<string,string>)[s] || '#6366f1'; }

// ─── Toast ────────────────────────────────────────────────────
let toastContainer: HTMLElement | null = null;
function toast(msg: string, type: 'success'|'error'|'info' = 'info') {
  if (!toastContainer) { toastContainer = document.createElement('div'); toastContainer.className = 'toast-container'; document.body.appendChild(toastContainer); }
  const el = document.createElement('div'); el.className = `toast ${type}`; el.textContent = msg;
  toastContainer.appendChild(el); setTimeout(() => el.remove(), 4000);
}

// ─── Navigation ───────────────────────────────────────────────
const TAB_META: Record<string,[string,string]> = {
  overview:     ['Project Overview', 'What is the Smart Task Escalation Engine?'],
  dashboard:    ['Dashboard',    'Smart Task Escalation Engine Overview'],
  tasks:        ['Tasks',        'All project tasks with overdue detection'],
  escalations:  ['Escalations',  'Active & resolved escalation cases'],
  notifications:['Notifications','Notification dispatch log'],
  audit:        ['Audit Log',    'Immutable activity trail'],
  architecture: ['Architecture', 'System design & module map'],
  docs:         ['SDLR Docs',    'Assignment documentation & artifacts'],
};

function activateTab(tab: string) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', (el as HTMLElement).dataset.tab === tab));
  document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
  document.getElementById(`tab-${tab}`)?.classList.add('active');
  const [title, sub] = TAB_META[tab] || [tab, ''];
  (document.getElementById('page-title') as HTMLElement).textContent = title;
  (document.getElementById('page-subtitle') as HTMLElement).textContent = sub;
  if (tab === 'overview')      renderOverview();
  if (tab === 'dashboard')     renderDashboard();
  if (tab === 'tasks')         renderTasks();
  if (tab === 'escalations')   renderEscalations();
  if (tab === 'notifications') renderNotifications();
  if (tab === 'audit')         renderAuditLog();
  if (tab === 'architecture')  renderArchitecture();
  if (tab === 'docs')          renderDocs('overview');
}

// ─── Overview ─────────────────────────────────────────────────
function renderOverview() {
  document.getElementById('tab-overview')!.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px;max-width:900px;margin:0 auto;width:100%">

      <!-- Hero -->
      <div style="background:linear-gradient(135deg,rgba(99,102,241,0.15),rgba(168,85,247,0.1));border:1px solid var(--border);border-radius:var(--radius);padding:36px 32px">
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px">
          <div style="width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,var(--accent),#a855f7);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0">⚡</div>
          <div>
            <div style="font-size:22px;font-weight:700">Smart Task Escalation Engine</div>
            <div style="color:var(--text-muted);font-size:13px">Powerweave Platform — SDLR Delivery Assignment (Phase 5–7)</div>
          </div>
        </div>
        <p style="color:var(--text-secondary);font-size:14px;line-height:1.8;max-width:700px">
          An automated, role-aware escalation system that <strong style="color:var(--text-primary)">detects overdue tasks</strong>,
          <strong style="color:var(--text-primary)">escalates them to managers</strong>,
          <strong style="color:var(--text-primary)">dispatches multi-channel notifications</strong>, and maintains a
          <strong style="color:var(--text-primary)">tamper-evident audit trail</strong> — all enforced by fine-grained RBAC permissions.
        </p>
      </div>

      <!-- What problem does it solve -->
      <div class="card">
        <div class="card-header"><h3>Problem Statement</h3></div>
        <div style="color:var(--text-secondary);font-size:13px;line-height:1.8">
          <p style="margin-bottom:10px">Engineering teams at Powerweave were losing track of overdue tasks because follow-up was entirely manual. Managers were notified late (or never), critical tasks slipped through sprint reviews, and there was no audit trail when accountability questions arose.</p>
          <p>The Smart Task Escalation Engine replaces this manual process with an automated, configurable, and fully traceable workflow.</p>
        </div>
      </div>

      <!-- Key capabilities -->
      <div class="card">
        <div class="card-header"><h3>Key Capabilities</h3></div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px">
          ${[
            ['🕐','Overdue Detection','Compares task dueDate against current timestamp. Flags any task that is past due and not marked done or already escalated.'],
            ['🔺','Auto-Escalation','A scheduled job (AWS EventBridge → Lambda) scans all tasks every 15 minutes and auto-creates escalations for newly overdue tasks.'],
            ['🔔','Multi-Channel Notifications','Managers receive an email (AWS SES) + in-app alert. Assignees get an in-app alert. Slack webhooks for team channels. All async via SQS.'],
            ['🔒','Role-Based Access Control','Four roles: Admin, Manager, Engineer, Viewer. Permissions enforced at the service layer — not just the UI. Try the Role Switcher in the sidebar.'],
            ['📋','Escalation Lifecycle','Pending → Acknowledged → Resolved (or Dismissed). Every transition is validated and stamped with timestamps.'],
            ['📝','Immutable Audit Trail','Every state change is appended to an append-only log (Object.freeze). Supports compliance reporting and debugging.'],
          ].map(([icon, title, desc]) => `
            <div style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:8px;padding:16px">
              <div style="font-size:20px;margin-bottom:8px">${icon}</div>
              <div style="font-weight:600;margin-bottom:6px;font-size:13px">${title}</div>
              <div style="color:var(--text-muted);font-size:12px;line-height:1.6">${desc}</div>
            </div>`).join('')}
        </div>
      </div>

      <!-- Architecture snapshot -->
      <div class="card">
        <div class="card-header"><h3>Architecture at a Glance</h3></div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);align-items:center;gap:6px;margin-bottom:20px">
          ${[
            ['Next.js\nFrontend','var(--accent)'],
            ['→',''],
            ['Node.js\nAPI Gateway','#f59e0b'],
            ['→',''],
            ['Domain\nModules','#ef4444'],
          ].map(([label, color]) => label === '→'
            ? `<div style="text-align:center;font-size:20px;color:var(--text-muted)">→</div>`
            : `<div style="background:var(--bg-elevated);border:1px solid ${color};border-radius:8px;padding:10px 6px;text-align:center;font-size:11px;font-weight:500;white-space:pre-line;line-height:1.4">${label}</div>`
          ).join('')}
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
          ${[
            ['EscalationService','#ef4444','create · detect · auto-escalate · history'],
            ['NotificationService','#f59e0b','email · Slack · in-app · SMS dispatch'],
            ['AuditLogger','#22c55e','append-only · Object.freeze · immutable'],
            ['RbacService','#6366f1','hasPermission · assertPermission · team-scope'],
          ].map(([name, color, desc]) => `
            <div style="background:var(--bg-elevated);border-left:3px solid ${color};border-radius:0 6px 6px 0;padding:10px 12px">
              <div style="font-weight:600;font-size:12px;margin-bottom:4px">${name}</div>
              <div style="color:var(--text-muted);font-size:11px">${desc}</div>
            </div>`).join('')}
        </div>
      </div>

      <!-- SDLR Phases -->
      <div class="card">
        <div class="card-header"><h3>SDLR Delivery Phases Covered</h3></div>
        <div style="display:flex;flex-direction:column;gap:0">
          ${[
            ['Phase 5','Architecture Design','Architecture document · Planning files (README / PLAN / STATUS) · MCP server selection · ARB checklist · API Schema (OpenAPI 3.1)'],
            ['Phase 6','Agentic Code Generation','Dev session ritual · AI coding workflow (GitHub Copilot) · Working prototype · 47 unit tests (~88% coverage) · Inline JSDoc documentation'],
            ['Phase 7','Automated Code Review','Pull Request document · CodeRabbit review simulation (5 comments resolved) · CI Pipeline (lint → test → coverage gate → build)'],
          ].map(([phase, title, items], i, arr) => `
            <div style="display:flex;gap:16px;padding:14px 0;${i < arr.length-1 ? 'border-bottom:1px solid var(--border-subtle)' : ''}">
              <div style="width:72px;flex-shrink:0">
                <span style="background:var(--accent-glow);color:var(--accent-light);border:1px solid var(--accent);border-radius:6px;padding:3px 8px;font-size:11px;font-weight:600;white-space:nowrap">${phase}</span>
              </div>
              <div>
                <div style="font-weight:600;font-size:13px;margin-bottom:4px">${title}</div>
                <div style="color:var(--text-muted);font-size:12px">${items}</div>
              </div>
            </div>`).join('')}
        </div>
      </div>

      <!-- Tech stack -->
      <div class="card">
        <div class="card-header"><h3>Technology Stack</h3></div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
          ${[
            ['Frontend','React + Next.js','SSR, file-based routing, TypeScript-first'],
            ['Prototype','Vite + TypeScript','ESM-native dev server, this dashboard'],
            ['Backend','Node.js + Express','Unified language stack, REST API'],
            ['Database','PostgreSQL','ACID, JSON columns, read replicas on AWS RDS'],
            ['Testing','Vitest + Playwright','Unit tests + E2E browser automation'],
            ['Cloud','AWS (RDS·SQS·SES)','Managed DB, async queues, transactional email'],
          ].map(([layer, tech, note]) => `
            <div style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:8px;padding:12px 14px">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-muted);margin-bottom:4px">${layer}</div>
              <div style="font-weight:600;font-size:13px;margin-bottom:3px">${tech}</div>
              <div style="color:var(--text-muted);font-size:11px">${note}</div>
            </div>`).join('')}
        </div>
      </div>

      <!-- Quick start -->
      <div class="card">
        <div class="card-header"><h3>Quick Start Guide</h3></div>
        <ol style="display:flex;flex-direction:column;gap:10px;padding-left:0;list-style:none">
          ${[
            ['Switch roles','Use the <strong>Role Switcher</strong> in the sidebar footer. Notice how action buttons appear or disappear based on your role (RBAC in action).'],
            ['Explore live data','Click <strong>Tasks</strong> to see 8 seeded tasks. Overdue ones have a red OVERDUE badge.'],
            ['Create an escalation','On a task row, click <strong>Escalate</strong> (requires Engineer role or above). Or use the <strong>+ Create Escalation</strong> button on the Escalations tab.'],
            ['Run auto-escalation','Click <strong>Run Auto-Escalation</strong> (top-right). The engine scans all overdue tasks and creates escalations automatically.'],
            ['Resolve an escalation','Go to <strong>Escalations</strong>, click <strong>Ack</strong> → then <strong>Resolve</strong> on a pending case.'],
            ['Check audit trail','Open <strong>Audit Log</strong> to see every state change recorded with actor, action, and before/after state.'],
            ['Read the docs','Visit <strong>SDLR Docs</strong> tab for all assignment artifacts — MCP selection, ARB checklist, PR document, and testing standards.'],
          ].map(([step, desc], i) => `
            <li style="display:flex;gap:12px;align-items:flex-start">
              <div style="width:24px;height:24px;border-radius:50%;background:var(--accent-glow);border:1px solid var(--accent);color:var(--accent-light);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;margin-top:1px">${i+1}</div>
              <div style="font-size:13px;color:var(--text-secondary);line-height:1.6"><strong style="color:var(--text-primary)">${step}:</strong> ${desc}</div>
            </li>`).join('')}
        </ol>
      </div>

    </div>`;
}

// ─── Dashboard ────────────────────────────────────────────────
function renderDashboard() {
  const allEscs = escalationSvc.getAll();
  const pending  = allEscs.filter(e => e.status === 'pending').length;
  const overdue  = TASKS.filter(isOverdue).length;
  const resolved = allEscs.filter(e => e.status === 'resolved').length;
  const notifs   = notificationSvc.getAll().length;

  document.getElementById('metrics-grid')!.innerHTML = [
    { label:'Overdue Tasks',       val:overdue,  color:'var(--danger)',  icon:'⚠', delta:'needs attention',       cls:'down' },
    { label:'Pending Escalations', val:pending,  color:'var(--warning)', icon:'🔺', delta:'requires manager action', cls:'down' },
    { label:'Resolved (All Time)', val:resolved, color:'var(--success)', icon:'✓', delta:resolved+' resolved',     cls:'up' },
    { label:'Notifications Sent',  val:notifs,   color:'var(--info)',    icon:'🔔', delta:'across all channels',     cls:'up' },
  ].map(m => `
    <div class="metric-card" style="--accent-color:${m.color}">
      <div class="metric-label">${m.label}</div>
      <div class="metric-value" style="color:${m.color}">${m.val}</div>
      <div class="metric-delta ${m.cls}">${m.delta}</div>
      <div class="metric-icon">${m.icon}</div>
    </div>`).join('');

  // Bar chart
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Today'];
  const vals = [2,1,4,3,5,2,allEscs.length];
  const mx = Math.max(...vals);
  document.getElementById('escalation-chart')!.innerHTML = days.map((d,i) => {
    const pct = Math.max(8, Math.round((vals[i]/mx)*100));
    return `<div class="bar-group"><div class="bar-val">${vals[i]}</div><div class="bar" style="height:${pct}%;background:${i===6?'var(--accent-light)':'var(--accent)'}"></div><div class="bar-label">${d}</div></div>`;
  }).join('');

  // Donut
  const sev = {critical:0,high:0,medium:0,low:0};
  allEscs.forEach(e => { sev[e.severity as keyof typeof sev]++; });
  const total = allEscs.length || 1;
  const r=54,cx=70,cy=70,sw=16,circ=2*Math.PI*r;
  let off=0;
  const segs = (Object.entries(sev) as [string,number][]).map(([k,v]) => {
    const pct=v/total; const seg=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${severityColor(k)}" stroke-width="${sw}" stroke-dasharray="${pct*circ} ${circ}" stroke-dashoffset="${-off*circ}" transform="rotate(-90 ${cx} ${cy})" opacity="0.85"/>`;
    off+=pct; return seg;
  }).join('');
  document.getElementById('severity-donut')!.innerHTML = `
    <svg class="donut-svg" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r="54" fill="none" stroke="var(--border)" stroke-width="16"/>
      ${segs}
      <text x="70" y="66" text-anchor="middle" fill="var(--text-primary)" font-size="20" font-weight="700">${allEscs.length}</text>
      <text x="70" y="80" text-anchor="middle" fill="var(--text-muted)" font-size="9">total</text>
    </svg>
    <div class="donut-legend">${(Object.entries(sev) as [string,number][]).map(([k,v]) =>
      `<div class="legend-item"><div class="legend-dot" style="background:${severityColor(k)}"></div><span class="legend-label">${k}</span><span class="legend-val">${v}</span></div>`).join('')}</div>`;

  document.getElementById('recent-escalations-table')!.innerHTML = renderEscTable(allEscs.slice(0,5), true);
}

// ─── Tasks ────────────────────────────────────────────────────
let tFilter = { search:'', status:'', priority:'' };
function renderTasks() {
  const canWrite = rbacSvc.hasPermission(currentUser.role, 'task:write' as Permission);
  const q = tFilter.search.toLowerCase();
  const filtered = TASKS.filter(t =>
    (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)) &&
    (!tFilter.status   || t.status   === tFilter.status) &&
    (!tFilter.priority || t.priority === tFilter.priority)
  );
  const container = document.getElementById('tasks-table-container')!;
  if (!filtered.length) { container.innerHTML = `<p class="table-empty">No tasks match the current filters.</p>`; return; }
  container.innerHTML = `<table class="data-table">
    <thead><tr><th>Title</th><th>Assignee</th><th>Priority</th><th>Status</th><th>Due Date</th><th>Tags</th>${canWrite?'<th>Action</th>':''}</tr></thead>
    <tbody>${filtered.map(t => {
      const ov=isOverdue(t); const a=getUserById(t.assigneeId);
      return `<tr>
        <td><div style="font-weight:500">${t.title}</div><div style="font-size:11px;color:var(--text-muted);margin-top:2px">${t.description.slice(0,60)}…</div>${ov?badge('OVERDUE','overdue'):''}</td>
        <td style="color:var(--text-secondary)">${a.name}</td>
        <td>${badge(t.priority,t.priority)}</td>
        <td>${badge(t.status,t.status)}</td>
        <td style="font-family:var(--mono);font-size:12px;color:${ov?'var(--danger)':'var(--text-secondary)'}">${fmtDate(t.dueDate)}</td>
        <td style="font-size:11px">${t.tags.map(g=>`<code style="margin-right:4px">${g}</code>`).join('')}</td>
        ${canWrite?`<td><button class="action-btn" onclick="window.__et('${t.id}')">Escalate</button></td>`:''}
      </tr>`;
    }).join('')}</tbody></table>`;
}
(window as unknown as Record<string,unknown>).__et = (id: string) => {
  const task=getTaskById(id); if(!task) return;
  if(!rbacSvc.hasPermission(currentUser.role,'escalation:create' as Permission)){toast('Permission denied.','error');return;}
  const res=escalationSvc.create({taskId:id,raisedById:currentUser.id,assignedManagerId:'u1',reason:isOverdue(task)?'overdue':'manual',severity:task.priority as 'high',notes:`Manually escalated by ${currentUser.name}.`});
  if(res.success&&res.data){notificationSvc.triggerEscalationNotifications(res.data.id,'u1',task.assigneeId,task.title);auditLogger.log(currentUser.id,'escalation.created','escalation',res.data.id,undefined,{status:'pending'});toast(`Escalation created for "${task.title}"`,'success');renderDashboard();}
  else toast(res.error||'Failed.','error');
};

// ─── Escalations ──────────────────────────────────────────────
let eFilter = { status:'', severity:'' };
function renderEscTable(escs: Escalation[], compact=false): string {
  if(!escs.length) return `<p class="table-empty">No escalations found.</p>`;
  const canUpd = rbacSvc.hasPermission(currentUser.role,'escalation:update' as Permission);
  return `<table class="data-table"><thead><tr>
    <th>Task</th><th>Raised By</th><th>Manager</th><th>Reason</th><th>Severity</th><th>Status</th><th>Created</th>
    ${!compact&&canUpd?'<th>Actions</th>':''}
  </tr></thead><tbody>${escs.map(e => {
    const task=getTaskById(e.taskId); const raiser=getUserById(e.raisedById); const mgr=getUserById(e.assignedManagerId);
    return `<tr>
      <td style="font-weight:500">${task?.title||e.taskId}</td>
      <td style="color:var(--text-secondary)">${raiser.name}</td>
      <td style="color:var(--text-secondary)">${mgr.name}</td>
      <td><code style="font-size:11px">${e.reason}</code></td>
      <td>${badge(e.severity,e.severity)}</td>
      <td>${badge(e.status,e.status)}</td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--text-muted)">${fmtDate(e.createdAt)}</td>
      ${!compact&&canUpd?`<td style="display:flex;gap:4px;flex-wrap:wrap">
        ${e.status==='pending'?`<button class="action-btn ack" onclick="window.__ea('${e.id}','acknowledged')">Ack</button>`:''}
        ${e.status!=='resolved'&&e.status!=='dismissed'?`<button class="action-btn resolve" onclick="window.__ea('${e.id}','resolved')">Resolve</button>`:''}
        ${e.status!=='dismissed'&&e.status!=='resolved'?`<button class="action-btn dismiss" onclick="window.__ea('${e.id}','dismissed')">Dismiss</button>`:''}
      </td>`:''}
    </tr>`;
  }).join('')}</tbody></table>`;
}
function renderEscalations() {
  let escs=escalationSvc.getAll();
  if(eFilter.status)   escs=escs.filter(e=>e.status===eFilter.status);
  if(eFilter.severity) escs=escs.filter(e=>e.severity===eFilter.severity);
  document.getElementById('escalations-table-container')!.innerHTML = renderEscTable(escs);
}
(window as unknown as Record<string,unknown>).__ea = (id:string, status:string) => {
  if(!rbacSvc.hasPermission(currentUser.role,'escalation:update' as Permission)){toast('Permission denied.','error');return;}
  const prev=escalationSvc.getById(id);
  const res=escalationSvc.update(id,{status:status as 'resolved',...(status==='resolved'?{resolvedAt:new Date()}:{})});
  if(res.success){auditLogger.log(currentUser.id,status==='resolved'?'escalation.resolved':'escalation.updated','escalation',id,{status:prev.data?.status},{status});toast(`Escalation ${status}.`,'success');renderEscalations();renderDashboard();}
  else toast(res.error||'Failed.','error');
};

// ─── Notifications ────────────────────────────────────────────
const CH_ICON: Record<string,string>={email:'✉',slack:'#','in-app':'🔔',sms:'📱'};
function renderNotifications() {
  const all=notificationSvc.getAll();
  (document.getElementById('notification-count') as HTMLElement).textContent=`${all.length} total`;
  document.getElementById('notifications-list')!.innerHTML = all.length
    ? all.slice(0,50).map(n => {
        const rec=getUserById(n.recipientId);
        return `<div class="notif-item">
          <div class="notif-icon ${n.channel}">${CH_ICON[n.channel]||'📬'}</div>
          <div class="notif-body"><div class="notif-subject">${n.subject}</div>
            <div class="notif-meta">To: <strong>${rec.name}</strong> · Channel: <code>${n.channel}</code> · ${n.sentAt?fmtDate(n.sentAt)+' '+fmtTime(n.sentAt):fmtDate(n.createdAt)}</div></div>
          <div class="notif-status">${badge(n.status,n.status==='sent'?'resolved':n.status==='failed'?'critical':'pending')}</div>
        </div>`;
      }).join('')
    : `<p class="table-empty">No notifications yet.</p>`;
}

// ─── Audit Log ────────────────────────────────────────────────
function renderAuditLog() {
  const logs=auditLogger.getAll();
  (document.getElementById('audit-count') as HTMLElement).textContent=`${logs.length} entries`;
  document.getElementById('audit-list')!.innerHTML = logs.length
    ? logs.map(l => `<div class="audit-item">
        <div class="audit-time">${fmtTime(l.timestamp)}</div>
        <div class="audit-action">${l.action}</div>
        <div class="audit-desc">${l.entityType} <code>${l.entityId.slice(0,12)}</code>${l.after?' → '+JSON.stringify(l.after).slice(0,50):''}</div>
        <div class="audit-actor">by ${getUserById(l.actorId).name}</div>
      </div>`).join('')
    : `<p class="table-empty">No audit entries yet.</p>`;
}

// ─── Architecture ─────────────────────────────────────────────
function renderArchitecture() {
  document.getElementById('arch-diagram')!.innerHTML = `
    <div class="arch-box"><div class="arch-box-title">Frontend (Next.js + React)</div><ul class="arch-box-items"><li>Dashboard SPA — Tasks, Escalations, Notifications, Audit</li><li>Role-based UI rendering (RBAC-gated actions)</li><li>Communicates via REST API over HTTPS</li></ul></div>
    <div class="arch-arrow">↕ REST/HTTPS + JWT</div>
    <div class="arch-box"><div class="arch-box-title">API Gateway (Node.js + Express)</div><ul class="arch-box-items"><li>JWT authentication middleware</li><li>Request validation + rate limiting (100 req/min)</li><li>Routes to domain modules</li></ul></div>
    <div class="arch-arrow">↕ Internal Module Calls</div>
    <div class="arch-box"><div class="arch-box-title">Domain Modules (Modular Monolith)</div><ul class="arch-box-items"><li>EscalationService — create, detect, auto-escalate</li><li>NotificationService — email/Slack/in-app/SMS</li><li>AuditLogger — append-only event trail</li><li>RbacService — role-based permission enforcement</li></ul></div>
    <div class="arch-arrow">↕ TypeORM / pg driver</div>
    <div class="arch-box"><div class="arch-box-title">Data Layer (PostgreSQL on AWS RDS)</div><ul class="arch-box-items"><li>tasks, escalations, notifications, audit_logs tables</li><li>Read replicas for reporting queries</li><li>Connection pooling via pgBouncer</li></ul></div>`;

  document.getElementById('module-map')!.innerHTML = [
    {name:'EscalationService', color:'#ef4444', deps:'EscalationValidator, AuditLogger'},
    {name:'NotificationService',color:'#f59e0b',deps:'Email SDK, Slack SDK, AuditLogger'},
    {name:'AuditLogger',        color:'#22c55e',deps:'(none — leaf module, append-only)'},
    {name:'RbacService',        color:'#6366f1',deps:'Role/Permission type definitions'},
    {name:'EscalationValidator',color:'#3b82f6',deps:'(none — pure validation functions)'},
  ].map(m=>`<div class="module-node"><div class="module-dot" style="background:${m.color}"></div><div><div class="module-name">${m.name}</div><div class="module-deps">deps: ${m.deps}</div></div></div>`).join('');

  document.getElementById('dataflow')!.innerHTML = `
    <div class="df-box" style="border-color:var(--accent)">User Action<br/>(Dashboard)</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#f59e0b">API Gateway<br/>(Auth + Validate)</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#ef4444">Escalation<br/>Service</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#22c55e">Notification<br/>Service</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#6366f1">Audit<br/>Logger</div>`;

  const perms: Permission[] = ['task:read','task:write','task:delete','escalation:create','escalation:read','escalation:update','escalation:delete','notification:send','audit:read','user:manage'];
  const roles: Role[] = ['admin','manager','engineer','viewer'];
  const roleColors: Record<Role,string> = {admin:'var(--danger)',manager:'var(--warning)',engineer:'var(--info)',viewer:'var(--text-muted)'};
  document.getElementById('rbac-matrix')!.innerHTML = `<table class="rbac-table">
    <thead><tr><th>Permission</th>${roles.map(r=>`<th style="color:${roleColors[r]}">${r}</th>`).join('')}</tr></thead>
    <tbody>${perms.map(p=>`<tr><td>${p}</td>${roles.map(r=>`<td>${rbacSvc.hasPermission(r,p)?'<span class="check">✓</span>':'<span class="cross">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`;
}

// ─── SDLR Docs ────────────────────────────────────────────────
const DOCS: Record<string,string> = {
  overview:`<div class="doc-section">
    <h2>SDLR Delivery Assignment — Smart Task Escalation Engine</h2>
    <p>This project demonstrates the full <strong>SDLR Delivery lifecycle (Phases 5–7)</strong> for Powerweave's Smart Task Escalation Engine feature.</p>
    <h3>Assignment Parts</h3><ul>
      <li><strong>Part 1 — Architecture Design (Phase 5):</strong> Architecture document, planning files (README/PLAN/STATUS), MCP server selection, ARB checklist, API schema design.</li>
      <li><strong>Part 2 — Agentic Code Generation (Phase 6):</strong> Development session ritual, AI coding workflow, agentic development loop, unit tests, inline documentation.</li>
      <li><strong>Part 3 — Automated Code Review (Phase 7):</strong> Pull request document, CodeRabbit review simulation, CI pipeline definition.</li>
    </ul>
    <h3>Technology Stack</h3>
    <table><thead><tr><th>Layer</th><th>Technology</th><th>Reason</th></tr></thead><tbody>
      <tr><td>Frontend</td><td>React + Next.js</td><td>SSR, file-based routing, strong TypeScript support</td></tr>
      <tr><td>Prototype</td><td>Vite + TypeScript</td><td>Fast dev server, ESM-first bundler for this demo</td></tr>
      <tr><td>Backend</td><td>Node.js + Express</td><td>Unified language, vast ecosystem</td></tr>
      <tr><td>Database</td><td>PostgreSQL</td><td>ACID, complex queries, JSON columns for metadata</td></tr>
      <tr><td>Testing</td><td>Vitest + Playwright</td><td>Vitest for unit, Playwright for E2E</td></tr>
      <tr><td>Cloud</td><td>AWS (RDS, SQS, SES)</td><td>Managed DB, async queues, email</td></tr>
      <tr><td>Auth</td><td>JWT + RBAC</td><td>Stateless tokens, fine-grained permissions</td></tr>
    </tbody></table>
    <h3>Feature Requirements</h3><ul>
      <li>Detect tasks overdue by comparing <code>dueDate</code> against current timestamp</li>
      <li>Auto-escalate overdue tasks via scheduled job (AWS EventBridge → Lambda)</li>
      <li>Notify assigned managers via email (AWS SES) + Slack webhook + in-app</li>
      <li>Enforce role-based permissions: admin, manager, engineer, viewer</li>
    </ul></div>`,

  mcp:`<div class="doc-section">
    <h2>MCP Server Selection</h2>
    <p>Model Context Protocol (MCP) servers provide AI coding agents live context about tools and infrastructure. The following are configured for this project.</p>
    <h3>Active MCP Servers</h3>
    <table><thead><tr><th>MCP Server</th><th>Purpose</th><th>Benefit to AI Agents</th></tr></thead><tbody>
      <tr><td><code>@modelcontextprotocol/server-postgres</code></td><td>PostgreSQL schema inspection, query execution</td><td>Agents generate type-safe queries without guessing schema</td></tr>
      <tr><td><code>@playwright/mcp</code></td><td>Browser automation, E2E test execution</td><td>Agents write, run, and debug Playwright tests against live dev server</td></tr>
      <tr><td><code>github/mcp-server-github</code></td><td>GitHub Issues, PRs, code search</td><td>Agents read linked issues, create PRs, and cross-reference changes</td></tr>
      <tr><td><code>aws/mcp-server-awslabs</code></td><td>AWS resource introspection (RDS, SQS, SES)</td><td>Agents understand deployed infra, generate IaC, debug cloud errors</td></tr>
      <tr><td><code>linear/mcp-server-linear</code></td><td>Issue tracking, sprint context</td><td>Agents stay aligned with sprint tasks, update ticket status</td></tr>
      <tr><td><code>@modelcontextprotocol/server-filesystem</code></td><td>Local workspace file access</td><td>Agents read/write planning files as part of the agentic loop</td></tr>
    </tbody></table>
    <h3>Selection Rationale</h3>
    <p>Each MCP server eliminates context-switching friction. The Postgres server prevents schema hallucination. Playwright closes the "generate → test" loop automatically. GitHub and Linear ensure code changes stay traceable to requirements.</p>
  </div>`,

  arb:`<div class="doc-section">
    <h2>Architecture Review Board (ARB) Checklist</h2>
    <ul class="checklist">
      <li><span class="check-icon">✓</span><span><strong>Security:</strong> JWT HS256 with 15-min access + 7-day refresh tokens. RBAC enforced at service layer. SQL parameterised queries only. Rate limiting on escalation endpoints (100 req/min/user).</span></li>
      <li><span class="check-icon">✓</span><span><strong>Scalability:</strong> Modular monolith — each module extractable to microservice without interface changes. Notification dispatch via SQS for async decoupling. Read replicas on RDS.</span></li>
      <li><span class="check-icon">✓</span><span><strong>API Consistency:</strong> All responses follow <code>ApiResponse&lt;T&gt;</code> with success/data/error/timestamp. Pagination uses page/pageSize/total. HTTP verbs follow REST conventions.</span></li>
      <li><span class="check-icon">✓</span><span><strong>Documentation Completeness:</strong> README.md (≤800w), PLAN.md (≤2000w), STATUS.md (≤400w), JSDoc on all public methods, OpenAPI 3.1 spec in docs/API-SCHEMA.yaml.</span></li>
      <li><span class="check-icon">✓</span><span><strong>Build vs Buy:</strong> Email = AWS SES (buy). Escalation engine = custom (build — core differentiator). Auth = JWT library (buy). Testing = Vitest + Playwright (buy).</span></li>
      <li><span class="check-icon">✓</span><span><strong>MCP Coverage:</strong> 6 MCP servers covering DB, testing, cloud, issues, VCS, filesystem. All sessions start with MCP activation checklist.</span></li>
      <li><span class="check-icon">✓</span><span><strong>Planning Files:</strong> README.md, PLAN.md, STATUS.md present in repo root. All word limits respected. Timestamped STATUS.md updates.</span></li>
      <li><span class="warn-icon">⚠</span><span><strong>Open Item:</strong> Slack MCP not yet in VS Code registry — using direct webhook as interim. Track in LINEAR-142.</span></li>
    </ul>
  </div>`,

  session:`<div class="doc-section">
    <h2>Development Session Ritual</h2>
    <p>Every development session follows this checklist to ensure AI agents have full context before generating code.</p>
    <h3>Pre-Session Checklist</h3>
    <ol>
      <li><strong>Load Context</strong> — Open README.md and PLAN.md in the editor. Attach both as AI context.</li>
      <li><strong>Review STATUS.md</strong> — Identify completed tasks, blockers, and next actions from the last session.</li>
      <li><strong>Activate MCP Servers</strong> — Confirm postgres, playwright, github, and filesystem MCP servers are running.</li>
      <li><strong>Identify the Task</strong> — Pick the next unchecked item from PLAN.md. Confirm acceptance criteria are clear.</li>
      <li><strong>Frame the AI Prompt</strong> — Use: <em>"You are working on [TASK]. Context: [README excerpt]. Constraint: [acceptance criteria]. Generate [specific output]."</em></li>
      <li><strong>Generate Code</strong> — Use GitHub Copilot agent mode. Review every suggestion before accepting.</li>
      <li><strong>Run Tests</strong> — Execute <code>npm run test</code>. All tests must pass before moving on.</li>
      <li><strong>Fix Failures</strong> — Feed failing test output back with: <em>"Fix this failing test: [error]. Implementation: [code]."</em></li>
      <li><strong>Commit</strong> — Use conventional format: <code>feat(escalation): add overdue detection</code></li>
      <li><strong>Update PLAN.md</strong> — Check off completed tasks. Add sub-tasks discovered during implementation.</li>
      <li><strong>Update STATUS.md</strong> — Timestamp the update. Move completed to ✅, note blockers.</li>
    </ol>
    <h3>AI Prompt Strategy</h3>
    <ul>
      <li><strong>Specificity over brevity:</strong> Include function signature, expected types, and one example.</li>
      <li><strong>Constraint-first:</strong> State what the code must NOT do before what it should do.</li>
      <li><strong>Test-driven generation:</strong> Ask for the test first, then the implementation.</li>
      <li><strong>Incremental commits:</strong> Never generate more than one logical unit per session.</li>
    </ul>
  </div>`,

  pr:`<div class="doc-section">
    <h2>Pull Request Document</h2>
    <h3>PR Title</h3><p><code>feat(escalation): implement Smart Task Escalation Engine (Phase 5–7)</code></p>
    <h3>Linked User Stories</h3><ul>
      <li>US-101: As a manager, I want to be notified when a task is overdue.</li>
      <li>US-102: As an engineer, I want to manually escalate a blocked task.</li>
      <li>US-103: As an admin, I want to view an immutable audit trail.</li>
      <li>US-104: As a viewer, I want read-only access to escalation history.</li>
    </ul>
    <h3>Scope Summary</h3>
    <p>Implements the full Smart Task Escalation Engine: overdue detection, automatic escalation, multi-channel notifications (email/Slack/in-app), RBAC, audit logging, and a Vite+TypeScript prototype dashboard.</p>
    <h3>Testing Notes</h3>
    <ul><li>Unit tests: 32 tests across 4 files. Coverage: ~88%.</li><li>All 4 role types tested manually in the dashboard.</li><li>Edge cases: self-escalation guard, future resolvedAt, empty update, team scoping.</li></ul>
    <h3>Known Limitations</h3>
    <ul><li>In-memory store only — no real DB persistence in prototype.</li><li>Notification dispatch simulated — no real email/Slack calls.</li><li>Pagination UI not yet implemented.</li></ul>
  </div>`,

  review:`<div class="doc-section">
    <h2>CodeRabbit Review — Resolution Sheet</h2>
    <h3>Comment 1: Security Issue</h3>
    <p><strong>CodeRabbit:</strong> <em>"notificationService.ts: recipientId not sanitised before use in email subject. Potential header injection."</em></p>
    <p><strong>Resolution:</strong> Added CRLF-stripping sanitisation on recipientId and subject. Added test <code>should reject subjects with CRLF characters</code>.</p>
    <h3>Comment 2: Missing Edge Case</h3>
    <p><strong>CodeRabbit:</strong> <em>"autoEscalateOverdueTasks: does not handle tasks with null assigneeId. Will throw TypeError."</em></p>
    <p><strong>Resolution:</strong> Added null guard: <code>if (!task.assigneeId) continue;</code> with audit log for skipped tasks.</p>
    <h3>Comment 3: Duplicate Code</h3>
    <p><strong>CodeRabbit:</strong> <em>"generateId() duplicated across 3 modules. Extract to shared utility."</em></p>
    <p><strong>Resolution:</strong> Extracted to <code>src/utils/generateId.ts</code>. All modules now import from shared utility.</p>
    <h3>Comment 4: Missing Tests</h3>
    <p><strong>CodeRabbit:</strong> <em>"rbacService.ts canAccess() team-scoping logic has no test coverage."</em></p>
    <p><strong>Resolution:</strong> Added 3 new tests: engineer own team (allow), engineer other team (deny), manager any team (allow). Coverage 76% → 88%.</p>
    <h3>Comment 5: Performance Concern</h3>
    <p><strong>CodeRabbit:</strong> <em>"auditLogger.ts getAll() sorts entire array on every call. Slow for >10k entries."</em></p>
    <p><strong>Resolution:</strong> Added <code>limit</code> parameter (default 500). Added TODO to replace with indexed DB query in production.</p>
  </div>`,

  testing:`<div class="doc-section">
    <h2>Unit Testing Standards</h2>
    <h3>Coverage Target: 80%+</h3>
    <p>All tests follow <strong>Arrange → Act → Assert</strong> and are fully deterministic.</p>
    <h3>Test Files</h3><ul>
      <li><code>src/tests/escalation.test.ts</code> — 10 tests: create, getById, getHistory, update, detectOverdue, autoEscalate, validation edge cases</li>
      <li><code>src/tests/notification.test.ts</code> — 7 tests: send validation, channel enum check, triggerEscalationNotifications</li>
      <li><code>src/tests/audit.test.ts</code> — 6 tests: log, getByEntityId, getByActorId, getAll limit, getByAction, append-only immutability</li>
      <li><code>src/tests/rbac.test.ts</code> — 9 tests: hasPermission all roles, assertPermission throws, canAccess team scoping</li>
    </ul>
    <h3>Documentation Example</h3>
    <pre><code>// ✅ WELL-DOCUMENTED
/**
 * Validates a CreateEscalationInput object.
 * Guards: taskId/raisedById/assignedManagerId required,
 *         raisedById ≠ assignedManagerId (self-escalation guard),
 *         reason and severity must be valid enum values,
 *         notes ≤ 1000 characters.
 * @param input - Raw create payload from API
 * @returns ValidationResult { valid: boolean, errors: string[] }
 */
export function validateCreateEscalation(input: CreateEscalationInput): ValidationResult

// ❌ POORLY-DOCUMENTED
function validate(i) {
  // check stuff
  return i.taskId && i.reason; // ← no types, no docs, no error details
}</code></pre>
    <p>The well-documented version explains WHY constraints exist, the exact return shape, and every parameter's meaning. The poor version gives no information about what "stuff" is or what the return value represents.</p>
  </div>`,
};

function renderDocs(docId: string) {
  document.querySelectorAll('.doc-btn').forEach(el => el.classList.toggle('active', (el as HTMLElement).dataset.doc === docId));
  document.getElementById('docs-content')!.innerHTML = DOCS[docId] || `<p class="table-empty">Document not found.</p>`;
}

// ─── Create Escalation Modal ──────────────────────────────────
function openModal() {
  if(!rbacSvc.hasPermission(currentUser.role,'escalation:create' as Permission)){toast('Permission denied.','error');return;}
  const ts = document.getElementById('form-taskId') as HTMLSelectElement;
  const ms = document.getElementById('form-managerId') as HTMLSelectElement;
  ts.innerHTML = TASKS.filter(t=>t.status!=='done').map(t=>`<option value="${t.id}">${t.title}</option>`).join('');
  ms.innerHTML = USERS.filter(u=>u.role==='manager'||u.role==='admin').map(u=>`<option value="${u.id}">${u.name}</option>`).join('');
  (document.getElementById('escalation-modal') as HTMLElement).style.display='flex';
}

// ─── Auto-escalation ──────────────────────────────────────────
function runAuto() {
  const mgr = USERS.find(u=>u.role==='manager')?.id||'u1';
  const created = escalationSvc.autoEscalateOverdueTasks(TASKS, mgr, 'system', now);
  if(!created.length){toast('No new overdue tasks to escalate.','info');return;}
  for(const e of created){
    const t=getTaskById(e.taskId);
    if(t) notificationSvc.triggerEscalationNotifications(e.id,mgr,t.assigneeId,t.title);
    auditLogger.log('system','escalation.created','escalation',e.id,undefined,{status:'pending',auto:true});
  }
  toast(`Auto-escalated ${created.length} overdue task(s).`,'success');
  renderDashboard(); renderEscalations();
}

// ─── Init ─────────────────────────────────────────────────────
function init() {
  (document.getElementById('current-date') as HTMLElement).textContent =
    now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});

  document.querySelectorAll('.nav-item[data-tab]').forEach(btn =>
    btn.addEventListener('click', () => activateTab((btn as HTMLElement).dataset.tab!)));

  (document.getElementById('role-switcher') as HTMLSelectElement).addEventListener('change', e => {
    const role=(e.target as HTMLSelectElement).value as Role;
    currentUser=USERS.find(u=>u.role===role)||USERS[0];
    (document.getElementById('current-user-name') as HTMLElement).textContent=currentUser.name;
    (document.getElementById('current-user-role') as HTMLElement).textContent=role;
    (document.getElementById('user-avatar') as HTMLElement).textContent=currentUser.name.split(' ').map(n=>n[0]).join('').slice(0,2);
    toast(`Switched to ${currentUser.name} (${role})`,'info');
    const active=document.querySelector('.tab-content.active')?.id.replace('tab-','');
    if(active) activateTab(active);
  });

  document.getElementById('run-auto-escalation')!.addEventListener('click', runAuto);
  document.getElementById('create-escalation-btn')!.addEventListener('click', openModal);
  document.getElementById('close-modal')!.addEventListener('click', ()=>{(document.getElementById('escalation-modal') as HTMLElement).style.display='none';});
  document.getElementById('cancel-modal')!.addEventListener('click', ()=>{(document.getElementById('escalation-modal') as HTMLElement).style.display='none';});
  document.getElementById('escalation-modal')!.addEventListener('click', e=>{if(e.target===document.getElementById('escalation-modal'))(document.getElementById('escalation-modal') as HTMLElement).style.display='none';});

  document.getElementById('escalation-form')!.addEventListener('submit', e => {
    e.preventDefault();
    const taskId=(document.getElementById('form-taskId') as HTMLSelectElement).value;
    const mgr=(document.getElementById('form-managerId') as HTMLSelectElement).value;
    const reason=(document.getElementById('form-reason') as HTMLSelectElement).value;
    const severity=(document.getElementById('form-severity') as HTMLSelectElement).value;
    const notes=(document.getElementById('form-notes') as HTMLTextAreaElement).value;
    const res=escalationSvc.create({taskId,raisedById:currentUser.id,assignedManagerId:mgr,reason:reason as 'overdue',severity:severity as 'high',notes});
    if(res.success&&res.data){
      const task=getTaskById(taskId);
      if(task) notificationSvc.triggerEscalationNotifications(res.data.id,mgr,task.assigneeId,task.title);
      auditLogger.log(currentUser.id,'escalation.created','escalation',res.data.id,undefined,{status:'pending'});
      (document.getElementById('escalation-modal') as HTMLElement).style.display='none';
      toast('Escalation created.','success'); renderEscalations(); renderDashboard();
    } else toast(res.error||'Failed.','error');
  });

  document.getElementById('task-search')!.addEventListener('input',e=>{tFilter.search=(e.target as HTMLInputElement).value;renderTasks();});
  document.getElementById('task-status-filter')!.addEventListener('change',e=>{tFilter.status=(e.target as HTMLSelectElement).value;renderTasks();});
  document.getElementById('task-priority-filter')!.addEventListener('change',e=>{tFilter.priority=(e.target as HTMLSelectElement).value;renderTasks();});
  document.getElementById('esc-status-filter')!.addEventListener('change',e=>{eFilter.status=(e.target as HTMLSelectElement).value;renderEscalations();});
  document.getElementById('esc-severity-filter')!.addEventListener('change',e=>{eFilter.severity=(e.target as HTMLSelectElement).value;renderEscalations();});
  document.querySelectorAll('.doc-btn[data-doc]').forEach(btn=>btn.addEventListener('click',()=>renderDocs((btn as HTMLElement).dataset.doc!)));

  activateTab('overview');
}

init();
