# Import operations design handoff

Frontend routes under `/dev/admin/import-requests`:

| Screen | Route | Current state |
| --- | --- | --- |
| Request queue | `/dev/admin/import-requests` | Responsive summary and table empty state; search and filters await list data. |
| Request detail | `/dev/admin/import-requests/detail` | Customer preferences, notes, activity, and progress layout. |
| Status management | `/dev/admin/import-requests/status` | Ten schema-backed stage labels, timeline, and update form layout. |
| Assignment | `/dev/admin/import-requests/assignment` | Owner, eligible-staff, handover note, and history layout. |

The Prisma schema has `ImportRequest`, `ImportStatusHistory`, and the ten `ImportRequestStatus` values. There is no admin import controller/service or assignment owner model. These screens are frontend previews and do not display invented customer information or claim a successful mutation.

For live integration, add protected paginated queue and summary endpoints; a detail endpoint returning the request and status history; a validated status transition endpoint that atomically records the actor, note and timestamp; and an assignment owner relationship with eligible-staff lookup and assignment history. Return 401/403 for invalid sessions and permissions. Define which roles can view, update status, and assign before enabling the forms. Link queue rows to `/dev/admin/import-requests/[id]` and use the real request ID for status and assignment actions.
