# Progress

## 2026-12-26 — Compressor and touch-screen review / GitHub handoff

### Completed

- Reviewed the browser compressor against the media specification. Added bounded pre-decode JPEG/PNG/WebP dimension inspection, native downsampling when safe, an image-element decoder fallback, clearer HEIC/empty-file errors, aspect-ratio/orientation preservation and explicit resource cleanup. Soft size budgets preserve useful resolution within the existing 220 KB hard server limit. JPEG fallback white backgrounds are labelled in the preview.
- Added sequential per-image progress, Stop processing and failed-image retry. A bad file no longer discards later files in the batch; completed previews survive cancellation. Previews show actual sizes, dimensions and reduction. Source metadata remains stripped by canvas encoding, and the server still independently validates derivatives.
- Reviewed admin forms on touch screens: 16 px text fields, 44 px controls, safe spacing above mobile navigation, responsive editor save actions, stacked booking controls and a phone-first reception agenda. Month/week schedules remain selectable. Selected reservation details now track refreshed booking data.
- Added public calendar controls with 44 px date targets and horizontal scrolling/date-input alternatives on small touch screens. Fixed a real WebKit readiness race found by the full browser run: controlled Villa date/guest fields and calendar controls stay disabled until the client is ready, preventing an early arrival date from being lost before hydration.
- Added compressor unit/browser regressions, a no-JavaScript readiness assertion, and a refreshed-reservation detail assertion. All temporary UI fixture routes were removed. Earlier offers, reception, audit and three-business invoice changes are included in this handoff.

### Verification

- `npm run check` passed lint, formatting, 44 tests and production build. The final reservation refresh adjustment is covered by targeted lint/component checks.
- Real browser compressor tests passed in Chromium, mobile Chromium and WebKit: EXIF orientation, alpha, forced JPEG fallback, missing ImageBitmap fallback, dimensions/bytes, and output accepted by the server parsers.
- Fixture touch review passed at 320×568, 390×844, 768×1024 and 844×390 in Chromium/WebKit. Verified no page overflow, 16 px form fields, default reception agenda, batch failure recovery, stop/retry and save/navigation separation. Public Villa date controls also passed 44 px sizing checks at 320 px. These are emulated checks, not a physical-device keyboard/VoiceOver certification.
- The first full browser run passed 38/39 and exposed the early-input readiness issue. The corrected WebKit date/readiness checks passed; the final expanded full browser suite passed 42/42 across Chromium, mobile Chromium and WebKit. The refreshed-reservation component tests passed 4/4 after the last small adjustment.
- Disposable database verification passed all nine migrations and five restricted-role suites. Staged changes were scanned against configured local secret values and access-token patterns; no secret matches were found. Only `.env.example` is tracked.
- Git `origin` is the requested `https://github.com/HiranthaDs/Sample-website-8.git`; the fetched `origin/master` matched local HEAD before this handoff. Production migrations/deployment remain pending the previously recorded owner approval gates.

### Current milestone and next task

- Local implementation and touch/media review are complete. Current product milestone remains the M3/M4 production release gate: approve/apply the four pending migrations and verify hosted workflows before an approved application release.

## 2026-12-26 — Food Hut/Cosmetics branded PDF invoices (local)

### Completed

- Added Invoice / PDF actions to saved Food Hut orders and the Cosmetics order list, scoped invoice pages, a protected issuance endpoint and migration `20261226052258_order_invoice_documents.sql`.
- Added immutable order invoice snapshots with per-item quantities, rates, variants/SKUs, discounts, agreed adjustments, customer/fulfillment and published seller details. Pro forma estimates can become final invoices without overwriting earlier documents. Repeated issuance returns the existing document; final agreed amounts are protected. Issuance writes an audit event.
- Added a shared editorial A4 design for Food Hut, Cosmetics and Villa, with a serif Yellow Girl wordmark, restrained business accents, aligned numeric columns, totals and footer. Download PDF generates vector text in the authenticated browser using lazily loaded PDF modules; Print uses the same document family with administration controls hidden.
- Added explicit pagination/row wrapping, continuation headers and page numbers. Embedded static fonts retain their OFL licenses, including optional Sinhala/Tamil fallback fonts. No invoice data is sent to a PDF service. Static TrueType fonts were required because the initial WOFF2 embeddings extracted text but rendered blank glyphs; actual rendered-page inspection caught and resolved it. The fontkit Indic runtime dependency was added after its multilingual test exposed the missing runtime.
- Added non-production sample PDFs in `docs/examples`, source fixtures, PDF/model/action tests, restricted-role order invoice tests and expanded anonymous route/API tests. See `docs/INVOICES.md`; all earlier pending work remains intact.

### Verification and release status

- All nine migrations applied successfully to disposable PGlite; reception, order-invoice, editorial, Restaurant and public-boundary SQL suites passed using restricted identities. Order invoice tests cover temporary-password denial, business isolation, retries, immutable snapshots/final amounts, line/order discounts and agreed adjustments.
- PDF tests pass for A4 dimensions, compact file sizes, exact money/reconciliation, long rows, multiple pages and Sinhala/Tamil customer text. Generated examples render as one-page PDFs with selectable text, approximately 13 KB each; a 55-item example spans six pages. Actual PDF pages were rendered and visually reviewed.
- Fixture browser checks passed 320/390/1440 px overflow checks, direct PDF downloads for both businesses in Chromium/WebKit, amount submission, and one-page print output excluding controls. One WebKit fixture run reported development-server RSC access-control errors during rapid mocked refresh/navigation after successful downloads. The separate protected-route/API suite subsequently passed 9/9 across Chromium, mobile Chromium and WebKit. Temporary public fixture routes were removed.
- Final `npm run check` passed lint, formatting, all 39 tests and the production build after the label/seller-display changes. `PLAYWRIGHT_BASE_URL=http://localhost:3000 npx playwright test tests/e2e/reception-access.spec.js` passed 9/9. `git diff --check` passed.
- No hosted schema, data or production deployment changed. The order invoice migration and earlier reception migration still need owner approval; the two older pending Villa/Restaurant migrations retain their previously recorded approval.

### Current milestone and next task

- M3/M4 release gate remains active, now including Food Hut/Cosmetics invoice support. Review the sample PDFs, obtain approval for the new migrations, then apply the four pending migrations in order and verify hosted persistence before an approved application release. Cosmetics invoicing covers saved orders; a public Cosmetics basket/submission workflow remains a separate milestone.

## 2026-12-26 — Offers, reception bookings, invoices and activity (local)

### Completed

- Offers now immediately show searchable, business-scoped existing items/room types, with publication status and explicit all-items/category choices. Catalogue queries paginate through all non-archived records. Existing targets are restored when editing.
- Villa reception can create one confirmed booking group for multiple physical units with dates, customer details, per-room guests and optional agreed amounts. The database transaction calculates price snapshots, persists CRM/history, handles retries, and rolls back all rooms on any inventory conflict.
- Added saved, immutable invoice documents for website and reception bookings, grouped room lines, printable/PDF output and separate pro forma estimates/final invoices. Staff can save agreed totals before issuing a final invoice; earlier estimates remain saved.
- Added full-screen reception month/week schedules, room filters, arrivals/departures, pending counts, guest/status/block information, reservation details, manual/minute refresh and expanded-view fallback. Existing booking lists remain accessible. Calendar loading now paginates rather than silently truncating inventory/stays.
- Added automatic database activity records for booking/offer/inventory changes, reception creation and invoice issuance, scoped Activity log screens, and CSV downloads. Business administrators receive scoped audit-read permission; guest contact/request data is excluded from logs.
- Added migration `20261226050451_reception_bookings_invoices_audit.sql`, `docs/RECEPTION.md`, a disposable database verifier, restricted-role SQL tests, component tests and anonymous invoice/API browser tests. Corrected two older SQL suites to expect permission denial where anonymous SELECT grants are revoked. Removed the existing trailing blank line in README so repository formatting checks pass.

### Verification

- `npm run check` passed: lint, repository formatting, 33 tests, and production build. Subsequent UI copy/input styling changes passed targeted Prettier and lint. `npm run test:e2e` passed 33/33 across Chromium, mobile Chromium and WebKit using `PLAYWRIGHT_BASE_URL=http://localhost:3000`.
- `node scripts/verify-database.mjs "$taskDbDir"` applied all eight migrations and passed reception, editorial, Restaurant and public-boundary SQL suites against in-memory PGlite 0.6.4 with minimal Supabase Auth/Storage shims. Reception tests cover restricted roles, temporary-password denial, multi-room rollback, adjacent stays, capacity, retries, invoice immutability/amounts, website estimates/finalization and cross-business isolation. This does not verify real simultaneous database connections.
- Fixture browser verification passed responsive overflow checks at 320/390/1440 px, offer selection, intercepted booking submission, Chromium/WebKit full-screen and week/detail interactions, and invoice print isolation/PDF generation. Temporary public fixture routes were removed. No production customer records were created by these checks.
- Initial fixture checks through `127.0.0.1` encountered blocked Next.js development resources; switching to the running server's `localhost` origin restored client interactions. A browser locator was corrected to use the view selector's accessible combobox role. An initial SQL fixture UUID literal needed an explicit cast; the corrected suites passed.
- Read-only `supabase migration list --remote=acjblexagevmdcidyafm` succeeded after the account switch. Production `yellowGirl` still lacks the earlier Villa/Restaurant migrations and the new reception migration. No hosted schema, data or deployment changed.

### Current milestone and next task

- M3/M4 release gate: local reception/offers extension is ready for review. Obtain owner approval for the new production migration, apply the three reviewed pending migrations in order, and verify hosted persistence/invoices with restricted identities before an approved application release. Live end-to-end use remains pending those database/application release steps.

## 2026-12-26 — Supabase CLI account switch

- Logged out the previous Supabase CLI session and cancelled its pending browser verification flow. A read-only `supabase projects list` now confirms that no CLI access token is present.
- Updated the project-local Supabase CLI from 3.4.0 to 3.8.0 in `package.json` and `package-lock.json`; `npm exec -- supabase --version` reports 3.8.0.
- `npm run check` passed lint and stopped at an existing Prettier warning in untouched `README.md`; tests and build did not run. Targeted Prettier for the edited files and `git diff --check` passed.
- Completed a new browser verification flow and signed in to the requested Supabase CLI account. `npm exec -- supabase projects list --output-format text` succeeded and listed the linked `yellowGirl` project (`acjblexagevmdcidyafm`); no new project was selected or hosted data changed.
- Current milestone remains the M3/M4 release gate. Next task: confirm the intended project target, then resume the migration checks.

## 2026-12-08 — Homepage imagery refresh

### Completed

- Replaced the brand homepage hero image with the supplied tropical island visual.
- Replaced the Villa, Food Hut and Cosmetics images used by the `Explore Yellow Girl` directory cards with the supplied visual set.
- Converted the new raster assets to optimized WebP files and preserved the existing responsive homepage paths.

### Verification

- `npm run check` passed: lint, formatting, 25 unit tests, and production build.
- No hosted data or deployment changed in this milestone.

### Current milestone and next task

- Homepage imagery refresh is complete locally and ready for the committed GitHub update.

## 2026-12-07 — Stay and order experience refinement

### Completed locally

- Confirmed the hosted stay submission failure: `submit_villa_stay` returns `PGRST202` because the pending Villa migration has not been applied. Added a clear unsaved-request response for this case; WhatsApp handoff remains available only after a successful database save. The Restaurant endpoint handles its pending function in the same way.
- Added one interactive Villa calendar for arrival and departure selection, with date inputs for keyboard/manual entry and the existing 1–30 night guard.
- Added a shared searchable country picker with flags, calling codes, and normalized international phone numbers to the Villa and Restaurant forms.
- Set the temporary owner-provided WhatsApp request destination to `+94766934960` for saved Villa stays and Food Hut orders.
- Changed the brand home Villa feature to lead to room details, removed the top experience ribbon, and condensed public headers to a single row with key destinations.
- Added cart item and suggestion images where a published image exists, a visible add-to-cart message, and a direct basket action.
- Cleared the 25-file pre-existing Prettier backlog so repository-wide formatting checks can run.

### Verification and release status

- `npm run check` passed (lint, repository-wide Prettier, 25 unit tests, production build). Full `npm run test:e2e` passed 27/27 across Chromium, mobile Chromium, and WebKit, including new calendar/country and cart/image checks. Visual review found no horizontal overflow at 320, 390, or 1440 px on inspected pages.
- Both pending SQL migrations parsed with `pglast` in earlier local verification. Restricted-role database tests still require a disposable PostgreSQL target; no local PostgreSQL or Docker is installed.
- Added `tests/sql/production-request-boundaries.sql` for read-only checks of the new RLS tables, function grants, and anonymous/unscoped customer-data isolation after migration. `pglast` parsed this script and both pending migrations. The script has not run against the hosted project yet.
- Linked production project `yellowGirl (acjblexagevmdcidyafm)` returned 403 for `supabase migration list --remote` with current CLI credentials. Hosted migrations were not applied. Live booking and order persistence remain blocked until the CLI has access and migration checks can run.
- The owner approved applying the two named production migrations after checks. A visible Supabase CLI login window was opened, but the CLI still returns 403 until project access is restored. No hosted schema or production records changed.
- App remains available locally at `http://127.0.0.1:3000`.

### Current milestone and next task

- M3/M4 release gate: review and apply the pending Villa and Restaurant migrations with owner approval and suitable database access. Verify real saved requests, admin visibility, and WhatsApp links after application.

## 2026-12-06 — Shared editorial theme for public sites

### Completed

- Studied the Farmer Gracy reference and applied its restrained editorial direction to the Yellow Girl brand, Villa, Food Hut and Cosmetics sites: warm off-white canvas, deep brown typography, compact uppercase navigation, generous serif display type, and cream/lavender feature cards.
- Added a shared experience ribbon and coordinated headers, buttons, cards, forms, footers and mobile spacing across all public sites. Hero cards point to existing stay, menu, product and bundle routes, using existing project imagery and Yellow Girl content.
- Adjusted Villa header stacking and Cosmetics carousel controls after desktop visual review. Updated the Cosmetics campaign browser assertion to target its main image now that the hero includes additional image cards.

### Verification

- `npm run lint`, `npm test` (25/25), `npm run build`, and targeted Prettier for all touched files passed.
- Browser width sweep across the brand, three business homepages, Villa rooms and booking, Food Hut menu, and Cosmetics products at 320, 390, 768 and 1440 px found no horizontal overflow.
- `npm run test:e2e` passed 18/18 across Chromium, mobile Chromium and WebKit when run separately. An earlier run had one intermittent navigation timeout while the production build ran concurrently; the isolated check also passed.
- `npm run check` stopped at the pre-existing repository-wide Prettier backlog (30 untouched files); its lint stage passed.
- No hosted data or production deployment changed. Villa booking persistence still depends on the unapplied migration recorded in the prior milestone.

### Current milestone and next task

- Public theme update is complete locally. Continue M4 Villa workflow verification and approved hosted migration before live booking submissions.

## 2026-12-06 — Public experience refinement

### Completed

- Reworked the Villa homepage with a stronger editorial headline, direct stay and rooms actions, and a clear three-part journey into the booking flow.
- Rebuilt the Villa stay form into two accessible steps. Dates, room, and guest limits are checked before contact details; a live night/guest summary and back action keep the request easy to edit.
- Gave Food Hut a headline and menu action over its hero photograph, with a more deliberate heading hierarchy below. Fixed mobile horizontal overflow uncovered during screenshot review.
- Kept Cosmetics product search visible on its home even when products are published, so discovery does not disappear when the catalogue grows.
- Refined shared surfaces, typography, button states, and responsive styling without adding fabricated business details or images. Removed the floating Villa contact control from the stay page where it interfered with the form.

### Verification

- Browser interaction check: date entry, move to details, and return to dates work. Added an end-to-end check for the stay steps.
- `npm run test:e2e` passed 18/18 across Chromium, mobile Chromium and WebKit; `npm test` passed 25/25; `npm run lint` passed.
- Browser width checks at 320, 390, 768 and 1440 px showed no horizontal overflow on Villa, Villa booking, Food Hut and Cosmetics. Targeted Prettier passed.
- `npm run build` passed. `npm run check` stopped at the existing repository-wide Prettier backlog (31 unrelated files); every file touched in this pass passes targeted Prettier.
- Villa booking persistence still requires the unapplied migration from the prior milestone. This visual refinement did not deploy or modify hosted data.

## 2026-12-06 — Villa stay requests and calendar (local implementation)

### Completed

- Replaced the Villa contact-only stay page with a responsive room/date/guest/contact form, consent and optional Turnstile. The form submits first, then shows a saved reference and a WhatsApp link only when a published Villa number exists.
- Added a server-side stay endpoint with allowlisted validation, date limits, origin control, idempotency hash, rate fingerprint, and server-only Supabase credentials.
- Added migration `20261206144411_villa_stay_requests.sql` for an atomic customer/inquiry/booking/history write, nightly rate snapshots, idempotency, rate limits, and authorized booking transitions. Pending requests do not reserve units; the existing exclusion guard protects confirmed stays and external date blocks.
- Added a scoped Villa admin month calendar, accessible list, status actions, physical unit creation, and external/maintenance date block management.

### Verification and release status

- `npm run build` passed; `npm test` passed 25/25; lint passed. `/villa/booking` returned 200 with the form present. Targeted Prettier passed.
- `npm run check` stopped at the repository's existing formatting backlog; its concurrent initial run also saw the new files before they were formatted. No local Postgres/Docker is installed, so the new SQL transaction and restricted-role cases have not been executed.
- Linked hosted target is `yellowGirl` (`acjblexagevmdcidyafm`), production. Read-only `supabase migration list --remote` returned a 403 privilege error. The migration has not been applied; live submissions will return a save error until it is reviewed, approved and applied with database access.

### Current milestone and next task

- M4 Villa workflow is implemented locally pending migration verification and approved hosted application. Continue full public persistence and other missing business workflows in `docs/PLAN.md` after this gate.

## 2026-12-06 — Admin editor reliability and targeting

### Completed

- Replaced exact-origin string comparison with a strict same-host request-origin helper. Same-origin admin mutations now work when local development is opened through either `localhost` or `127.0.0.1`; production remains strict.
- Applied the shared origin guard to editorial saves, password changes, and administrator creation.
- Added searchable category pickers with existing category results and inline category creation. New categories are published when the signed-in admin can publish; otherwise they remain drafts.
- Added offer targeting against existing categories, catalogue items, or Villa room types using the existing `offer_targets` table. The editor validates targets against the current business and saves the target relation with the offer.

### Verification

- `npm run lint` passed.
- `npm test` passed: 25/25 tests.
- `npm run build` passed.
- `npm run test:e2e` passed: 15/15 checks across Chromium, mobile Chromium, and WebKit.
- Targeted Prettier check passed for all changed editor and API files.
- Request-level check with `Origin: http://localhost:3000` against `http://127.0.0.1:3000` now reaches authentication and returns `Sign in to your admin portal.` instead of the origin rejection.
- No Supabase CLI re-authentication or hosted schema change was needed. The existing `offer_targets` relation was reused.

## 2026-12-06 — UI/UX refresh

### Completed

- Reworked the public brand homepage into a cleaner editorial landing page with a sticky glass header, responsive menu, stronger CTA hierarchy, calmer spacing, modern cards, and improved mobile footer wrapping.
- Unified shared business interaction patterns across Villa, Food Hut, and Cosmetics: responsive headers, accessible mobile menus, pill actions, image-led cards, hover/focus states, section hierarchy, softer surfaces, and reduced-motion-safe transitions.
- Refined Villa, Food Hut, and Cosmetics hero layouts and touch interactions. Food Hut hero CTA now uses a full accessible overlay above the image so it remains tappable on mobile.
- Refreshed the admin studio shell and sign-in portal with a quieter canvas, improved active states, elevated cards, responsive navigation, and stronger touch affordances.
- Preserved existing business data, Supabase behavior, routes, security boundaries, and product-specific visual identities. No hosted data or production deployment changed.

### Verification

- `npm run lint` passed.
- `npm test` passed: 25/25 tests.
- `npm run build` passed.
- `npm run test:e2e` passed: 15/15 checks across Chromium, mobile Chromium, and WebKit.
- Targeted Prettier check passed for all touched files.
- Repository `npm run check` stops at the existing repository-wide formatting backlog: 31 unrelated files still fail `prettier --check`.

### Files

- `src/app/(public)/(brand)/brand.css`, `src/app/business.css`, `src/app/business-experiences.css`, `src/app/globals.css`
- `src/components/public/site-header.jsx`, `src/components/public/business-home.jsx`
- `src/components/admin/studio.css`

### Current milestone

- M2 public design refresh is complete locally. No production deployment was performed.

### Next task

- Continue the active M2/M3 plan with the public persistence vertical slice and keep the new visual system as the baseline for its forms and queues.

## 2026-12-06

### Development sample content

- Added explicitly labeled, development-only Supabase fixtures in `supabase/seed.sql` for all three sites: Restaurant categories and menu items, Villa room types and amenities, and Cosmetics categories and products.
- Added minimal published home intro sections so local resets have visible content across the three business experiences. No hosted data was changed and no production deployment was performed.
- `git diff --check` and `npm run lint` passed. `npm run format:check` remains blocked by 36 existing formatting warnings in unrelated application files.

## 2026-11-30

### Public reference layouts and new photography

- Rebuilt the public mastheads, navigation and section headings in `src/components/public` and the business stylesheets. Villa uses full-height imagery on the home and room pages, a keyboard-accessible menu and a persistent contact link. Food Hut uses a full-width Sri Lankan food triptych, a single menu action and Redressed/Mulish typography. Cosmetics uses a gold announcement strip, a centred wordmark, a swipeable campaign carousel and a two-banner layout.
- Added nine compressed WebP assets in `public/images/villa`, `public/images/food-hut` and `public/images/cosmetics`, with an attribution file in their parent directory. Public hero uploads take precedence over the editorial defaults. Mobile receives separate crops. The Villa labels illustrative property photos. The public sites self-host their licensed fonts.
- Cosmetics has a keyboard-operable shop menu backed by the existing published category query. Search, category filters and sorting retain each other's state. A read-only request using the public key returned HTTP 200 and zero published Cosmetics categories on the linked project.
- `npm run check` passed with 25 tests. `npm run build:vinext` completed. All 15 Playwright checks passed across desktop Chromium, mobile Chromium and WebKit. Local browser checks covered the three homes and their primary listings at 1,365, 390 and 320 px. Fixed a 320 px header overflow and verified touch swiping. The updated app is available locally on port 3000.
- M2 public persistence remains the next milestone in `docs/PLAN.md`. This design update did not change the hosted database or deploy the application.

### Admin sign-in and saving

- Removed the authenticator prompt and switched owner actions to verified email and password sessions. Active membership checks, business scoping and temporary-password changes stay in place. The old authenticator URL redirects to the admin area.
- Confirmed via read-only Supabase queries and migration history that the linked project `acjblexagevmdcidyafm` lacks the editorial image columns. Catalogue, room and offer editors can now save text-only records on the existing schema. Uploads and room amenities show a database update message until the schema is available.
- Added quick-create buttons, business navigation, status filters, a persistent editor action bar, and focused save errors. Villa room pages now lead with published room photography and a dedicated stay panel. Food Hut menus use category-led columns and Cosmetics product pages put the gallery first with expandable details.
- `npm run check` passed with 25 tests, and the Vinext Worker build passed. Chromium public-flow checks passed at 1,365, 390 and 320 px. A separate mobile Chromium run with a local Supabase fixture verified password-only owner login, saving a text-only room draft, and publishing that room with amenities.
- All five migrations and restricted-role checks passed in disposable Postgres using PGlite. With owner approval, applied `20261130034144_business_editorial_tools.sql` and `20261130043411_admin_password_only.sql` to the linked Supabase project. Verified all versions match, the new columns are readable on their public projections, anonymous draft access is denied, and the hosted database retains the temporary-password gate without a second-factor requirement. Hosted test records were not created. The app is running locally.

### Completed

- Added a shared sign-in screen with separate Villa, Food Hut and Cosmetics choices. The server checks the selected business membership and preserves the destination through password changes and owner MFA.
- Reworked the three public sections with independent navigation, colour, typography, catalogue layouts and original decorative artwork. The brand pages remain static. Business pages read published Supabase records on request so a content update does not require rebuilding Cloudflare assets.
- Added scoped admin editors for Food Hut dishes and categories, Villa room types, Cosmetics products and categories, timed offers, packages, events, bundles, homepage and gallery content, and primary contact information.
- Added browser resizing and compression with WebP and a JPEG fallback. The editor validates formats, dimensions and file sizes before uploading. Food Hut items allow three images and its promotions allow one. Villa records allow six and Cosmetics records allow three. Draft images use private storage, while published records link to optimized derivatives.
- The migration in `supabase/migrations/20261130034144_business_editorial_tools.sql` adds image constraints, publication checks and workspace boundaries. `tests/sql/editorial-boundaries.sql` exercises editor, viewer, owner and anonymous identities.

### Verification

- `npm run check` and `npm run build:vinext` passed. Vinext printed existing import optimization and sourcemap warnings and generated the Worker bundle.
- All six Playwright checks passed across desktop Chromium and the Pixel 7 mobile profile. They covered portal selection, responsive navigation, public promotion routes and anonymous editor denial.
- All four migrations and the restricted-role SQL checks passed against a disposable PGlite database with minimal Supabase Auth and Storage schema shims. A browser compression check passed for WebP and the forced JPEG fallback.

### Public design follow-up

- Replaced the common homepage composition with three distinct browsing experiences in `src/components/public` and `src/app/business-experiences.css`. Villa has an immersive panorama and a stay entry point in the header. Food Hut puts its menu first and groups dishes by category. Cosmetics has a storefront header, product search and entry points for bundles and offers.
- Added site-local responsive WebP variants for the credited editorial photos. Published homepage images take precedence. Food Hut menu and Cosmetics catalogue searches work with their existing category filters and published records.
- Verified the homepage layouts at 1,365 px, 390 px and 320 px in Chromium. Checked mobile image loading, Villa keyboard navigation and the stay link, and search and clear flows for Food Hut and Cosmetics. `npm run check` passed.

### Deployment and next task

- The two approved migrations are applied to the linked Supabase project. The app changes are running locally and await a production application release.
- Continue the public persistence milestone in `docs/PLAN.md`. The Villa site currently directs customers to published contact details to plan a stay.

## 2026-11-28

### Completed

- Read and decomposed the master production brief into persistent specifications and repository rules.
- Initialized Git, reproducible npm dependencies, environment contracts, Next.js 16 App Router, Tailwind, Supabase SSR clients, and Cloudflare vinext configuration.
- Authenticated and linked Supabase CLI 3.4.0 to the healthy production project without committing credentials.
- Applied three reviewed remote migrations for the unified three-business schema, memberships/RBAC, RLS/grants, Storage policies, booking conflict constraints, audit data, and profile email synchronization.
- Seeded Restaurant, Villa, Cosmetics, system roles, permissions, and mappings.
- Created and assigned the initial global super administrator across all three businesses.
- Implemented protected admin login, SSR session refresh, owner dashboard shell, global super-admin creation, business-scoped role assignment, forced temporary-password replacement, and mandatory TOTP MFA for super admins.
- Repaired and verified the initial owner's Supabase password sign-in after the latest supplied password differed from the original bootstrap value.
- Added isolated Restaurant, Villa, and Cosmetics admin workspaces; scoped administrators see only their assigned business navigation and records, while the global super administrator can enter all three.
- Implemented premium static-first public brand and business routes using only published Supabase data; no fictional client facts or imagery were inserted.
- Revised the first homepage viewport to introduce only the Yellow Girl brand, moved business discovery below the fold, and added a detailed global About Us page with separate business entry points.
- Added Cloudflare Free-compatible static-assets configuration with no paid image transformation or data-cache dependency.
- Added unit and remote anonymous-boundary tests plus a credential-free admin-foundation verification script.

### Security status

- `.env.local` and generated Worker output are ignored; the exact Supabase secret value was checked and is absent from compiled bundles.
- Database RLS and explicit privileges deny anonymous access to profiles, memberships, roles, and audit records while allowing only published catalogue rows.
- Super-admin creation requires a same-origin request, an authenticated global membership, and `aal2` MFA. Temporary passwords are never logged or returned by the API.
- The database prevents deletion/demotion of the final active global super administrator.
- Supabase's advisor still reports leaked-password protection as disabled. Official documentation states this feature requires Pro, so it was not enabled on the Free project. The app enforces strong passwords, current-password verification, and super-admin TOTP MFA instead.
- Credentials pasted into chat should be rotated before production.

### Verification evidence

- Remote migrations: all three local versions match production.
- `supabase db lint --remote --schema public,private --level warning --fail-on error`: no schema errors.
- Supabase database advisors: no database performance/RLS findings; one expected external Auth warning for the Pro-only leaked-password feature.
- `npm test`: 14/14 passed, including live anonymous data-boundary checks.
- `npm run lint`: passed with zero warnings.
- `npm run build`: passed.
- `npm run build:vinext`: passed; compatibility report 93%, 0 blocking issues, Worker bundle and prerender completed.
- Local HTTP smoke test: public route 200; protected admin routes 307 to login; foreign-origin admin mutation 403; security/no-cache/noindex headers present.
- Updated local smoke test: Home, About, Restaurant, Villa, Cosmetics, and Admin Login all return 200; expected homepage and About content is present.
- `npm audit --audit-level=high`: zero vulnerabilities.

### Current milestone

- M1 database/security foundation and the requested owner/RBAC administration flow are complete.
- M2 public design foundation is implemented; business content remains empty until real client data is supplied.

### Next task

- Implement the first end-to-end public persistence workflow: bounded/idempotent Restaurant and Cosmetics order requests plus Villa booking inquiries, followed by the matching admin queues and status histories.
- Then continue business catalogue/content CRUD, media workflows, reports, accessibility/E2E coverage, and production-readiness gates in `docs/PLAN.md`.

### Deployment status

- No Cloudflare production deployment has been performed.
- No paid service has been enabled.
