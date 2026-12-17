# Website redesign work tracker

Updated: 2026-12-16

## Purpose

Persistent handover record for the website redesign. Read this file and the relevant existing feature documentation before continuing work. Update this record with each implementation batch, including decisions, affected files, checks and unfinished tasks. Do not mark implementation complete without verification.

## Confirmed direction

- Start with the public homepage.
- Keep the work documented in Markdown throughout implementation.
- Preserve existing working API integrations and customer journeys during design changes.
- Existing public-site behavior and constraints are documented in [PUBLIC_SITE_FOUNDATION.md](PUBLIC_SITE_FOUNDATION.md).
- Shared component conventions are documented in [DESIGN_SYSTEM_AND_APP_STRUCTURE.md](DESIGN_SYSTEM_AND_APP_STRUCTURE.md).

## Homepage checklist

- [x] Locate existing public-site documentation.
- [ ] Review the current homepage implementation and supplied visual references.
- [ ] Record the chosen visual direction and section layout.
- [ ] Implement responsive homepage changes using shared components.
- [ ] Preserve live inventory, search navigation, and loading/error/empty states.
- [ ] Check mobile and desktop layouts, links, and available project checks.
- [ ] Record completed changes, validation results, and remaining issues.

## Scope and decisions still to establish

The exact reference treatment and final section layout have not yet been reviewed or agreed. Do not treat illustrative prices, reviews, statistics, warranties or finance promises in references as verified business content.

## Session log

### 2026-12-16 — Homepage work opened

- Created this tracker at the user's request.
- Read the existing public-site foundation: the current homepage uses live featured inventory and public Buy/Sell/Import journeys.
- Implementation and visual verification are pending; no homepage code changes recorded yet.

### 2026-12-16 — First homepage visual pass

- Applied a navy hero with yellow headline emphasis using existing brand tokens.
- Simplified the headline to "Your next chapter. Your next car." and clarified Buy/Sell/Import copy.
- Increased the live hero vehicle image area and softened its corners.
- Kept the existing GET catalogue search, live inventory components, routes and inventory states.
- Files: `apps/web/src/app/(site)/page.tsx`, `apps/web/src/components/vehicles/home-inventory.tsx`.
- Reference-image review and browser checks remain pending. This is an initial visual pass, not a completed reference match.
- Validation: direct TypeScript check (`node apps/web/node_modules/typescript/bin/tsc --noEmit -p apps/web/tsconfig.json`) passed. Browser layout verification remains pending.

### 2026-12-16 — Supporting homepage sections

- Added an accessible native FAQ accordion covering browsing, enquiries, selling and import requests.
- FAQ uses stacked mobile layout and a two-column desktop layout; native details/summary supports keyboard operation without client JavaScript.
- Connected the question/contact section's main action to `/contact` so it matches its purpose.
- Kept the existing process section, Buy/Sell/Import journeys, live listings and final import action.
- Changed file: `apps/web/src/components/layout/public-home-sections.tsx`.
- Reference images have not yet been inspected; visual comparison and live mobile/desktop browser checks remain outstanding. Do not mark the homepage finished.
- Validation: TypeScript check passed after the supporting-section changes.

### 2026-12-16 — Live browser review

- Opened the running homepage at `http://localhost:3000/` in the user's Chrome window.
- Confirmed live Infiniti QX80 inventory and its price render in both hero and listing.
- Confirmed FAQ questions and contact/import/selling destinations appear in the accessibility tree.
- Inspected screenshots of footer and hero at desktop/tablet window widths; hero stacks at narrower width.
- Browser shows a Next.js issue badge; its contents have not yet been investigated.
- Library image read returned no visible image content. Reference comparison remains blocked pending usable image rendering; do not claim a reference match.
- Mobile viewport, submitted search navigation and FAQ expansion still need interaction checks.

### 2026-12-16 — FAQ verification and footer error fix

- Verified first FAQ expands and exposes its answer in the live browser.
- Investigated issue badge: Blocking Route error from `new Date()` in PublicShell rendering.
- Moved copyright year calculation into a client effect with a stable null initial render.
- Changed `apps/web/src/components/layout/public-shell.tsx`.
- Search submission, phone-width verification and reference comparison remain pending. Error-overlay disappearance needs browser recheck after reload.
- Next planned screen: Buy a Car catalogue (filters, cards, responsive layout), after homepage checks.

### 2026-12-16 — Buy a Car catalogue pass

- Matched catalogue header to homepage navy/yellow tokens and added spacing before filters/results.
- Improved shared vehicle cards with larger internal padding, softer corners and navy prices. This shared change also affects homepage and similar vehicles.
- Replaced broken price-currency label with NGN.
- Removed render-time date calculation from year inputs; API remains responsible for supported year constraints.
- Separated range validation from API errors: invalid ranges now retain listings and display an alert, including within the mobile drawer.
- Removed sticky positioning from the tall filter sidebar so its lower controls remain reachable through normal page scrolling.
- Preserved live API options, sorting, chips, pagination, WhatsApp visibility rules and loading/empty/error states.
- Files: `apps/web/src/components/vehicles/public-catalogue.tsx`, `apps/web/src/components/vehicles/public-vehicle-card.tsx`.
- Browser interaction checks and reference comparison remain pending; catalogue is not marked complete.
- Validation: TypeScript check passed after catalogue and shared card changes.

### 2026-12-16 — Vehicle details pass

- Updated detail panels to shared canvas styling and rounded cards.
- Main gallery uses object-contain to show the full vehicle photograph rather than crop it; thumbnail treatment stays compact.
- Cleaned broken loading/sending/availability text and shortened equipment heading.
- Removed nested main landmark because the public shell already supplies the page main landmark.
- Enquiry modal now locks background scrolling, restores the originating control's focus, clears stale errors when opened and rejects whitespace-only required values before sending.
- Existing vehicle/similar APIs, photos, video, specifications, enquiry POST and conditional WhatsApp action remain connected.
- Changed file: `apps/web/src/components/vehicles/public-vehicle-detail.tsx`.
- Live gallery, mobile dialog and enquiry interaction checks remain pending. No test enquiry has been sent.
- Validation: TypeScript check passed after the details changes.

### 2026-12-16 — Shared public-route Suspense fix

- Reported error: `/vehicles/[slug]` blocks prerendering because PublicShell reads `usePathname()` outside Suspense.
- Wrapped PublicShell at the server SiteLayout boundary in React Suspense with an accessible loading fallback. This covers all public site routes and descendant runtime URL hooks, including the detail page's useParams.
- Kept prerendering enabled; no blocking-route opt-out added.
- File: `apps/web/src/app/(site)/layout.tsx`.
- Browser reload verification remains pending.

### 2026-12-16 — Sell your car page pass

- Reviewed existing verified-account start, three-step form, photo queue ordering, upload retry/reference handling and account tracking links.
- Aligned primary buttons, form surfaces, borders, text and journey panel with shared brand tokens.
- Corrected broken separator/arrow text and expected-price naira symbol.
- Added numeric input minimums/integer steps and accessible required-state hints to generated inputs.
- Guarded account-start and submission handlers against repeated clicks while busy; added busy styling to the opening action.
- Removed nested main landmark because PublicShell owns the main landmark.
- File: `apps/web/src/app/(site)/sell/page.tsx`.
- Live account, upload and submission checks remain pending; no seller request created during this pass.
- Next planned screen: Import a car. Earlier homepage/catalogue/details browser checks remain outstanding.
- Validation: TypeScript check passed after selling-page changes.

### 2026-12-16 — Import a car page pass

- Aligned inputs, buttons, borders, text and journey panel to shared brand tokens.
- Corrected budget currency symbols and broken separators in progress/review copy.
- Removed render-time date access from numeric input props; current-year validation remains in the Continue event handler.
- Added whole-number year validation and nonnegative integer mileage validation with the API integer upper bound.
- Added a busy guard to account-start and required-state accessibility hint to the make field.
- Removed nested main landmark; PublicShell provides the main landmark.
- Preserved verified-account start, profile completeness check, import submission and reference tracking.
- File: `apps/web/src/app/(site)/import/page.tsx`.
- Live account and request submission checks remain pending; no import request created.
- Next public page: Blog, followed by About and Contact. Outstanding browser/reference checks from earlier pages remain open.
- Validation: TypeScript check passed after import-page changes.

### 2026-12-16 — Public Blog pass

- Matched journal header to shared navy token and strengthened search focus styling.
- Added applied search/topic summary and Clear filters action even when results exist.
- Fixed article retry/navigation state: clear old errors/data and restart loading for slug or revision changes; cancel pending starts on cleanup.
- Publication dates use explicit Africa/Lagos timezone for consistent display.
- Removed nested main landmarks and cleaned broken author separator on article page.
- Files: `apps/web/src/components/blog/public-blog.tsx`, `apps/web/src/app/(site)/blog/[slug]/page.tsx`.
- Published-post/category APIs, pagination, article content and catalogue links remain connected.
- Live search/topic/pagination/retry checks remain pending. Next page: About, then Contact.

### 2026-12-16 — About page review

- Existing About page already uses shared brand tokens, responsive grids and official BrandLogo.
- Replaced implementation-facing first-version copy with customer-facing Buy/Sell/Import descriptions.
- Narrowed service heading and paraphrased vision copy to avoid promoting repairs outside the current MVP. Retained mission, values and Drive Assured positioning.
- Corrected broken purpose-panel separators.
- Added breadcrumb label, decorative-icon hints and visible keyboard focus on service links.
- Removed nested main landmark; shared shell provides it.
- File: `apps/web/src/app/(site)/about/page.tsx`.
- Visual browser verification remains pending. Next page: Contact.

### 2026-12-16 — Contact page and message form

- Reviewed live contact-settings loading/error/retry, phone/email/WhatsApp visibility, location, hours and social links.
- Replaced native topic select with shared BossSelect.
- Added trimmed name/message validation, repeated-send guard and form busy state; delivery failures continue to retain entered fields.
- Success copy now states accepted for delivery rather than guaranteeing inbox arrival.
- Added existing-request reference guidance and improved keyboard focus/breadcrumb labeling.
- Empty direct-contact state points to the message form without mentioning configuration internals.
- Files: `apps/web/src/app/(site)/contact/page.tsx`, `apps/web/src/components/customer/contact-message-form.tsx`.
- No real contact message sent. Live delivery and responsive checks remain pending.
- Public page implementation passes now cover Home, Catalogue, Details, Sell, Import, Blog, About and Contact. This does not mean all pages are verified complete.
- Next work: consolidated browser verification and fixes across these pages, plus reference comparison; then customer account pages.

### 2026-12-16 — Browser verification batch

- At the narrower Chrome window (~848px), catalogue URL search `Infiniti` produced one correct live listing with price and applied search chip.
- Filter drawer opens with expected controls; Escape dismisses it.
- Public vehicle detail route loaded successfully without a Blocking Route overlay in the observed state.
- Sticky narrow-screen Enquire action opens a labeled dialog with name, phone, email and message fields; Escape closes it.
- No enquiry or contact message submitted; no data mutations performed.
- Remaining: true phone viewport, gallery navigation, search form submission (rather than direct URL), sorting/ranges/pagination, Sell/Import steps, Blog, Contact delivery/error paths and design reference comparison.
- This verification batch is partial. Do not mark all public pages tested or complete.

### 2026-12-16 — Customer account overview and navigation

- Aligned dashboard/navigation colors, borders and focus outline with shared tokens.
- Linked overview vehicle enquiries to `/account/enquiries/:id`, matching selling/import detail navigation.
- Cleaned broken arrow/separator text, trimmed names before first-name greeting and used explicit Lagos timezone for update dates.
- Removed nested dashboard main landmark; shared public shell supplies it.
- Retained existing account navigation, notification inbox, API-backed metrics and unavailable-section handling.
- Files: `apps/web/src/app/(site)/account/page.tsx`, `apps/web/src/components/customer/account-navigation.tsx`.
- Authenticated browser checks remain pending. Existing unrelated changes in navigation were preserved.
- Next account work: request lists/detail screens, then profile/settings and sign-in/create-account screens.
- Validation: TypeScript check passed after account overview/navigation changes.

### 2026-12-16 — Account request lists and details

- Reviewed shared selling/import/enquiry list and all three detail routes.
- Aligned detail colors/borders to shared tokens, corrected broken back-arrow/separator/currency text and made dates explicitly Lagos-based.
- Selling/import detail back links return to their dedicated request lists.
- Added selling-detail retry control while retaining existing API and status/history display.
- Removed nested main landmarks from list and detail pages.
- Kept existing empty versus unavailable states, private-note exclusions, reference links and enquiry vehicle link.
- Files: `apps/web/src/components/customer/account-request-list.tsx` and selling/import/enquiry detail `page.tsx` files under `apps/web/src/app/(site)/account`.
- Authenticated browser checks, retry failures and status timelines remain pending; no customer records changed.
- Next account work: profile/settings, then sign-in and account creation.
- Validation: TypeScript check passed after request-screen changes.

### 2026-12-16 — Customer profile and settings

- Aligned cards, inputs, actions and preference checkbox colors to shared brand tokens.
- Added retry for loading failures alongside sign-in-again link.
- Added repeated-action guards to profile, preference and other-session actions.
- Trimmed profile validation rejects blank names/phones; input length limits and disabled states prevent edits being overwritten by an in-flight save response.
- Preference checkboxes disable while their save is running.
- Cleaned dashboard link arrow and removed nested main landmark.
- File: `apps/web/src/app/(site)/account/settings/page.tsx`.
- No profile, preference or session changes executed against a real account. Authenticated interaction checks remain pending.
- Next: sign-in and account creation screens.
- Validation: settings diff whitespace check passed. Web TypeScript check blocked by an error outside this change: `src/components/admin/request-queue.tsx(52,724)` TS2532 (object possibly undefined); no settings errors reported.


### 2026-12-16 — Customer Google authentication

- Added official GIS button to sign-up and sign-in, API credential verification and shared verified-account session handling.
- Preserves profile data and existing verified-email legacy linking; Google users add missing phone in settings.
- Added token integrity tests, environment examples and configuration guide in CUSTOMER_GOOGLE_AUTH.md.
- Hardened return-path validation for both Google and email authentication.
- Google client IDs are not configured by this change; live consent/account round-trip remains pending.
- Package installation was blocked by registry network access; verification uses Node crypto and Google's public JWKS instead of an unavailable dependency.
- Validation: API TypeScript passed; Google-token and customer-service test files passed (13 tests). Confirmed Google client IDs are absent from API/web local environment files; Google button is intentionally hidden until configured.

### 2026-12-16 — Authentication follow-through

- Sign-in/create cross-links preserve next destination during normal in-app navigation.
- Email-code form trims submitted profile/email values, applies input length bounds and disables inputs/reset action while busy.
- Corrected auth brand separator.
- Google activation remains blocked on user-provided OAuth client ID. Asked whether one exists; no environment secrets changed.
- File: `apps/web/src/components/customer-auth.tsx`.

### 2026-12-16 — Google client ID configured

- Added user-provided OAuth web client ID to API `GOOGLE_CLIENT_ID` and web `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in their local .env files.
- Verified both values match and both environment files are ignored by Git.
- Did not place client secret or user credentials in source files.
- API restart and web restart/rebuild are required to ensure environment changes are loaded. Authorized origins and real Google sign-in remain to be verified in browser.
- Production deployments still need the same client ID configured in their API/web environment settings.

### 2026-12-16 — Google button live verification

- Opened local `/account/sign-in` in a new Chrome tab.
- Confirmed official Google iframe loads with configured client ID and shows a personalized Continue button.
- Email sign-in remains visible alongside Google.
- Did not choose the user's Google identity or complete authentication. User must complete Google sign-in before the resulting customer session can be verified.

### 2026-12-16 — Authenticated dashboard observed

- After the user's Google step, Chrome is at `/account` with the authenticated greeting, profile and live selling/import/enquiry records rendered.
- Verified account dashboard access in the current session; no Google credential was entered by the assistant.
- Enquiry detail navigation was attempted, but the observed URL remained `/account`; do not mark detail navigation verified.
- No records, profile settings or sessions changed during this check.

### 2026-12-16 — Narrow account navigation and enquiry retry

- Replaced narrow-screen horizontal tab strip with a two-column grid (three columns at small-tablet width), retaining the desktop sidebar. All account destinations remain visible without horizontal navigation scrolling.
- Icons stay fixed-width and labels can wrap.
- Account layout now uses shared canvas/text tokens.
- Enquiry detail resets item/error on ID change or retry, with canceled fetch starts on cleanup; consecutive duplicate status entries are removed.
- Files: `apps/web/src/components/customer/account-navigation.tsx`, account `layout.tsx`, enquiry detail `page.tsx`.
- Browser verification remains pending for these changes. Previous failed navigation attempt is not treated as a confirmed application defect.

### 2026-12-16 — Enquiry navigation and refreshed menu verified

- Navigated from account sidebar to enquiry list, then View request to the stored enquiry detail.
- Confirmed saved message and Received timeline render successfully.
- Narrow (~848px) browser initially showed stale horizontal menu. Reloaded and verified the updated three-column wrapping menu with Settings visible and no navigation scrollbar.
- True phone-width two-column layout remains to be checked. No data changed.

### 2026-12-17 — Verification paused by browser-tool availability

- Began read-only verification of remaining selling/import/settings routes.
- Observed the updated wrapping account navigation on the enquiry detail screen.
- Browser control became unavailable before selling/import/settings interactions could be completed.
- Do not mark those flows verified. No account records or settings were changed.
- Resume with selling list/detail, import list/detail, settings load/retry, then true phone-width layout and outstanding public-form checks.

### 2026-12-17 — Request navigation state safeguards

- Browser reconnect timed out; live selling/import/settings checks remain pending.
- Selling/import details now reset loading, error and old item when reference/retry changes; ignore obsolete responses and cancel pending starts on cleanup.
- Sign-in redirects preserve the specific selling/import detail destination.
- Cleaned remaining request-header separators and selling back arrow.
- No customer records changed. Files: selling/import detail page.tsx under account.

### 2026-12-17 — Customer notification placement

- User screenshot showed a right-aligned dropdown opening from the left sidebar, clipping its left edge.
- Moved customer notifications from account sidebar to public header beside the account menu on account routes.
- Added compact bell trigger; account header omits the redundant mobile search icon to make room.
- Dropdown width is bounded by viewport width. Staff notification placement is retained.
- Files: account-navigation.tsx, public-shell.tsx, notification-inbox.tsx.
- Visual browser verification pending.

### 2026-12-17 — Sell/Import step navigation improvement

- Added shared RequestSteps component for both three-step request forms.
- Clear current-step label, numbered upcoming steps and completed checkmarks; responsive three-column layout with shorter labels.
- Completed steps are editable; upcoming/current steps are not clickable shortcuts. Values remain in parent form state.
- Navigation disables during submission, and seller step editing disables after a reference exists to protect partial-upload retries.
- Added integer model-year check to selling validation and cleaned step separators.
- Files: shared/request-steps.tsx and public sell/import page.tsx.
- Submission APIs unchanged. Browser layout, keyboard navigation and end-to-end form checks remain pending.

### 2026-12-17 — Consolidated verification results

- Web and API TypeScript checks passed.
- Six API test files passed, 30 tests across customer authentication/account access, selling, imports and leads (including Google token integrity). Logged error scenarios were test fixtures, not live service findings.
- Browser Sell landing page loaded at narrower desktop/tablet width; Submit your vehicle correctly redirected signed-out browser to `/account/create?next=/sell`.
- Google button also renders on account creation.
- New test tab has no authenticated customer session. Signed-in form steps, upload ordering/retries, notification placement, settings persistence and full submissions remain blocked pending user sign-in in that tab.
- Phone viewport and reference-image comparison still outstanding. No real messages or requests submitted. Do not treat this as all-checks-complete.

### 2026-12-17 — Signed-in Sell/Import and notification checks

- Sell: signed-in start opens step 1. Entered unsent Toyota/Corolla/2020/Lagos test values and Nigerian-used condition; Continue reached photos. Clicking completed Vehicle details retained make/model/year/location.
- Import: entered Toyota/Corolla with reversed 2022–2020 range; Continue displayed validation alert. Corrected latest year to 2024 and advanced to Budget & preferences.
- Settings: saved profile loaded. Header notification opened fully within the ~848px viewport and Escape dismissed it.
- Found recoverable hydration mismatch involving AccountNavigation on settings; issue badge persisted after reload. Root cause remains unresolved; no speculative fix applied.
- No selling/import request, photo upload, preference change or contact message submitted. Temporary test form values were abandoned on navigation.
- Still pending: photo validation/order/retry, final form submissions in test environment, settings persistence, true phone viewport, remaining public controls and reference comparison.
