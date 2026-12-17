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


## Public seller photo upload

`POST /api/v1/sell-requests/:reference/images` accepts multipart `file` with an `x-seller-phone` header matching the number used in `POST /api/v1/sell-requests`. It validates JPEG, PNG or WebP file signatures and MIME type, maximum 5 MB each and eight photos in total, only for SUBMITTED requests within 24 hours. Uploads use the existing Cloudinary configuration and create `SellRequestImage` records in upload order. The reference and phone together authorize this limited action; neither is a staff authentication token.

The public form creates the seller request first, then uploads photos. If an upload fails, it preserves the saved reference and retries only remaining photos in the same page session. No new database migration is required.

## Public status lookup

`GET /api/v1/sell-requests/:reference/status` requires the `x-seller-phone` header, matching the number used at submission. Response: `{ reference, status, createdAt, updatedAt }`. No seller details, internal notes, offers or images are included. A mismatched reference or phone returns 404; the endpoint rate-limits by IP. The matching number and reference are not account credentials. Use `/sell/status` for the public customer page.

The public contact endpoint `GET /api/v1/contact` also returns the configured `officeAddress` alongside `contactPhone`, so the Sell page can show a real inspection office when configured.

## Customer profile and preferences

Migration `20261202100000_customer_preferences` adds `selling_updates`, `import_updates`, `enquiry_updates` (default true) and `marketing_emails` (default false) to `customers`. `GET /api/v1/customer/me` includes these notification choices. `PATCH /api/v1/customer/profile` accepts `{ fullName, phone }` for the signed-in account; verified email cannot be changed without a separate verification flow. `PATCH /api/v1/customer/notifications` accepts one or more Boolean preference fields; it rejects unknown and non-Boolean fields. `POST /api/v1/customer/auth/logout-others` revokes other customer sessions without logging out the current device. All three mutations require a customer bearer token.

Notification choices are persisted, but automated email alerts for request status changes are not yet delivered. The account UI states this explicitly. Sign-in codes and direct staff contact are unaffected by these preferences.

## Customer accounts and dashboard (December 2026)

A new customer schema migration (`20261201160000_customer_accounts`) adds separate customers, emailed verification challenges, hashed seven-day sessions and optional customer IDs on seller requests, import requests and vehicle enquiries. Set `CUSTOMER_OTP_SECRET` to a unique 32+ character secret and configure `RESEND_API_KEY` and `ADMIN_MAIL_FROM` before enabling this flow. Never return a verification code to the browser or console. Apply migrations and regenerate Prisma client before starting the API.

The local API `.env` has a generated customer OTP signing key; set a separate unique key in each deployed environment. Customer verification uses the same branded HTML/plain-text email layout as staff security messages. Ensure the sender address/domain is verified with Resend and is permitted to send to customer addresses. From `apps/api`, check `node prisma/v7-cli.mjs migrate status --config prisma/v7.config.mjs`, then run `node prisma/v7-cli.mjs migrate deploy --config prisma/v7.config.mjs` once the database is reachable. If migration `20261201130000_vehicle_media_and_features` is recorded as failed, inspect its database error and actual `vehicles` columns before resolving the failed migration; do not mark it applied without confirming its SQL has taken effect. Then run `node prisma/v7-cli.mjs generate --config prisma/v7.config.mjs` and restart the API. A `P1001` means migration status cannot be verified from the current connection; it does not prove a migration is applied or failed.

`POST /api/v1/customer/auth/start` accepts `{ email, fullName, phone }` for sign-up or `{ email }` for sign-in and sends a six-digit code (10-minute expiry; send and verify rate limits). `POST /api/v1/customer/auth/verify` accepts `{ challengeId, code }` and returns a seven-day customer session token and customer summary. `GET /api/v1/customer/me`, `GET /api/v1/customer/dashboard` and `POST /api/v1/customer/auth/logout` require `Authorization: Bearer <customer session>`. Customer sessions cannot access staff routes. The dashboard returns account-owned selling requests, import requests and buyer enquiries only; internal staff notes and seller contact details are excluded. Newly verified emails claim matching older unowned guest requests; phone alone never claims a request.

`POST /api/v1/sell-requests` now requires the customer bearer token and attaches the request to that account. The verified account email is authoritative, and a mismatched `sellerEmail` is rejected. The dashboard is the normal tracking path; the public reference/phone status endpoint remains available at the API level solely for backward-compatible recovery, not as the primary customer UI.

## Dashboard failure handling

The customer dashboard now performs read-only, independent queries for selling requests, import requests and enquiries. Guest request linking happens after email verification rather than while loading the page. A failure in one request source returns `unavailable.<section> = true` and still returns the account and other sections. The frontend shows an unavailable state instead of a false zero. Only an HTTP 401 clears the customer token and redirects to sign-in; server errors keep the session and show a retry action. Backend logs record the failed section and error code without exposing customer data.
# Customer import requests

An authenticated customer can submit an import brief with `POST /api/v1/customer/imports`. The customer session determines the name, phone, verified email, and account owner; clients cannot submit these identity fields. `preferredMake` is required. Optional fields: `preferredModel`, `yearMin`, `yearMax`, `condition`, `budgetMin`, `budgetMax`, `preferredColour`, `mileagePreference`, `preferredCountry`, `location`, and `notes`. Budgets are positive NGN decimal strings, years and mileage are integers. The request is rate limited and returns `{ reference, status, createdAt }`.

`GET /api/v1/customer/imports/:reference` returns only the signed-in customer's brief, status and status timestamps. Staff assignment details and internal notes are excluded. The dashboard's import list links to this route. Submitting a brief is an enquiry: sourcing, costs and timing are discussed with the customer separately.

