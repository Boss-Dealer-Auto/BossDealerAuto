# Boss Dealer Autos — customer site foundation

Status: implementation guide for the public site. The homepage and shared shell establish the visual direction. The Buy a Car catalogue, vehicle detail and buyer enquiry now use the public API; the remaining journeys below are the screen-by-screen delivery plan. The admin `/dev/admin` routes and staff sessions are separate.

Visual reference: the supplied `Boss Dealers Auto (2).zip` contains final polished desktop/mobile homepage, catalogue, detail and enquiry screens. The public foundation now follows its light utility header, split hero, search panel, three journey cards, inventory grid, image-led detail layout, compact specifications and clear enquiry action. Its example inventory, warranties, finance, delivery promises and concierge claims are illustrative only and do not represent approved product data.

## Reference component decisions

| Reference section | Current treatment | Reason |
| --- | --- | --- |
| Split automotive hero | Layout included; car photo comes from a real published featured vehicle | Avoid showcasing a fictional listing |
| Buy / Sell / Import search tabs | Buy search works; other tabs lead to their route | Sell and import screens are the next delivery groups |
| Service / journey cards | Three public journey cards included | Links map to the guest MVP routes |
| Featured vehicles | Uses live published inventory and honest loading/empty/error states | No sample vehicles or fixed prices |
| Why choose cards | Reworked as a three-step browsing and enquiry explanation | No approved evidence for warranty, financing or inspection promises |
| Concierge and showroom section | Reworked as a contact/next-step section with no unverified address | Confirm business channels and locations before publishing |
| Wishlist, compare, finance calculator | Deferred | Requires explicit feature scope and supporting data/API |

## Buy screen implementation

`/vehicles` now has the reference's light catalogue header, search above the results, desktop side filter, mobile filter drawer, applied-filter chips, image-led listing cards, numbered pagination with result range (shown only for multiple pages) and a specific-car CTA. Search, make, model, location and featured are sent to `GET /api/v1/vehicles`; only available published vehicles appear. The home search carries its terms into the catalogue URL. Vehicle details read `GET /api/v1/vehicles/:slug`, show photos/specifications and send buyer interest to `POST /api/v1/leads`. The lead API returns an ID, not a customer-facing reference number, so the success message confirms receipt without inventing one.

The Buy catalogue now supports price and year ranges, condition, transmission and sorting against the public inventory API. Condition and transmission choices, alongside make, model and location, come from published inventory. The filter panel stays on the desktop side and opens as a drawer on smaller screens. Financing remains omitted: inventory has no verified financing availability or terms to filter by. The search bar above results remains the sole text search area.

The vehicle detail screen follows the reference gallery, specifications, overview, features, enquiry panel, location and similar vehicles. WhatsApp buttons on listings and details read the public business contact number saved in Settings and include a link to the vehicle; they appear only when a valid number is configured. A video walkthrough appears only after staff upload a real MP4; four optional equipment categories are edited in admin inventory. Verification/warranty badges, finance claims, showroom coordinates and staff identity cards remain omitted because the inventory and business profile do not contain verified data for them. The location link searches the vehicle's recorded location and explicitly asks buyers to confirm the viewing address. The buyer enquiry remains a modal connected to the existing leads API rather than a second full form in the sidebar.

The compact vehicle card is shared by the homepage listing, Buy catalogue and similar vehicles. Catalogue results use three columns at wide desktop widths, so several vehicles are visible at once. The homepage's separate featured hero and the detail page's main gallery stay larger because they each showcase one vehicle rather than a listing grid.

## Who the site serves

Visitors can browse cars and articles and send buyer enquiries without signing in. The product now requires a verified customer account for new seller submissions, and provides sign-up, sign-in, and a customer dashboard for owned selling requests, import requests and vehicle enquiries. Guest import and buyer requests with the verified account email are linked after sign-in. An account is not a public vehicle listing, payment, or order. Customer details and drafts never appear in public content.

## Screen map and delivery groups

| Group | Route / screen | Purpose and primary action | Data and states |
| --- | --- | --- | --- |
| Foundation | `/` Home | Explain buy, sell and import paths; browse cars | Editorial content only; no invented inventory counts, offers or testimonials |
| 1: Buy | `/vehicles` Catalogue | Search and filter public inventory; open vehicle | Loading, no listings, no matches, error, pagination; published/available eligibility from API |
| 1: Buy | `/vehicles/[slug]` Vehicle detail | Gallery, price, specifications, description and enquiry CTA | Image fallback, unavailable listing, reserved/sold rules from API, shareable URL |
| 1: Buy | Vehicle enquiry form and confirmation | Collect buyer contact and vehicle-linked interest | Validation, consent, sending, failure with preserved fields, receipt/reference from API |
| 2: Sell | `/sell` Sell your car | Explain process and collect seller and vehicle details | Ownership/relationship, photo handling, optional document availability, review and confirmation; no sensitive ownership document upload |
| 3: Import | `/import` Import a car | Collect contact, vehicle preferences and budget | Conditional fields, review, submission/error, receipt/reference |
| 4: Content | `/blog`, `/blog/[slug]` | Browse and read published articles | Published-only API, category/search where supported, empty and missing article states |
| 5: Business | `/about`, `/contact` | Explain business and reach team | Approved company copy and contact channels; contact form only when delivery endpoint is specified |

Build each group as an end-to-end visitor journey, not an isolated hero. Navigation must point only to implemented screens or a clearly labelled transitional state. Never simulate a successful request.

## Palette and visual rules

| Role | Token / value | Use |
| --- | --- | --- |
| Primary action | `brand-blue` `#004CFF` | Links, primary buttons, active and focus states |
| Dark surface | `brand-navy` `#021F4E` | Headings and selective callout backgrounds |
| Highlight | `brand-yellow` `#FFC300` | Limited hero emphasis and prominent CTA; ensure navy text |
| Supporting accent | `brand-gold` `#D19A33` | Reserved for approved supporting graphics; not a second primary |
| Text | `site-ink` `#10213B` | Body and interactive text |
| Secondary text | `site-muted` `#53627A` | Help text and descriptions |
| Canvas | `site-canvas` `#F7F9FC` | Section contrast, empty states |
| Border | `site-line` `#DCE4F0` | Card and field separation |

Use the supplied `/boss-dealer-logo.png` via `BrandLogo`, including mobile. Preserve the icon proportions; do not substitute typed initials. The reference's primary shell is light: slim utility header, white navigation, pale blue hero, white search panel and light footer, with navy used for text and a selective callout. Use white content panels, restrained shadows, 12px cards and 8px controls. Desktop content max width 1320px; horizontal padding 16px mobile, 20px tablet and 24px desktop. Public hero title scales from approximately 36px to 60px; body text 14-18px with readable line height. Use the existing Arial stack until approved brand typography is bundled locally; avoid remote font dependencies. Hero media comes from a published featured vehicle when available, with an explicit empty state otherwise. Do not add decorative stock vehicle photos that could be mistaken for real inventory.

## Shared UI contract

- `PublicShell` owns header, active navigation, mobile menu, footer and skip link. All public pages use the `(site)` route group; it adds no URL segment.
- Customer sign-up and sign-in use the `(customer)` route group and fill the viewport without the public header or footer. The dashboard, selling request detail and account settings use `(site)` so customers keep the normal website navigation and footer. Route groups add no URL segment.
- Customer sign-up and sign-in share a full-screen split composition: navy brand panel with the real logo and account benefits, and a white, narrow form column with accessible fields. On mobile the brand panel becomes a compact introduction before the form. Email code verification uses the same layout and preserves the submitted address.
- Reuse `BrandLogo`, `BossButton`, field patterns, `VehicleCard` and app toasts where appropriate; adapt public composition in `components/layout`, `components/vehicles`, `components/blog` and `components/requests` without copying admin table layouts.
- Prominent visitor actions have a 48px height. Other interactive targets are at least 44px. Keyboard focus must be visible and form errors must be tied to fields. Status text accompanies any status color.
- Forms collect only necessary contact details, preserve values on retry, show a final review and explain what happens after submit. Success screens use a server-issued reference, never a generated client-side value.
- Public API reads never use staff bearer tokens. Only expose published blog posts and publicly eligible vehicle statuses. No hard-coded counts, cars, prices, reviews, inspections, financing, warranties or delivery guarantees.

## Dependencies and open decisions

- Confirm which inventory statuses are public (especially reserved), and whether a sold car has a public detail page. Draft and archived records are hidden.
- Confirm buyer enquiry endpoint and consent wording; seller submission endpoint is still required; import submission must be verified against the implemented API before connecting forms.
- Confirm approved business description, contact details, legal links and privacy copy before publishing contact/footer claims.
- Blog public read endpoints exist per `BLOG_API.md`; use their actual response shape. Photo uploads for sell requests need a dedicated backend policy. Vehicle media should use the images returned by the public inventory API.
- Check mobile 360px, tablet 768px and desktop 1280px for menu, gallery, forms, filters and cards. Verify loading, empty, filtered empty, error and long text states at each group handoff.

## Implementation order

1. Validate the home and shared shell layout across screen sizes; replace transitional destinations as groups ship.
2. Buy flow implemented: public `GET /vehicles` → catalogue → `GET /vehicles/:slug` detail → `POST /leads` enquiry → in-place receipt. Run live browser checks with seeded published vehicles and a real API before launch.
3. Sell flow and import flow, with matching API contracts and honest submission states.
4. Public blog and business pages; complete metadata, accessibility, responsive and copy review.
