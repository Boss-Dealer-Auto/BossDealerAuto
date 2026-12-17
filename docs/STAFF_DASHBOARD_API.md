# Staff dashboard

## Role endpoints

| Dashboard | GET endpoint | Access |
| --- | --- | --- |
| Sales & Operations | `/api/v1/admin/dashboard/staff` | All four operations read permissions below |
| Super Admin | `/api/v1/admin/dashboard/super-admin` | `super_admin` role |
| Content | `/api/v1/admin/dashboard/content` | `blog.read` |

All three screens use these endpoints through the existing admin-foundation web
proxy. All require a staff Bearer session and return `generatedAt`. All use a
repeatable-read snapshot and `Cache-Control: private, no-store`. No migrations
are required. These endpoints do not provide query filters.

## Super Admin

Response fields:

- `summary`: `availableVehicles`, `newBuyerLeads`, `sellRequestsReceived`,
  `activeImportRequests`, `requestsNeedingReview`, `openBuyerEnquiries`.
- `pipeline`: `new`, `underReview`, `inProgress`, `completed`, `closed`.
- `attention`: `newBuyerLeads`, `sellerRequestsToReview`, `importRequestsToReview`.
- `team`: `activeStaff`, `totalStaff`, `pendingInvitations`. Pending invitations
  are unaccepted, unrevoked and unexpired.
- `activity`: `from`, `to`, `timezone: "UTC"`, and `daily`, containing 30 rows
  of `{ date, leads, sellRequests, importRequests }`. Today is included. Dates
  count new submissions by `createdAt`, including records now closed. Missing
  days return zeros. This is not a history of status transitions.

Summary and pipeline totals cover all time. Sell requests received includes
every seller status. Requests needing review counts seller/import `SUBMITTED`
and `UNDER_REVIEW` records; open buyer enquiries counts `NEW`, `CONTACTED`,
`NEGOTIATING`. No overdue-follow-up metric is returned because the database
does not record follow-up due dates.

Pipeline buckets combine the three customer-request modules without overlap:

| Bucket | Buyer leads | Seller requests | Import requests |
| --- | --- | --- | --- |
| new | NEW | SUBMITTED | SUBMITTED |
| underReview | CONTACTED | UNDER_REVIEW | UNDER_REVIEW |
| inProgress | NEGOTIATING | INSPECTION_REQUIRED, OFFER_MADE, ACCEPTED | SOURCING through READY_FOR_COLLECTION |
| completed | WON | COMPLETED | DELIVERED |
| closed | LOST | REJECTED | None |

## Content

Returns `summary: { total, draft, published, archived }` and `recentPosts`.
Recent posts include all statuses and sort by `updatedAt` descending, then ID
descending, limited to five. Fields: `id`, `title`, `slug`, `status`, `updatedAt`,
`publishedAt`, nullable `category: { id, name }`, nullable `author: { fullName }`.
No customer details, business metrics or staff totals are included. The workflow
uses the actual statuses DRAFT, PUBLISHED and ARCHIVED; there is no separate
review stage in the schema.

## Sales & Operations

`GET /api/v1/admin/dashboard/staff`

Authentication: `Authorization: Bearer <staff-session>`.
Requires all four permissions: `vehicles.read`, `leads.read`,
`sell_requests.read`, `import_requests.read`. The seeded Sales/Admin Staff
and Super Admin roles have these permissions. Content-only accounts receive 403.

The Sales & Operations dashboard at `/dev/admin/sales` calls this through
the existing web proxy: `/api/admin-foundation/admin/dashboard/staff`.
No query parameters or request body are needed.

Example response (illustrative counts):

```json
{
  "generatedAt": "2026-12-16T10:00:00.000Z",
  "summary": {
    "availableVehicles": 12,
    "newBuyerLeads": 3,
    "openSellRequests": 4,
    "activeImportRequests": 6
  },
  "workQueue": {
    "newLeads": 3,
    "contactedLeads": 2,
    "negotiatingLeads": 1,
    "openSellRequests": 4,
    "activeImportRequests": 6
  },
  "recentLeads": [
    {
      "id": "lead-uuid",
      "fullName": "Example Buyer",
      "status": "NEW",
      "createdAt": "2026-12-16T09:00:00.000Z",
      "vehicle": {
        "id": "vehicle-uuid",
        "year": 2023,
        "make": "Toyota",
        "model": "Camry"
      }
    }
  ]
}
```

Counts are current, team-wide totals, matching existing module access:

| Field | Included statuses |
| --- | --- |
| Available vehicles | `AVAILABLE`, including unpublished inventory |
| New buyer leads | `NEW` |
| Open sell requests | All except `REJECTED`, `COMPLETED` |
| Active import requests | All except `DELIVERED` |
| Recent leads | Five most recently created `NEW`, `CONTACTED`, `NEGOTIATING` leads |

Recent leads sort by creation time descending, then ID descending for ties.
The vehicle is null if it is no longer linked. Empty data returns numeric zeros
and an empty array. Phone numbers, emails and internal notes are omitted.

All queries run in one repeatable-read snapshot. Responses use
`Cache-Control: private, no-store`. No schema change or migration is required.
401 indicates a missing, expired or revoked staff session; 403 indicates missing
permissions. Database errors fail the request instead of returning misleading zeros.
