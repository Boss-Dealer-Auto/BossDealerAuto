# Reports and analytics design handoff

The Reports sidebar item opens `/dev/admin/reports`, with Inventory, Leads & sales, and Imports tabs. Each screen is responsive and uses the existing admin summary endpoints:

| Screen | Source | Displayed values |
| --- | --- | --- |
| Overview | Vehicle, lead, import summaries | All-time record totals |
| Inventory | `GET /admin/vehicles/summary` | Total and current status counts |
| Leads & sales | `GET /admin/leads/summary` | Total and current lead-stage counts |
| Imports | `GET /admin/import-requests/summary` | Total and current milestone counts |

The screens do not infer revenue, sales conversion, staff performance, reporting-period trends, or historical stage movement from current status totals. Trend and comparison panels explicitly await agreed metric definitions and time-series endpoints. CSV/PDF export needs a server-side endpoint, field policy, date filtering and permissions before an export control is added. The existing executive dashboard remains separate at `/dev/admin`.
