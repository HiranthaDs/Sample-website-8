# Yellow Girl repository instructions

## Purpose

Build and maintain the commercial Yellow Girl platform: one brand site, independent Restaurant, Villa, and Cosmetics experiences, and one secure mobile/desktop administration portal. Public requests must be persisted before any optional WhatsApp handoff. The Villa booking workflow and inventory conflict protection are critical.

## Permanent constraints

- Node.js LTS, npm, JavaScript/JSX, Next.js App Router, React, Tailwind CSS, shadcn/Radix primitives, Supabase, PostgreSQL migrations, Cloudflare Workers Free, Vitest, and Playwright.
- Custom application source must remain JavaScript/JSX. SQL, CSS, JSON/JSONC, YAML, and configuration files are allowed. Do not add TypeScript application files.
- Use one Supabase project and one codebase. Keep public delivery static-first and Cloudflare Worker handlers small.
- Do not add payments, automatic WhatsApp sending, customer accounts, OTA sync, or paid infrastructure without owner approval.
- Do not deploy production, reset remote data, delete production records, or enable paid services without explicit owner approval.

## Architecture boundaries

- `src/app`: routes, layouts, route handlers, and thin server actions.
- `src/features`: business workflows and feature UI.
- `src/components`: shared presentation and accessible primitives.
- `src/lib`: Supabase clients, validation, authorization, dates, money, security, media, and integrations.
- `supabase/migrations`: versioned database truth. Never edit the hosted schema manually without reconciling a migration.
- Public clients use only the publishable key. Secret/service credentials stay server-only and never appear in logs, client bundles, or committed files.
- Operational records update directly in Supabase. Public editorial publishing is a separate revision/deployment concern.

## Security rules

- Enable RLS on every Data API table and use deny-by-default policies. Authenticated is not equivalent to authorized.
- Authorize from protected memberships/permissions, never `user_metadata`. Verify server identity with `getClaims()`, not an unverified cookie session.
- Public submission endpoints must validate an allowlisted schema, payload size, catalogue/prices/offers, idempotency, rate limits, and Turnstile when configured.
- Anonymous users never receive customer, inquiry, order, booking, membership, draft, or audit data.
- Use `USING` and `WITH CHECK`, indexed authorization columns, fixed search paths, and tightly revoked execution on privileged functions.
- Booking overlap prevention is database-enforced with half-open date ranges. Pending inquiries do not block inventory.
- Keep secrets out of Git. `.env.example` contains placeholders only. Treat credentials pasted into chat as exposed and rotate before production.

## Coding conventions

- Lowercase snake_case in PostgreSQL; kebab-case routes; PascalCase components; camelCase JavaScript values.
- Use exact monetary minor units in JavaScript and constrained `numeric` values/snapshots in PostgreSQL. Use Asia/Colombo business dates and date-only booking arithmetic.
- Keep components cohesive; favor Server Components and minimal client JavaScript. Add JSDoc for important contracts.
- Do not fabricate business facts, locations, photos, testimonials, prices, ingredients, availability, or metrics. Explicitly label non-production fixtures.
- Use accessible labels, visible focus, 44px mobile targets, reduced-motion support, and list alternatives for calendars/tables.

## Testing and definition of done

- Run the smallest relevant checks during development and `npm run check` before milestone handoff.
- Database work requires migration verification plus RLS/role tests using restricted identities, not only the secret key.
- A feature is done only when persistence, authorization, validation, errors, responsive behavior, accessibility, tests, and docs agree. Never claim an unexecuted check passed.

## Specification index

- `docs/REQUIREMENTS.md` — scope map and product rules.
- `docs/spec/01-architecture.md` — runtime and module boundaries.
- `docs/spec/02-public-websites.md` — brand and business sites.
- `docs/spec/03-admin-experience.md` — desktop/mobile administration.
- `docs/spec/04-customers-and-inquiries.md` — CRM and public submissions.
- `docs/spec/05-villa-bookings.md` — pricing, calendar, inventory, conflicts.
- `docs/spec/06-offers-and-content.md` — offers, CMS, locations, publishing.
- `docs/spec/07-database.md` — relational model and transactional invariants.
- `docs/spec/08-security.md` — Auth, MFA, RBAC, RLS, abuse controls.
- `docs/spec/09-media-optimization.md` — browser compression and storage.
- `docs/spec/10-seo-performance.md` — SEO, caching, quotas, accessibility.
- `docs/spec/11-testing.md` — test strategy and critical cases.
- `docs/spec/12-deployment.md` — Cloudflare, CI, backup, recovery.

## Session continuation

At session start: read this file, `docs/PROGRESS.md`, Git status, the active milestone in `docs/PLAN.md`, only the relevant specs/decisions, then affected source. Update `PROGRESS.md` after each meaningful milestone with completed work, files, commands/results, failures/blockers, current milestone, and next task. Keep output targeted; do not regenerate finished work.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
