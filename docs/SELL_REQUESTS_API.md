# Seller requests API

Public intake: `POST /api/v1/sell-requests` accepts JSON with required `sellerName`, `sellerPhone`, `make`, `model`, `year`, and `isRegisteredOwner`. Example: `{ "sellerName": "Ada Okafor", "sellerPhone": "+2348012345678", "make": "Toyota", "model": "Corolla", "year": 2020, "isRegisteredOwner": true, "expectedPrice": "12000000.00", "availableDocumentCodes": ["registration"] }`. If `isRegisteredOwner` is false, supply `ownerRelationship`. Optional `sellerEmail`, `sellerLocation`, `trim`, `mileage`, `transmission`, `fuelType`, `colour`, `condition`, and `description` are supported. Document codes must match seeded document types; they only record claimed availability, never a verified upload. The server rate limits by IP and phone, generates the reference, and returns only `{ reference, status, createdAt }`. This route does not accept photos.

Base path `/api/v1`. All routes require a valid staff bearer session. The server checks current role permissions on every call. Super Admin and Sales/Admin Staff have `sell_requests.read` and `sell_requests.manage`; Content Admin has neither.

| Method | Path | Permission | Response |
| --- | --- | --- | --- |
| GET | `/admin/sell-requests?page=1&pageSize=20&status=SUBMITTED&search=Toyota` | `sell_requests.read` | `{ items, total, page, pageSize }` |
| GET | `/admin/sell-requests/summary` | `sell_requests.read` | `{ total, counts }` keyed by all seven stages |
| GET | `/admin/sell-requests/:id` | `sell_requests.read` | Seller and vehicle fields, ordered image references, document **availability** flags, offer price, chronological `history` with actor names |
| PATCH | `/admin/sell-requests/:id/status` | `sell_requests.manage` | Updated request |
| POST | `/admin/sell-requests/:id/notes` | `sell_requests.manage` | Created internal activity entry |

Status body: `{ "status": "UNDER_REVIEW", "note": "Reviewing seller submission" }`. An offer requires `{ "status": "OFFER_MADE", "note": "Offer confirmed by phone", "offerPrice": "12500000.00" }`, where price is a positive NGN amount. Notes body: `{ "note": "Inspection booked for Friday" }`. Notes are internal; staff must record externally confirmed seller acceptance before setting `ACCEPTED`. The status API does not contact customers, take payments, or verify documents.

Allowed transitions: `SUBMITTED → UNDER_REVIEW`; `UNDER_REVIEW → INSPECTION_REQUIRED | OFFER_MADE | REJECTED`; `INSPECTION_REQUIRED → OFFER_MADE | REJECTED`; `OFFER_MADE → ACCEPTED | REJECTED`; `ACCEPTED → COMPLETED`. `REJECTED` and `COMPLETED` are terminal. Concurrent updates, repeated statuses, or invalid transitions return HTTP 409. Every change writes an activity entry and an audit event in the same transaction.

Swagger UI: `/api/docs`, JSON: `/api/openapi.json`. The seller request frontend queue and detail layouts still need to fetch these routes. Public seller submission is handled by POST /api/v1/sell-requests.

