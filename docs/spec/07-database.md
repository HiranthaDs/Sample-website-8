# Database

## Conventions

- Lowercase snake_case, UUID identifiers for externally exposed entities, `timestamptz` audit timestamps, `date` for booking days, `text` plus checks for controlled states, constrained `numeric` for persisted money.
- Every foreign key used for joins/RLS/cascades is indexed. Composite indexes match equality columns before ranges; partial indexes serve active/pending data.
- Unique business-scoped slugs, references, normalized contacts, and idempotency keys. Composite foreign keys prevent cross-business relationships.

## Families

Identity: profiles, businesses, roles/permissions, business memberships.
CRM: customers, notes/tags, inquiries, status history.
Restaurant: categories, menu items/variants/media, orders/items/status history.
Villa: room types, units, amenities, pricing rules, bookings/guests/status history, inventory blocks.
Cosmetics: categories/collections/products/variants/media, orders/items/status history, optional stock adjustments.
Shared: offers/targets/applications, locations/hours/settings, page sections/SEO/redirects, media/variants/references, publication events, audit logs, idempotency/rate-control records.

## Transactional invariants

- Customer association plus inquiry/order/booking creation is atomic and idempotent.
- Status transitions use an allowlist and append history/audit records.
- Price and contact snapshots never change when catalogue/customer data changes.
- Booking confirmation/date/unit changes share the database conflict guard.
- Publishing validates expected revision and promotes a complete snapshot atomically.
- Ordinary roles cannot modify audit logs, memberships, privileged roles, or reference histories directly.

Declarative schema or imperative migration workflow is chosen once Supabase initialization is inspected; do not mix approaches casually.
