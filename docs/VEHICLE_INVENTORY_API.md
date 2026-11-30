# Vehicle inventory API

Base path: `/api/v1`. Administrative endpoints require `Authorization: Bearer <admin session token>`; the database stores its SHA-256 hash. Staff must have `vehicles.read` or `vehicles.manage` permission. The seed grants both to Super Admin and Sales/Admin Staff, and neither to Content Admin.

Interactive Swagger UI: `/api/docs` (with this project's `.env` setting `PORT=4000`, open `http://localhost:4000/api/docs`). Raw OpenAPI JSON: `/api/openapi.json`. The Swagger **Authorize** button accepts a staff session token for protected inventory routes. The page documents currently implemented routes; it does not create a staff session.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/admin/vehicles?page=1&pageSize=20&search=&status=&make=&location=&featured=` | Paginated inventory; search matches make, model, or slug. Status includes DRAFT, AVAILABLE, RESERVED, SOLD, ARCHIVED. |
| GET | `/admin/vehicles/summary` | Total and per-status counts for inventory cards. |
| GET | `/admin/vehicles/:id` | Complete record, including internal VIN and ordered images. |
| POST | `/admin/vehicles` | Create a draft with a unique generated slug. |
| PATCH | `/admin/vehicles/:id` | Edit vehicle details. |
| PATCH | `/admin/vehicles/:id/status` | Set `status` and/or `isPublished`. Publication requires AVAILABLE status and at least one image. |
| POST | `/admin/vehicles/:id/images` | Attach an already uploaded Cloudinary image reference. |
| PATCH | `/admin/vehicles/:id/images/order` | Set ordered `imageIds`, including every image once. The first becomes the cover. |
| DELETE | `/admin/vehicles/:id/images/:imageId` | Remove an image reference; the last image cannot be removed while published. |
| GET | `/vehicles?page=1&pageSize=20&search=&make=&location=&featured=` | Public catalogue: published AVAILABLE vehicles only. |
| GET | `/vehicles/:slug` | Public vehicle detail; internal VIN and creator ID omitted. |

Create body: `make`, `model`, `year`, `price` required; optional `trim`, `currency` (default NGN), `mileage`, `condition`, `transmission`, `fuelType`, `engine`, `colour`, `vin`, `location`, `description`, `features` (string array), `isFeatured`. Numeric fields use JSON numbers except `price`, which also accepts a decimal string. Status and publication are changed through the dedicated status route. Image body: `{ "url": "https://...", "cloudinaryPublicId": "..." }`. Reorder body: `{ "imageIds": ["uuid", "uuid"] }`. Status body: `{ "status": "AVAILABLE", "isPublished": true }`.

Create/edit and status changes are recorded in the audit log, as are image changes. The API stores hosted image references; it does not yet issue signed Cloudinary upload credentials or delete Cloudinary assets. The frontend preview still needs staff login and API integration. Acquisition, condition review, stock preparation, and acquisition history screens in the design inventory require additional approved data models and are outside this listing API.
