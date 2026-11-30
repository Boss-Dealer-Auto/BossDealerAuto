# Leads API

Base path: `/api/v1`. The buyer enquiry endpoint is public. Administrative endpoints require `Authorization: Bearer <staff session token>` and `leads.read` or `leads.manage`. Super Admin and Sales/Admin Staff have these permissions in the seed; Content Admin does not.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/leads` | Buyer interest in an available, published vehicle. |
| GET | `/admin/leads?page=1&pageSize=20&status=NEW&search=&vehicleId=` | Paginated pipeline, with linked vehicle summary. |
| GET | `/admin/leads/summary` | Total and counts for NEW, CONTACTED, NEGOTIATING, WON, LOST. |
| GET | `/admin/leads/:id` | Contact details, linked vehicle, chronological notes and stage activity. |
| PATCH | `/admin/leads/:id/status` | Set one of NEW, CONTACTED, NEGOTIATING, WON, LOST. |
| POST | `/admin/leads/:id/notes` | Add an internal follow-up note. |

Submit body: `{ "vehicleId": "<uuid>", "fullName": "Ada Okafor", "phone": "+2348012345678", "email": "ada@example.com", "message": "Please contact me" }`. `vehicleId`, `fullName`, and `phone` are required; `email` and `message` are optional. The public response contains only `id`, `status`, and `createdAt` and does not echo personal data. The lead source is assigned by the server.

Status body: `{ "status": "CONTACTED" }`. Note body: `{ "note": "Called customer; awaiting response." }`. The detail response includes an `activity` array backed by the audit log. The vehicle relation is nullable because removing a vehicle preserves its existing leads.

Swagger UI is at `/api/docs` and the OpenAPI document at `/api/openapi.json` while the API is running. The current frontend Leads screens are previews and still need connecting to these routes. Quotation, reservations, handover, task scheduling, and separate customer records need additional product models; these are not implied by the lead pipeline API.
