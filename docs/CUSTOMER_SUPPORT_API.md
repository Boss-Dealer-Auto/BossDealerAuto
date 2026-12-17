# Customer support

Base route: `/api/v1/admin/support`. All routes require a staff Bearer session.
The web app uses the existing `/api/admin-foundation/admin/support/` proxy.

`support.read` permits directory, profile, queue, owner and history access.
`support.manage` permits writes. The migration and seed grant both permissions
to Super Admin and Sales/Admin Staff, and neither to Content Admin.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/summary` | Customer/case counts, follow-up due counters, after-sales category totals |
| GET | `/customers` | Paginated verified accounts; search full name, email, phone |
| GET | `/customers/:id` | Contact information and latest 20 linked requests per category, cases and follow-ups |
| GET | `/customers/:id/completed-sales` | Latest 100 won enquiries and delivered imports per type for after-sales linking |
| GET | `/owners` | Active staff with support.manage |
| GET | `/cases` | Paginated case queue |
| GET | `/cases/:id` | Case details and latest 50 audit events, newest first |
| POST | `/cases` | Create support or after-sales case |
| PATCH | `/cases/:id` | Change status, priority or owner, and/or add an internal note |
| GET | `/follow-ups` | Paginated follow-up queue |
| GET | `/follow-ups/:id` | Task details and latest 50 audit events |
| POST | `/follow-ups` | Schedule follow-up |
| PATCH | `/follow-ups/:id` | Complete, cancel, reopen, reschedule or reassign with an audit note |

Lists return `{ items, total, page, pageSize }`. Page defaults to 1, size defaults
to 20 and is capped at 100. All lists accept `search`. Case filters: `status`,
`category`, `customerId`. Category `AFTER_SALES` returns every non-GENERAL case.
Follow-up filters: `status`, `customerId`, `due=TODAY|OVERDUE|UPCOMING`.
Due filters always select PENDING tasks. Unknown filters are rejected.

Customer records are existing verified accounts. Requests are matched only by
their persisted customer ID; anonymous requests are not merged by email or name.
Directory `updatedAt` describes the account record, not the last request.

## Cases

Create body:

```json
{
  "customerId": "customer-uuid",
  "subject": "Delivery document question",
  "description": "Customer requests help locating the handover documents.",
  "category": "GENERAL",
  "priority": "NORMAL",
  "ownerId": null
}
```

Categories: GENERAL, SERVICE, WARRANTY, HANDOVER. Non-GENERAL cases require
exactly one `leadId` or `importRequestId`. The linked record must belong to this
customer and be WON or DELIVERED respectively when the case is opened. Tracking
a warranty support case does not establish coverage terms or approve a claim.

Priorities: LOW, NORMAL, HIGH, URGENT.
Statuses: OPEN, IN_PROGRESS, WAITING_CUSTOMER, RESOLVED, CLOSED.
Owners must be active staff with support.manage, or null for unassigned.
Omitting ownerId on creation assigns the signed-in staff member.

Patch body requires the last returned `updatedAt` as `expectedUpdatedAt` and a
non-empty `note`. Optional fields: `status`, `priority`, `ownerId`. Internal notes
and before/after values are persisted to the audit log in the same transaction
as the change. These notes are staff-only. RESOLVED/CLOSED set resolvedAt;
reopening clears it. Concurrent edits return 409 and require reloading.

## Follow-ups

Create requires `customerId`, `title`, `dueAt`; accepts `notes`, `ownerId`, `caseId`.
A linked case must belong to the same customer. Dates require ISO timestamps
with a timezone, e.g. `2026-12-18T10:00:00+01:00`. Follow-ups start as PENDING.

Patch requires `expectedUpdatedAt`, `note`; accepts `status`, `dueAt`, `ownerId`.
Statuses: PENDING, COMPLETED, CANCELLED. Completion sets completedAt; reopening
or cancelling clears it. History records rescheduling and completion notes.

Summary due-day boundaries use Africa/Lagos. TODAY is the current local calendar
day; OVERDUE is any pending task whose exact due time has passed; UPCOMING starts
at the next local midnight. TODAY and OVERDUE may overlap. Summary generatedAt
is used by the UI to label overdue tasks consistently with server time.

## Database rollout

Added migration: `20261216130000_customer_support`.

When the configured database is reachable, run from the repository root:

```powershell
node apps/api/prisma/v7-cli.mjs migrate deploy --config prisma/v7.config.mjs
```

This applies pending repository migrations, including support tables, constraints,
indexes and role grants. Prisma client generation and schema validation were
completed locally. A live migration/status check failed with P1001 because the
configured Supabase database could not be reached from this environment.

Existing customer and request records are retained. No customer data is created
by the migration. The staff support screens need the migration to load successfully.
