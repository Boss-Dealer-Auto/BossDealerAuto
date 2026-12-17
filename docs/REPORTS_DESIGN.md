# Reports and analytics design handoff

The Reports group at `/dev/admin/reports` has Overview, Inventory, Leads & sales, and Imports screens. These screens call the protected reporting endpoints in [REPORTS_API.md](REPORTS_API.md), using UTC creation-date filters and aggregate daily counts. Inventory, lead, and import status totals remain all-time current snapshots. Records created in the selected period are also grouped by their current status, with an explicit label so this cannot be mistaken for historical stage movement.

Each section supports CSV export of aggregate daily counts only. Reports require a current Super Admin session. Revenue, conversion rates, historical stage movement, customer details, and staff performance require separate definitions and are not displayed by these reports. The executive dashboard at `/dev/admin` remains separate.

The overview compares daily creation counts for vehicles, leads and imports in at most 12 date groups, scaling to the selected range. Detail screens retain the exact daily counts and can download the selected section's daily counts as CSV. The UI checks date ordering and the 366-day maximum before requesting the API. Mobile navigation scrolls to expose all permitted sections, and notification toasts sit above its bottom bar.
