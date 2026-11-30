# Sell requests admin design handoff

The Sell Requests sidebar item now opens `/dev/admin/sell-requests` with a responsive queue and a `/detail` review layout. These screens map to the existing `SellRequest`, `SellRequestImage`, and `SellRequestDocument` schema fields and the seven `SellRequestStatus` values. They do not display fabricated submissions.

No staff sell-request controller exists yet. Before connecting the queue and detail view, define protected list, summary, detail, and status endpoints with search, pagination, permission checks, and an audit trail. Decide whether staff may edit internal notes, who can make an offer, and what constitutes an accepted or completed request. Document availability is a boolean in the current model; it must not be presented as a verified uploaded file. The seller intake public flow remains separate.
