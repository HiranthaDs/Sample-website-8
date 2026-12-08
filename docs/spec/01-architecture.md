# Architecture

## Runtime

- Next.js 16 App Router, React 19, JavaScript/JSX, Node.js 22 LTS for tooling.
- Normal `next dev`/`next build` remain available. Cloudflare Workers is validated with vinext before release.
- Supabase supplies Postgres, Auth, Storage, and optional narrowly scoped Realtime.
- Public pages favor static generation/ISR and explicit fields. Operational admin pages are dynamic, private, and never publicly cached.

## Modules

- Routes remain thin and delegate to `src/features` and `src/lib`.
- Browser code never imports server-only modules.
- Server-only admin clients are isolated with `server-only` and are used only by allowlisted trusted handlers.
- Validation schemas are shared where safe, but server calculations and database constraints are authoritative.
- Each business has distinct presentation components while sharing primitives, money/date utilities, Auth, CRM, media, and admin shell.

## Request flow

1. Public UI submits a bounded JSON payload with an idempotency key and optional Turnstile token.
2. Worker route validates origin/content type/size/schema and rate-control evidence.
3. Trusted code reloads current catalogue, availability, and offers; client prices are ignored.
4. One database transaction associates a customer and creates the inquiry/order/booking, snapshots, and initial history.
5. Response returns only reference/status/summary needed for confirmation and WhatsApp composition.

## Caching

- Cache public published projections only. Never cache auth responses, admin HTML, private previews, customer/order/booking data, or responses carrying session cookies.
- Session proxy propagates `Cache-Control`, `Expires`, and `Pragma` from Supabase cookie refresh.
