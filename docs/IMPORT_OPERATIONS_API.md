# Import operations API

Base path: `/api/v1`. Every route below requires `Authorization: Bearer <staff session token>` and checks the active user's permissions on each request. Super Admin and Sales/Admin Staff have `import_requests.read` and `import_requests.manage`; Content Admin has neither.

| Method | Path | Permission | Result |
| --- | --- | --- | --- |
| GET | `/admin/import-requests?page=1&pageSize=20&status=SUBMITTED&search=Toyota` | `import_requests.read` | `{ items, total, page, pageSize }` |
| GET | `/admin/import-requests/summary` | `import_requests.read` | `{ total, counts }` for each status |
| GET | `/admin/import-requests/:id` | `import_requests.read` | Request, customer preferences, chronological `history` with staff names |
| GET | `/admin/import-requests/eligible-staff` | `import_requests.manage` | Active staff with the import management permission, `{ id, fullName, email }[]` |
| POST | `/admin/import-requests/:id/assign` | `import_requests.manage` | Assign or reassign the request and return the updated owner |
| PATCH | `/admin/import-requests/:id/status` | `import_requests.manage` | Updated request |

Status request body: `{ "status": "UNDER_REVIEW", "note": "Review started" }`. The note is optional and internal. A status update advances exactly one stage in the order `SUBMITTED`, `UNDER_REVIEW`, `SOURCING`, `VEHICLE_FOUND`, `CUSTOMER_APPROVAL`, `PAYMENT_PURCHASE`, `SHIPPING`, `CLEARING`, `READY_FOR_COLLECTION`, `DELIVERED`. Duplicate, skipped, and concurrent conflicting updates return HTTP 409. Status history and an audit event are written together with the change.

Assignment body: `{ "staffId": "<active eligible admin UUID>", "note": "Handing over to the import desk", "expectedOwnerId": null }`. Pass `expectedOwnerId: null` when the request is unassigned, or the current owner's UUID when reassigning. This optional field prevents an outdated screen from overwriting another admin's assignment. Assigning to the current owner returns HTTP 409. The detail response includes `assignedTo`, `assignedToId`, and chronological `assignments` with prior owner, new owner, assigning admin, note, and timestamp. Suspended staff and staff without `import_requests.manage` cannot receive assignments. Existing unassigned requests remain unassigned after migration.

Swagger UI: `/api/docs`; JSON: `/api/openapi.json`. The admin assignment screen reads the detail and eligible staff endpoints and submits the assignment request. Public customer submission is a separate flow and is not exposed by this admin API.
