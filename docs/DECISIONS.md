# Architectural decisions

## ADR-001 — Cloudflare deployment path

**Decision:** Keep a standard Next.js 16 App Router project for local development and use Cloudflare's current vinext adapter for Workers compatibility. Use the static-assets CDN adapter, no paid image optimizer, and no data-cache binding on the initial Free-plan architecture. Keep both Next.js and vinext builds as release checks.

**Why:** Cloudflare's official documentation (updated 2026-11-05) recommends vinext for new Next.js Workers applications. It supports App Router, RSC, route handlers, server actions, middleware/proxy, SSR, static generation, and ISR, while preserving `next dev`.

**Evidence/risk:** The current compatibility report is 93% with no blocking issues; the partial findings concern image optimization, Turbopack-only configuration, and App Router strict-mode wrapping. vinext is beta, so application code stays on common supported APIs and the normal Next.js build remains an independent check. OpenNext remains a fallback if a verified compatibility gap blocks release.

## ADR-002 — Supabase server packages

**Decision:** Use `@supabase/ssr` for Next.js cookie sessions, `@supabase/supabase-js` for base/admin clients, and do not use `@supabase/server` in the Next.js session path.

**Why:** Current Supabase guidance assigns cookie-based framework sessions to `@supabase/ssr`; `@supabase/server` is for header/Bearer-token backends. Proxy refresh uses `getClaims()` and propagates no-cache headers.

## ADR-003 — Public mutation boundary

**Decision:** Anonymous browsers do not write operational tables directly. Next.js route handlers on the Worker validate bounded payloads, Turnstile when configured, catalogue/prices, and idempotency, then call narrowly scoped database functions or a server-only admin client.

**Why:** This prevents bypassing validation, pricing, spam controls, and customer privacy policies through direct Data API calls.

## ADR-004 — Multi-business authorization

**Decision:** Store authoritative active memberships and permissions in protected relational tables. A `super_admin` has global access; business admins/editors are explicitly scoped. JWT `user_metadata` is never authoritative.

## ADR-005 — Booking conflicts

**Decision:** Physical inventory reservations use half-open `daterange` values and a PostgreSQL exclusion constraint for confirmed/checked-in statuses, with explicit blocks protected separately. Pending inquiries never reserve inventory.

## ADR-006 — Money and dates

**Decision:** Browser calculations use integer minor units; persisted snapshots use constrained `numeric(12,2)` and ISO currency. Villa stays use PostgreSQL `date`, Asia/Colombo business rules, and `checkout - checkin` night counts.

## ADR-007 — Owner authentication and delegated administration

**Decision:** Administrators, including global owners, sign in with an email address and password. Newly delegated accounts receive a temporary strong password and replace it before using admin tools. Only an active global super administrator can create another owner or assign a business role. PostgreSQL membership and permission tables remain authoritative.

**Why:** This provides secure owner delegation without public signup, avoids treating JWT user metadata as authorization, and preserves the final-active-super-admin invariant in the database.
