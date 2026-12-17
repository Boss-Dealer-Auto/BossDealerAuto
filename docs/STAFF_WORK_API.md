# Staff work

All routes use `/api/v1/admin/work` with the existing staff bearer session. Web requests use the existing admin-foundation proxy.

| Method | Path | Permission | Purpose |
| --- | --- | --- | --- |
| GET | `/mine` | Authenticated staff | Current user's open assignments and pending actions; module read permissions are checked separately |
| GET | `/:kind/owners` | Module read | Active eligible owners; kind is `leads` or `sell-requests` |
| PATCH | `/:kind/:id/owner` | Module manage | Assign/unassign using `{ownerId, expectedUpdatedAt, note}` |
| GET | `/leads/:id/follow-ups` | leads.read | Follow-up history including responsible staff |
| POST | `/leads/:id/follow-ups` | leads.manage | Schedule using `{ownerId, title, dueAt}` |
| PATCH | `/follow-ups/:id` | leads.manage | Update pending follow-up using `{expectedUpdatedAt, note, status?, dueAt?, ownerId?}` |

`ownerId` on record assignment may be null. Scheduled actions require an active staff owner with `leads.manage`. Dates must include a timezone and new/rescheduled times must be in the future. Closed leads must be reopened before creating an action. Follow-up status updates accept COMPLETED or CANCELLED; closed tasks cannot be edited. Assignment and task changes include transactional audit history. Concurrent changes return 409; reload before retrying.

My Work derives the owner from the authenticated session, never a caller-supplied staff ID. It returns up to 100 records per category, excluding closed assignments and closed tasks. Lead follow-ups are sorted by due date. The UI displays dates in Africa/Lagos and provides overdue, today and upcoming filters. Customer-support entries link to their detail panels.

Apply migration `20261217110000_staff_work` and regenerate Prisma before running the feature. This adds nullable lead/sell owners and the lead_follow_ups table; existing records start unassigned. No automated email/push reminder delivery is introduced by this feature.
