# Boss Dealer Autos — design system and app structure

Status: source-reviewed working specification. Reviewed Stitch export `(18)` and its `DESIGN.md`, the PRD, user stories, API/authentication draft, and the current web code. The Stitch journey maps are conceptual reference screens; business approvals and several API contracts remain open.

## Sources and decision order

1. Product requirements and approved user journeys determine behavior, permissions, and content.
2. This document and the shared component preview determine repeated visual patterns.
3. Stitch screens supply layout ideas and flow details where they agree with the requirements.
4. When sources conflict, record the decision here before implementing another screen.

## Current implementation baseline

- Official logo: the supplied transparent yellow `bd` steering-wheel icon, stored as a tightly cropped `/boss-dealer-logo.png` asset. Use `BrandLogo` for wordmark placement in admin navigation and authentication. Do not substitute a car icon or typed initials for the brand mark. Vehicle icons may still describe vehicle actions and metrics.

- Web app: `apps/web`, Next.js App Router, React, Tailwind CSS 4, shadcn primitives in `src/components/ui`.
- Tokens currently defined in `src/app/globals.css`: blue `#004CFF`, yellow `#FFC300`, navy `#021F4E`, gold `#D19A33`; card radius 12px, input radius 8px. The palette matches the PRD; neutral semantic tokens and Arial still differ from the Stitch design system.
- Existing shared patterns: `BossButton`, `PageHeader`, `EmptyState`, `FormSection`, `ImageUploader`, `ConfirmationDialog`, `RequestStatusBadge`.
- Existing feature patterns: `VehicleCard`, `VehicleFilter`, `VehicleStatusBadge`, `DashboardStatCard`, `DataTable`.
- Inspect the living component preview at `/dev/components` when changing common styles. It is a development route, not a production page.

## Consistency rules

- Define color, typography, spacing, radius, border, shadow, and responsive breakpoints once in tokens; use semantic aliases for background, surface, text, border, primary action, and status.
- Build on `components/ui` primitives. Place branded, reusable compositions in `components/shared`; feature-specific compositions in their feature folder. Do not copy a whole Stitch screen into each route.
- Reuse one button hierarchy: primary for the main action, secondary for supporting actions, outline for lower emphasis, destructive only for destructive actions. Define loading, disabled, hover, focus, and icon treatment centrally.
- Keep page title, description, breadcrumbs, actions, filters, table/card layout, empty state, loading state, error state, and confirmation behavior consistent across admin pages.
- Tables should have a stable column pattern, accessible headers, row actions, responsive overflow, pagination and filter states where the data calls for them. Never equate an empty result after filtering with an empty dataset.
- Forms should use shared labels, help text, validation messages, required markers, field spacing, upload preview, and save/cancel behavior. Preserve entered values after recoverable errors.
- Use semantic HTML, visible keyboard focus, labeled controls, accessible dialog titles, and meaningful alt text. Check mobile and desktop behavior rather than assuming Stitch's viewport generalizes.
- Represent status with text as well as color. Keep display labels separate from API enum values.

## Proposed web file structure

```text
apps/web/
  public/
    images/                       # Approved brand and vehicle assets
  src/
    app/
      globals.css                  # Global tokens and base styles
      layout.tsx                   # Root providers and document shell
      (site)/                      # Customer-facing routes; URL has no group prefix
        layout.tsx                 # Public header/footer
        page.tsx                   # Home
        vehicles/
          page.tsx                 # Catalogue
          [slug]/page.tsx          # Vehicle detail
        sell/page.tsx              # Sell-your-car request
        import/page.tsx            # Import request
        blog/page.tsx              # Published articles
        blog/[slug]/page.tsx       # Published article
        about/page.tsx
        contact/page.tsx
      (auth)/                      # Admin authentication routes
        admin/login/page.tsx
      (admin)/
        admin/
          layout.tsx               # Admin shell and access check
          page.tsx                 # Dashboard
          vehicles/
            page.tsx
            new/page.tsx
            [id]/page.tsx
            [id]/edit/page.tsx
          leads/page.tsx
          sell-requests/page.tsx
          import-requests/page.tsx
          blog/page.tsx
          blog/new/page.tsx
          blog/[id]/edit/page.tsx
          users/page.tsx
          roles/page.tsx
          settings/page.tsx
      dev/components/              # Development-only component preview
    components/
      ui/                          # Generated/base primitives, minimally modified
      shared/                      # Brand-level controls and page patterns
      layout/                      # Public and admin navigation/shells
      vehicles/                    # Vehicle UI used across public/admin
      leads/                       # Lead-specific UI
      requests/                    # Sell/import request UI
      admin/                       # Dashboard and admin-only composites
    features/                      # Data hooks, schemas, mutations, mapping by domain
      vehicles/
      leads/
      sell-requests/
      import-requests/
      blog/
      auth/
    lib/                           # API client, auth helpers, formatters, utilities
    types/                         # UI-facing types if not supplied by shared package
  tests/                            # Meaningful flow and permission checks when added
packages/shared/src/               # Contracts/types shared with API; no React UI
```

Route names above are a proposed map, not a claim that these screens exist. MVP customer pages are guest accessible. Customer accounts, favourites and request history are deferred pending the launch decision. Avoid duplicate route implementations for role variants: access checks and allowed actions belong in the admin shell and feature policy, while each screen consumes those decisions. Keep server data loading near route boundaries and interactive controls in focused client components.

## Component ownership and implementation sequence

| Layer | Examples | Rule |
| --- | --- | --- |
| Primitive | button, input, select, dialog, table | Base accessibility and interaction; no business rules |
| Shared brand | BossButton, PageHeader, EmptyState, FormSection, uploader | Same appearance and behavior across surfaces |
| Layout | PublicHeader, PublicFooter, AdminSidebar, AdminTopbar | One shell per surface, responsive navigation |
| Feature | VehicleCard, VehicleFilter, request form, status badge | Domain vocabulary and mappings |
| Page | Dashboard, catalogue, vehicle editor | Compose existing patterns; own route-specific data |

First reconcile tokens and typography against the supplied designs, then stabilize the shared components and shells, then implement one representative admin list/form/detail flow. Apply the established patterns to remaining admin screens and customer pages.

## Canonical MVP surfaces and journeys

| Surface | Navigation and required journey | Reusable UI |
| --- | --- | --- |
| Public | Home, Buy a Car, Sell Your Car, Import a Car, Blog, About Us, Contact | Public shell, CTA, vehicle cards, article cards, contact links |
| Buyer | Catalogue search/filter → vehicle details/gallery → interest form → confirmation; lead linked to vehicle | Filter controls, gallery, specs, lead form, result/empty states |
| Seller | Seller and vehicle details → owner/relationship → photos → document availability → price/notes → confirmation/reference | Sectioned form, image uploader, document checklist, summary |
| Importer | Contact → vehicle preference → budget/preferences → notes → confirmation/reference | Sectioned form, conditional fields, confirmation |
| Admin | Login → dashboard → inventory, leads, sell requests, import requests, blog, users/roles, settings | Admin shell, stat cards, list/detail/form, status timeline, audit context |

The document checklist records availability and must allow submission with no documents selected. Do not request sensitive ownership document uploads in the MVP. Customers cannot publish vehicle listings. Public browsing and request submission require no account. Only published articles appear publicly. Draft and archived vehicles never appear in the catalogue; sold vehicles must never appear available; reserved visibility awaits the business decision.

## Admin modules and access

| Module | Screens and actions | Access from proposed contract |
| --- | --- | --- |
| Dashboard | Inventory/lead/request counts, recent activity, Add Vehicle and Create Blog shortcuts | `dashboard:read`; actual role grants must come from `/auth/me` |
| Vehicles | List/filter, add, detail/edit, images/reorder/remove, feature, publish/status/archive | Sales staff and Super Admin; explicit read/create/update/publish rights |
| Leads | List/filter, detail, contact notes and status New → Contacted → Negotiating → Won/Lost | Sales staff and Super Admin |
| Sell Requests | List/filter, detail with photos/ownership/document availability, notes, status | Sales staff and Super Admin |
| Import Requests | List/filter, detail, notes, manual stage change and chronological history | Sales staff and Super Admin |
| Blog | List, article editor, category, preview, publish/unpublish, archive | Content Admin and Super Admin; Sales only by explicit grant |
| Users & Roles | Staff list, create/manage users and role assignments | Super Admin |
| Settings and audit | Approved contacts/configuration; audit log when API supports it | Super Admin |

Hide navigation and actions based on effective permissions; server/API authorization remains authoritative. A Content Admin must not see customer records or sales data. An unauthorized deep link needs a clear access-denied state; an expired session returns to login without exposing private data. The proposed API uses staff-only opaque HttpOnly cookie sessions and `/auth/me` for identity and effective permissions. No customer login route belongs to the launch MVP.

## Design tokens to reconcile

| Category | Canonical direction | Current mismatch / decision |
| --- | --- | --- |
| Brand | PRD: blue `#004CFF`, yellow `#FFC300`, navy `#021F4E`, gold `#D19A33`, black/white | Existing brand tokens match. Stitch's exported semantic palette also uses lavender surfaces and `#0039C6` primary; use those as inspiration, not a second competing brand palette. |
| Type | Stitch: Plus Jakarta Sans for interface; JetBrains Mono for technical labels/VIN; tabular numerals for prices | Current CSS uses Arial. Load approved fonts once in root layout before applying the scale. |
| Scale | Stitch: desktop hero 56/64, mobile hero 36/42, section headline 36/44 or 28/34, heading 24/32, body 16/24, small 14/20 | Establish named text styles in one place; do not copy arbitrary sizes from each HTML export. |
| Layout | Desktop max width 1320px and 24px gutters; tablet 20px; mobile 16px | Use a shared public container and separate admin content width/shell; verify at mobile, tablet and desktop widths. |
| Shape | 8px controls; cards 12px currently; pills for status/toggles | Stitch prose conflicts with its own radius scale (8px base and 16px large). Keep current 12px cards provisionally and settle one radius scale before page work. |
| Surface | White cards, light canvas, low contrast border, restrained navy shadow | Stitch YAML `#FAF8FF` differs from prose `#F8FAFC`; choose one semantic canvas after a representative page review. |

Standardize 48px primary action height for prominent public CTAs and at least 44px touch targets for mobile controls. Existing `BossButton` has a 40px minimum; introduce a size variant instead of changing every context blindly. Its existing yellow `secondary` conflicts with Stitch prose's navy secondary: decide a semantic hierarchy (navy secondary, yellow highlight/attention) and update preview and implementation together. Never invent verified inspection, warranty, price-drop, financing, or concierge claims from Stitch placeholders; render those only when approved data exists.

## Shared component backlog

| Component | Owner | Required states |
| --- | --- | --- |
| PublicHeader/Footer, AdminSidebar/Topbar, MobileNav | `components/layout` | Active, collapsed/mobile, permission-filtered |
| BossButton, PageHeader, FormField, FormSection, EmptyState, ErrorState, ConfirmDialog | `components/shared` | Loading, disabled, validation, focus, success/error |
| DataTable, TableToolbar, Pagination, StatusBadge, Timeline | `components/shared` or admin composition | Loading, initial empty, filtered empty, error, narrow viewport |
| VehicleCard, VehicleFilter, Gallery, VehicleForm, ImageUploader | `components/vehicles` and `components/shared` | Available/reserved/sold, upload progress/reorder/error |
| LeadForm, SellRequestForm, ImportRequestForm | Domain feature folders | Conditional owner field, validation, submit and reference confirmation |
| BlogCard, BlogEditor, ArticlePreview | `components/blog` | Draft, published, archived, preview/error |

Promote the current `DataTable` from `components/admin` only if public tables actually need it. Keep domain enum formatting and status transitions in feature modules, never in `components/ui`. Map API validation errors to fields; use a separate page/inline error for network failures. Confirmation dialogs need explicit destructive wording and safe default focus.

## Stitch review and scope boundaries

The supplied `(18)` export has desktop/mobile end-to-end, purchase, selling and import journey maps plus UX-gap and handoff boards. Its HTML and `DESIGN.md` provide visual direction, but these boards are not the actual admin CRUD screens. Other locally available Stitch exports depict sales pipeline, quotations, handover, customer records, after-sales support, acquisition and operations. Those are broader concepts and cannot silently expand the PRD MVP; quotations, warranty, service requests, integrations and workflow orchestration need separate product approval and API scope.

## Open decisions before implementation

- Confirm customer accounts at launch or V1.1; current structure assumes guest MVP.
- Confirm reserved vehicle visibility, required listing fields, VIN display, upload count/size/type, notification channels and import-stage visibility.
- Confirm legal consent/privacy copy, approved contact details and the general contact enquiry destination.
- Confirm admin MFA and final role grants, especially dashboard access for Content Admin.
- Choose the final canvas/radius and button secondary style from one representative admin screen and one public page.
- Keep route names and DTO fields aligned with implemented API/OpenAPI; the API document is explicitly a proposed contract, not implementation evidence.
