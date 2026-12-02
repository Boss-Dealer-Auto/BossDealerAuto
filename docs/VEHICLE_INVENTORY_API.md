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
| DELETE | `/admin/vehicles/:id` | Permanently delete a hidden DRAFT or ARCHIVED vehicle with no customer leads; requires `vehicles.manage`. Returns `{ "deleted": true, "id": "uuid" }`. |
| GET | `/vehicles?page=1&pageSize=20&search=&make=&model=&location=&featured=&minPrice=&maxPrice=&minYear=&maxYear=&condition=&transmission=&sort=` | Public catalogue: published AVAILABLE vehicles only. Price bounds are NGN amounts, year bounds are inclusive. `sort`: `newest` (default), `oldest`, `price_asc`, `price_desc`, `year_desc`, `year_asc`. Invalid ranges or sort return 400. |
| GET | `/vehicles/filters` | Published inventory choices for make, model, location, condition and transmission. |
| GET | `/vehicles/:slug` | Public vehicle detail; internal VIN and creator ID omitted. |

Create body: `make`, `model`, `year`, `price` required; optional `featureGroups` (performance, comfort, safety and climate arrays), `trim`, `currency` (default NGN), `mileage`, `condition`, `transmission`, `fuelType`, `engine`, `colour`, `vin`, `location`, `description`, `features` (string array), `isFeatured`. Numeric fields use JSON numbers except `price`, which also accepts a decimal string. Status and publication are changed through the dedicated status route. Image body: `{ "url": "https://...", "cloudinaryPublicId": "..." }`. Reorder body: `{ "imageIds": ["uuid", "uuid"] }`. Status body: `{ "status": "AVAILABLE", "isPublished": true }`.

Deletion returns 400 for an invalid ID, 404 for an unknown vehicle, and 409 if the vehicle is published, is not a draft or archive, has leads, or changes during deletion. Hide and archive a listing before deleting it. Vehicles with enquiries must stay archived so their history remains available. Deletion is audited and removes image references through database cascade; it does not delete hosted Cloudinary assets. Create/edit and status changes are also recorded in the audit log, as are image changes. Acquisition, condition review, stock preparation, and acquisition history screens in the design inventory require additional approved data models and are outside this listing API.

### Video walkthrough and equipment groups

`POST /admin/vehicles/:id/video/upload` accepts one `multipart/form-data` field `file` (MP4, 30 MB maximum) with `vehicles.manage`; replaces the public walkthrough URL and records the action. `DELETE /admin/vehicles/:id/video` removes the reference, but retains Cloudinary assets like the image deletion flow. The admin editor accepts up to 30 features per category (160 characters each) and stores them as `featureGroups`. Existing `features` arrays remain visible under “Other listed features.” Public vehicle detail includes `videoUrl` and `featureGroups` only when available. `GET /vehicles/:slug/similar` returns up to three other published available vehicles, preferring matching make/model and close year and price; returns an empty array when there are no others. The migration `20261201130000_vehicle_media_and_features` must be deployed before the API serves these fields.
