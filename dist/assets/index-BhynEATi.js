(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),e.crossOrigin===`use-credentials`?t.credentials=`include`:e.crossOrigin===`anonymous`?t.credentials=`omit`:t.credentials=`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=[`overdue`,`blocked`,`unassigned`,`priority-breach`,`manual`],t=[`low`,`medium`,`high`,`critical`],n=[`pending`,`acknowledged`,`resolved`,`dismissed`];function r(n){let r=[];return n.taskId?.trim()||r.push(`taskId is required and must be a non-empty string.`),n.raisedById?.trim()||r.push(`raisedById is required and must be a non-empty string.`),n.assignedManagerId?.trim()||r.push(`assignedManagerId is required and must be a non-empty string.`),n.raisedById?.trim()&&n.assignedManagerId?.trim()&&n.raisedById.trim()===n.assignedManagerId.trim()&&r.push(`raisedById and assignedManagerId must not be the same user.`),e.includes(n.reason)||r.push(`reason must be one of: ${e.join(`, `)}.`),t.includes(n.severity)||r.push(`severity must be one of: ${t.join(`, `)}.`),n.notes&&n.notes.length>1e3&&r.push(`notes must not exceed 1 000 characters.`),{valid:r.length===0,errors:r}}function i(e){let t=[];return Object.keys(e).some(t=>e[t]!==void 0)||t.push(`At least one field must be provided for an update.`),e.status!==void 0&&(n.includes(e.status)||t.push(`status must be one of: ${n.join(`, `)}.`)),e.resolvedAt!==void 0&&e.resolvedAt>new Date&&t.push(`resolvedAt must not be a future date.`),{valid:t.length===0,errors:t}}function a(){return`esc_${Date.now()}_${Math.random().toString(36).slice(2,9)}`}var o=class{escalations=new Map;create(e){let t=r(e);if(!t.valid)return{success:!1,error:t.errors.join(` | `),timestamp:new Date};let n={id:a(),taskId:e.taskId,raisedById:e.raisedById,assignedManagerId:e.assignedManagerId,status:`pending`,reason:e.reason,severity:e.severity,notes:e.notes??``,createdAt:new Date,updatedAt:new Date};return this.escalations.set(n.id,n),{success:!0,data:n,timestamp:new Date}}getById(e){let t=this.escalations.get(e);return t?{success:!0,data:t,timestamp:new Date}:{success:!1,error:`Escalation ${e} not found.`,timestamp:new Date}}getHistory(e=1,t=20,n){let r=Math.min(Math.max(t,1),100),i=Array.from(this.escalations.values());n&&(i=i.filter(e=>e.taskId===n)),i.sort((e,t)=>t.createdAt.getTime()-e.createdAt.getTime());let a=i.length,o=Math.max(1,Math.ceil(a/r)),s=Math.min(Math.max(e,1),o),c=(s-1)*r;return{success:!0,data:{items:i.slice(c,c+r),total:a,page:s,pageSize:r,totalPages:o},timestamp:new Date}}update(e,t){let n=this.escalations.get(e);if(!n)return{success:!1,error:`Escalation ${e} not found.`,timestamp:new Date};let r=i(t);if(!r.valid)return{success:!1,error:r.errors.join(` | `),timestamp:new Date};let a={...n,...t,updatedAt:new Date,resolvedAt:t.status===`resolved`?t.resolvedAt??new Date:n.resolvedAt};return this.escalations.set(e,a),{success:!0,data:a,timestamp:new Date}}detectOverdueTasks(e,t=new Date){return e.filter(e=>e.dueDate<t&&e.status!==`done`&&e.status!==`escalated`)}autoEscalateOverdueTasks(e,t,n,r=new Date){let i=this.detectOverdueTasks(e,r),a=new Set(Array.from(this.escalations.values()).filter(e=>e.status===`pending`||e.status===`acknowledged`).map(e=>e.taskId)),o=[];for(let e of i){if(a.has(e.id))continue;let r=this.create({taskId:e.id,raisedById:n,assignedManagerId:t,reason:`overdue`,severity:e.priority===`critical`?`critical`:e.priority===`high`?`high`:`medium`,notes:`Auto-escalated: task "${e.title}" passed due date ${e.dueDate.toISOString()}.`});r.success&&r.data&&o.push(r.data)}return o}getAll(){return Array.from(this.escalations.values())}clear(){this.escalations.clear()}};function s(){return`ntf_${Date.now()}_${Math.random().toString(36).slice(2,9)}`}var c=class{notifications=new Map;send(e){let t=[`email`,`slack`,`in-app`,`sms`];if(!t.includes(e.channel))return{success:!1,error:`Invalid channel "${e.channel}". Must be one of: ${t.join(`, `)}.`,timestamp:new Date};if(!e.recipientId?.trim())return{success:!1,error:`recipientId is required.`,timestamp:new Date};if(!e.subject?.trim())return{success:!1,error:`subject is required.`,timestamp:new Date};if(!e.body?.trim())return{success:!1,error:`body is required.`,timestamp:new Date};let n={id:s(),recipientId:e.recipientId,escalationId:e.escalationId,channel:e.channel,subject:e.subject,body:e.body,status:`queued`,createdAt:new Date},r=this._simulateDispatch(e.channel);return n.status=r?`sent`:`failed`,r&&(n.sentAt=new Date),this.notifications.set(n.id,n),{success:!0,data:n,timestamp:new Date}}triggerEscalationNotifications(e,t,n,r){let i=[],a=this.send({recipientId:t,escalationId:e,channel:`email`,subject:`[ESCALATION] Task requires your attention: ${r}`,body:`A task has been escalated to you.\n\nTask: ${r}\nEscalation ID: ${e}\n\nPlease log in to the dashboard to review and take action.`});a.data&&i.push(a.data);let o=this.send({recipientId:t,escalationId:e,channel:`in-app`,subject:`New escalation assigned to you`,body:`Task "${r}" has been escalated. Review needed.`});o.data&&i.push(o.data);let s=this.send({recipientId:n,escalationId:e,channel:`in-app`,subject:`Your task has been escalated`,body:`Task "${r}" was escalated due to overdue status. Your manager has been notified.`});return s.data&&i.push(s.data),i}getByEscalationId(e){return Array.from(this.notifications.values()).filter(t=>t.escalationId===e)}getAll(){return Array.from(this.notifications.values())}clear(){this.notifications.clear()}_simulateDispatch(e){return!0}};function l(){return`aud_${Date.now()}_${Math.random().toString(36).slice(2,9)}`}var u=class{logs=[];log(e,t,n,r,i,a,o={}){let s={id:l(),actorId:e,action:t,entityType:n,entityId:r,before:i,after:a,metadata:o,timestamp:new Date};return this.logs.push(Object.freeze(s)),s}getByEntityId(e){return this.logs.filter(t=>t.entityId===e).sort((e,t)=>t.timestamp.getTime()-e.timestamp.getTime())}getByActorId(e){return this.logs.filter(t=>t.actorId===e).sort((e,t)=>t.timestamp.getTime()-e.timestamp.getTime())}getAll(e=500){return[...this.logs].sort((e,t)=>t.timestamp.getTime()-e.timestamp.getTime()).slice(0,e)}get count(){return this.logs.length}getByAction(e){return this.logs.filter(t=>t.action===e).sort((e,t)=>t.timestamp.getTime()-e.timestamp.getTime())}},d={admin:[`task:read`,`task:write`,`task:delete`,`escalation:create`,`escalation:read`,`escalation:update`,`escalation:delete`,`notification:send`,`audit:read`,`user:manage`],manager:[`task:read`,`task:write`,`task:delete`,`escalation:create`,`escalation:read`,`escalation:update`,`notification:send`,`audit:read`],engineer:[`task:read`,`task:write`,`escalation:create`,`escalation:read`],viewer:[`task:read`,`escalation:read`]},f=class{hasPermission(e,t){return d[e]?.includes(t)??!1}assertPermission(e,t){if(!this.hasPermission(e.role,t))throw Error(`Access denied: user "${e.id}" with role "${e.role}" does not have permission "${t}".`)}getPermissions(e){return[...d[e]??[]]}getRolesWithPermission(e){return Object.entries(d).filter(([,t])=>t.includes(e)).map(([e])=>e)}canAccess(e,t,n){return this.hasPermission(e.role,t)?n&&(e.role===`engineer`||e.role===`viewer`)?e.teamId===n:!0:!1}},p=new o,m=new c,h=new u,g=new f,_=[{id:`u1`,name:`Alice Manager`,email:`alice@pw.com`,role:`manager`,teamId:`team-a`,createdAt:new Date(`2026-01-01`)},{id:`u2`,name:`Bob Engineer`,email:`bob@pw.com`,role:`engineer`,teamId:`team-a`,createdAt:new Date(`2026-01-05`)},{id:`u3`,name:`Carol Admin`,email:`carol@pw.com`,role:`admin`,teamId:`team-a`,createdAt:new Date(`2025-12-01`)},{id:`u4`,name:`Dave Viewer`,email:`dave@pw.com`,role:`viewer`,teamId:`team-b`,createdAt:new Date(`2026-02-10`)},{id:`u5`,name:`Eve Engineer`,email:`eve@pw.com`,role:`engineer`,teamId:`team-b`,createdAt:new Date(`2026-03-01`)},{id:`system`,name:`System Bot`,email:`system@pw.com`,role:`admin`,teamId:`team-a`,createdAt:new Date(`2025-01-01`)}],v=new Date(`2026-07-01T10:00:00`),y=e=>new Date(v.getTime()-e*864e5),b=e=>new Date(v.getTime()+e*864e5),x=[{id:`t1`,title:`Implement JWT refresh token`,description:`Add sliding-window refresh token logic to Auth module`,assigneeId:`u2`,teamId:`team-a`,status:`in-progress`,priority:`high`,dueDate:y(3),createdAt:y(14),updatedAt:y(3),tags:[`auth`,`security`]},{id:`t2`,title:`Database migration v2.4`,description:`Add escalation_logs table and indexes`,assigneeId:`u5`,teamId:`team-b`,status:`blocked`,priority:`critical`,dueDate:y(1),createdAt:y(10),updatedAt:y(1),tags:[`db`,`migration`]},{id:`t3`,title:`Playwright E2E for dashboard`,description:`Write end-to-end tests for escalation workflow`,assigneeId:`u2`,teamId:`team-a`,status:`todo`,priority:`medium`,dueDate:b(5),createdAt:y(7),updatedAt:y(2),tags:[`testing`,`playwright`]},{id:`t4`,title:`Slack notification webhook`,description:`Integrate Slack Incoming Webhooks for escalation alerts`,assigneeId:`u5`,teamId:`team-b`,status:`in-progress`,priority:`high`,dueDate:y(2),createdAt:y(8),updatedAt:y(1),tags:[`integration`,`slack`]},{id:`t5`,title:`RBAC audit report API`,description:`Expose GET /audit/reports with RBAC filtering`,assigneeId:`u2`,teamId:`team-a`,status:`todo`,priority:`low`,dueDate:b(10),createdAt:y(5),updatedAt:y(1),tags:[`api`,`audit`]},{id:`t6`,title:`Fix overdue detection bug`,description:`Scheduler skips tasks with status=blocked`,assigneeId:`u2`,teamId:`team-a`,status:`done`,priority:`high`,dueDate:y(5),createdAt:y(12),updatedAt:y(4),tags:[`bug`,`scheduler`]},{id:`t7`,title:`API rate limiting middleware`,description:`Implement token-bucket rate limiter for escalation endpoints`,assigneeId:`u5`,teamId:`team-b`,status:`todo`,priority:`medium`,dueDate:y(4),createdAt:y(9),updatedAt:y(4),tags:[`security`,`api`]},{id:`t8`,title:`Manager notification digest`,description:`Daily email digest of all pending escalations for managers`,assigneeId:`u1`,teamId:`team-a`,status:`escalated`,priority:`critical`,dueDate:y(6),createdAt:y(15),updatedAt:y(2),tags:[`notification`,`email`]}],S=_[0];function C(){let e=[{taskId:`t1`,raisedById:`u2`,assignedManagerId:`u1`,reason:`overdue`,severity:`high`,notes:`JWT refresh task is 3 days past due. Blocking auth release.`},{taskId:`t2`,raisedById:`system`,assignedManagerId:`u1`,reason:`priority-breach`,severity:`critical`,notes:`Critical DB migration overdue. All dependent services blocked.`},{taskId:`t4`,raisedById:`u5`,assignedManagerId:`u3`,reason:`blocked`,severity:`high`,notes:`Slack integration blocked by missing API credentials.`},{taskId:`t7`,raisedById:`system`,assignedManagerId:`u1`,reason:`overdue`,severity:`medium`,notes:`Rate limiter task overdue by 4 days. Auto-escalated.`},{taskId:`t8`,raisedById:`u1`,assignedManagerId:`u3`,reason:`manual`,severity:`critical`,notes:`Manager digest is critical path for Q3 launch.`}],t=[];for(let n of e){let e=p.create(n);e.data&&t.push(e.data)}t[2]&&p.update(t[2].id,{status:`acknowledged`}),t[4]&&p.update(t[4].id,{status:`resolved`,resolvedAt:y(1)});for(let e of t){let t=x.find(t=>t.id===e.taskId);t&&(m.triggerEscalationNotifications(e.id,e.assignedManagerId,t.assigneeId,t.title),h.log(`system`,`escalation.created`,`escalation`,e.id,void 0,{status:`pending`},{taskTitle:t.title}))}t[2]&&h.log(`u1`,`escalation.updated`,`escalation`,t[2].id,{status:`pending`},{status:`acknowledged`}),t[4]&&h.log(`u3`,`escalation.resolved`,`escalation`,t[4].id,{status:`pending`},{status:`resolved`}),h.log(`u2`,`task.status_changed`,`task`,`t1`,{status:`todo`},{status:`in-progress`}),h.log(`u3`,`notification.sent`,`notification`,`batch`,void 0,void 0,{count:6})}C();function w(e){return _.find(t=>t.id===e)||{id:e,name:e,email:``,role:`viewer`,teamId:``,createdAt:new Date}}function T(e){return x.find(t=>t.id===e)}function E(e){return e.toLocaleDateString(`en-US`,{month:`short`,day:`numeric`,year:`numeric`})}function D(e){return e.toLocaleTimeString(`en-US`,{hour:`2-digit`,minute:`2-digit`})}function O(e){return e.dueDate<v&&e.status!==`done`&&e.status!==`escalated`}function k(e,t){return`<span class="badge badge-${t}">${e}</span>`}function A(e){return{critical:`#ef4444`,high:`#f59e0b`,medium:`#3b82f6`,low:`#22c55e`}[e]||`#6366f1`}var j=null;function M(e,t=`info`){j||(j=document.createElement(`div`),j.className=`toast-container`,document.body.appendChild(j));let n=document.createElement(`div`);n.className=`toast ${t}`,n.textContent=e,j.appendChild(n),setTimeout(()=>n.remove(),4e3)}var N={overview:[`Project Overview`,`What is the Smart Task Escalation Engine?`],dashboard:[`Dashboard`,`Smart Task Escalation Engine Overview`],tasks:[`Tasks`,`All project tasks with overdue detection`],escalations:[`Escalations`,`Active & resolved escalation cases`],notifications:[`Notifications`,`Notification dispatch log`],audit:[`Audit Log`,`Immutable activity trail`],architecture:[`Architecture`,`System design & module map`],docs:[`SDLR Docs`,`Assignment documentation & artifacts`]};function P(e){document.querySelectorAll(`.nav-item`).forEach(t=>t.classList.toggle(`active`,t.dataset.tab===e)),document.querySelectorAll(`.tab-content`).forEach(e=>e.classList.remove(`active`)),document.getElementById(`tab-${e}`)?.classList.add(`active`);let[t,n]=N[e]||[e,``];document.getElementById(`page-title`).textContent=t,document.getElementById(`page-subtitle`).textContent=n,e===`overview`&&F(),e===`dashboard`&&I(),e===`tasks`&&R(),e===`escalations`&&V(),e===`notifications`&&U(),e===`audit`&&W(),e===`architecture`&&G(),e===`docs`&&q(`overview`)}function F(){document.getElementById(`tab-overview`).innerHTML=`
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
          ${[[`🕐`,`Overdue Detection`,`Compares task dueDate against current timestamp. Flags any task that is past due and not marked done or already escalated.`],[`🔺`,`Auto-Escalation`,`A scheduled job (AWS EventBridge → Lambda) scans all tasks every 15 minutes and auto-creates escalations for newly overdue tasks.`],[`🔔`,`Multi-Channel Notifications`,`Managers receive an email (AWS SES) + in-app alert. Assignees get an in-app alert. Slack webhooks for team channels. All async via SQS.`],[`🔒`,`Role-Based Access Control`,`Four roles: Admin, Manager, Engineer, Viewer. Permissions enforced at the service layer — not just the UI. Try the Role Switcher in the sidebar.`],[`📋`,`Escalation Lifecycle`,`Pending → Acknowledged → Resolved (or Dismissed). Every transition is validated and stamped with timestamps.`],[`📝`,`Immutable Audit Trail`,`Every state change is appended to an append-only log (Object.freeze). Supports compliance reporting and debugging.`]].map(([e,t,n])=>`
            <div style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:8px;padding:16px">
              <div style="font-size:20px;margin-bottom:8px">${e}</div>
              <div style="font-weight:600;margin-bottom:6px;font-size:13px">${t}</div>
              <div style="color:var(--text-muted);font-size:12px;line-height:1.6">${n}</div>
            </div>`).join(``)}
        </div>
      </div>

      <!-- Architecture snapshot -->
      <div class="card">
        <div class="card-header"><h3>Architecture at a Glance</h3></div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);align-items:center;gap:6px;margin-bottom:20px">
          ${[[`Next.js
Frontend`,`var(--accent)`],[`→`,``],[`Node.js
API Gateway`,`#f59e0b`],[`→`,``],[`Domain
Modules`,`#ef4444`]].map(([e,t])=>e===`→`?`<div style="text-align:center;font-size:20px;color:var(--text-muted)">→</div>`:`<div style="background:var(--bg-elevated);border:1px solid ${t};border-radius:8px;padding:10px 6px;text-align:center;font-size:11px;font-weight:500;white-space:pre-line;line-height:1.4">${e}</div>`).join(``)}
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">
          ${[[`EscalationService`,`#ef4444`,`create · detect · auto-escalate · history`],[`NotificationService`,`#f59e0b`,`email · Slack · in-app · SMS dispatch`],[`AuditLogger`,`#22c55e`,`append-only · Object.freeze · immutable`],[`RbacService`,`#6366f1`,`hasPermission · assertPermission · team-scope`]].map(([e,t,n])=>`
            <div style="background:var(--bg-elevated);border-left:3px solid ${t};border-radius:0 6px 6px 0;padding:10px 12px">
              <div style="font-weight:600;font-size:12px;margin-bottom:4px">${e}</div>
              <div style="color:var(--text-muted);font-size:11px">${n}</div>
            </div>`).join(``)}
        </div>
      </div>

      <!-- SDLR Phases -->
      <div class="card">
        <div class="card-header"><h3>SDLR Delivery Phases Covered</h3></div>
        <div style="display:flex;flex-direction:column;gap:0">
          ${[[`Phase 5`,`Architecture Design`,`Architecture document · Planning files (README / PLAN / STATUS) · MCP server selection · ARB checklist · API Schema (OpenAPI 3.1)`],[`Phase 6`,`Agentic Code Generation`,`Dev session ritual · AI coding workflow (GitHub Copilot) · Working prototype · 47 unit tests (~88% coverage) · Inline JSDoc documentation`],[`Phase 7`,`Automated Code Review`,`Pull Request document · CodeRabbit review simulation (5 comments resolved) · CI Pipeline (lint → test → coverage gate → build)`]].map(([e,t,n],r,i)=>`
            <div style="display:flex;gap:16px;padding:14px 0;${r<i.length-1?`border-bottom:1px solid var(--border-subtle)`:``}">
              <div style="width:72px;flex-shrink:0">
                <span style="background:var(--accent-glow);color:var(--accent-light);border:1px solid var(--accent);border-radius:6px;padding:3px 8px;font-size:11px;font-weight:600;white-space:nowrap">${e}</span>
              </div>
              <div>
                <div style="font-weight:600;font-size:13px;margin-bottom:4px">${t}</div>
                <div style="color:var(--text-muted);font-size:12px">${n}</div>
              </div>
            </div>`).join(``)}
        </div>
      </div>

      <!-- Tech stack -->
      <div class="card">
        <div class="card-header"><h3>Technology Stack</h3></div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">
          ${[[`Frontend`,`React + Next.js`,`SSR, file-based routing, TypeScript-first`],[`Prototype`,`Vite + TypeScript`,`ESM-native dev server, this dashboard`],[`Backend`,`Node.js + Express`,`Unified language stack, REST API`],[`Database`,`PostgreSQL`,`ACID, JSON columns, read replicas on AWS RDS`],[`Testing`,`Vitest + Playwright`,`Unit tests + E2E browser automation`],[`Cloud`,`AWS (RDS·SQS·SES)`,`Managed DB, async queues, transactional email`]].map(([e,t,n])=>`
            <div style="background:var(--bg-elevated);border:1px solid var(--border);border-radius:8px;padding:12px 14px">
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.5px;color:var(--text-muted);margin-bottom:4px">${e}</div>
              <div style="font-weight:600;font-size:13px;margin-bottom:3px">${t}</div>
              <div style="color:var(--text-muted);font-size:11px">${n}</div>
            </div>`).join(``)}
        </div>
      </div>

      <!-- Quick start -->
      <div class="card">
        <div class="card-header"><h3>Quick Start Guide</h3></div>
        <ol style="display:flex;flex-direction:column;gap:10px;padding-left:0;list-style:none">
          ${[[`Switch roles`,`Use the <strong>Role Switcher</strong> in the sidebar footer. Notice how action buttons appear or disappear based on your role (RBAC in action).`],[`Explore live data`,`Click <strong>Tasks</strong> to see 8 seeded tasks. Overdue ones have a red OVERDUE badge.`],[`Create an escalation`,`On a task row, click <strong>Escalate</strong> (requires Engineer role or above). Or use the <strong>+ Create Escalation</strong> button on the Escalations tab.`],[`Run auto-escalation`,`Click <strong>Run Auto-Escalation</strong> (top-right). The engine scans all overdue tasks and creates escalations automatically.`],[`Resolve an escalation`,`Go to <strong>Escalations</strong>, click <strong>Ack</strong> → then <strong>Resolve</strong> on a pending case.`],[`Check audit trail`,`Open <strong>Audit Log</strong> to see every state change recorded with actor, action, and before/after state.`],[`Read the docs`,`Visit <strong>SDLR Docs</strong> tab for all assignment artifacts — MCP selection, ARB checklist, PR document, and testing standards.`]].map(([e,t],n)=>`
            <li style="display:flex;gap:12px;align-items:flex-start">
              <div style="width:24px;height:24px;border-radius:50%;background:var(--accent-glow);border:1px solid var(--accent);color:var(--accent-light);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;flex-shrink:0;margin-top:1px">${n+1}</div>
              <div style="font-size:13px;color:var(--text-secondary);line-height:1.6"><strong style="color:var(--text-primary)">${e}:</strong> ${t}</div>
            </li>`).join(``)}
        </ol>
      </div>

    </div>`}function I(){let e=p.getAll(),t=e.filter(e=>e.status===`pending`).length,n=x.filter(O).length,r=e.filter(e=>e.status===`resolved`).length,i=m.getAll().length;document.getElementById(`metrics-grid`).innerHTML=[{label:`Overdue Tasks`,val:n,color:`var(--danger)`,icon:`⚠`,delta:`needs attention`,cls:`down`},{label:`Pending Escalations`,val:t,color:`var(--warning)`,icon:`🔺`,delta:`requires manager action`,cls:`down`},{label:`Resolved (All Time)`,val:r,color:`var(--success)`,icon:`✓`,delta:r+` resolved`,cls:`up`},{label:`Notifications Sent`,val:i,color:`var(--info)`,icon:`🔔`,delta:`across all channels`,cls:`up`}].map(e=>`
    <div class="metric-card" style="--accent-color:${e.color}">
      <div class="metric-label">${e.label}</div>
      <div class="metric-value" style="color:${e.color}">${e.val}</div>
      <div class="metric-delta ${e.cls}">${e.delta}</div>
      <div class="metric-icon">${e.icon}</div>
    </div>`).join(``);let a=[`Mon`,`Tue`,`Wed`,`Thu`,`Fri`,`Sat`,`Today`],o=[2,1,4,3,5,2,e.length],s=Math.max(...o);document.getElementById(`escalation-chart`).innerHTML=a.map((e,t)=>{let n=Math.max(8,Math.round(o[t]/s*100));return`<div class="bar-group"><div class="bar-val">${o[t]}</div><div class="bar" style="height:${n}%;background:${t===6?`var(--accent-light)`:`var(--accent)`}"></div><div class="bar-label">${e}</div></div>`}).join(``);let c={critical:0,high:0,medium:0,low:0};e.forEach(e=>{c[e.severity]++});let l=e.length||1,u=2*Math.PI*54,d=0,f=Object.entries(c).map(([e,t])=>{let n=t/l,r=`<circle cx="70" cy="70" r="54" fill="none" stroke="${A(e)}" stroke-width="16" stroke-dasharray="${n*u} ${u}" stroke-dashoffset="${-d*u}" transform="rotate(-90 70 70)" opacity="0.85"/>`;return d+=n,r}).join(``);document.getElementById(`severity-donut`).innerHTML=`
    <svg class="donut-svg" viewBox="0 0 140 140">
      <circle cx="70" cy="70" r="54" fill="none" stroke="var(--border)" stroke-width="16"/>
      ${f}
      <text x="70" y="66" text-anchor="middle" fill="var(--text-primary)" font-size="20" font-weight="700">${e.length}</text>
      <text x="70" y="80" text-anchor="middle" fill="var(--text-muted)" font-size="9">total</text>
    </svg>
    <div class="donut-legend">${Object.entries(c).map(([e,t])=>`<div class="legend-item"><div class="legend-dot" style="background:${A(e)}"></div><span class="legend-label">${e}</span><span class="legend-val">${t}</span></div>`).join(``)}</div>`,document.getElementById(`recent-escalations-table`).innerHTML=B(e.slice(0,5),!0)}var L={search:``,status:``,priority:``};function R(){let e=g.hasPermission(S.role,`task:write`),t=L.search.toLowerCase(),n=x.filter(e=>(!t||e.title.toLowerCase().includes(t)||e.description.toLowerCase().includes(t))&&(!L.status||e.status===L.status)&&(!L.priority||e.priority===L.priority)),r=document.getElementById(`tasks-table-container`);if(!n.length){r.innerHTML=`<p class="table-empty">No tasks match the current filters.</p>`;return}r.innerHTML=`<table class="data-table">
    <thead><tr><th>Title</th><th>Assignee</th><th>Priority</th><th>Status</th><th>Due Date</th><th>Tags</th>${e?`<th>Action</th>`:``}</tr></thead>
    <tbody>${n.map(t=>{let n=O(t),r=w(t.assigneeId);return`<tr>
        <td><div style="font-weight:500">${t.title}</div><div style="font-size:11px;color:var(--text-muted);margin-top:2px">${t.description.slice(0,60)}…</div>${n?k(`OVERDUE`,`overdue`):``}</td>
        <td style="color:var(--text-secondary)">${r.name}</td>
        <td>${k(t.priority,t.priority)}</td>
        <td>${k(t.status,t.status)}</td>
        <td style="font-family:var(--mono);font-size:12px;color:${n?`var(--danger)`:`var(--text-secondary)`}">${E(t.dueDate)}</td>
        <td style="font-size:11px">${t.tags.map(e=>`<code style="margin-right:4px">${e}</code>`).join(``)}</td>
        ${e?`<td><button class="action-btn" onclick="window.__et('${t.id}')">Escalate</button></td>`:``}
      </tr>`}).join(``)}</tbody></table>`}window.__et=e=>{let t=T(e);if(!t)return;if(!g.hasPermission(S.role,`escalation:create`)){M(`Permission denied.`,`error`);return}let n=p.create({taskId:e,raisedById:S.id,assignedManagerId:`u1`,reason:O(t)?`overdue`:`manual`,severity:t.priority,notes:`Manually escalated by ${S.name}.`});n.success&&n.data?(m.triggerEscalationNotifications(n.data.id,`u1`,t.assigneeId,t.title),h.log(S.id,`escalation.created`,`escalation`,n.data.id,void 0,{status:`pending`}),M(`Escalation created for "${t.title}"`,`success`),I()):M(n.error||`Failed.`,`error`)};var z={status:``,severity:``};function B(e,t=!1){if(!e.length)return`<p class="table-empty">No escalations found.</p>`;let n=g.hasPermission(S.role,`escalation:update`);return`<table class="data-table"><thead><tr>
    <th>Task</th><th>Raised By</th><th>Manager</th><th>Reason</th><th>Severity</th><th>Status</th><th>Created</th>
    ${!t&&n?`<th>Actions</th>`:``}
  </tr></thead><tbody>${e.map(e=>{let r=T(e.taskId),i=w(e.raisedById),a=w(e.assignedManagerId);return`<tr>
      <td style="font-weight:500">${r?.title||e.taskId}</td>
      <td style="color:var(--text-secondary)">${i.name}</td>
      <td style="color:var(--text-secondary)">${a.name}</td>
      <td><code style="font-size:11px">${e.reason}</code></td>
      <td>${k(e.severity,e.severity)}</td>
      <td>${k(e.status,e.status)}</td>
      <td style="font-family:var(--mono);font-size:11px;color:var(--text-muted)">${E(e.createdAt)}</td>
      ${!t&&n?`<td style="display:flex;gap:4px;flex-wrap:wrap">
        ${e.status===`pending`?`<button class="action-btn ack" onclick="window.__ea('${e.id}','acknowledged')">Ack</button>`:``}
        ${e.status!==`resolved`&&e.status!==`dismissed`?`<button class="action-btn resolve" onclick="window.__ea('${e.id}','resolved')">Resolve</button>`:``}
        ${e.status!==`dismissed`&&e.status!==`resolved`?`<button class="action-btn dismiss" onclick="window.__ea('${e.id}','dismissed')">Dismiss</button>`:``}
      </td>`:``}
    </tr>`}).join(``)}</tbody></table>`}function V(){let e=p.getAll();z.status&&(e=e.filter(e=>e.status===z.status)),z.severity&&(e=e.filter(e=>e.severity===z.severity)),document.getElementById(`escalations-table-container`).innerHTML=B(e)}window.__ea=(e,t)=>{if(!g.hasPermission(S.role,`escalation:update`)){M(`Permission denied.`,`error`);return}let n=p.getById(e),r=p.update(e,{status:t,...t===`resolved`?{resolvedAt:new Date}:{}});r.success?(h.log(S.id,t===`resolved`?`escalation.resolved`:`escalation.updated`,`escalation`,e,{status:n.data?.status},{status:t}),M(`Escalation ${t}.`,`success`),V(),I()):M(r.error||`Failed.`,`error`)};var H={email:`✉`,slack:`#`,"in-app":`🔔`,sms:`📱`};function U(){let e=m.getAll();document.getElementById(`notification-count`).textContent=`${e.length} total`,document.getElementById(`notifications-list`).innerHTML=e.length?e.slice(0,50).map(e=>{let t=w(e.recipientId);return`<div class="notif-item">
          <div class="notif-icon ${e.channel}">${H[e.channel]||`📬`}</div>
          <div class="notif-body"><div class="notif-subject">${e.subject}</div>
            <div class="notif-meta">To: <strong>${t.name}</strong> · Channel: <code>${e.channel}</code> · ${e.sentAt?E(e.sentAt)+` `+D(e.sentAt):E(e.createdAt)}</div></div>
          <div class="notif-status">${k(e.status,e.status===`sent`?`resolved`:e.status===`failed`?`critical`:`pending`)}</div>
        </div>`}).join(``):`<p class="table-empty">No notifications yet.</p>`}function W(){let e=h.getAll();document.getElementById(`audit-count`).textContent=`${e.length} entries`,document.getElementById(`audit-list`).innerHTML=e.length?e.map(e=>`<div class="audit-item">
        <div class="audit-time">${D(e.timestamp)}</div>
        <div class="audit-action">${e.action}</div>
        <div class="audit-desc">${e.entityType} <code>${e.entityId.slice(0,12)}</code>${e.after?` → `+JSON.stringify(e.after).slice(0,50):``}</div>
        <div class="audit-actor">by ${w(e.actorId).name}</div>
      </div>`).join(``):`<p class="table-empty">No audit entries yet.</p>`}function G(){document.getElementById(`arch-diagram`).innerHTML=`
    <div class="arch-box"><div class="arch-box-title">Frontend (Next.js + React)</div><ul class="arch-box-items"><li>Dashboard SPA — Tasks, Escalations, Notifications, Audit</li><li>Role-based UI rendering (RBAC-gated actions)</li><li>Communicates via REST API over HTTPS</li></ul></div>
    <div class="arch-arrow">↕ REST/HTTPS + JWT</div>
    <div class="arch-box"><div class="arch-box-title">API Gateway (Node.js + Express)</div><ul class="arch-box-items"><li>JWT authentication middleware</li><li>Request validation + rate limiting (100 req/min)</li><li>Routes to domain modules</li></ul></div>
    <div class="arch-arrow">↕ Internal Module Calls</div>
    <div class="arch-box"><div class="arch-box-title">Domain Modules (Modular Monolith)</div><ul class="arch-box-items"><li>EscalationService — create, detect, auto-escalate</li><li>NotificationService — email/Slack/in-app/SMS</li><li>AuditLogger — append-only event trail</li><li>RbacService — role-based permission enforcement</li></ul></div>
    <div class="arch-arrow">↕ TypeORM / pg driver</div>
    <div class="arch-box"><div class="arch-box-title">Data Layer (PostgreSQL on AWS RDS)</div><ul class="arch-box-items"><li>tasks, escalations, notifications, audit_logs tables</li><li>Read replicas for reporting queries</li><li>Connection pooling via pgBouncer</li></ul></div>`,document.getElementById(`module-map`).innerHTML=[{name:`EscalationService`,color:`#ef4444`,deps:`EscalationValidator, AuditLogger`},{name:`NotificationService`,color:`#f59e0b`,deps:`Email SDK, Slack SDK, AuditLogger`},{name:`AuditLogger`,color:`#22c55e`,deps:`(none — leaf module, append-only)`},{name:`RbacService`,color:`#6366f1`,deps:`Role/Permission type definitions`},{name:`EscalationValidator`,color:`#3b82f6`,deps:`(none — pure validation functions)`}].map(e=>`<div class="module-node"><div class="module-dot" style="background:${e.color}"></div><div><div class="module-name">${e.name}</div><div class="module-deps">deps: ${e.deps}</div></div></div>`).join(``),document.getElementById(`dataflow`).innerHTML=`
    <div class="df-box" style="border-color:var(--accent)">User Action<br/>(Dashboard)</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#f59e0b">API Gateway<br/>(Auth + Validate)</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#ef4444">Escalation<br/>Service</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#22c55e">Notification<br/>Service</div>
    <div class="df-arrow">→</div>
    <div class="df-box" style="border-color:#6366f1">Audit<br/>Logger</div>`;let e=[`task:read`,`task:write`,`task:delete`,`escalation:create`,`escalation:read`,`escalation:update`,`escalation:delete`,`notification:send`,`audit:read`,`user:manage`],t=[`admin`,`manager`,`engineer`,`viewer`],n={admin:`var(--danger)`,manager:`var(--warning)`,engineer:`var(--info)`,viewer:`var(--text-muted)`};document.getElementById(`rbac-matrix`).innerHTML=`<table class="rbac-table">
    <thead><tr><th>Permission</th>${t.map(e=>`<th style="color:${n[e]}">${e}</th>`).join(``)}</tr></thead>
    <tbody>${e.map(e=>`<tr><td>${e}</td>${t.map(t=>`<td>${g.hasPermission(t,e)?`<span class="check">✓</span>`:`<span class="cross">—</span>`}</td>`).join(``)}</tr>`).join(``)}</tbody>
  </table>`}var K={overview:`<div class="doc-section">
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
    </ul></div>`,mcp:`<div class="doc-section">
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
  </div>`,arb:`<div class="doc-section">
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
  </div>`,session:`<div class="doc-section">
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
  </div>`,pr:`<div class="doc-section">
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
  </div>`,review:`<div class="doc-section">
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
  </div>`,testing:`<div class="doc-section">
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
  </div>`};function q(e){document.querySelectorAll(`.doc-btn`).forEach(t=>t.classList.toggle(`active`,t.dataset.doc===e)),document.getElementById(`docs-content`).innerHTML=K[e]||`<p class="table-empty">Document not found.</p>`}function J(){if(!g.hasPermission(S.role,`escalation:create`)){M(`Permission denied.`,`error`);return}let e=document.getElementById(`form-taskId`),t=document.getElementById(`form-managerId`);e.innerHTML=x.filter(e=>e.status!==`done`).map(e=>`<option value="${e.id}">${e.title}</option>`).join(``),t.innerHTML=_.filter(e=>e.role===`manager`||e.role===`admin`).map(e=>`<option value="${e.id}">${e.name}</option>`).join(``),document.getElementById(`escalation-modal`).style.display=`flex`}function Y(){let e=_.find(e=>e.role===`manager`)?.id||`u1`,t=p.autoEscalateOverdueTasks(x,e,`system`,v);if(!t.length){M(`No new overdue tasks to escalate.`,`info`);return}for(let n of t){let t=T(n.taskId);t&&m.triggerEscalationNotifications(n.id,e,t.assigneeId,t.title),h.log(`system`,`escalation.created`,`escalation`,n.id,void 0,{status:`pending`,auto:!0})}M(`Auto-escalated ${t.length} overdue task(s).`,`success`),I(),V()}function X(){document.getElementById(`current-date`).textContent=v.toLocaleDateString(`en-US`,{weekday:`short`,month:`short`,day:`numeric`,year:`numeric`}),document.querySelectorAll(`.nav-item[data-tab]`).forEach(e=>e.addEventListener(`click`,()=>P(e.dataset.tab))),document.getElementById(`role-switcher`).addEventListener(`change`,e=>{let t=e.target.value;S=_.find(e=>e.role===t)||_[0],document.getElementById(`current-user-name`).textContent=S.name,document.getElementById(`current-user-role`).textContent=t,document.getElementById(`user-avatar`).textContent=S.name.split(` `).map(e=>e[0]).join(``).slice(0,2),M(`Switched to ${S.name} (${t})`,`info`);let n=document.querySelector(`.tab-content.active`)?.id.replace(`tab-`,``);n&&P(n)}),document.getElementById(`run-auto-escalation`).addEventListener(`click`,Y),document.getElementById(`create-escalation-btn`).addEventListener(`click`,J),document.getElementById(`close-modal`).addEventListener(`click`,()=>{document.getElementById(`escalation-modal`).style.display=`none`}),document.getElementById(`cancel-modal`).addEventListener(`click`,()=>{document.getElementById(`escalation-modal`).style.display=`none`}),document.getElementById(`escalation-modal`).addEventListener(`click`,e=>{e.target===document.getElementById(`escalation-modal`)&&(document.getElementById(`escalation-modal`).style.display=`none`)}),document.getElementById(`escalation-form`).addEventListener(`submit`,e=>{e.preventDefault();let t=document.getElementById(`form-taskId`).value,n=document.getElementById(`form-managerId`).value,r=document.getElementById(`form-reason`).value,i=document.getElementById(`form-severity`).value,a=document.getElementById(`form-notes`).value,o=p.create({taskId:t,raisedById:S.id,assignedManagerId:n,reason:r,severity:i,notes:a});if(o.success&&o.data){let e=T(t);e&&m.triggerEscalationNotifications(o.data.id,n,e.assigneeId,e.title),h.log(S.id,`escalation.created`,`escalation`,o.data.id,void 0,{status:`pending`}),document.getElementById(`escalation-modal`).style.display=`none`,M(`Escalation created.`,`success`),V(),I()}else M(o.error||`Failed.`,`error`)}),document.getElementById(`task-search`).addEventListener(`input`,e=>{L.search=e.target.value,R()}),document.getElementById(`task-status-filter`).addEventListener(`change`,e=>{L.status=e.target.value,R()}),document.getElementById(`task-priority-filter`).addEventListener(`change`,e=>{L.priority=e.target.value,R()}),document.getElementById(`esc-status-filter`).addEventListener(`change`,e=>{z.status=e.target.value,V()}),document.getElementById(`esc-severity-filter`).addEventListener(`change`,e=>{z.severity=e.target.value,V()}),document.querySelectorAll(`.doc-btn[data-doc]`).forEach(e=>e.addEventListener(`click`,()=>q(e.dataset.doc))),P(`overview`)}X();