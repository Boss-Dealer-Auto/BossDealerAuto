# Platform settings API

Base path `/api/v1`. All endpoints require a valid AdminSession bearer token. The seeded Super Admin role has `settings.read` and `settings.manage`. The API checks live roles for each request. Sales/Admin Staff and Content Admin do not have these permissions.

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/admin/settings` | `settings.read` | Overview `{ business: { configured, updatedAt }, imports: { configured: false, operational: false } }` |
| GET | `/admin/settings/business` | `settings.read` | Business profile fields, `configured`, `updatedAt` |
| PATCH | `/admin/settings/business` | Super Admin | Updated profile |
| GET | `/admin/settings/imports` | `settings.read` | Explicitly unconfigured operational policy fields |
| GET | `/admin/settings/history?page=1&pageSize=20` | Super Admin | Paginated business configuration changes with actor and timestamp |

Business update accepts a nonempty subset of: `businessName`, `supportEmail`, `contactPhone`, `officeAddress`, `businessHours`, `websiteUrl`, `socialLinks`. Example: `{ "businessName": "Boss Dealer Autos", "supportEmail": "support@example.com", "contactPhone": "+2348012345678", "websiteUrl": "https://example.com", "socialLinks": ["https://instagram.com/example"] }`. Nullable string fields can be cleared with `null`; `socialLinks: null` clears the list. Contact details are validated; external links require HTTPS. Unknown fields are rejected. Values are **internal only**; the API does not publish them to customers or use them in notifications. Each successful update stores its prior and new value in the Super Admin audit history.

Import settings return `{ "configured": false, "operational": false, "newRequestRouting": null, "assignmentPolicy": null, "customerNotifications": null, "firstResponseTargetHours": null, "followUpIntervalHours": null, "escalationRules": null }`. No write endpoint is exposed for these policies until assignment behavior, response targets, and notification delivery are agreed and implemented. The existing import assignment endpoint remains controlled by `import_requests.manage`.

Swagger UI: `/api/docs`, JSON: `/api/openapi.json`. The settings frontend pages currently display previews; they still need to load these values and submit business profile edits. The personal account security page uses `/auth/security/*` and `/auth/sessions`, not platform settings.
