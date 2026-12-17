# Blog API

Image upload: `POST /api/v1/admin/blog/images`, bearer token with `blog.manage`, `multipart/form-data` with a single field named `file` (JPEG, PNG or WebP, 5 MB maximum). Returns `{ "url": "https://res.cloudinary.com/...", "publicId": "boss-dealer/blog/..." }`. Use `url` as `featuredImageUrl` in post create/update. Requires server-side `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`; without these it returns HTTP 503. The upload is saved to Cloudinary; it is not automatically attached to a blog post and discarded posts may leave unused media. The API never returns the provider secret.

Base path `/api/v1`. Staff routes require a valid bearer AdminSession. Super Admin and Content Admin have `blog.read` and `blog.manage`; Sales/Admin Staff do not. Swagger UI is `/api/docs` and JSON is `/api/openapi.json`.

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/blog/posts?page=1&pageSize=20&search=car&category=buying-guides` | Public | Published article cards only; category slug filter optional |
| GET | `/blog/posts/:slug` | Public | Published article body |
| GET | `/blog/categories` | Public | Categories containing published articles `{ name, slug }[]` |
| GET | `/admin/blog/categories` | `blog.read` | Seeded categories `{ id, name, slug }[]` |
| GET | `/admin/blog/posts?page=1&pageSize=20&status=DRAFT&search=car` | `blog.read` | All statuses, paginated |
| GET | `/admin/blog/summary` | `blog.read` | Counts for DRAFT, PUBLISHED, ARCHIVED |
| GET | `/admin/blog/posts/:id` | `blog.read` | Draft or published article detail |
| POST | `/admin/blog/posts` | `blog.manage` | Create a DRAFT; server assigns author |
| PATCH | `/admin/blog/posts/:id` | `blog.manage` | Edit title, slug, body, metadata, or category |
| PATCH | `/admin/blog/posts/:id/status` | `blog.manage` | Set DRAFT, PUBLISHED, or ARCHIVED |

Create body: `{ "title": "Buying a used car", "slug": "buying-a-used-car", "excerpt": "A quick guide", "content": "Article text", "categoryId": "<uuid>", "featuredImageUrl": "https://example.com/image.jpg", "seoTitle": "Used car guide", "metaDescription": "Buying advice" }`. Only `title` and `slug` are required for a draft; update accepts any nonempty subset of these fields. Optional fields may be cleared with `null`. Slugs must be unique lowercase letters, numbers, and hyphens. Categories must exist. A featured image must have an HTTPS URL; the protected image upload route stores media in Cloudinary when configured.

Status body: `{ "status": "PUBLISHED" }`. Publishing requires a nonempty excerpt and body. Returning to draft or archiving clears `publishedAt`, removing the post from public routes. Edits and status changes generate audit events. The public Blog index and article detail screens consume these published routes. Article bodies are displayed as text with paragraph breaks, so staff content is never interpreted as unsafe HTML.

