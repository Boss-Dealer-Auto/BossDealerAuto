# Reports and analytics API

Base path: `/api/v1/admin/reports`. All endpoints require a current, MFA-protected **Super Admin** bearer session; role membership is rechecked on every request. Swagger: `/api/docs`.

| Method | Endpoint | Returns |
| --- | --- | --- |
| GET | `/overview?from=2026-11-01&to=2026-11-30` | Inventory, lead and import report sections |
| GET | `/inventory?from=2026-11-01&to=2026-11-30` | Inventory statuses and daily created vehicles |
| GET | `/leads?from=2026-11-01&to=2026-11-30` | Lead statuses and daily created enquiries |
| GET | `/imports?from=2026-11-01&to=2026-11-30` | Import statuses and daily created requests |
| GET | `/exports/inventory.csv?from=2026-11-01&to=2026-11-30` | CSV aggregate daily counts; `inventory`, `leads`, or `imports` |

`from` and `to` are inclusive UTC calendar dates (`YYYY-MM-DD`), with a maximum span of 366 days. Default is the last 30 UTC days. Each section responds with:

```json
{
  "section": "inventory",
  "period": { "from": "2026-11-01", "to": "2026-11-30", "timezone": "UTC", "field": "createdAt" },
  "current": { "total": 12, "counts": { "DRAFT": 2, "AVAILABLE": 7, "RESERVED": 1, "SOLD": 2, "ARCHIVED": 0 } },
  "createdInPeriod": { "total": 4, "countsByCurrentStatus": { "DRAFT": 1, "AVAILABLE": 3, "RESERVED": 0, "SOLD": 0, "ARCHIVED": 0 }, "daily": [{ "date": "2026-11-01", "created": 0 }] }
}
```

`current` counts are an **all-time snapshot**, independent of the date filter. `createdInPeriod` groups records by creation day; `countsByCurrentStatus` shows their **status now**, not the status they had on creation day. Each day in the requested range appears, including days with zero records. This API makes no revenue, conversion, historical stage-movement, or staff-performance claims. CSV includes only `date,created_count`, no customer details or free text. Invalid dates, unexpected filters, and ranges over 366 days return HTTP 400. The report screens currently use old summary endpoints and can switch to these period endpoints for accurate trends and downloads; no schema migration is required.
